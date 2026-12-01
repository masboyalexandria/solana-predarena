import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";

import { getPortfolio } from "@/src/lib/server";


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
      { error: e instanceof Error ? e.message : "failed to load portfolio" },
      { status: 502 },
    );
  }
}
