import { NextRequest, NextResponse } from "next/server";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";

import {
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";

import { BUILDER_PUBKEY, FAUCET_URL, RAW, RPC_URL, USDC_MINT } from "@/src/lib/constants";
import { getBalances } from "@/src/lib/server";

// Devnet reads can take >10s on a cold serverless instance (full market
// index build); allow up to 60s so first judge requests never time out.
export const maxDuration = 60;



// ---- devnet gas drip -------------------------------------------------------
// Burner wallets need a little devnet SOL for fees + ATA rent. The official
// pm-AMM faucet sometimes skips its SOL drip ("reserve"), so PredArena's
// builder wallet tops up burners with 0.06 devnet SOL (test funds only).
// Builder secret comes from PREDARENA_BUILDER_SECRET (JSON array or base58);
// in local dev it falls back to ~/.config/solana/predarena-devnet.json.

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58decode(s: string): Uint8Array {
  const bytes: number[] = [0];
  for (const c of s) {
    let carry = B58.indexOf(c);
    if (carry < 0) throw new Error("invalid base58");
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let zeros = 0;
  while (zeros < s.length && s[zeros] === "1") zeros++;
  const out = new Uint8Array(zeros + bytes.length);
  out.set(bytes.reverse(), zeros);
  return out;
}

let builderKeypair: Keypair | null | undefined;
async function loadBuilder(): Promise<Keypair | null> {
  if (builderKeypair !== undefined) return builderKeypair;
  try {
    const env = process.env.PREDARENA_BUILDER_SECRET;
    if (env) {
      const secret = env.trim().startsWith("[")
        ? Uint8Array.from(JSON.parse(env) as number[])
        : b58decode(env.trim());
      builderKeypair = Keypair.fromSecretKey(secret);
    } else if (process.env.NODE_ENV !== "production") {
      const fs = await import("node:fs");
      const path = `${process.env.HOME}/.config/solana/predarena-devnet.json`;
      const secret = Uint8Array.from(JSON.parse(fs.readFileSync(path, "utf8")) as number[]);
      builderKeypair = Keypair.fromSecretKey(secret);
    } else {
      builderKeypair = null;
    }
    if (builderKeypair && !builderKeypair.publicKey.equals(BUILDER_PUBKEY)) builderKeypair = null;
  } catch {
    builderKeypair = null;
  }
  return builderKeypair;
}

const lastDrip = new Map<string, number>();
let dripCount = 0;
let dripDay = "";

async function gasDrip(wallet: PublicKey): Promise<string | null> {
  const builder = await loadBuilder();
  if (!builder) throw new Error("gas drip not configured");
  if (wallet.equals(builder.publicKey)) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (dripDay !== today) {
    dripDay = today;
    dripCount = 0;
  }
  if (dripCount >= 300) return null;
  const last = lastDrip.get(wallet.toBase58()) ?? 0;
  if (Date.now() - last < 10 * 60 * 1000) return null;
  const conn = new Connection(RPC_URL, "confirmed");
  const bal = await conn.getBalance(wallet, "confirmed");
  if (bal >= 0.01 * LAMPORTS_PER_SOL) return null;
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const tx = new Transaction({ blockhash, lastValidBlockHeight, feePayer: builder.publicKey }).add(
    SystemProgram.transfer({
      fromPubkey: builder.publicKey,
      toPubkey: wallet,
      lamports: 0.06 * LAMPORTS_PER_SOL,
    }),
  );
  tx.sign(builder);
  const sig = await conn.sendRawTransaction(tx.serialize(), { preflightCommitment: "confirmed" });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const st = await conn.getSignatureStatuses([sig], { searchTransactionHistory: true });
    const v = st.value[0];
    if (v?.err) throw new Error(`gas drip failed: ${JSON.stringify(v.err)}`);
    if (v?.confirmationStatus === "confirmed" || v?.confirmationStatus === "finalized") {
      lastDrip.set(wallet.toBase58(), Date.now());
      dripCount++;
      return sig;
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  throw new Error("gas drip not confirmed in time");
}

// ---- mUSDC starter drip (faucet-cap fallback) ------------------------------
// The pm-AMM faucet has a global daily cap; when it is hit, a fresh burner
// would get gas but no trading funds and the judge path dead-ends. The
// builder wallet therefore backs a 100 mUSDC starter drip (enough for a
// full judging session at the default 10 mUSDC trade size) whenever the
// faucet did not fund the wallet. Guards: one drip per wallet per 10
// minutes, max 8/day, builder keeps a 50 mUSDC reserve. The builder
// re-claims the faucet (1 claim/hour) when its balance runs low, awaited
// so a same-request drip can use the refilled balance.

const lastUsdcDrip = new Map<string, number>();
let usdcDripCount = 0;
let usdcDripDay = "";
const USDC_DRIP_AMOUNT = 100;

async function usdcDrip(wallet: PublicKey): Promise<string | null> {
  const builder = await loadBuilder();
  if (!builder) throw new Error("usdc drip not configured");
  if (wallet.equals(builder.publicKey)) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (usdcDripDay !== today) {
    usdcDripDay = today;
    usdcDripCount = 0;
  }
  if (usdcDripCount >= 8) return null;
  const last = lastUsdcDrip.get(wallet.toBase58()) ?? 0;
  if (Date.now() - last < 10 * 60 * 1000) return null;

  let builderBal = await getBalances(builder.publicKey.toBase58(), true);
  if (builderBal.usdc < 1000) {
    // Refill from the official faucet (ignored if capped), awaited so
    // this same request can drip from the refilled balance.
    try {
      await fetch(FAUCET_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: builder.publicKey.toBase58(), role: "player" }),
      });
      builderBal = await getBalances(builder.publicKey.toBase58(), true);
    } catch {
      /* keep the pre-refill balance */
    }
  }
  if (builderBal.usdc < USDC_DRIP_AMOUNT + 50) return null;

  const conn = new Connection(RPC_URL, "confirmed");
  const fromAta = getAssociatedTokenAddressSync(USDC_MINT, builder.publicKey);
  const toAta = getAssociatedTokenAddressSync(USDC_MINT, wallet);
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const tx = new Transaction({ blockhash, lastValidBlockHeight, feePayer: builder.publicKey });
  const toInfo = await conn.getAccountInfo(toAta, "confirmed");
  if (!toInfo) {
    tx.add(createAssociatedTokenAccountInstruction(builder.publicKey, toAta, wallet, USDC_MINT));
  }
  tx.add(
    createTransferInstruction(fromAta, toAta, builder.publicKey, USDC_DRIP_AMOUNT * RAW),
  );
  tx.sign(builder);
  const sig = await conn.sendRawTransaction(tx.serialize(), { preflightCommitment: "confirmed" });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const st = await conn.getSignatureStatuses([sig], { searchTransactionHistory: true });
    const v = st.value[0];
    if (v?.err) throw new Error(`usdc drip failed: ${JSON.stringify(v.err)}`);
    if (v?.confirmationStatus === "confirmed" || v?.confirmationStatus === "finalized") {
      lastUsdcDrip.set(wallet.toBase58(), Date.now());
      usdcDripCount++;
      return sig;
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  throw new Error("usdc drip not confirmed in time");
}

// ---- faucet proxy ----------------------------------------------------------

export async function POST(req: NextRequest) {
  let walletStr = "";
  try {
    const body = (await req.json()) as { wallet?: string };
    walletStr = body.wallet ?? "";
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  let wallet: PublicKey;
  try {
    wallet = new PublicKey(walletStr);
  } catch {
    return NextResponse.json({ error: "invalid wallet" }, { status: 400 });
  }

  let faucet: { status: number; body: unknown } = { status: 0, body: null };
  try {
    const res = await fetch(FAUCET_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: walletStr, role: "player" }),
    });
    faucet = { status: res.status, body: await res.json().catch(() => null) };
  } catch (e) {
    console.error("faucet upstream failed", e);
    faucet = { status: 502, body: { error: "faucet unreachable" } };
  }

  let dripSig: string | null = null;
  let dripError: string | null = null;
  try {
    dripSig = await gasDrip(wallet);
  } catch (e) {
    console.error("gas drip failed", e);
    dripError = "gas drip failed";
  }

  // If the faucet did not fund this wallet (daily cap / upstream error),
  // fall back to the builder-backed starter drip so trading can start.
  let usdcDripSig: string | null = null;
  let usdcDripError: string | null = null;
  let balances = await getBalances(walletStr, true).catch(() => null);
  if (!balances || balances.usdc < 100) {
    try {
      usdcDripSig = await usdcDrip(wallet);
    } catch (e) {
      console.error("usdc drip failed", e);
      usdcDripError = "usdc drip failed";
    }
    if (usdcDripSig) balances = await getBalances(walletStr, true).catch(() => balances);
  }

  return NextResponse.json({ faucet, dripSig, dripError, usdcDripSig, usdcDripError, balances });
}
