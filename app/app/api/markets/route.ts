import { NextRequest, NextResponse } from "next/server";

import { listMarkets, type MarketSort, type MarketTab } from "@/src/lib/server";


export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const tab = (sp.get("tab") ?? "live") as MarketTab;
  const sort = (sp.get("sort") ?? "activity") as MarketSort;
  const q = sp.get("q") ?? "";
  const limit = Math.min(Math.max(Number(sp.get("limit") ?? 60), 1), 200);
  try {
    const data = await listMarkets({ tab, sort, q, limit });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed to load markets" },
      { status: 502 },
    );
  }
}
