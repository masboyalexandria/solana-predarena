// Server-side data layer: batched, cached devnet reads for the API routes.
// The public devnet RPC rate-limits hard, so every read here is cached and
// de-duplicated; the browser never talks to the RPC for market data.
import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient, decodeName, type MarketAccount } from "@pm-amm/sdk";

import {
  BUILDER_PUBKEY,
  MARKET_DATA_SIZE,
  PROGRAM_ID,
  RAW,
  RPC_URL,
  USDC_MINT,
} from "./constants";
import { marketState } from "./pm-amm-helpers";
import type { BalancesDTO, MarketDTO, MarketDetailDTO, PositionDTO, TradePoint } from "./types";

let connection: Connection | null = null;
let readClient: PmAmmClient | null = null;

export function getConnection(): Connection {
  if (!connection) connection = new Connection(RPC_URL, "confirmed");
  return connection;
}

export function getReadClient(): PmAmmClient {
  if (!readClient) readClient = PmAmmClient.readOnly(getConnection(), PROGRAM_ID, USDC_MINT);
  return readClient;
}

// ---- tiny TTL cache with in-flight de-duplication ----
const cache = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const pending = inflight.get(key);
  if (pending) {
    // Stale-while-revalidate: a refresh is already running; serve the
    // stale value instead of making this request wait for the RPC.
    if (hit) return hit.value as T;
    return pending as Promise<T>;
  }
  const p = load()
    .then((v) => {
      cache.set(key, { at: Date.now(), value: v });
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  if (hit) {
    // Serve stale now, refresh in the background (kept alive past the
    // response via after() when a request context exists).
    p.catch(() => {});
    try {
      const { after } = await import("next/server");
      after(async () => {
        await p.catch(() => {});
      });
    } catch {
      /* no request context (scripts/tests) — the promise still runs */
    }
    return hit.value as T;
  }
  return p;
}

const DEFAULT_PUBKEY = "11111111111111111111111111111111";

function toDTO(
  pda: PublicKey,
  m: MarketAccount,
  liquidityUsdc: number | null,
  shares: number,
  groupName: string | null = null,
): MarketDTO {
  const s = marketState(m);
  const status = s.resolved ? "resolved" : s.expired ? "expired" : "live";
  return {
    pda: pda.toBase58(),
    name: decodeName(m.name) || "(untitled market)",
    authority: m.authority.toBase58(),
    featured: m.authority.equals(BUILDER_PUBKEY),
    price: s.price,
    startTs: m.startTs.toNumber(),
    endTs: m.endTs.toNumber(),
    secondsLeft: s.secondsLeft,
    status,
    winner: s.winner,
    liquidityUsdc,
    shares,
    seedBps: m.initialPriceBps,
    isGroupLeg: m.group.toBase58() !== DEFAULT_PUBKEY,
    groupName,
    yesMint: m.yesMint.toBase58(),
    noMint: m.noMint.toBase58(),
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retry an RPC read on 429/transient errors with backoff. */
async function rpcRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (!/429|rate|timeout|fetch failed|ECONN|socket/i.test(msg) || i === attempts - 1) throw e;
      await sleep(600 * 2 ** i);
    }
  }
  throw lastErr;
}

/**
 * Run chunked RPC reads with bounded concurrency. The public devnet RPC
 * 429s hard under bursts (Vercel egress IPs are shared), so chunks are
 * paced and a failed chunk degrades to "unknown" instead of failing the
 * whole index build.
 */
async function mapChunks<T>(
  items: T[],
  size: number,
  fn: (chunk: T[], offset: number) => Promise<void>,
): Promise<void> {
  const chunks: { chunk: T[]; offset: number }[] = [];
  for (let i = 0; i < items.length; i += size) chunks.push({ chunk: items.slice(i, i + size), offset: i });
  let next = 0;
  const workers = Array.from({ length: Math.min(3, chunks.length) }, async () => {
    while (next < chunks.length) {
      const { chunk, offset } = chunks[next++];
      try {
        await rpcRetry(() => fn(chunk, offset));
      } catch {
        /* degrade: those markets keep null/0 metrics this cycle */
      }
    }
  });
  await Promise.all(workers);
}

