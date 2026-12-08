// PredArena honest traction build — 8 Dec 2026.
// Test trades executed by project burners on devnet through the live app:
// burners are funded via the production /api/faucet endpoint, trades use the
// same PmAmmClient.send.swap path as the browser TradeBox, market creation
// uses send.createMarket exactly like the /create page. Every figure in the
// evidence file comes from an on-chain or production-API read performed here.
// Run: NODE_PATH=$PWD/app/node_modules node scripts/traction-2026-12-08.cjs
const fs = require("fs");
const path = require("path");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const { capitalPhi, phi, i80f48ToNumber } = require("@pm-amm/sdk/math");
const { getAssociatedTokenAddressSync, getAccount } = require("@solana/spl-token");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const API = "https://predarena.vercel.app";
const RPC = "https://api.devnet.solana.com";
const RAW = 1e6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EV_DIR = path.join(__dirname, "..", "evidence");
const EV_PATH = path.join(EV_DIR, "traction-2026-12-08.json");
const KEYS_PATH = path.join(EV_DIR, "burner-keys-2026-12-08.json");

function wita(ts = Date.now()) {
  const d = new Date(ts + 8 * 3600 * 1000);
  return d.toISOString().replace("T", " ").slice(0, 19) + " WITA";
}

// ---- quote math ported from app/src/lib/pm-amm-helpers.ts (official helpers) ----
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
        const sig = await connection.sendRawTransaction(signed.serialize(), {
          skipPreflight: false, preflightCommitment: "confirmed",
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
      const msg = String(e && e.message ? e.message : e);
      if (/429|rate|timeout|ETIMEDOUT|fetch failed|ECONNRESET/i.test(msg)) { await sleep(2500 * (i + 1)); continue; }
      throw e;
    }
  }
  throw new Error(`${label}: ${last && last.message ? last.message : last}`);
}

async function ataBal(conn, owner, mint) {
  try {
    const acc = await getAccount(conn, getAssociatedTokenAddressSync(mint, owner));
    return Number(acc.amount);
  } catch { return 0; }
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
  const featured = (feat.body.featured || []).map((m) => ({
    pda: m.pda, name: m.name, price: m.price, liquidityUsdc: m.liquidityUsdc,
    shares: m.shares, endTs: m.endTs, status: m.status,
  }));
  const snap = {
    label, at: wita(t0), httpStatus: { featured: feat.status, full: full.status },
    stats: full.body.stats || null,
    featuredCount: featured.length,
    featured,
    totalLiveListed: (full.body.markets || []).length,
    topByLiquidity: (full.body.markets || []).slice(0, 12).map((m) => ({
      pda: m.pda, name: m.name, price: m.price, liquidityUsdc: m.liquidityUsdc, shares: m.shares, featured: m.featured,
    })),
  };
  console.log(`[snapshot ${label}] featured=${snap.featuredCount} stats=${JSON.stringify(snap.stats)}`);
  return snap;
}

const evidence = {
  statement: "Test trades executed by project burners on devnet through the live app (https://predarena.vercel.app). These are NOT organic users; all activity below is the project's own test burners exercising the app's real faucet, swap and market-creation flows on Solana devnet.",
  startedAt: wita(),
  programId: PROGRAM_ID.toBase58(),
  usdcMint: USDC_MINT.toBase58(),
  rpc: RPC,
  api: API,
  before: null,
  burners: [],
  marketsCreated: [],
  trades: [],
  failures: [],
  after: null,
  txVerification: [],
  aggregates: null,
  finishedAt: null,
};
function save() {
  fs.mkdirSync(EV_DIR, { recursive: true });
  fs.writeFileSync(EV_PATH, JSON.stringify(evidence, null, 2));
}

