// Judge simulation: fresh burner wallet -> PredArena faucet API -> buy YES on
// a live market via the same SDK path the browser uses -> verify via API.
// Run: NODE_PATH=$PWD/app/node_modules node scripts/judge-sim.cjs
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const API = "http://localhost:3100";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// minimal quote (buy only) ported from official helpers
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
function quoteBuyYes(m, amountIn) {
  const s = marketState(m);
  const fee = Math.floor((amountIn * 200) / 10000);
  const dIn = amountIn - fee;
  const xFromY = s.y + dIn - s.lEff * solveU(base, (s.y + dIn) / s.lEff, true);
  const out = Math.floor(dIn + (s.x - xFromY));
  return { out, fee, minOut: Math.floor(out * 0.99) };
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

(async () => {
  const burner = Keypair.generate();
  const addr = burner.publicKey.toBase58();
  console.log("burner:", addr);

  console.log("[1] POST /api/faucet");
  const fres = await fetch(`${API}/api/faucet`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: addr }),
  });
  const fdata = await fres.json();
  console.log("  faucet status:", fdata.faucet?.status, "body:", JSON.stringify(fdata.faucet?.body)?.slice(0, 160));
  console.log("  dripSig:", fdata.dripSig, "dripError:", fdata.dripError);
  console.log("  balances:", JSON.stringify(fdata.balances));
  if (!fdata.balances || fdata.balances.usdc < 100) throw new Error("burner not funded with mUSDC");
  if (fdata.balances.sol < 0.004) throw new Error("burner has no SOL for fees");

  console.log("[2] pick a live market via API");
  const lres = await fetch(`${API}/api/markets?tab=live&sort=liquidity&limit=5`);
  const ldata = await lres.json();
  const target = ldata.markets[0];
  console.log("  target:", target.name, target.pda, "price", target.price.toFixed(3), "liq", target.liquidityUsdc);

  console.log("[3] buy YES 10 mUSDC (browser code path)");
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(burner), { commitment: "confirmed" });
  installHttpConfirm(provider, connection);
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const market = new PublicKey(target.pda);
  const m = await client.fetchMarket(market);
  const q = quoteBuyYes(m, 10_000_000);
  console.log(`  quote out ${(q.out / 1e6).toFixed(4)} YES fee ${(q.fee / 1e6).toFixed(4)}`);
  const sig = await client.send.swap(market, "usdcToYes", 10_000_000, q.minOut);
  console.log("  sig:", sig);

  console.log("[4] verify via /api/portfolio");
  await sleep(2000);
  const pres = await fetch(`${API}/api/portfolio?owner=${addr}`);
  const pdata = await pres.json();
  console.log("  positions:", JSON.stringify(pdata.positions?.map((p) => ({
    name: p.market.name, yes: p.yes, value: p.valueUsdc,
  }))));
  const pos = pdata.positions?.find((p) => p.market.pda === target.pda);
  if (!pos || pos.yes <= 0) throw new Error("position not visible via API");
  console.log(`  YES held: ${pos.yes.toFixed(4)} (quote ${(q.out / 1e6).toFixed(4)})`);
  console.log("\nJUDGE SIM OK");
  console.log(JSON.stringify({ burner: addr, market: target.pda, sig }));
})().catch((e) => {
  console.error("JUDGE SIM FAIL:", e && e.message ? e.message : e);
  process.exit(1);
});
