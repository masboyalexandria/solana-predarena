import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";

import { getBalances } from "@/src/lib/server";

// Devnet reads can take >10s on a cold serverless instance (full market
// index build); allow up to 60s so first judge requests never time out.
export const maxDuration = 60;



export async function GET(req: NextRequest) {
  const owner = req.nextUrl.searchParams.get("owner") ?? "";
  try {
    new PublicKey(owner);
  } catch {
    return NextResponse.json({ error: "invalid owner" }, { status: 400 });
  }
  try {
    const fresh = req.nextUrl.searchParams.get("fresh") === "1";
    return NextResponse.json(await getBalances(owner, fresh));
  } catch (e) {
    return NextResponse.json(
      { error: "failed to load balances" },
      { status: 502 },
    );
  }
}