/** Vault USDC balances for many markets in batched RPC calls. */
async function vaultBalances(pdas: PublicKey[]): Promise<Map<string, number>> {
  const conn = getConnection();
  const client = getReadClient();
  const out = new Map<string, number>();
  const vaults = pdas.map((p) => client.marketVault(p));
  await mapChunks(vaults, 100, async (chunk, offset) => {
    const infos = await conn.getMultipleAccountsInfo(chunk, "confirmed");
    infos.forEach((info, j) => {
      if (info && info.data.length >= 72) {
        const amount = info.data.readBigUInt64LE(64);
        out.set(pdas[offset + j].toBase58(), Number(amount) / RAW);
      }
    });
  });
  return out;
}

/** YES+NO mint supplies (shares outstanding) for many markets, batched. */
async function shareSupplies(
  markets: { publicKey: PublicKey; account: MarketAccount }[],
): Promise<Map<string, number>> {
  const conn = getConnection();
  const out = new Map<string, number>();
  const mints: PublicKey[] = [];
  for (const m of markets) mints.push(m.account.yesMint, m.account.noMint);
  const supplies = new Map<string, number>();
  await mapChunks(mints, 100, async (chunk) => {
    const infos = await conn.getMultipleAccountsInfo(chunk, "confirmed");
    infos.forEach((info, j) => {
      if (info && info.data.length >= 44) {
        supplies.set(chunk[j].toBase58(), Number(info.data.readBigUInt64LE(36)) / RAW);
      }
    });
  });
  for (const m of markets) {
    const yes = supplies.get(m.account.yesMint.toBase58()) ?? 0;
    const no = supplies.get(m.account.noMint.toBase58()) ?? 0;
    out.set(m.publicKey.toBase58(), yes + no);
  }
  return out;
}

interface MarketIndex {
  dtos: MarketDTO[];
  byPda: Map<string, MarketDTO>;
  byMint: Map<string, { dto: MarketDTO; side: "yes" | "no" }>;
  accounts: Map<string, MarketAccount>;
}

async function loadMarketIndex(): Promise<MarketIndex> {
  const client = getReadClient();
  const all = await rpcRetry(() => client.fetchAllMarkets(MARKET_DATA_SIZE), 5);
  const musdc = all.filter((m) => m.account.collateralMint.equals(USDC_MINT));
  // Liquidity + share supplies only for LIVE markets (the tradable set and
  // the Featured rail). Fetching them for ~2,000 historical markets made
  // the cold index build exceed the serverless time budget; detail pages
  // fill liquidity in on demand for non-live markets.
  const live = musdc.filter((m) => {
    const s = marketState(m.account);
    return !s.resolved && !s.expired;
  });
  const groupPdas = [
    ...new Map(
      musdc
        .filter((m) => m.account.group.toBase58() !== DEFAULT_PUBKEY)
        .map((m) => [m.account.group.toBase58(), m.account.group]),
    ).values(),
  ];
  // Sequential on purpose: the public devnet RPC 429s hard under
  // parallel bursts from shared serverless egress IPs, and retry storms
  // make cold builds slower, not faster (verified in production).
  const liq = await vaultBalances(live.map((m) => m.publicKey));
  const shareMap = await shareSupplies(live);
  const groupNames = new Map<string, string>();
  if (groupPdas.length > 0) {
    try {
      const groups = await rpcRetry(() =>
        client.program.account.groupMarket.fetchMultiple(groupPdas),
      );
      groups.forEach((g, i) => {
        if (g) groupNames.set(groupPdas[i].toBase58(), decodeName(g.name));
      });
    } catch {
      /* leg cards fall back to bare leg names */
    }
  }
  const dtos: MarketDTO[] = [];
  const byPda = new Map<string, MarketDTO>();
  const byMint = new Map<string, { dto: MarketDTO; side: "yes" | "no" }>();
  const accounts = new Map<string, MarketAccount>();
  for (const m of musdc) {
    const dto = toDTO(
      m.publicKey,
      m.account,
      liq.get(m.publicKey.toBase58()) ?? null,
      shareMap.get(m.publicKey.toBase58()) ?? 0,
      groupNames.get(m.account.group.toBase58()) ?? null,
    );
    dtos.push(dto);
    byPda.set(dto.pda, dto);
    byMint.set(dto.yesMint, { dto, side: "yes" });
    byMint.set(dto.noMint, { dto, side: "no" });
    accounts.set(dto.pda, m.account);
  }
  return { dtos, byPda, byMint, accounts };
}

