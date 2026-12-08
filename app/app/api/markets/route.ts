import { NextRequest, NextResponse } from "next/server";

import { listFeaturedFast, listMarkets, type MarketSort, type MarketTab } from "@/src/lib/server";

// Devnet reads can take >10s on a cold serverless instance (full market
// index build); allow up to 60s so first judge requests never time out.
export const maxDuration = 60;



export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  // Featured-only fast path: the homepage paints the Featured rail from
  // this while the full index (general list) loads behind it.
  if (sp.get("featured") === "1") {
    try {
      const featured = await listFeaturedFast();
      return NextResponse.json({ featured });
    } catch {
      return NextResponse.json(
        { error: "failed to load featured markets" },
        { status: 502 },
      );
    }
  }
  const tab = (sp.get("tab") ?? "live") as MarketTab;
  const sort = (sp.get("sort") ?? "activity") as MarketSort;
  const q = sp.get("q") ?? "";
  const limit = Math.min(Math.max(Number(sp.get("limit") ?? 60), 1), 200);
  try {
    const data = await listMarkets({ tab, sort, q, limit });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: "failed to load markets" },
      { status: 502 },
    );
  }
}