const NEW_MARKETS = [
  { name: "Will SOL trade above $150 before Dec 31?", days: 22, seedBps: 4500, deposit: 120 },
  { name: "Will BTC close above $140,000 in December?", days: 22, seedBps: 4000, deposit: 100 },
  { name: "Will ETH close above $4,000 before Dec 31?", days: 22, seedBps: 5000, deposit: 100 },
];
const SIZES = {
  t1: [25, 40, 15, 60, 35, 50, 20, 45],
  t2: [30, 12, 55, 22, 70, 18, 42, 28],
  t3: [20, 35, 50, 15, 40, 25, 60, 30],
  t4: [8, 65, 25, 45, 12, 55, 35, 75],
};

(async () => {
  const conn = new Connection(RPC, "confirmed");
  evidence.before = await snapshot("before");
  save();

  const featured = [...evidence.before.featured].sort((a, b) => (b.liquidityUsdc || 0) - (a.liquidityUsdc || 0));
  if (featured.length < 6) throw new Error(`only ${featured.length} featured markets live`);
  console.log("featured by liquidity:", featured.map((f) => `${f.name} liq=${f.liquidityUsdc}`).join(" | "));

  // --- create 8 burners, fund via production faucet ---
  const burners = [];
  for (let i = 0; i < 8; i++) {
    const kp = Keypair.generate();
    const addr = kp.publicKey.toBase58();
    const rec = { index: i, pubkey: addr, createdAt: wita(), faucet: null, balancesOnChain: null, portfolioAfter: null };
    console.log(`\n[burner ${i}] ${addr}`);
    try {
      const t0 = Date.now();
      const r = await apiJson("/api/faucet", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: addr }),
      });
      rec.faucet = {
        httpStatus: r.status, at: wita(t0),
        faucetStatus: r.body.faucet ? r.body.faucet.status : null,
        faucetBody: r.body.faucet ? r.body.faucet.body : null,
        dripSig: r.body.dripSig || null, dripError: r.body.dripError || null,
        usdcDripSig: r.body.usdcDripSig || null, usdcDripError: r.body.usdcDripError || null,
        balancesReported: r.body.balances || null,
      };
      console.log(`  faucet http=${r.status} faucetStatus=${rec.faucet.faucetStatus} drip=${rec.faucet.dripSig} usdcDrip=${rec.faucet.usdcDripSig} bal=${JSON.stringify(rec.faucet.balancesReported)}`);
    } catch (e) {
      rec.faucet = { error: String(e.message || e) };
      evidence.failures.push({ step: `faucet burner ${i}`, burner: addr, error: String(e.message || e), at: wita() });
    }
    await sleep(1500);
    const sol = await rpcRetry(() => conn.getBalance(kp.publicKey, "confirmed"), "getBalance");
    const usdc = await rpcRetry(() => ataBal(conn, kp.publicKey, USDC_MINT), "usdcBal");
    rec.balancesOnChain = { sol: sol / 1e9, usdc: usdc / RAW, at: wita() };
    console.log(`  on-chain: ${rec.balancesOnChain.sol} SOL, ${rec.balancesOnChain.usdc} mUSDC`);
    if (usdc < 100 * RAW) evidence.failures.push({ step: `faucet burner ${i} underfunded`, burner: addr, error: `mUSDC balance ${usdc / RAW}`, at: wita() });
    burners.push({ kp, rec });
    evidence.burners.push(rec);
    save();
    await sleep(800);
  }

  // persist burner keys privately (needed later to resolve created markets)
  fs.writeFileSync(KEYS_PATH, JSON.stringify(burners.map((b) => ({ pubkey: b.rec.pubkey, secret: Array.from(b.kp.secretKey) })), null, 2), { mode: 0o600 });
  fs.chmodSync(KEYS_PATH, 0o600);
  console.log("burner keys saved (private):", KEYS_PATH);

  function clientFor(kp) {
    const provider = new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" });
    installHttpConfirm(provider, conn);
    return PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  }

  async function doSwap(burner, marketPda, marketName, dir, amountRaw, kind) {
    const client = clientFor(burner.kp);
    const market = new PublicKey(marketPda);
    const owner = burner.kp.publicKey;
    const yesMint = client.yesMint(market), noMint = client.noMint(market);
    const pre = {
      yes: await rpcRetry(() => ataBal(conn, owner, yesMint), "preYes"),
      no: await rpcRetry(() => ataBal(conn, owner, noMint), "preNo"),
      usdc: await rpcRetry(() => ataBal(conn, owner, USDC_MINT), "preUsdc"),
    };
    const m = await rpcRetry(() => client.fetchMarket(market), "fetchMarket");
    const q = quoteSwap(m, dir, amountRaw);
    if (q.out <= 0) throw new Error(`quote out=0 for ${dir} ${amountRaw}`);
    const t0 = Date.now();
    const sig = await client.send.swap(market, dir, amountRaw, q.minOut);
    await sleep(1200);
    const post = {
      yes: await rpcRetry(() => ataBal(conn, owner, yesMint), "postYes"),
      no: await rpcRetry(() => ataBal(conn, owner, noMint), "postNo"),
      usdc: await rpcRetry(() => ataBal(conn, owner, USDC_MINT), "postUsdc"),
    };
    const m2 = await rpcRetry(() => client.fetchMarket(market), "fetchMarket2");
    const trade = {
      burner: burner.rec.pubkey, burnerIndex: burner.rec.index,
      market: marketPda, marketName, direction: dir, kind,
      amountInRaw: amountRaw,
      amountIn: amountRaw / RAW,
      quotedOut: q.out / RAW, quotedFeeUsdc: q.fee / RAW,
      priceBefore: q.priceBefore, priceAfter: marketState(m2).price,
      signature: sig, at: wita(t0), blockTimeApprox: new Date(t0).toISOString(),
      sharesDelta: { yes: (post.yes - pre.yes) / RAW, no: (post.no - pre.no) / RAW, usdc: (post.usdc - pre.usdc) / RAW },
      positionAfter: { yes: post.yes / RAW, no: post.no / RAW, usdcBalance: post.usdc / RAW },
    };
    evidence.trades.push(trade);
    console.log(`  [trade] b${burner.rec.index} ${dir} ${trade.amountIn} -> out~${trade.quotedOut.toFixed(4)} dYes=${trade.sharesDelta.yes.toFixed(4)} dNo=${trade.sharesDelta.no.toFixed(4)} dUsdc=${trade.sharesDelta.usdc.toFixed(4)} sig=${sig}`);
    save();
    return trade;
  }

  // --- market creation by burners 0..2 (app /create flow: send.createMarket) ---
  const newMarkets = [];
  for (let i = 0; i < NEW_MARKETS.length; i++) {
    const spec = NEW_MARKETS[i];
    const burner = burners[i];
    try {
      const client = clientFor(burner.kp);
      const t0 = Date.now();
      const created = await client.send.createMarket({
        name: spec.name, durationSecs: spec.days * 86400,
        initialPriceBps: spec.seedBps, depositUsdc: spec.deposit,
      });
      await sleep(1500);
      const m = await rpcRetry(() => client.fetchMarket(new PublicKey(created.marketPda)), "fetchNew");
      const rec = {
        name: spec.name, pda: created.marketPda, marketId: created.marketId ?? null,
        creatorBurner: burner.rec.pubkey, createSig: created.signature,
        depositUsdc: spec.deposit, seedBps: spec.seedBps,
        endTs: m.endTs.toNumber(), endAtWita: wita(m.endTs.toNumber() * 1000),
        priceAfterCreate: marketState(m).price, at: wita(t0),
      };
      newMarkets.push(rec);
      evidence.marketsCreated.push(rec);
      console.log(`[create] "${spec.name}" pda=${rec.pda} end=${rec.endAtWita} sig=${rec.createSig}`);
    } catch (e) {
      evidence.failures.push({ step: `createMarket ${spec.name}`, burner: burner.rec.pubkey, error: String(e.message || e).slice(0, 500), at: wita() });
      console.log(`[create FAIL] ${spec.name}: ${e.message || e}`);
    }
    save();
    await sleep(800);
  }
  if (newMarkets.length === 0) console.log("WARNING: no new markets created; trades continue on featured only");

  // --- trades ---
  for (let i = 0; i < burners.length; i++) {
    const burner = burners[i];
    console.log(`\n=== trades burner ${i} ${burner.rec.pubkey} ===`);
    const plan = [
      { m: featured[i % featured.length], dir: "usdcToYes", amt: SIZES.t1[i], kind: "buy" },
      { m: featured[(i + 3) % featured.length], dir: "usdcToNo", amt: SIZES.t2[i], kind: "buy" },
    ];
    if (newMarkets.length) {
      const nm = newMarkets[i % newMarkets.length];
      plan.push({ m: { pda: nm.pda, name: nm.name }, dir: i % 2 === 0 ? "usdcToYes" : "usdcToNo", amt: SIZES.t3[i], kind: "buy" });
    }
    plan.push({ m: featured[(i + 5) % featured.length], dir: i % 2 === 0 ? "usdcToNo" : "usdcToYes", amt: SIZES.t4[i], kind: "buy" });

    let firstBuy = null;
    for (const step of plan) {
      try {
        const t = await doSwap(burner, step.m.pda, step.m.name, step.dir, Math.round(step.amt * RAW), step.kind);
        if (!firstBuy) firstBuy = t;
      } catch (e) {
        evidence.failures.push({ step: `swap b${i} ${step.dir} ${step.m.name}`, burner: burner.rec.pubkey, error: String(e.message || e).slice(0, 500), at: wita() });
        console.log(`  [trade FAIL] ${step.dir} ${step.m.name}: ${String(e.message || e).slice(0, 200)}`);
        save();
      }
      await sleep(700);
    }
    // sells: even burners sell 40% of their first YES position back to USDC
    if (i % 2 === 0 && firstBuy && firstBuy.positionAfter.yes > 1) {
      const sellRaw = Math.floor(firstBuy.positionAfter.yes * 0.4 * RAW);
      try {
        await doSwap(burner, firstBuy.market, firstBuy.marketName, "yesToUsdc", sellRaw, "sell");
      } catch (e) {
        evidence.failures.push({ step: `sell b${i} ${firstBuy.marketName}`, burner: burner.rec.pubkey, error: String(e.message || e).slice(0, 500), at: wita() });
        console.log(`  [sell FAIL] ${String(e.message || e).slice(0, 200)}`);
        save();
      }
      await sleep(700);
    }
  }

  // --- portfolios via production API ---
  for (const burner of burners) {
    try {
      const r = await apiJson(`/api/portfolio?owner=${burner.rec.pubkey}`);
      burner.rec.portfolioAfter = {
        httpStatus: r.status,
        positions: (r.body.positions || []).map((p) => ({ market: p.market.pda, name: p.market.name, yes: p.yes, no: p.no, valueUsdc: p.valueUsdc })),
        balances: r.body.balances || null,
      };
      console.log(`[portfolio b${burner.rec.index}] positions=${burner.rec.portfolioAfter.positions.length}`);
    } catch (e) {
      evidence.failures.push({ step: `portfolio b${burner.rec.index}`, burner: burner.rec.pubkey, error: String(e.message || e), at: wita() });
    }
    save();
    await sleep(500);
  }

  // --- after snapshot + per-market trade counts from production detail API ---
  evidence.after = await snapshot("after");
  const touched = [...new Set(evidence.trades.map((t) => t.market))];
  evidence.after.touchedMarketDetails = [];
  for (const pda of touched) {
    try {
      const r = await apiJson(`/api/market/${pda}`);
      const d = r.body;
      evidence.after.touchedMarketDetails.push({
        pda, name: d.name || null, httpStatus: r.status, price: d.price ?? null,
        liquidityUsdc: d.liquidityUsdc ?? null, shares: d.shares ?? null,
        tradesListedByApi: Array.isArray(d.trades) ? d.trades.length : null,
        ourTradesInApiList: Array.isArray(d.trades)
          ? d.trades.filter((t) => evidence.trades.some((x) => x.signature === t.signature)).length : null,
      });
      console.log(`[detail] ${pda} tradesListed=${evidence.after.touchedMarketDetails.at(-1).tradesListedByApi} ours=${evidence.after.touchedMarketDetails.at(-1).ourTradesInApiList}`);
    } catch (e) {
      evidence.failures.push({ step: `market detail ${pda}`, error: String(e.message || e), at: wita() });
    }
    await sleep(600);
  }
  save();

  // --- verify sample of tx signatures via devnet RPC getTransaction ---
  const sigs = evidence.trades.map((t) => t.signature);
  const sampleIdx = [...new Set([0, 1, Math.floor(sigs.length / 3), Math.floor(sigs.length / 2), Math.floor((2 * sigs.length) / 3), sigs.length - 2, sigs.length - 1])].filter((x) => x >= 0 && x < sigs.length);
  for (const idx of sampleIdx) {
    const sig = sigs[idx];
    try {
      const tx = await rpcRetry(() => conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }), "getTx");
      evidence.txVerification.push({
        signature: sig, found: !!tx,
        slot: tx ? tx.slot : null,
        blockTime: tx && tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
        err: tx && tx.meta ? tx.meta.err : null,
        feeLamports: tx && tx.meta ? tx.meta.fee : null,
        confirmation: tx ? (tx.meta && tx.meta.err ? "failed" : "confirmed-or-finalized") : "not-found",
      });
      console.log(`[verify] ${sig} slot=${tx ? tx.slot : "-"} err=${tx && tx.meta ? JSON.stringify(tx.meta.err) : "-"}`);
    } catch (e) {
      evidence.txVerification.push({ signature: sig, found: false, error: String(e.message || e) });
    }
    await sleep(500);
  }
  // also verify one faucet drip + one create sig if present
  const extra = [];
  const b0 = evidence.burners[0];
  if (b0 && b0.faucet) {
    if (b0.faucet.dripSig) extra.push({ kind: "gasDrip", signature: b0.faucet.dripSig });
    if (b0.faucet.faucetBody && b0.faucet.faucetBody.signature) extra.push({ kind: "faucet", signature: b0.faucet.faucetBody.signature });
  }
  if (evidence.marketsCreated[0]) extra.push({ kind: "createMarket", signature: evidence.marketsCreated[0].createSig });
  for (const e of extra) {
    try {
      const tx = await rpcRetry(() => conn.getTransaction(e.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }), "getTxExtra");
      evidence.txVerification.push({ ...e, found: !!tx, slot: tx ? tx.slot : null, err: tx && tx.meta ? tx.meta.err : null, feeLamports: tx && tx.meta ? tx.meta.fee : null });
      console.log(`[verify ${e.kind}] ${e.signature} found=${!!tx}`);
    } catch (err) {
      evidence.txVerification.push({ ...e, found: false, error: String(err.message || err) });
    }
  }

  // --- aggregates (computed only from recorded on-chain/API reads) ---
  const buys = evidence.trades.filter((t) => t.kind === "buy");
  const sells = evidence.trades.filter((t) => t.kind === "sell");
  evidence.aggregates = {
    burnerWalletsCreated: evidence.burners.length,
    burnersFundedWithAtLeast100Musdc: evidence.burners.filter((b) => b.balancesOnChain && b.balancesOnChain.usdc >= 100).length,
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
  evidence.finishedAt = wita();
  save();
  console.log("\nAGGREGATES", JSON.stringify(evidence.aggregates, null, 2));
  console.log("TRACTION DONE");
})().catch((e) => {
  console.error("TRACTION FATAL:", e && e.message ? e.message : e);
  evidence.failures.push({ step: "fatal", error: String(e && e.message ? e.message : e), at: wita() });
  evidence.finishedAt = wita();
  save();
  process.exit(1);
});
