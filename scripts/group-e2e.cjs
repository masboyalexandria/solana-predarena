// Group (multi-outcome) E2E: createGroup 3 legs -> buy YES on leg 2 ->
// wait for expiry -> resolveGroup(winningLeg=1) -> claim on winning leg.
// Run: NODE_PATH=$PWD/app/node_modules node scripts/group-e2e.cjs
const fs = require("fs");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient, decodeName } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");
const { getAssociatedTokenAddressSync, getAccount } = require("@solana/spl-token");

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
function quoteBuyYes(m, amountIn) {
  const s = marketState(m);
  const fee = Math.floor((amountIn * 200) / 10000);
  const dIn = amountIn - fee;
  const xFromY = s.y + dIn - s.lEff * solveU(base, (s.y + dIn) / s.lEff, true);
  const out = Math.max(Math.floor(dIn + (s.x - xFromY)), 0);
  return { out, minOut: Math.floor(out * 0.99) };
}
async function tokenBal(connection, owner, mint) {
  try {
    const acc = await getAccount(connection, getAssociatedTokenAddressSync(mint, owner));
    return Number(acc.amount);
  } catch {
    return 0;
  }
}

(async () => {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const secret = Uint8Array.from(JSON.parse(fs.readFileSync(`${process.env.HOME}/.config/solana/predarena-devnet.json`, "utf8")));
  const keypair = Keypair.fromSecretKey(secret);
  const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
  provider.sendAndConfirm = async (tx, signers = []) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      tx.feePayer = provider.wallet.publicKey;
      if (signers.length) tx.partialSign(...signers);
      const signed = await provider.wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, preflightCommitment: "confirmed" });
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
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const owner = keypair.publicKey;

  console.log("[1] createGroup 3 legs, 360s, 50 mUSDC/leg");
  const res = await client.flows.createGroup(
    {
      name: "PredArena group E2E: pick a winner",
      legNames: ["Alpha", "Beta", "Gamma"],
      durationSecs: 360,
      budgetPerLegUsdc: 50,
    },
    (label, step) => console.log(`  step ${step}: ${label}`),
  );
  console.log("  group:", res.groupPda, "legs:", res.legMarketIds);
  const legPdas = res.legMarketIds.map((id) => client.marketPda(id));
  for (const [i, pda] of legPdas.entries()) {
    const m = await client.fetchMarket(pda);
    console.log(`  leg ${i} "${decodeName(m.name)}" price ${marketState(m).price.toFixed(3)} group ${m.group.toBase58() === res.groupPda}`);
  }

  console.log("[2] buy YES 10 mUSDC on leg 1 (Beta)");
  const leg1 = legPdas[1];
  const m1 = await client.fetchMarket(leg1);
  const q = quoteBuyYes(m1, 10_000_000);
  console.log(`  quote out ${(q.out / 1e6).toFixed(4)} YES`);
  const sigBuy = await client.send.swap(leg1, "usdcToYes", 10_000_000, q.minOut);
  console.log("  sig:", sigBuy);
  const yesBal = await tokenBal(connection, owner, client.yesMint(leg1));
  console.log(`  YES balance leg1: ${(yesBal / 1e6).toFixed(4)}`);

  const mEnd = (await client.fetchMarket(leg1)).endTs.toNumber();
  const waitMs = (mEnd - Math.floor(Date.now() / 1000) + 10) * 1000;
  console.log(`[3] waiting ${(waitMs / 1000).toFixed(0)}s for expiry...`);
  await sleep(Math.max(waitMs, 1000));

  console.log("[4] resolveGroup winningLeg=1");
  await client.flows.resolveGroup({
    group: new PublicKey(res.groupPda),
    legMarkets: legPdas,
    winningLeg: 1,
    onProgress: (label, i, total) => console.log(`  ${i}/${total}: ${label}`),
  });
  const g = await client.fetchGroup(new PublicKey(res.groupPda));
  console.log("  group resolved:", g.resolved, "winningLeg:", g.winningLeg);
  for (const [i, pda] of legPdas.entries()) {
    const m = await client.fetchMarket(pda);
    console.log(`  leg ${i}: resolved=${m.resolved} winningSide=${m.winningSide}`);
  }

  console.log("[5] claim winnings on leg 1");
  const usdcBefore = await tokenBal(connection, owner, USDC_MINT);
  const sigClaim = await client.send.claimWinnings(leg1);
  const usdcAfter = await tokenBal(connection, owner, USDC_MINT);
  console.log("  claim sig:", sigClaim);
  console.log(`  payout: ${((usdcAfter - usdcBefore) / 1e6).toFixed(4)} mUSDC (YES held ${(yesBal / 1e6).toFixed(4)})`);
  console.log("\nGROUP E2E OK");
  console.log(JSON.stringify({ group: res.groupPda, legs: legPdas.map((p) => p.toBase58()), sigBuy, sigClaim }));
})().catch((e) => {
  console.error("GROUP E2E FAIL:", e && e.message ? e.message : e);
  if (e && e.logs) console.error(e.logs.slice(-8).join("\n"));
  process.exit(1);
});
