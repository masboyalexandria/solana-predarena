// Seed PredArena Featured demo markets (builder wallet) + resolve the orphan
// market from the first E2E attempt. Run:
// NODE_PATH=$PWD/app/node_modules node scripts/seed-markets.cjs
const fs = require("fs");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient, decodeName } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function marketState(m, now = Math.floor(Date.now() / 1000)) {
  const endTs = m.endTs.toNumber();
  const lZero = i80f48ToNumber(m.lZero);
  const lEff = lZero * Math.sqrt(Math.max(endTs - now, 1));
  const lLast = lZero * Math.sqrt(Math.max(endTs - m.lastAccrualTs.toNumber(), 1));
  const scale = lLast > 0 ? lEff / lLast : 0;
  const x = i80f48ToNumber(m.reserveYes) * scale;
  const y = i80f48ToNumber(m.reserveNo) * scale;
  return { x, y, lEff, price: lEff > 0 ? capitalPhi((y - x) / lEff) : 0.5 };
}
const base = (u) => u * capitalPhi(u) + phi(u);
function solveU(f, target, increasing) {
  let lo = -40, hi = 40;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const v = f(mid);
    if (increasing ? v < target : v > target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
function quote(m, dir, amountIn) {
  const s = marketState(m);
  const fee = Math.floor((amountIn * 200) / 10000);
  const dIn = amountIn - fee;
  let out;
  if (dir === "usdcToYes") {
    const xFromY = s.y + dIn - s.lEff * solveU(base, (s.y + dIn) / s.lEff, true);
    out = dIn + (s.x - xFromY);
  } else {
    const yFromX = s.x + dIn + solveU((v) => base(v) - v, (s.x + dIn) / s.lEff, false) * s.lEff;
    out = dIn + (s.y - yFromX);
  }
  out = Math.max(Math.floor(out), 0);
  return { out, minOut: Math.floor(out * 0.99) };
}

function installHttpConfirm(provider, connection) {
  provider.sendAndConfirm = async (tx, signers = []) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      tx.feePayer = provider.wallet.publicKey;
      if (signers.length) tx.partialSign(...signers);
      const signed = await provider.wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });
      const deadline = Date.now() + 90_000;
      while (Date.now() < deadline) {
        const st = await connection.getSignatureStatuses([sig], { searchTransactionHistory: true });
        const v = st.value[0];
        if (v) {
          if (v.err) throw new Error(`tx ${sig} failed: ${JSON.stringify(v.err)}`);
          if (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized") return sig;
        }
        if ((await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) break;
        await sleep(1500);
      }
    }
    throw new Error("not confirmed");
  };
}

const SEEDS = [
  { name: "Will SOL close above $100 before Dec 9?", days: 7, seedBps: 4500, deposit: 200, trade: { dir: "usdcToYes", usdc: 15 } },
  { name: "Will BTC trade above $120,000 this week?", days: 4, seedBps: 3500, deposit: 200, trade: { dir: "usdcToNo", usdc: 12 } },
  { name: "Will ETH outperform SOL over the next 7 days?", days: 7, seedBps: 5500, deposit: 150, trade: { dir: "usdcToYes", usdc: 10 } },
  { name: "Will the Fed cut rates in December 2026?", days: 14, seedBps: 4000, deposit: 150, trade: { dir: "usdcToYes", usdc: 8 } },
  { name: "PredArena lifecycle demo: resolves YES", secs: 1800, seedBps: 6000, deposit: 100, trade: { dir: "usdcToYes", usdc: 10 } },
];

(async () => {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const secret = Uint8Array.from(JSON.parse(fs.readFileSync(`${process.env.HOME}/.config/solana/predarena-devnet.json`, "utf8")));
  const keypair = Keypair.fromSecretKey(secret);
  const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
  installHttpConfirm(provider, connection);
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);

  // Resolve orphan markets from earlier E2E attempts (expired, unresolved).
  const all = await client.fetchAllMarkets(443);
  const now = Math.floor(Date.now() / 1000);
  const orphans = all.filter(
    (m) =>
      m.account.authority.equals(keypair.publicKey) &&
      !m.account.resolved &&
      m.account.endTs.toNumber() <= now,
  );
  for (const o of orphans) {
    const sig = await client.send.resolveMarket(o.publicKey, "yes");
    console.log(`resolved orphan "${decodeName(o.account.name)}" ${o.publicKey.toBase58()} sig ${sig}`);
  }

  const results = [];
  for (const s of SEEDS) {
    const durationSecs = s.secs ?? s.days * 86400;
    const created = await client.send.createMarket({
      name: s.name,
      durationSecs,
      initialPriceBps: s.seedBps,
      depositUsdc: s.deposit,
    });
    const market = new PublicKey(created.marketPda);
    let tradeSig = null;
    if (s.trade) {
      const m = await client.fetchMarket(market);
      const q = quote(m, s.trade.dir, s.trade.usdc * 1e6);
      tradeSig = await client.send.swap(market, s.trade.dir, s.trade.usdc * 1e6, q.minOut);
    }
    const m2 = await client.fetchMarket(market);
    const price = marketState(m2).price;
    console.log(`seeded "${s.name}" pda ${created.marketPda} price ${price.toFixed(3)} create ${created.signature} trade ${tradeSig}`);
    results.push({ name: s.name, pda: created.marketPda, marketId: created.marketId, createSig: created.signature, tradeSig, price });
    await sleep(800);
  }
  console.log("\nSEED SUMMARY");
  console.log(JSON.stringify(results, null, 2));
  console.log("SEED OK");
})().catch((e) => {
  console.error("SEED FAIL:", e && e.message ? e.message : e);
  process.exit(1);
});
