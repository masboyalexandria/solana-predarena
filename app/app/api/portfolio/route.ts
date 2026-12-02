import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";

import { getPortfolio } from "@/src/lib/server";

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
    const positions = await getPortfolio(owner);
    return NextResponse.json({ positions });
  } catch (e) {
    return NextResponse.json(
      { error: "failed to load portfolio" },
      { status: 502 },
    );
  }
}
