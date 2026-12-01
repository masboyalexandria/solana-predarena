// E2E lifecycle test on devnet with the builder wallet:
// create short market -> buy YES -> sell part -> buy NO -> redeem pair ->
// wait for expiry -> resolve YES -> claim winnings. Verifies balances via RPC.
// Run: NODE_PATH=$PWD/app/node_modules node scripts/e2e-test.cjs
const fs = require("fs");
const { Connection, PublicKey, Keypair, Transaction } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient, decodeName } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");
const { getAssociatedTokenAddressSync, getAccount } = require("@solana/spl-token");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const KEYPAIR_PATH = `${process.env.HOME}/.config/solana/predarena-devnet.json`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- quote math ported from app/src/lib/pm-amm-helpers.ts (official helpers) ---
const FEE_BPS = 200;
const Z_CLAMP = 5.9;
function marketState(m, now = Math.floor(Date.now() / 1000)) {
  const endTs = m.endTs.toNumber();
  const lZero = i80f48ToNumber(m.lZero);
  const secondsLeft = Math.max(endTs - now, 0);
  const lEff = lZero * Math.sqrt(Math.max(endTs - now, 1));
  const lLast = lZero * Math.sqrt(Math.max(endTs - m.lastAccrualTs.toNumber(), 1));
  const scale = lLast > 0 ? lEff / lLast : 0;
  const x = i80f48ToNumber(m.reserveYes) * scale;
  const y = i80f48ToNumber(m.reserveNo) * scale;
  const winner = m.winningSide === 1 ? "yes" : m.winningSide === 2 ? "no" : null;
  const price = winner ? (winner === "yes" ? 1 : 0) : lEff > 0 ? capitalPhi((y - x) / lEff) : 0.5;
  return { x, y, lEff, price, secondsLeft, expired: secondsLeft === 0, resolved: m.resolved, winner };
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
const xFromY = (y, L) => y - L * solveU(base, y / L, true);
const yFromX = (x, L) => x + solveU((v) => base(v) - v, x / L, false) * L;
function curveOut(s, dir, dIn) {
  const { x, y, lEff: L } = s;
  const clampZ = (z) => Math.max(-Z_CLAMP, Math.min(Z_CLAMP, z));
  switch (dir) {
    case "usdcToYes": return dIn + (x - xFromY(y + dIn, L));
    case "usdcToNo": return dIn + (y - yFromX(x + dIn, L));
    case "yesToUsdc": return y - L * base(clampZ((y - x - dIn) / L));
    case "noToUsdc": { const z = clampZ((y - x + dIn) / L); return x - L * (base(z) - z); }
    case "yesToNo": return y - yFromX(x + dIn, L);
    case "noToYes": return x - xFromY(y + dIn, L);
  }
}
function quoteSwap(m, direction, amountIn) {
  const s = marketState(m);
  if (s.resolved || s.expired) throw new Error("market resolved/expired");
  const usdcIn = direction === "usdcToYes" || direction === "usdcToNo";
  const usdcOut = direction === "yesToUsdc" || direction === "noToUsdc";
  const feeIn = usdcIn ? Math.floor((amountIn * FEE_BPS) / 10000) : 0;
  const gross = Math.max(Math.floor(curveOut(s, direction, amountIn - feeIn)), 0);
  const feeOut = usdcOut ? Math.floor((gross * FEE_BPS) / 10000) : 0;
  return { out: gross - feeOut, fee: feeIn + feeOut };
}
const minOut = (q, bps = 100) => Math.floor((q.out * (10000 - bps)) / 10000);

async function tokenBal(connection, owner, mint) {
  const ata = getAssociatedTokenAddressSync(mint, owner);
  try {
    const acc = await getAccount(connection, ata);
    return Number(acc.amount);
  } catch {
    return 0;
  }
}

// HTTP-polling send+confirm: this VM's egress breaks WSS subscriptions, so
// Anchor's default confirm (signatureSubscribe) times out even when the tx
// lands. Poll getSignatureStatuses instead; resend once on blockhash expiry.
function installHttpConfirm(provider, connection) {
  provider.sendAndConfirm = async (tx, signers = []) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      tx.feePayer = provider.wallet.publicKey;
      if (signers.length) tx.partialSign(...signers);
      const signed = await provider.wallet.signTransaction(tx);
      const raw = signed.serialize();
      const sig = await connection.sendRawTransaction(raw, { skipPreflight: false, preflightCommitment: "confirmed" });
      const deadline = Date.now() + 90_000;
      while (Date.now() < deadline) {
        const st = await connection.getSignatureStatuses([sig], { searchTransactionHistory: true });
        const v = st.value[0];
        if (v) {
          if (v.err) throw new Error(`tx ${sig} failed: ${JSON.stringify(v.err)}`);
          if (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized") return sig;
        }
        const height = await connection.getBlockHeight("confirmed");
        if (height > lastValidBlockHeight) break; // blockhash expired -> resend
        await sleep(1500);
      }
    }
    throw new Error("tx not confirmed after retries");
  };
}

