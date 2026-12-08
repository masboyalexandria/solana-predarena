// Recover builder mUSDC reserve for the judge starter-drip fallback.
// The 8 Dec traction run drained the builder (1704 -> 461 mUSDC) via
// starter drips, so the faucet-cap fallback silently stopped (reserve
// guard 750). This script: (1) each traction burner redeems pairs, sells
// all YES/NO positions, transfers mUSDC to builder; (2) builder sells
// its directional positions (old v1 + v2 featured; expired market skipped).
// Devnet test funds only. Evidence: evidence/recovery-2026-12-08.json
const fs = require("fs");
const path = require("path");
const { Connection, PublicKey, Keypair, Transaction } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");
const { getAssociatedTokenAddressSync, getAccount, createTransferInstruction } = require("@solana/spl-token");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const BUILDER = "EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz";
const API = "https://predarena.vercel.app";
const RPC = "https://api.devnet.solana.com";
const RAW = 1e6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EV_PATH = path.join(__dirname, "..", "evidence", "recovery-2026-12-08.json");
const KEYS_PATH = path.join(__dirname, "..", "evidence", "burner-keys-2026-12-08.json");

function wita(ts = Date.now()) { return new Date(ts + 8 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19) + " WITA"; }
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
const xFromY = (y, L) => y - L * solveU(base, y / L, true);
const yFromX = (x, L) => x + solveU((v) => base(v) - v, x / L, false) * L;
function quoteSwap(m, dir, amountIn) {
  const s = marketState(m); const { x, y, lEff: L } = s;
  const clampZ = (z) => Math.max(-5.9, Math.min(5.9, z));
  const usdcOut = dir === "yesToUsdc" || dir === "noToUsdc";
  let gross;
  switch (dir) {
    case "yesToUsdc": gross = y - L * base(clampZ((y - x - amountIn) / L)); break;
    case "noToUsdc": { const z = clampZ((y - x + amountIn) / L); gross = x - L * (base(z) - z); break; }
    default: throw new Error("dir " + dir);
  }
  gross = Math.max(Math.floor(gross), 0);
  const feeOut = usdcOut ? Math.floor((gross * 200) / 10000) : 0;
  const out = gross - feeOut;
  return { out, minOut: Math.floor(out * 0.97) };
}
function installHttpConfirm(provider, connection) {
  provider.sendAndConfirm = async (tx, signers = []) => {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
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
        lastErr = new Error("not confirmed within blockhash window");
      } catch (e) { lastErr = e; if (/failed:/.test(String(e.message))) throw e; await sleep(3000); }
    }
    throw lastErr || new Error("not confirmed");
  };
}
async function ataBal(conn, owner, mint) { try { const acc = await getAccount(conn, getAssociatedTokenAddressSync(mint, owner)); return Number(acc.amount); } catch { return 0; } }
async function portfolio(owner) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(`${API}/api/portfolio?owner=${owner}`); if (r.ok) return await r.json(); } catch {}
    await sleep(4000);
  }
  return { positions: [] };
}

const evidence = { at: wita(), purpose: "Restore builder mUSDC reserve so the judge starter-drip fallback works during pm-AMM faucet cap windows. Devnet test funds only; traction evidence (traction-2026-12-08.json) unchanged — these are later unwind trades by the same project wallets.", steps: [], failures: [] };
function logStep(s) { evidence.steps.push({ ...s, at: wita() }); console.log(JSON.stringify(s)); }
function logFail(s) { evidence.failures.push({ ...s, at: wita() }); console.log("FAIL", JSON.stringify(s)); }

