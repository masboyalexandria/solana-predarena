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
  if (pending) return pending as Promise<T>;
  const p = load()
    .then((v) => {
      cache.set(key, { at: Date.now(), value: v });
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

const DEFAULT_PUBKEY = "11111111111111111111111111111111";

function toDTO(pda: PublicKey, m: MarketAccount, liquidityUsdc: number | null): MarketDTO {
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
    activity: (m.totalYesDistributed.toNumber() + m.totalNoDistributed.toNumber()) / RAW,
    seedBps: m.initialPriceBps,
    isGroupLeg: m.group.toBase58() !== DEFAULT_PUBKEY,
    yesMint: m.yesMint.toBase58(),
    noMint: m.noMint.toBase58(),
  };
}

/** Vault USDC balances for many markets in batched RPC calls. */
async function vaultBalances(pdas: PublicKey[]): Promise<Map<string, number>> {
  const conn = getConnection();
  const client = getReadClient();
  const out = new Map<string, number>();
  const vaults = pdas.map((p) => client.marketVault(p));
  for (let i = 0; i < vaults.length; i += 100) {
    const chunk = vaults.slice(i, i + 100);
    const infos = await conn.getMultipleAccountsInfo(chunk, "confirmed");
    infos.forEach((info, j) => {
      if (info && info.data.length >= 72) {
        const amount = info.data.readBigUInt64LE(64);
        out.set(pdas[i + j].toBase58(), Number(amount) / RAW);
      }
    });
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
  const all = await client.fetchAllMarkets(MARKET_DATA_SIZE);
  const musdc = all.filter((m) => m.account.collateralMint.equals(USDC_MINT));
  const now = Math.floor(Date.now() / 1000);
  // Liquidity only for markets someone might trade or just resolved (30d).
  const wantLiq = musdc
    .filter((m) => m.account.endTs.toNumber() > now - 30 * 86400)
    .map((m) => m.publicKey);
  const liq = await vaultBalances(wantLiq);
  const dtos: MarketDTO[] = [];
  const byPda = new Map<string, MarketDTO>();
  const byMint = new Map<string, { dto: MarketDTO; side: "yes" | "no" }>();
  const accounts = new Map<string, MarketAccount>();
  for (const m of musdc) {
    const dto = toDTO(m.publicKey, m.account, liq.get(m.publicKey.toBase58()) ?? null);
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

export async function listMarkets(opts: {
  tab: MarketTab;
  sort: MarketSort;
  q: string;
  limit: number;
}): Promise<{ markets: MarketDTO[]; total: number; featured: MarketDTO[] }> {
  const idx = await getMarketIndex();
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
        return b.activity - a.activity;
    }
  });
  const featured = idx.dtos
    .filter((r) => r.featured && r.status === "live")
    .sort((a, b) => a.secondsLeft - b.secondsLeft);
  return { markets: sorted.slice(0, opts.limit), total: sorted.length, featured };
}

/** Reconstruct executed trade prices from the market's recent transactions. */
async function loadTrades(dto: MarketDTO): Promise<TradePoint[]> {
  const conn = getConnection();
  const sigs = await conn.getSignaturesForAddress(new PublicKey(dto.pda), { limit: 24 }, "confirmed");
  const ok = sigs.filter((s) => !s.err && s.blockTime && s.blockTime < dto.endTs);
  if (ok.length === 0) return [];
  // getParsedTransactions counts against the per-method rate limit; fetch in
  // small paced batches and degrade to "no trades" instead of failing.
  const txs: Awaited<ReturnType<typeof conn.getParsedTransactions>> = [];
  for (let i = 0; i < ok.length; i += 6) {
    const chunk = ok.slice(i, i + 6);
    try {
      txs.push(
        ...(await conn.getParsedTransactions(
          chunk.map((s) => s.signature),
          { maxSupportedTransactionVersion: 0, commitment: "confirmed" },
        )),
      );
    } catch {
      break;
    }
    if (i + 6 < ok.length) await new Promise((r) => setTimeout(r, 500));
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
    const trader = tx.transaction.message.accountKeys[0]?.pubkey.toBase58();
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
  return points.sort((a, b) => a.ts - b.ts);
}

export async function getMarketDetail(pda: string): Promise<MarketDetailDTO | null> {
  const idx = await getMarketIndex();
  const dto = idx.byPda.get(pda);
  if (!dto) {
    // Not in the cached index (brand-new market): fetch directly.
    const client = getReadClient();
    const acc = await client.fetchMarket(new PublicKey(pda));
    if (!acc || !acc.collateralMint.equals(USDC_MINT)) return null;
    const liq = await vaultBalances([new PublicKey(pda)]);
    const fresh = toDTO(new PublicKey(pda), acc, liq.get(pda) ?? null);
    return buildDetail(fresh);
  }
  return buildDetail(dto);
}

async function buildDetail(dto: MarketDTO): Promise<MarketDetailDTO> {
  const trades = await cached(`trades:${dto.pda}`, 45_000, () =>
    loadTrades(dto).catch(() => [] as TradePoint[]),
  );
  const seedPrice = dto.seedBps > 0 ? dto.seedBps / 10_000 : 0.5;
  const history = [
    { ts: dto.startTs, price: seedPrice },
    ...trades.map((t) => ({ ts: t.ts, price: t.price })),
    { ts: Math.floor(Date.now() / 1000), price: dto.price },
  ].sort((a, b) => a.ts - b.ts);
  return { ...dto, trades: [...trades].reverse(), history };
}

export async function getPortfolio(owner: string): Promise<PositionDTO[]> {
  return cached(`portfolio:${owner}`, 10_000, async () => {
    const conn = getConnection();
    const idx = await getMarketIndex();
    const resp = await conn.getParsedTokenAccountsByOwner(
      new PublicKey(owner),
      { programId: new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") },
      "confirmed",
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

export async function getBalances(owner: string): Promise<BalancesDTO> {
  return cached(`balances:${owner}`, 8_000, async () => {
    const conn = getConnection();
    const pk = new PublicKey(owner);
    const [lamports, tokenResp] = await Promise.all([
      conn.getBalance(pk, "confirmed"),
      conn.getParsedTokenAccountsByOwner(pk, { mint: USDC_MINT }, "confirmed"),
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
