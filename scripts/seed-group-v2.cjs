// Seed a real multi-outcome Featured market v2 (22 days, through judging) + differentiate leg prices.
const fs = require("fs");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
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
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; const v = f(mid); if (increasing ? v < target : v > target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
function quoteBuyYes(m, amountIn) {
  const s = marketState(m);
  const fee = Math.floor((amountIn * 200) / 10000);
  const dIn = amountIn - fee;
  const xFromY = s.y + dIn - s.lEff * solveU(base, (s.y + dIn) / s.lEff, true);
  const out = Math.max(Math.floor(dIn + (s.x - xFromY)), 0);
  return { out, minOut: Math.floor(out * 0.99) };
}
(async () => {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const secret = Uint8Array.from(JSON.parse(fs.readFileSync(`${process.env.HOME}/.config/solana/predarena-devnet.json`, "utf8")));
  const keypair = Keypair.fromSecretKey(secret);
  const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
  provider.sendAndConfirm = async (tx, signers = []) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash; tx.feePayer = provider.wallet.publicKey;
      if (signers.length) tx.partialSign(...signers);
      const signed = await provider.wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, preflightCommitment: "confirmed" });
      const deadline = Date.now() + 90_000;
      while (Date.now() < deadline) {
        const st = await connection.getSignatureStatuses([sig], { searchTransactionHistory: true });
        const v = st.value[0];
        if (v) { if (v.err) throw new Error(`tx ${sig} failed: ${JSON.stringify(v.err)}`); if (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized") return sig; }
        if ((await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) break;
        await sleep(1500);
      }
    }
    throw new Error("not confirmed");
  };
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const res = await client.flows.createGroup(
    {
      name: "Which asset performs best through Dec 25?",
      legNames: ["SOL", "ETH", "BTC", "HYPE"],
      durationSecs: 22 * 24 * 3600,
      budgetPerLegUsdc: 60,
    },
    (label, step) => console.log(`step ${step}: ${label}`),
  );
  console.log("group:", res.groupPda);
  const legPdas = res.legMarketIds.map((id) => client.marketPda(id));
  // Differentiate: SOL strong buy, ETH small buy, BTC tiny, HYPE none.
  const buys = [45, 20, 8, 0];
  for (const [i, pda] of legPdas.entries()) {
    if (buys[i] > 0) {
      const m = await client.fetchMarket(pda);
      const q = quoteBuyYes(m, buys[i] * 1e6);
      const sig = await client.send.swap(pda, "usdcToYes", buys[i] * 1e6, q.minOut);
      console.log(`leg ${i} buy ${buys[i]} mUSDC sig ${sig}`);
    }
    const m2 = await client.fetchMarket(pda);
    console.log(`leg ${i} ${pda.toBase58()} price ${marketState(m2).price.toFixed(3)}`);
  }
  console.log(JSON.stringify({ group: res.groupPda, legs: legPdas.map((p) => p.toBase58()) }));
})().catch((e) => { console.error("SEED GROUP FAIL:", e && e.message ? e.message : e); process.exit(1); });
