// PredArena traction phase 2 — 8 Dec 2026 (same run, appended to evidence).
// Phase 1 hit the pm-AMM faucet daily cap (upstream 429): the app's builder
// starter-drip funded burners 0-4 with 250 mUSDC, burners 5-7 got 0 mUSDC
// (builder reserve guard), burner 2 got 0 SOL. Phase 2: retry the production
// faucet for the starved burners, create the 3rd market from a funded burner,
// and execute adaptive extra trades sized to live on-chain balances.
// Run: NODE_PATH=$PWD/app/node_modules node scripts/traction-phase2-2026-12-08.cjs
const fs = require("fs");
const path = require("path");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");
const { getAssociatedTokenAddressSync, getAccount } = require("@solana/spl-token");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const BUILDER = "EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz";
const API = "https://predarena.vercel.app";
const RPC = "https://api.devnet.solana.com";
const RAW = 1e6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EV_DIR = path.join(__dirname, "..", "evidence");
const EV_PATH = path.join(EV_DIR, "traction-2026-12-08.json");
const KEYS_PATH = path.join(EV_DIR, "burner-keys-2026-12-08.json");

function wita(ts = Date.now()) {
  return new Date(ts + 8 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19) + " WITA";
}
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
const xFromY = (y, L) => y - L * solveU(base, y / L, true);
const yFromX = (x, L) => x + solveU((v) => base(v) - v, x / L, false) * L;
function quoteSwap(m, dir, amountIn) {
  const s = marketState(m);
  const { x, y, lEff: L } = s;
  const clampZ = (z) => Math.max(-5.9, Math.min(5.9, z));
  const usdcIn = dir === "usdcToYes" || dir === "usdcToNo";
  const usdcOut = dir === "yesToUsdc" || dir === "noToUsdc";
  const feeIn = usdcIn ? Math.floor((amountIn * 200) / 10000) : 0;
  const dIn = amountIn - feeIn;
  let gross;
  switch (dir) {
    case "usdcToYes": gross = dIn + (x - xFromY(y + dIn, L)); break;
    case "usdcToNo": gross = dIn + (y - yFromX(x + dIn, L)); break;
    case "yesToUsdc": gross = y - L * base(clampZ((y - x - dIn) / L)); break;
    case "noToUsdc": { const z = clampZ((y - x + dIn) / L); gross = x - L * (base(z) - z); break; }
    case "yesToNo": gross = y - yFromX(x + dIn, L); break;
    case "noToYes": gross = x - xFromY(y + dIn, L); break;
  }
  gross = Math.max(Math.floor(gross), 0);
  const feeOut = usdcOut ? Math.floor((gross * 200) / 10000) : 0;
  const out = gross - feeOut;
  return { out, fee: feeIn + feeOut, minOut: Math.floor(out * 0.99), priceBefore: s.price };
}
function installHttpConfirm(provider, connection) {
  provider.sendAndConfirm = async (tx, signers = []) => {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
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
        lastErr = new Error("not confirmed within blockhash window");
      } catch (e) {
        lastErr = e;
        if (/failed:/.test(String(e.message))) throw e;
        await sleep(3000);
      }
    }
    throw lastErr || new Error("not confirmed");
  };
}
async function rpcRetry(fn, label, tries = 5) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) {
      last = e;
      if (/429|rate|timeout|ETIMEDOUT|fetch failed|ECONNRESET/i.test(String(e && e.message ? e.message : e))) { await sleep(2500 * (i + 1)); continue; }
      throw e;
    }
  }
  throw new Error(`${label}: ${last && last.message ? last.message : last}`);
}
async function ataBal(conn, owner, mint) {
  try { const acc = await getAccount(conn, getAssociatedTokenAddressSync(mint, owner)); return Number(acc.amount); } catch { return 0; }
}
async function apiJson(urlPath, opts) {
  const res = await fetch(`${API}${urlPath}`, opts);
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 300) }; }
  return { status: res.status, body };
}
async function snapshot(label) {
  const t0 = Date.now();
  const feat = await apiJson("/api/markets?featured=1");
  const full = await apiJson("/api/markets?tab=live&sort=liquidity&limit=60");
  const featured = (feat.body.featured || []).map((m) => ({ pda: m.pda, name: m.name, price: m.price, liquidityUsdc: m.liquidityUsdc, shares: m.shares, endTs: m.endTs, status: m.status }));
  const snap = {
    label, at: wita(t0), httpStatus: { featured: feat.status, full: full.status },
    stats: full.body.stats || null, featuredCount: featured.length, featured,
    totalLiveListed: (full.body.markets || []).length,
    topByLiquidity: (full.body.markets || []).slice(0, 12).map((m) => ({ pda: m.pda, name: m.name, price: m.price, liquidityUsdc: m.liquidityUsdc, shares: m.shares, featured: m.featured })),
  };
  console.log(`[snapshot ${label}] featured=${snap.featuredCount} stats=${JSON.stringify(snap.stats)}`);
  return snap;
}

