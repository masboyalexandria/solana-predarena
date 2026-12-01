"use client";

import Link from "next/link";

import Countdown from "./Countdown";
import { fmtPct, fmtPrice, fmtUsdc } from "@/src/lib/format";
import type { MarketDTO } from "@/src/lib/types";

export function StatusBadge({ m }: { m: MarketDTO }) {
  if (m.status === "resolved")
    return (
      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
        Resolved {m.winner === "yes" ? "YES" : "NO"}
      </span>
    );
  if (m.status === "expired")
    return (
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-muted">
        Ended · awaiting resolution
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-yes/15 px-2 py-0.5 text-[11px] font-semibold text-yes">
      <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-yes" />
      Live
    </span>
  );
}

export default function MarketCard({ m }: { m: MarketDTO }) {
  const yesPct = Math.round(m.price * 100);
  return (
    <Link
      href={`/market/${m.pda}`}
      className="group flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 transition hover:border-accent/50 hover:bg-panel-2"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 min-h-[2.6em] text-[15px] font-semibold leading-snug text-foreground group-hover:text-accent">
          {m.groupName ? `${m.groupName} — ${m.name}` : m.name}
        </h3>
        <StatusBadge m={m} />
      </div>

      <div>
        <div className="flex items-end justify-between">
          <div>
            <div className="font-mono text-2xl font-bold text-yes">{fmtPct(m.price, 0)}</div>
            <div className="text-[11px] uppercase tracking-wide text-muted">YES probability</div>
          </div>
          <div className="text-right font-mono text-sm">
            <div>
              <span className="text-yes">YES {fmtPrice(m.price)}</span>
              <span className="text-muted"> · </span>
              <span className="text-no">NO {fmtPrice(1 - m.price)}</span>
            </div>
            <div className="text-[11px] text-muted">per share · pays 1 USDC if right</div>
          </div>
        </div>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-no/40">
          <div className="h-full bg-yes" style={{ width: `${yesPct}%` }} />
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          Liquidity{" "}
          <span className="font-mono text-foreground">
            {m.liquidityUsdc !== null ? `${fmtUsdc(m.liquidityUsdc, 0)} USDC` : "—"}
          </span>
        </span>
        <span>
          Shares <span className="font-mono text-foreground">{fmtUsdc(m.shares, 0)}</span>
        </span>
        {m.status === "live" ? (
          <span className="ml-auto">
            Ends in <Countdown endTs={m.endTs} className="font-mono text-foreground" />
          </span>
        ) : (
          <span className="ml-auto font-mono text-foreground">
            {new Date(m.endTs * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}
        {m.featured && (
          <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
            PredArena
          </span>
        )}
        {m.isGroupLeg && (
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-muted">
            multi-outcome leg
          </span>
        )}
      </div>
    </Link>
  );
}