export function getMarketIndex(): Promise<MarketIndex> {
  return cached("market-index", 15_000, loadMarketIndex);
}

export type MarketSort = "activity" | "liquidity" | "ending" | "newest";
export type MarketTab = "live" | "ending" | "resolved" | "all";

// Featured rail = builder-seeded showcase markets that stay live through
// the judging window (end on/after 20 Dec 2026); short-lived seeded
// markets stay tradable in the main list but leave the rail.
const FEATURED_END_FLOOR = Date.UTC(2026, 11, 20) / 1000;

export async function listMarkets(opts: {
  tab: MarketTab;
  sort: MarketSort;
  q: string;
  limit: number;
}): Promise<{
  markets: MarketDTO[];
  total: number;
  featured: MarketDTO[];
  stats: { liveCount: number; totalLiquidity: number; totalShares: number; resolvedCount: number };
}> {
  const idx = await getMarketIndex();
  const liveAll = idx.dtos.filter((r) => r.status === "live");
  const stats = {
    liveCount: liveAll.length,
    totalLiquidity: liveAll.reduce((s, r) => s + (r.liquidityUsdc ?? 0), 0),
    totalShares: liveAll.reduce((s, r) => s + r.shares, 0),
    resolvedCount: idx.dtos.filter((r) => r.status === "resolved").length,
  };
  let rows = idx.dtos;
  if (opts.tab === "live") rows = rows.filter((r) => r.status === "live");
  else if (opts.tab === "ending")
    rows = rows.filter((r) => r.status === "live" && r.secondsLeft <= 24 * 3600);
  else if (opts.tab === "resolved") rows = rows.filter((r) => r.status === "resolved");
  if (opts.q) {
    const q = opts.q.toLowerCase();
    rows = rows.filter((r) => r.name.toLowerCase().includes(q));
  }
  const sorted = [...rows].sort((a, b) => {
    switch (opts.sort) {
      case "liquidity":
        return (b.liquidityUsdc ?? -1) - (a.liquidityUsdc ?? -1);
      case "ending":
        return a.secondsLeft - b.secondsLeft;
      case "newest":
        return b.startTs - a.startTs;
      default:
        return b.shares - a.shares;
    }
  });
  const featured = idx.dtos
    .filter((r) => r.featured && r.status === "live" && r.endTs >= FEATURED_END_FLOOR)
    .sort((a, b) => a.secondsLeft - b.secondsLeft);
  return { markets: sorted.slice(0, opts.limit), total: sorted.length, featured, stats };
}

/**
 * Featured rail only, via an authority-filtered account scan. The full
 * index build reads vault balances + mint supplies for ~1,500 live
 * markets and can take tens of seconds on a cold serverless instance;
 * this path touches only the builder's own markets (memcmp on the
 * authority field, offset 8 after the Anchor discriminator) so the
 * homepage can paint the Featured rail in ~2s and load the general
 * list after. Same featured semantics as listMarkets.
 */