async function sellAllPositions(conn, kp, label, skipPdas = new Set()) {
  const provider = new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" });
  installHttpConfirm(provider, conn);
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const pf = await portfolio(kp.publicKey.toBase58());
  for (const p of pf.positions || []) {
    const pda = p.market.pda;
    if (skipPdas.has(pda)) { logStep({ wallet: label, action: "skip", market: p.market.name, pda }); continue; }
    if (p.market.status !== "live") { logStep({ wallet: label, action: "skip-not-live", market: p.market.name, status: p.market.status, pda }); continue; }
    const market = new PublicKey(pda);
    const yesMint = new PublicKey(p.market.yesMint), noMint = new PublicKey(p.market.noMint);
    try {
      let yesRaw = await ataBal(conn, kp.publicKey, yesMint);
      let noRaw = await ataBal(conn, kp.publicKey, noMint);
      const pair = Math.min(yesRaw, noRaw);
      if (pair > 0) {
        const sig = await client.send.redeemPair(market, pair);
        logStep({ wallet: label, action: "redeemPair", market: p.market.name, pda, pair: pair / RAW, sig });
        yesRaw -= pair; noRaw -= pair;
      }
      if (yesRaw > 0) {
        const m = await client.fetchMarket(market);
        const q = quoteSwap(m, "yesToUsdc", yesRaw);
        const sig = await client.send.swap(market, "yesToUsdc", yesRaw, q.minOut);
        logStep({ wallet: label, action: "sellYES", market: p.market.name, pda, amount: yesRaw / RAW, quoteOut: q.out / RAW, sig });
      }
      if (noRaw > 0) {
        const m = await client.fetchMarket(market);
        const q = quoteSwap(m, "noToUsdc", noRaw);
        const sig = await client.send.swap(market, "noToUsdc", noRaw, q.minOut);
        logStep({ wallet: label, action: "sellNO", market: p.market.name, pda, amount: noRaw / RAW, quoteOut: q.out / RAW, sig });
      }
    } catch (e) { logFail({ wallet: label, market: p.market.name, pda, error: String(e.message || e).slice(0, 400) }); }
    await sleep(800);
  }
}

async function transferToBuilder(conn, kp, label) {
  const bal = await ataBal(conn, kp.publicKey, USDC_MINT);
  if (bal <= 0) { logStep({ wallet: label, action: "transfer", amount: 0 }); return; }
  const fromAta = getAssociatedTokenAddressSync(USDC_MINT, kp.publicKey);
  const toAta = getAssociatedTokenAddressSync(USDC_MINT, new PublicKey(BUILDER));
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const tx = new Transaction({ blockhash, lastValidBlockHeight, feePayer: kp.publicKey }).add(createTransferInstruction(fromAta, toAta, kp.publicKey, bal));
  tx.sign(kp);
  const sig = await conn.sendRawTransaction(tx.serialize(), { preflightCommitment: "confirmed" });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const st = await conn.getSignatureStatuses([sig], { searchTransactionHistory: true });
    const v = st.value[0];
    if (v?.err) throw new Error(`transfer failed: ${JSON.stringify(v.err)}`);
    if (v?.confirmationStatus === "confirmed" || v?.confirmationStatus === "finalized") break;
    await sleep(1200);
  }
  logStep({ wallet: label, action: "transferToBuilder", amount: bal / RAW, sig });
}

(async () => {
  const conn = new Connection(RPC, "confirmed");
  const builderKp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(`${process.env.HOME}/.config/solana/predarena-devnet.json`, "utf8"))));
  console.log("builder:", builderKp.publicKey.toBase58());
  evidence.builderBefore = { sol: (await conn.getBalance(builderKp.publicKey)) / 1e9, usdc: (await ataBal(conn, builderKp.publicKey, USDC_MINT)) / RAW };
  console.log("builderBefore", evidence.builderBefore);

  const keys = JSON.parse(fs.readFileSync(KEYS_PATH, "utf8"));
  for (let i = 0; i < keys.length; i++) {
    const kp = Keypair.fromSecretKey(Uint8Array.from(keys[i].secret));
    const label = `burner${i}:${kp.publicKey.toBase58().slice(0, 8)}`;
    console.log("==", label);
    await sellAllPositions(conn, kp, label);
    try { await transferToBuilder(conn, kp, label); } catch (e) { logFail({ wallet: label, action: "transfer", error: String(e.message || e).slice(0, 300) }); }
  }

  console.log("== builder positions");
  await sellAllPositions(conn, builderKp, "builder");

  evidence.builderAfter = { sol: (await conn.getBalance(builderKp.publicKey)) / 1e9, usdc: (await ataBal(conn, builderKp.publicKey, USDC_MINT)) / RAW };
  console.log("builderAfter", evidence.builderAfter);
  fs.writeFileSync(EV_PATH, JSON.stringify(evidence, null, 2));
  console.log("evidence written", EV_PATH);
})().catch((e) => { console.error("RECOVERY FAIL", e); fs.writeFileSync(EV_PATH, JSON.stringify(evidence, null, 2)); process.exit(1); });