const evidence = JSON.parse(fs.readFileSync(EV_PATH, "utf8"));
const keys = JSON.parse(fs.readFileSync(KEYS_PATH, "utf8"));
function save() { fs.writeFileSync(EV_PATH, JSON.stringify(evidence, null, 2)); }

(async () => {
  const conn = new Connection(RPC, "confirmed");
  evidence.phase2 = { startedAt: wita(), note: "Phase 1 hit the pm-AMM faucet daily cap (upstream 429). The app fallback starter-drip funded burners 0-4 (250 mUSDC each); burners 5-7 received 0 mUSDC (builder 500 mUSDC reserve guard) and burner 2 received 0 SOL (gas drip returned null). Phase 2 retries the production faucet for starved burners and trades adaptively from live balances." };
  save();

  const burners = keys.map((k, i) => ({ kp: Keypair.fromSecretKey(Uint8Array.from(k.secret)), rec: evidence.burners[i] }));
  for (const b of burners) {
    if (b.kp.publicKey.toBase58() !== b.rec.pubkey) throw new Error("key mismatch");
  }
  function clientFor(kp) {
    const provider = new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" });
    installHttpConfirm(provider, conn);
    return PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  }
  async function balancesOf(b) {
    const sol = await rpcRetry(() => conn.getBalance(b.kp.publicKey, "confirmed"), "bal");
    const usdc = await rpcRetry(() => ataBal(conn, b.kp.publicKey, USDC_MINT), "usdc");
    return { sol: sol / 1e9, usdc: usdc / RAW, at: wita() };
  }

  // 1) faucet retries: starved burners 2,5,6,7 + one builder refill attempt via the same endpoint
  const starved = [2, 5, 6, 7];
  for (const i of starved) {
    const b = burners[i];
    b.rec.faucetRetries = b.rec.faucetRetries || [];
    try {
      const t0 = Date.now();
      const r = await apiJson("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: b.rec.pubkey }) });
      const rec = {
        httpStatus: r.status, at: wita(t0),
        faucetStatus: r.body.faucet ? r.body.faucet.status : null,
        faucetBody: r.body.faucet ? r.body.faucet.body : null,
        dripSig: r.body.dripSig || null, dripError: r.body.dripError || null,
        usdcDripSig: r.body.usdcDripSig || null, usdcDripError: r.body.usdcDripError || null,
        balancesReported: r.body.balances || null,
      };
      b.rec.faucetRetries.push(rec);
      console.log(`[faucet retry b${i}] faucetStatus=${rec.faucetStatus} drip=${rec.dripSig} usdcDrip=${rec.usdcDripSig} bal=${JSON.stringify(rec.balancesReported)}`);
    } catch (e) {
      b.rec.faucetRetries.push({ error: String(e.message || e), at: wita() });
      evidence.failures.push({ step: `faucet retry b${i}`, burner: b.rec.pubkey, error: String(e.message || e), at: wita(), phase: 2 });
    }
    await sleep(2000);
    b.rec.balancesAfterRetry = await balancesOf(b);
    console.log(`  on-chain now: ${b.rec.balancesAfterRetry.sol} SOL, ${b.rec.balancesAfterRetry.usdc} mUSDC`);
    save();
  }
  // builder refill attempt through the app's faucet endpoint (same claim the route makes internally)
  try {
    const r = await apiJson("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: BUILDER }) });
    evidence.phase2.builderFaucetAttempt = {
      httpStatus: r.status, faucetStatus: r.body.faucet ? r.body.faucet.status : null,
      faucetBody: r.body.faucet ? r.body.faucet.body : null, balancesReported: r.body.balances || null, at: wita(),
    };
    console.log(`[builder faucet attempt] status=${evidence.phase2.builderFaucetAttempt.faucetStatus} bal=${JSON.stringify(r.body.balances)}`);
  } catch (e) {
    evidence.phase2.builderFaucetAttempt = { error: String(e.message || e), at: wita() };
  }
  save();
  // if builder got refilled, retry starved burners once more
  const bbal = evidence.phase2.builderFaucetAttempt.balancesReported;
  if (bbal && bbal.usdc >= 750) {
    for (const i of [5, 6, 7]) {
      const b = burners[i];
      if (b.rec.balancesAfterRetry && b.rec.balancesAfterRetry.usdc >= 100) continue;
      const r = await apiJson("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: b.rec.pubkey }) });
      b.rec.faucetRetries.push({ httpStatus: r.status, at: wita(), faucetStatus: r.body.faucet ? r.body.faucet.status : null, usdcDripSig: r.body.usdcDripSig || null, dripSig: r.body.dripSig || null, balancesReported: r.body.balances || null, note: "after builder refill" });
      await sleep(1500);
      b.rec.balancesAfterRetry = await balancesOf(b);
      console.log(`[faucet retry2 b${i}] usdc=${b.rec.balancesAfterRetry.usdc}`);
      save();
    }
  }

  // 2) create 3rd market from the best-funded non-creator burner
  const featured = [...evidence.before.featured].sort((a, b) => (b.liquidityUsdc || 0) - (a.liquidityUsdc || 0));
  const bals = [];
  for (const b of burners) bals.push(await balancesOf(b));
  console.log("balances:", bals.map((x, i) => `b${i}=${x.usdc.toFixed(2)}m/${x.sol.toFixed(4)}s`).join(" "));
  const creatorIdx = bals.map((x, i) => ({ i, ...x })).filter((x) => x.usdc >= 70 && x.sol >= 0.02 && ![0, 1].includes(x.i)).sort((a, b) => b.usdc - a.usdc)[0];
  if (creatorIdx) {
    const b = burners[creatorIdx.i];
    try {
      const client = clientFor(b.kp);
      const t0 = Date.now();
      const created = await client.send.createMarket({ name: "Will ETH close above $4,000 before Dec 31?", durationSecs: 22 * 86400, initialPriceBps: 5000, depositUsdc: 60 });
      await sleep(1500);
      const m = await rpcRetry(() => client.fetchMarket(new PublicKey(created.marketPda)), "fetchNew3");
      const rec = { name: "Will ETH close above $4,000 before Dec 31?", pda: created.marketPda, marketId: created.marketId ?? null, creatorBurner: b.rec.pubkey, createSig: created.signature, depositUsdc: 60, seedBps: 5000, endTs: m.endTs.toNumber(), endAtWita: wita(m.endTs.toNumber() * 1000), priceAfterCreate: marketState(m).price, at: wita(t0), phase: 2 };
      evidence.marketsCreated.push(rec);
      console.log(`[create3] pda=${rec.pda} end=${rec.endAtWita} sig=${rec.createSig} creator=b${creatorIdx.i}`);
    } catch (e) {
      evidence.failures.push({ step: "createMarket ETH $4,000 (phase2)", burner: b.rec.pubkey, error: String(e.message || e).slice(0, 500), at: wita(), phase: 2 });
      console.log(`[create3 FAIL] ${String(e.message || e).slice(0, 200)}`);
    }
    save();
  } else {
    evidence.failures.push({ step: "createMarket ETH $4,000 (phase2)", error: "no burner with >=70 mUSDC and >=0.02 SOL available", at: wita(), phase: 2 });
  }

  // 3) adaptive trades
  async function doSwap(burner, marketPda, marketName, dir, amountRaw, kind) {
    const client = clientFor(burner.kp);
    const market = new PublicKey(marketPda);
    const owner = burner.kp.publicKey;
    const yesMint = client.yesMint(market), noMint = client.noMint(market);
    const pre = { yes: await rpcRetry(() => ataBal(conn, owner, yesMint), "preYes"), no: await rpcRetry(() => ataBal(conn, owner, noMint), "preNo"), usdc: await rpcRetry(() => ataBal(conn, owner, USDC_MINT), "preUsdc") };
    const m = await rpcRetry(() => client.fetchMarket(market), "fetchMarket");
    const q = quoteSwap(m, dir, amountRaw);
    if (q.out <= 0) throw new Error(`quote out=0 for ${dir} ${amountRaw}`);
    const t0 = Date.now();
    const sig = await client.send.swap(market, dir, amountRaw, q.minOut);
    await sleep(1200);
    const post = { yes: await rpcRetry(() => ataBal(conn, owner, yesMint), "postYes"), no: await rpcRetry(() => ataBal(conn, owner, noMint), "postNo"), usdc: await rpcRetry(() => ataBal(conn, owner, USDC_MINT), "postUsdc") };
    const m2 = await rpcRetry(() => client.fetchMarket(market), "fetchMarket2");
    const trade = {
      burner: burner.rec.pubkey, burnerIndex: burner.rec.index, market: marketPda, marketName, direction: dir, kind, phase: 2,
      amountInRaw: amountRaw, amountIn: amountRaw / RAW, quotedOut: q.out / RAW, quotedFeeUsdc: q.fee / RAW,
      priceBefore: q.priceBefore, priceAfter: marketState(m2).price, signature: sig, at: wita(t0), blockTimeApprox: new Date(t0).toISOString(),
      sharesDelta: { yes: (post.yes - pre.yes) / RAW, no: (post.no - pre.no) / RAW, usdc: (post.usdc - pre.usdc) / RAW },
      positionAfter: { yes: post.yes / RAW, no: post.no / RAW, usdcBalance: post.usdc / RAW },
    };
    evidence.trades.push(trade);
    console.log(`  [trade p2] b${burner.rec.index} ${dir} ${trade.amountIn.toFixed(2)} -> out~${trade.quotedOut.toFixed(4)} dUsdc=${trade.sharesDelta.usdc.toFixed(4)} sig=${sig}`);
    save();
    return trade;
  }

  const newMarkets = evidence.marketsCreated;
  for (let i = 0; i < burners.length; i++) {
    const b = burners[i];
    let bal = await balancesOf(b);
    console.log(`\n=== phase2 trades b${i} usdc=${bal.usdc.toFixed(2)} sol=${bal.sol.toFixed(4)} ===`);
    if (bal.usdc < 15 || bal.sol < 0.008) { console.log("  skip: insufficient funds"); continue; }
    const spend = (frac, cap) => Math.max(5, Math.min(cap, Math.floor(bal.usdc * frac)));
    const steps = [
      { m: featured[(i + 2) % featured.length], dir: i % 2 ? "usdcToNo" : "usdcToYes", amt: spend(0.30, 45) },
      { m: newMarkets.length ? { pda: newMarkets[(i + 1) % newMarkets.length].pda, name: newMarkets[(i + 1) % newMarkets.length].name } : featured[(i + 4) % featured.length], dir: i % 2 ? "usdcToYes" : "usdcToNo", amt: spend(0.25, 40) },
      { m: featured[(i + 6) % featured.length], dir: i % 3 ? "usdcToYes" : "usdcToNo", amt: spend(0.20, 35) },
    ];
    let first = null;
    for (const s of steps) {
      bal = await balancesOf(b);
      const amt = Math.min(s.amt, Math.floor(bal.usdc - 2));
      if (amt < 5) { console.log("  skip step: balance too low"); continue; }
      try {
        const t = await doSwap(b, s.m.pda, s.m.name, s.dir, Math.round(amt * RAW), "buy");
        if (!first) first = t;
      } catch (e) {
        evidence.failures.push({ step: `swap p2 b${i} ${s.dir} ${s.m.name}`, burner: b.rec.pubkey, error: String(e.message || e).slice(0, 500), at: wita(), phase: 2 });
        console.log(`  [FAIL] ${String(e.message || e).slice(0, 180)}`);
        save();
      }
      await sleep(700);
    }
    // sell 50% of first phase-2 position side
    if (first) {
      const side = first.direction === "usdcToYes" ? "yes" : "no";
      const held = side === "yes" ? first.positionAfter.yes : first.positionAfter.no;
      if (held > 2) {
        try {
          await doSwap(b, first.market, first.marketName, side === "yes" ? "yesToUsdc" : "noToUsdc", Math.floor(held * 0.5 * RAW), "sell");
        } catch (e) {
          evidence.failures.push({ step: `sell p2 b${i} ${first.marketName}`, burner: b.rec.pubkey, error: String(e.message || e).slice(0, 500), at: wita(), phase: 2 });
          console.log(`  [sell FAIL] ${String(e.message || e).slice(0, 180)}`);
          save();
        }
      }
    }
    b.rec.balancesFinal = await balancesOf(b);
    save();
  }

  // 4) portfolios + after snapshot + details (recheck after quiet period)
  for (const b of burners) {
    try {
      const r = await apiJson(`/api/portfolio?owner=${b.rec.pubkey}`);
      b.rec.portfolioAfter = { httpStatus: r.status, positions: (r.body.positions || []).map((p) => ({ market: p.market.pda, name: p.market.name, yes: p.yes, no: p.no, valueUsdc: p.valueUsdc })), balances: r.body.balances || null };
      console.log(`[portfolio b${b.rec.index}] positions=${b.rec.portfolioAfter.positions.length}`);
    } catch (e) {
      evidence.failures.push({ step: `portfolio p2 b${b.rec.index}`, burner: b.rec.pubkey, error: String(e.message || e), at: wita(), phase: 2 });
    }
    save();
    await sleep(500);
  }
  await sleep(5000);
  evidence.after = await snapshot("after-phase2");
  const touched = [...new Set(evidence.trades.map((t) => t.market))];
  evidence.after.touchedMarketDetails = [];
  for (const pda of touched) {
    try {
      const r = await apiJson(`/api/market/${pda}`);
      const d = r.body;
      const ours = Array.isArray(d.trades) ? d.trades.filter((t) => evidence.trades.some((x) => x.signature === t.signature)).length : null;
      evidence.after.touchedMarketDetails.push({ pda, name: d.name || null, httpStatus: r.status, price: d.price ?? null, liquidityUsdc: d.liquidityUsdc ?? null, shares: d.shares ?? null, tradesListedByApi: Array.isArray(d.trades) ? d.trades.length : null, ourTradesInApiList: ours, ourTradesTotalOnMarket: evidence.trades.filter((t) => t.market === pda).length });
      console.log(`[detail] ${d.name || pda} listed=${evidence.after.touchedMarketDetails.at(-1).tradesListedByApi} oursInList=${ours} oursTotal=${evidence.after.touchedMarketDetails.at(-1).ourTradesTotalOnMarket}`);
    } catch (e) {
      evidence.failures.push({ step: `market detail p2 ${pda}`, error: String(e.message || e), at: wita(), phase: 2 });
    }
    await sleep(800);
  }
  save();

  // 5) verify phase-2 tx sample
  const p2sigs = evidence.trades.filter((t) => t.phase === 2).map((t) => t.signature);
  const sample = [...new Set([0, Math.floor(p2sigs.length / 2), p2sigs.length - 1])].filter((x) => x >= 0 && x < p2sigs.length);
  for (const idx of sample) {
    const sig = p2sigs[idx];
    try {
      const tx = await rpcRetry(() => conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }), "getTx");
      evidence.txVerification.push({ signature: sig, phase: 2, found: !!tx, slot: tx ? tx.slot : null, blockTime: tx && tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null, err: tx && tx.meta ? tx.meta.err : null, feeLamports: tx && tx.meta ? tx.meta.fee : null, confirmation: tx ? (tx.meta && tx.meta.err ? "failed" : "confirmed-or-finalized") : "not-found" });
      console.log(`[verify p2] ${sig} slot=${tx ? tx.slot : "-"} err=${tx && tx.meta ? JSON.stringify(tx.meta.err) : "-"}`);
    } catch (e) {
      evidence.txVerification.push({ signature: sig, phase: 2, found: false, error: String(e.message || e) });
    }
    await sleep(500);
  }
  const c3 = evidence.marketsCreated.find((m) => m.phase === 2);
  if (c3) {
    try {
      const tx = await rpcRetry(() => conn.getTransaction(c3.createSig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }), "getTxC3");
      evidence.txVerification.push({ kind: "createMarket", phase: 2, signature: c3.createSig, found: !!tx, slot: tx ? tx.slot : null, err: tx && tx.meta ? tx.meta.err : null, feeLamports: tx && tx.meta ? tx.meta.fee : null });
      console.log(`[verify create3] found=${!!tx} slot=${tx ? tx.slot : "-"}`);
    } catch (e) {
      evidence.txVerification.push({ kind: "createMarket", phase: 2, signature: c3.createSig, found: false, error: String(e.message || e) });
    }
  }

  const buys = evidence.trades.filter((t) => t.kind === "buy");
  const sells = evidence.trades.filter((t) => t.kind === "sell");
  evidence.aggregates = {
    burnerWalletsCreated: evidence.burners.length,
    burnersFundedWithAtLeast100Musdc: evidence.burners.filter((b) => (b.balancesOnChain && b.balancesOnChain.usdc >= 100) || (b.balancesAfterRetry && b.balancesAfterRetry.usdc >= 100)).length,
    burnersThatTraded: new Set(evidence.trades.map((t) => t.burner)).size,
    tradesExecuted: evidence.trades.length,
    buys: buys.length,
    sells: sells.length,
    buyVolumeMusdc: buys.reduce((s, t) => s + t.amountIn, 0),
    sellProceedsMusdcMeasured: sells.reduce((s, t) => s + t.sharesDelta.usdc, 0),
    totalVolumeMusdc: buys.reduce((s, t) => s + t.amountIn, 0) + sells.reduce((s, t) => s + Math.abs(t.sharesDelta.usdc), 0),
    quotedFeesMusdcTotal: evidence.trades.reduce((s, t) => s + t.quotedFeeUsdc, 0),
    marketsTouched: touched.length,
    marketsCreated: evidence.marketsCreated.length,
    creatorDepositsMusdc: evidence.marketsCreated.reduce((s, m) => s + m.depositUsdc, 0),
    failures: evidence.failures.length,
  };
  evidence.phase2.finishedAt = wita();
  evidence.finishedAt = wita();
  save();
  console.log("\nAGGREGATES", JSON.stringify(evidence.aggregates, null, 2));
  console.log("PHASE2 DONE");
})().catch((e) => {
  console.error("PHASE2 FATAL:", e && e.message ? e.message : e);
  evidence.failures.push({ step: "phase2 fatal", error: String(e && e.message ? e.message : e), at: wita(), phase: 2 });
  save();
  process.exit(1);
});