export async function listFeaturedFast(): Promise<MarketDTO[]> {
  return cached("featured-fast", 15_000, async () => {
    const client = getReadClient();
    const rows = await rpcRetry(
      () =>
        client.program.account.market.all([
          { dataSize: MARKET_DATA_SIZE },
          { memcmp: { offset: 8, bytes: BUILDER_PUBKEY.toBase58() } },
        ]),
      5,
    );
    const live = rows.filter((r) => {
      if (!r.account.collateralMint.equals(USDC_MINT)) return false;
      const s = marketState(r.account);
      return !s.resolved && !s.expired && r.account.endTs.toNumber() >= FEATURED_END_FLOOR;
    });
    const groupPdas = [
      ...new Map(
        live
          .filter((r) => r.account.group.toBase58() !== DEFAULT_PUBKEY)
          .map((r) => [r.account.group.toBase58(), r.account.group]),
      ).values(),
    ];
    const liq = await vaultBalances(live.map((r) => r.publicKey));
    const shareMap = await shareSupplies(live);
    const groupNames = new Map<string, string>();
    if (groupPdas.length > 0) {
      try {
        const groups = await rpcRetry(() =>
          client.program.account.groupMarket.fetchMultiple(groupPdas),
        );
        groups.forEach((g, i) => {
          if (g) groupNames.set(groupPdas[i].toBase58(), decodeName(g.name));
        });
      } catch {
        /* leg cards fall back to bare leg names */
      }
    }
    return live
      .map((r) =>
        toDTO(
          r.publicKey,
          r.account,
          liq.get(r.publicKey.toBase58()) ?? null,
          shareMap.get(r.publicKey.toBase58()) ?? 0,
          groupNames.get(r.account.group.toBase58()) ?? null,
        ),
      )
      .sort((a, b) => a.secondsLeft - b.secondsLeft);
  });
}

/**
 * Reconstruct executed trade prices from the market's recent transactions.
 * Uses singular getTransaction calls: getParsedTransactions has a far
 * tighter per-method rate limit on the public devnet RPC and failed
 * every batch from shared serverless egress IPs, while singular calls
 * paced at 250ms succeed reliably. Returns degraded=true when any
 * signature ultimately failed, so the caller can cache accordingly
 * (clean: 15s, degraded-but-nonempty: 8s, degraded-empty: no cache).
 */
async function loadTrades(dto: MarketDTO): Promise<{ points: TradePoint[]; degraded: boolean }> {
  const conn = getConnection();
  const sigs = await rpcRetry(
    () => conn.getSignaturesForAddress(new PublicKey(dto.pda), { limit: 15 }, "confirmed"),
    3,
  );
  const ok = sigs.filter((s) => !s.err && s.blockTime && s.blockTime < dto.endTs);
  if (ok.length === 0) return { points: [], degraded: false };
  const txs: (Awaited<ReturnType<typeof conn.getTransaction>> | null)[] = [];
  let degraded = false;
  for (const s of ok) {
    let tx: Awaited<ReturnType<typeof conn.getTransaction>> = null;
    for (let a = 0; a < 3 && !tx; a++) {
      try {
        tx = await conn.getTransaction(s.signature, {
          maxSupportedTransactionVersion: 0,
          commitment: "confirmed",
        });
      } catch {
        await new Promise((r) => setTimeout(r, 800 * 2 ** a));
      }
    }
    if (!tx) degraded = true;
    txs.push(tx);
    await new Promise((r) => setTimeout(r, 250));
  }
  const points: TradePoint[] = [];
  txs.forEach((tx, i) => {
    if (!tx?.meta || !tx.blockTime) return;
    const deltas = new Map<string, number>(); // `${owner}|${mint}` -> raw delta
    const apply = (list: typeof tx.meta.preTokenBalances, sign: number) => {
      for (const b of list ?? []) {
        if (!b.owner) continue;
        const key = `${b.owner}|${b.mint}`;
        deltas.set(key, (deltas.get(key) ?? 0) + sign * Number(b.uiTokenAmount.amount));
      }
    };
    apply(tx.meta.preTokenBalances, -1);
    apply(tx.meta.postTokenBalances, +1);
    // The trader is the fee payer (first signer) for pm-AMM swaps.
    // Versioned messages expose staticAccountKeys; legacy ones accountKeys.
    const msg = tx.transaction.message as {
      staticAccountKeys?: PublicKey[];
      accountKeys?: PublicKey[];
    };
    const trader = (msg.staticAccountKeys?.[0] ?? msg.accountKeys?.[0])?.toBase58();
    if (!trader) return;
    const usdc = deltas.get(`${trader}|${USDC_MINT.toBase58()}`) ?? 0;
    const yes = deltas.get(`${trader}|${dto.yesMint}`) ?? 0;
    const no = deltas.get(`${trader}|${dto.noMint}`) ?? 0;
    let price: number | null = null;
    let side: "yes" | "no" | null = null;
    if (yes > 0 && usdc < 0) { price = -usdc / yes; side = "yes"; }
    else if (yes < 0 && usdc > 0 && no === 0) { price = usdc / -yes; side = "yes"; }
    else if (no > 0 && usdc < 0) { price = 1 - -usdc / no; side = "no"; }
    else if (no < 0 && usdc > 0 && yes === 0) { price = 1 - usdc / -no; side = "no"; }
    if (price === null || side === null) return;
    if (price <= 0 || price >= 1) return;
    points.push({
      ts: tx.blockTime,
      price,
      side,
      usdc: Math.abs(usdc) / RAW,
      signature: ok[i].signature,
      trader,
    });
  });
  return { points: points.sort((a, b) => a.ts - b.ts), degraded };
}

