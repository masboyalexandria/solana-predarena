// PredArena constants — Solana devnet + pm-AMM deployment (verified 30 Nov 2026
// from https://predict-pm-amm.dev/llms.txt; see DAY1-BRIEF.md §2).
import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");

/** Devnet mock USDC (6 decimals). The same program runs on mainnet — never
 *  point this app at mainnet RPC/mint. */
export const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");

export const RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

/** PredArena builder wallet (devnet). Markets authored by it are "Featured";
 *  it also funds the tiny devnet gas drip for burner wallets. */
export const BUILDER_PUBKEY = new PublicKey("EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz");

export const FAUCET_URL = "https://pm-amm-devnet.vercel.app/api/faucet";

export const SWAP_FEE_BPS = 200; // 2% on the USDC leg

export const MARKET_DATA_SIZE = 443; // current Market account layout size

export const DECIMALS = 6;
export const RAW = 10 ** DECIMALS;

export const solscanTx = (sig: string) => `https://solscan.io/tx/${sig}?cluster=devnet`;
export const solscanAccount = (addr: string) =>
  `https://solscan.io/account/${addr}?cluster=devnet`;
