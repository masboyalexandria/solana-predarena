"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import MarketCard from "@/src/components/MarketCard";
import { fmtUsdc } from "@/src/lib/format";
import type { MarketDTO } from "@/src/lib/types";

type Tab = "live" | "ending" | "resolved" | "all";
type Sort = "activity" | "liquidity" | "ending" | "newest";

interface ListResponse {
  markets: MarketDTO[];
  total: number;
  featured: MarketDTO[];
  stats: { liveCount: number; totalLiquidity: number; totalShares: number; resolvedCount: number };
}

const TABS: { id: Tab; label: string }[] = [
  { id: "live", label: "Live" },
  { id: "ending", label: "Ending < 24h" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "activity", label: "Most shares" },
  { id: "liquidity", label: "Liquidity" },
  { id: "ending", label: "Ending soon" },
  { id: "newest", label: "Newest" },
];

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("live");
  const [sort, setSort] = useState<Sort>("activity");
  const [q, setQ] = useState("");
  const [data, setData] = useState<ListResponse | null>(null);
  const [featuredFast, setFeaturedFast] = useState<MarketDTO[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const req = ++reqRef.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab, sort, q, limit: "60" });
      const res = await fetch(`/api/markets?${params}`, { cache: "no-store" });
      const json = (await res.json()) as ListResponse & { error?: string };
      if (req !== reqRef.current) return;
      if (!res.ok) throw new Error(json.error ?? "Failed to load markets");
      setData(json);
      setError(null);
    } catch (e) {
      if (req === reqRef.current)
        setError(e instanceof Error ? e.message : "Failed to load markets");
    } finally {
      if (req === reqRef.current) setLoading(false);
    }
  }, [tab, sort, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  // Paint the Featured rail first from the fast endpoint while the full
  // market index loads behind it; the full payload takes over on arrival.
  useEffect(() => {
    let alive = true;
    fetch("/api/markets?featured=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j && Array.isArray(j.featured)) setFeaturedFast(j.featured);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const featured = data?.featured ?? featuredFast;

  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 30_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="space-y-8">
      {/* hero */}
      <section className="rounded-3xl border border-line bg-panel px-5 py-8 sm:px-8">
        <div className="max-w-2xl">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-yes/40 bg-yes/10 px-3 py-1 text-xs font-semibold text-yes">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-yes" />
            Live on Solana devnet · priced by the pm-AMM
          </p>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
            Trade YES/NO on anything.
            <span className="text-accent"> One tap in.</span>
          </h1>
          <p className="mt-3 text-muted">
            PredArena is a prediction-market arena built on the <strong className="text-foreground">pm-AMM</strong> —
            an on-chain AMM designed for prediction markets, not a generic DEX with a YES/NO skin.
            Every price you see is the AMM&apos;s live implied probability. Winning shares pay{" "}
            <strong className="text-foreground">1 USDC</strong> each.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/create"
              className="rounded-full bg-accent px-5 py-2.5 font-semibold text-black hover:brightness-110"
            >
              Create a market
            </Link>
            <Link
              href="/how"
              className="rounded-full border border-line px-5 py-2.5 font-semibold hover:border-accent/60"
            >
              How it works
            </Link>
          </div>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 font-mono text-sm">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted">Live markets</dt>
              <dd className="text-lg">{data ? data.stats.liveCount : "…"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted">Live liquidity</dt>
              <dd className="text-lg">{data ? `${fmtUsdc(data.stats.totalLiquidity, 0)} USDC` : "…"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted">Shares outstanding</dt>
              <dd className="text-lg">{data ? fmtUsdc(data.stats.totalShares, 0) : "…"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted">Swap fee</dt>
              <dd className="text-lg">2% <span className="text-xs text-muted">(shown on every quote)</span></dd>
            </div>
          </dl>
        </div>
      </section>

      {/* featured */}
      {featured && featured.length > 0 && (
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Featured by PredArena</h2>
            <span className="text-xs text-muted">Seeded demo markets — trade them now</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {featured.slice(0, 12).map((m) => (
              <MarketCard key={m.pda} m={m} />
            ))}
          </div>
        </section>
      )}

      {/* browser */}
      <section>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-lg font-semibold">Markets</h2>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full border px-3 py-1 text-sm ${
                tab === t.id
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-line text-muted hover:border-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search markets…"
              className="w-44 rounded-full border border-line bg-panel px-3 py-1.5 text-sm outline-none focus:border-accent/60 sm:w-56"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-full border border-line bg-panel px-3 py-1.5 text-sm outline-none focus:border-accent/60"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-no/40 bg-no/10 p-4 text-sm text-no">
            Couldn&apos;t load markets: {error}{" "}
            <button className="underline underline-offset-2" onClick={load}>
              Retry
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl border border-line bg-panel" />
            ))}
          </div>
        ) : data && data.markets.length === 0 ? (
          <div className="rounded-2xl border border-line bg-panel p-8 text-center text-muted">
            <p className="mb-3">No markets match{q ? ` “${q}”` : ""} in this tab.</p>
            <Link href="/create" className="font-semibold text-accent underline underline-offset-2">
              Create the first one →
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data?.markets.map((m) => (
              <MarketCard key={m.pda} m={m} />
            ))}
          </div>
        )}
        {data && (
          <p className="mt-3 text-xs text-muted">
            Showing {data.markets.length} of {data.total} markets · refreshes every 30s · all
            figures read live from devnet
          </p>
        )}
      </section>
    </div>
  );
}