async function directMarketDetail(pda: string): Promise<MarketDetailDTO | null> {
  const client = getReadClient();
  // A well-formed pubkey that is not a market account is a 404, not a
  // server error: verify the account exists and belongs to the program
  // before decoding (fetchNullable throws on foreign accounts).
  const info = await getConnection().getAccountInfo(new PublicKey(pda), "confirmed");
  if (!info || !info.owner.equals(PROGRAM_ID) || info.data.length !== MARKET_DATA_SIZE)
    return null;
  const acc = await client.fetchMarket(new PublicKey(pda));
  if (!acc || !acc.collateralMint.equals(USDC_MINT)) return null;
  const [liq, shareMap] = await Promise.all([
    vaultBalances([new PublicKey(pda)]),
    shareSupplies([{ publicKey: new PublicKey(pda), account: acc }]),
  ]);
  let groupName: string | null = null;
  if (acc.group.toBase58() !== DEFAULT_PUBKEY) {
    const g = await client.fetchGroup(acc.group).catch(() => null);
    if (g) groupName = decodeName(g.name);
  }
  const fresh = toDTO(
    new PublicKey(pda),
    acc,
    liq.get(pda) ?? null,
    shareMap.get(pda) ?? 0,
    groupName,
  );
  return buildDetail(fresh, acc);
}

export async function getMarketDetail(pda: string): Promise<MarketDetailDTO | null> {
  // Cold instance (no index built yet): fetch this one market directly
  // instead of building the full ~2k-market index first. Once any index
  // exists, the SWR cache serves it instantly and the index path wins.
  // If the index path fails (RPC 429 storm exhausting retries), fall
  // back to the direct single-market read instead of returning 502.
  if (!cache.has("market-index")) return directMarketDetail(pda);
  let idx: MarketIndex;
  try {
    idx = await getMarketIndex();
  } catch {
    return directMarketDetail(pda);
  }
  const dto = idx.byPda.get(pda);
  if (!dto) {
    // Not in the cached index (brand-new market): fetch directly.
    return directMarketDetail(pda);
  }
  const acc = idx.accounts.get(pda);
  if (dto.liquidityUsdc === null && acc) {
    // Non-live market: the index skips its vault/supply reads; fill them
    // in for this single market so the detail page stays complete.
    const [liq, shares] = await Promise.all([
      vaultBalances([new PublicKey(pda)]),
      shareSupplies([{ publicKey: new PublicKey(pda), account: acc }]),
    ]);
    dto.liquidityUsdc = liq.get(pda) ?? null;
    dto.shares = shares.get(pda) ?? dto.shares;
  }
  return buildDetail(dto, acc);
}

