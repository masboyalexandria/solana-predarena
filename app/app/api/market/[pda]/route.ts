import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";

import { getMarketDetail } from "@/src/lib/server";

// Devnet reads can take >10s on a cold serverless instance (full market
// index build); allow up to 60s so first judge requests never time out.
export const maxDuration = 60;



export async function GET(_req: NextRequest, ctx: { params: Promise<{ pda: string }> }) {
  const { pda } = await ctx.params;
  try {
    new PublicKey(pda);
  } catch {
    return NextResponse.json({ error: "market not found" }, { status: 404 });
  }
  try {
    const data = await getMarketDetail(pda);
    if (!data) return NextResponse.json({ error: "market not found" }, { status: 404 });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: "failed to load market" },
      { status: 502 },
    );
  }
}
