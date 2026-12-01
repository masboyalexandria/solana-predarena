// Shared DTOs between API routes and the UI.

export type MarketStatus = "live" | "expired" | "resolved";

export interface MarketDTO {
  pda: string;
  name: string;
  authority: string;
  featured: boolean;
  /** YES price in [0,1] (implied probability). */
  price: number;
  startTs: number;
  endTs: number;
  secondsLeft: number;
  status: MarketStatus;
  winner: "yes" | "no" | null;
  /** USDC sitting in the market vault (human units), null when not fetched. */
  liquidityUsdc: number | null;
  /** YES+NO shares outstanding (mint supplies, human units). */
  shares: number;
  /** Seed price in bps (0 = legacy 50/50). */
  seedBps: number;
  /** True when this market is a leg of a multi-outcome group. */
  isGroupLeg: boolean;
  /** The group's question, when this market is a leg. */
  groupName: string | null;
  yesMint: string;
  noMint: string;
}

export interface TradePoint {
  ts: number;
  /** Executed average YES price of the trade. */
  price: number;
  side: "yes" | "no";
  /** USDC size of the trade (human units). */
  usdc: number;
  signature: string;
  trader: string;
}

export interface MarketDetailDTO extends MarketDTO {
  trades: TradePoint[];
  /** Price history points (seed + trades + current), ascending by ts. */
  history: { ts: number; price: number }[];
  /** Raw i80f48/BN fields (decimal strings) so the client can quote exactly
   *  with the official helpers without an extra RPC round-trip. */
  raw: {
    endTs: string;
    lZero: string;
    reserveYes: string;
    reserveNo: string;
    lastAccrualTs: string;
  };
  /** Present when this market is a leg of a multi-outcome group. */
  group: {
    pda: string;
    name: string;
    authority: string;
    resolved: boolean;
    /** Index of the winning leg once resolved, else null. */
    winningLeg: number | null;
    legs: { pda: string; name: string; price: number; status: MarketStatus; winner: "yes" | "no" | null }[];
  } | null;
}

export interface PositionDTO {
  market: MarketDTO;
  yes: number;
  no: number;
  /** Mark-to-market value in USDC at current prices. */
  valueUsdc: number;
  /** USDC claimable right now (resolved market, winning side held). */
  claimableUsdc: number;
  /** Pairs redeemable 1:1 for USDC right now. */
  redeemablePairs: number;
}

export interface BalancesDTO {
  owner: string;
  sol: number;
  usdc: number;
}