type TradesCacheValue = { points: TradePoint[]; degraded: boolean };

/**
 * Trades cache with degraded-aware TTL: a clean read is cached 15s, a
 * degraded-but-nonempty read only 8s, and a degraded empty read is
 * never cached (the next request retries the RPC instead of serving a
 * false "no trades"). An expired hit races its refresh against a short
 * budget: a just-confirmed trade shows on the next load when the
 * refresh lands in time, otherwise the stale list is served once while
 * the refresh completes in the background — kept alive past the
 * response via after(), because a fire-and-forget refresh on
 * serverless is frozen with the instance and the stale entry would
 * otherwise survive for minutes (the 22:33 trade stayed invisible
 * until a later request happened to keep the instance busy).
 */
async function loadTradesCached(dto: MarketDTO): Promise<TradePoint[]> {
  const key = `trades:${dto.pda}`;
  const hit = cache.get(key);
  if (hit) {
    const v = hit.value as TradesCacheValue;
    const ttl = v.degraded ? 8_000 : 15_000;
    if (Date.now() - hit.at < ttl) return v.points;
  }
  const pending = inflight.get(key) as Promise<TradesCacheValue> | undefined;
  if (pending) {
    if (hit) return (hit.value as TradesCacheValue).points; // SWR
    return (await pending).points;
  }
  const p = loadTrades(dto)
    .then((v) => {
      if (!(v.degraded && v.points.length === 0))
        cache.set(key, { at: Date.now(), value: v });
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  if (hit) {
    p.catch(() => {});
    try {
      const { after } = await import("next/server");
      after(async () => {
        await p.catch(() => {});
      });
    } catch {
      /* no request context (scripts/tests) — the promise still runs */
    }
    const raced = await Promise.race([
      p.then((v) => v.points).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 3_000)),
    ]);
    return raced ?? (hit.value as TradesCacheValue).points;
  }
  return (await p).points;
}

async function buildDetail(dto: MarketDTO, acc?: MarketAccount): Promise<MarketDetailDTO> {
  // Trades (signature history) and group legs are independent reads —
  // run them concurrently instead of serially.
  const tradesP = loadTradesCached(dto).catch(() => [] as TradePoint[]);
  const groupP = loadGroup(dto, acc);
  const [trades, group] = await Promise.all([tradesP, groupP]);
  const seedPrice = dto.seedBps > 0 ? dto.seedBps / 10_000 : 0.5;
  const history = [
    { ts: dto.startTs, price: seedPrice },
    ...trades.map((t) => ({ ts: t.ts, price: t.price })),
    { ts: Math.floor(Date.now() / 1000), price: dto.price },
  ].sort((a, b) => a.ts - b.ts);
  const raw = acc
    ? {
        endTs: acc.endTs.toString(),
        lZero: acc.lZero.toString(),
        reserveYes: acc.reserveYes.toString(),
        reserveNo: acc.reserveNo.toString(),
        lastAccrualTs: acc.lastAccrualTs.toString(),
      }
    : { endTs: String(dto.endTs), lZero: "0", reserveYes: "0", reserveNo: "0", lastAccrualTs: String(dto.startTs) };

  return { ...dto, trades: [...trades].reverse(), history, raw, group };
}

