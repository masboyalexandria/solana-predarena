import { NextRequest, NextResponse } from "next/server";

import { getMarketDetail } from "@/src/lib/server";


export async function GET(_req: NextRequest, ctx: { params: Promise<{ pda: string }> }) {
  const { pda } = await ctx.params;
  try {
    const data = await getMarketDetail(pda);
    if (!data) return NextResponse.json({ error: "market not found" }, { status: 404 });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed to load market" },
      { status: 502 },
    );
  }
}