(async () => {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const secret = Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR_PATH, "utf8")));
  const keypair = Keypair.fromSecretKey(secret);
  const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
  installHttpConfirm(provider, connection);
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const owner = keypair.publicKey;
  console.log("builder:", owner.toBase58());
  const sol0 = await connection.getBalance(owner);
  const usdc0 = await tokenBal(connection, owner, USDC_MINT);
  console.log(`start balances: SOL ${(sol0 / 1e9).toFixed(4)}, mUSDC ${(usdc0 / 1e6).toFixed(2)}`);

  // 1) Create a 360s market, seed 60% YES, 100 mUSDC liquidity
  const name = `PredArena E2E: lifecycle test ${new Date().toISOString().slice(11, 19)}Z`;
  console.log(`\n[1] createMarket "${name}" duration=360s seed=6000bps deposit=100`);
  const created = await client.send.createMarket({ name, durationSecs: 360, initialPriceBps: 6000, depositUsdc: 100 });
  console.log("  marketId:", created.marketId, "pda:", created.marketPda, "sig:", created.signature);
  const market = new PublicKey(created.marketPda);
  let m = await client.fetchMarket(market);
  console.log("  name on-chain:", decodeName(m.name), "| price:", marketState(m).price.toFixed(4), "| endTs:", m.endTs.toNumber());

  // 2) Buy YES with 10 mUSDC
  console.log("\n[2] buy YES 10 mUSDC");
  m = await client.fetchMarket(market);
  let q = quoteSwap(m, "usdcToYes", 10_000_000);
  console.log(`  quote: out ${(q.out / 1e6).toFixed(4)} YES, fee ${(q.fee / 1e6).toFixed(4)}, minOut ${(minOut(q) / 1e6).toFixed(4)}`);
  const sigBuy = await client.send.swap(market, "usdcToYes", 10_000_000, minOut(q));
  console.log("  sig:", sigBuy);
  const yesMint = client.yesMint(market);
  const noMint = client.noMint(market);
  let yesBal = await tokenBal(connection, owner, yesMint);
  console.log(`  YES balance: ${(yesBal / 1e6).toFixed(4)} (quote was ${(q.out / 1e6).toFixed(4)})`);
  if (yesBal === 0) throw new Error("buy YES produced 0 YES");

  // 3) Sell half the YES back
  const sellAmt = Math.floor(yesBal / 2);
  console.log(`\n[3] sell ${(sellAmt / 1e6).toFixed(4)} YES`);
  m = await client.fetchMarket(market);
  q = quoteSwap(m, "yesToUsdc", sellAmt);
  console.log(`  quote: out ${(q.out / 1e6).toFixed(4)} mUSDC, fee ${(q.fee / 1e6).toFixed(4)}`);
  const usdcBefore = await tokenBal(connection, owner, USDC_MINT);
  const sigSell = await client.send.swap(market, "yesToUsdc", sellAmt, minOut(q));
  console.log("  sig:", sigSell);
  const usdcAfter = await tokenBal(connection, owner, USDC_MINT);
  console.log(`  mUSDC delta: ${((usdcAfter - usdcBefore) / 1e6).toFixed(4)}`);
  yesBal = await tokenBal(connection, owner, yesMint);
  console.log(`  YES balance now: ${(yesBal / 1e6).toFixed(4)}`);

  // 4) Buy NO equal to remaining YES, then redeemPair
  console.log(`\n[4] buy NO ~${(yesBal / 1e6).toFixed(4)} then redeemPair`);
  m = await client.fetchMarket(market);
  // buy NO with enough USDC to cover yesBal (price_no ~ 1-price_yes); spend yesBal * 1.2 in USDC terms
  const spendNo = Math.floor(yesBal * 1.5);
  q = quoteSwap(m, "usdcToNo", spendNo);
  const sigBuyNo = await client.send.swap(market, "usdcToNo", spendNo, minOut(q));
  console.log("  buy NO sig:", sigBuyNo);
  let noBal = await tokenBal(connection, owner, noMint);
  console.log(`  NO balance: ${(noBal / 1e6).toFixed(4)}, YES balance: ${(yesBal / 1e6).toFixed(4)}`);
  const pairAmt = Math.min(yesBal, noBal);
  if (pairAmt > 0) {
    const usdcB = await tokenBal(connection, owner, USDC_MINT);
    const sigRedeem = await client.send.redeemPair(market, pairAmt);
    console.log("  redeemPair sig:", sigRedeem);
    const usdcA = await tokenBal(connection, owner, USDC_MINT);
    console.log(`  redeemed ${(pairAmt / 1e6).toFixed(4)} pairs -> mUSDC delta ${((usdcA - usdcB) / 1e6).toFixed(4)} (expect ~${(pairAmt / 1e6).toFixed(4)})`);
  }
  yesBal = await tokenBal(connection, owner, yesMint);
  noBal = await tokenBal(connection, owner, noMint);
  console.log(`  after redeem: YES ${(yesBal / 1e6).toFixed(4)}, NO ${(noBal / 1e6).toFixed(4)}`);

  // 5) Buy a fresh YES position to claim after resolution
  console.log("\n[5] buy YES 5 mUSDC (position to claim)");
  m = await client.fetchMarket(market);
  q = quoteSwap(m, "usdcToYes", 5_000_000);
  const sigBuy2 = await client.send.swap(market, "usdcToYes", 5_000_000, minOut(q));
  console.log("  sig:", sigBuy2);
  yesBal = await tokenBal(connection, owner, yesMint);
  console.log(`  YES balance: ${(yesBal / 1e6).toFixed(4)}`);

  // 6) Wait for expiry, resolve YES, claim
  m = await client.fetchMarket(market);
  const waitMs = (m.endTs.toNumber() - Math.floor(Date.now() / 1000) + 8) * 1000;
  console.log(`\n[6] waiting ${(waitMs / 1000).toFixed(0)}s for expiry...`);
  await sleep(Math.max(waitMs, 1000));
  const sigResolve = await client.send.resolveMarket(market, "yes");
  console.log("  resolve sig:", sigResolve);
  m = await client.fetchMarket(market);
  console.log("  resolved:", m.resolved, "winningSide:", m.winningSide);
  const usdcPreClaim = await tokenBal(connection, owner, USDC_MINT);
  const sigClaim = await client.send.claimWinnings(market);
  console.log("  claim sig:", sigClaim);
  const usdcPostClaim = await tokenBal(connection, owner, USDC_MINT);
  console.log(`  claim payout: ${((usdcPostClaim - usdcPreClaim) / 1e6).toFixed(4)} mUSDC (YES held: ${(yesBal / 1e6).toFixed(4)})`);
  yesBal = await tokenBal(connection, owner, yesMint);
  noBal = await tokenBal(connection, owner, noMint);
  console.log(`  final: YES ${(yesBal / 1e6).toFixed(4)}, NO ${(noBal / 1e6).toFixed(4)}`);

  const sol1 = await connection.getBalance(owner);
  const usdc1 = await tokenBal(connection, owner, USDC_MINT);
  console.log(`\nend balances: SOL ${(sol1 / 1e9).toFixed(4)}, mUSDC ${(usdc1 / 1e6).toFixed(2)}`);
  console.log("\nE2E SUMMARY");
  console.log(JSON.stringify({
    market: created.marketPda, marketId: created.marketId,
    sigs: { create: created.signature, buyYes: sigBuy, sellYes: sigSell, buyNo: sigBuyNo, buyYes2: sigBuy2, resolve: sigResolve, claim: sigClaim },
  }, null, 2));
  console.log("E2E OK");
})().catch((e) => {
  console.error("E2E FAIL:", e && e.message ? e.message : e);
  if (e && e.logs) console.error(e.logs.slice(-8).join("\n"));
  process.exit(1);
});