async function loadGroup(
  dto: MarketDTO,
  acc?: MarketAccount,
): Promise<MarketDetailDTO["group"]> {
  if (!acc || acc.group.toBase58() === DEFAULT_PUBKEY) return null;
  return cached(`group:${acc.group.toBase58()}`, 20_000, async () => {
    const client = getReadClient();
    const g = await client.fetchGroup(acc.group);
    if (!g) return null;
    const legPks = g.legs.slice(0, g.legCount);
    // Prefer the cached index for leg prices; on a cold instance (no
    // index yet) fetch each leg directly so the detail page never waits
    // for a full index build.
    const peeked = cache.get("market-index")?.value as MarketIndex | undefined;
    const legs = await Promise.all(
      legPks.map(async (legPk) => {
        const fromIndex = peeked?.byPda.get(legPk.toBase58());
        if (fromIndex) {
          return {
            pda: fromIndex.pda,
            name: fromIndex.name,
            price: fromIndex.price,
            status: fromIndex.status,
            winner: fromIndex.winner,
          };
        }
        if (legPk.toBase58() === dto.pda) {
          return { pda: dto.pda, name: dto.name, price: dto.price, status: dto.status, winner: dto.winner };
        }
        const legAcc = await client.fetchMarket(legPk).catch(() => null);
        if (!legAcc) return null;
        const s = marketState(legAcc);
        return {
          pda: legPk.toBase58(),
          name: decodeName(legAcc.name) || "(untitled market)",
          price: s.price,
          status: (s.resolved ? "resolved" : s.expired ? "expired" : "live") as MarketDTO["status"],
          winner: s.winner,
        };
      }),
    );
    return {
      pda: acc.group.toBase58(),
      name: decodeName(g.name),
      authority: g.authority.toBase58(),
      resolved: g.resolved,
      winningLeg: g.resolved && g.winningLeg !== 0xff ? g.winningLeg : null,
      legs: legs.filter((l): l is NonNullable<typeof l> => !!l),
    };
  }).catch(() => null);
}

export async function getPortfolio(owner: string): Promise<PositionDTO[]> {
  return cached(`portfolio:${owner}`, 10_000, async () => {
    const conn = getConnection();
    const idx = await getMarketIndex();
    const resp = await rpcRetry(
      () =>
        conn.getParsedTokenAccountsByOwner(
          new PublicKey(owner),
          { programId: new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") },
          "confirmed",
        ),
      3,
    );
    const perMarket = new Map<string, { dto: MarketDTO; yes: number; no: number }>();
    for (const { account } of resp.value) {
      const info = account.data.parsed.info as {
        mint: string;
        tokenAmount: { amount: string };
      };
      const amount = Number(info.tokenAmount.amount);
      if (amount <= 0) continue;
      const hit = idx.byMint.get(info.mint);
      if (!hit) continue;
      const entry = perMarket.get(hit.dto.pda) ?? { dto: hit.dto, yes: 0, no: 0 };
      entry[hit.side] += amount / RAW;
      perMarket.set(hit.dto.pda, entry);
    }
    return [...perMarket.values()]
      .map(({ dto, yes, no }) => {
        const valueUsdc =
          dto.status === "resolved"
            ? dto.winner === "yes"
              ? yes
              : no
            : yes * dto.price + no * (1 - dto.price);
        return {
          market: dto,
          yes,
          no,
          valueUsdc,
          claimableUsdc: dto.status === "resolved" ? valueUsdc : 0,
          redeemablePairs: dto.status === "resolved" ? 0 : Math.min(yes, no),
        } satisfies PositionDTO;
      })
      .sort((a, b) => b.valueUsdc - a.valueUsdc);
  });
}

export async function getBalances(owner: string, fresh = false): Promise<BalancesDTO> {
  if (fresh) cache.delete(`balances:${owner}`);
  return cached(`balances:${owner}`, 8_000, async () => {
    const conn = getConnection();
    const pk = new PublicKey(owner);
    const [lamports, tokenResp] = await Promise.all([
      rpcRetry(() => conn.getBalance(pk, "confirmed")),
      rpcRetry(() => conn.getParsedTokenAccountsByOwner(pk, { mint: USDC_MINT }, "confirmed")),
    ]);
    let usdc = 0;
    for (const { account } of tokenResp.value) {
      usdc += Number(
        (account.data.parsed.info as { tokenAmount: { amount: string } }).tokenAmount.amount,
      );
    }
    return { owner, sol: lamports / 1e9, usdc: usdc / RAW };
  });
}
