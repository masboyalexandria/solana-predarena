"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";

import Countdown from "@/src/components/Countdown";
import { StatusBadge } from "@/src/components/MarketCard";
import PriceChart from "@/src/components/PriceChart";
import TradeBox from "@/src/components/TradeBox";
import { solscanAccount, solscanTx } from "@/src/lib/constants";
import { fmtDate, fmtDateShort, fmtPct, fmtPrice, fmtUsdc, shortAddr } from "@/src/lib/format";
import type { MarketDetailDTO } from "@/src/lib/types";

export default function MarketPage({ params }: { params: Promise<{ pda: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-2/3 animate-pulse rounded bg-panel" />
          <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
            <div className="h-80 animate-pulse rounded-2xl border border-line bg-panel" />
            <div className="h-80 animate-pulse rounded-2xl border border-line bg-panel" />
          </div>
        </div>
      }
    >
      <MarketDetail params={params} />
    </Suspense>
  );
}

function MarketDetail({ params }: { params: Promise<{ pda: string }> }) {
  const { pda } = use(params);
  const [data, setData] = useState<MarketDetailDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/market/${pda}`, { cache: "no-store" });
      const json = (await res.json()) as MarketDetailDTO & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to load market");
      setData(json);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load market");
    } finally {
      setLoading(false);
    }
  }, [pda]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external data fetch + poll
    void load();
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 30_000);
    return () => clearInterval(t);
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-2/3 animate-pulse rounded bg-panel" />
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="h-80 animate-pulse rounded-2xl border border-line bg-panel" />
          <div className="h-80 animate-pulse rounded-2xl border border-line bg-panel" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-no/40 bg-no/10 p-6 text-no">
        <p>Couldn&apos;t load this market: {error ?? "not found"}</p>
        <Link href="/" className="mt-2 inline-block font-semibold underline underline-offset-2">
          ← Back to markets
        </Link>
      </div>
    );
  }

  const yesPct = Math.round(data.price * 100);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/" className="text-sm text-muted hover:text-accent">
          ← All markets
        </Link>
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <h1 className="max-w-3xl text-2xl font-bold leading-tight sm:text-3xl">{data.name}</h1>
          {data.group && (
            <p className="mt-1 max-w-3xl text-muted">
              Outcome of: <span className="text-foreground">“{data.group.name}”</span>
            </p>
          )}
          <StatusBadge m={data} />
          {data.featured && (
            <span className="rounded bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
              PredArena featured
            </span>
          )}
          {data.isGroupLeg && (
            <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-muted">
              multi-outcome leg
            </span>
          )}
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-4">
          {/* price + chart */}
          <section className="rounded-2xl border border-line bg-panel p-4">
            <div className="mb-3 flex flex-wrap items-end gap-x-8 gap-y-2">
              <div>
                <div className="font-mono text-4xl font-bold text-yes">{fmtPct(data.price)}</div>
                <div className="text-[11px] uppercase tracking-wide text-muted">
                  YES probability (pm-AMM price)
                </div>
              </div>
              <div className="font-mono text-sm">
                <span className="text-yes">YES {fmtPrice(data.price)}</span>
                <span className="text-muted"> · </span>
                <span className="text-no">NO {fmtPrice(1 - data.price)}</span>
                <div className="text-[11px] text-muted">winning share pays 1 USDC</div>
              </div>
              <div className="ml-auto text-right">
                {data.status === "live" ? (
                  <>
                    <div className="font-mono text-lg">
                      <Countdown endTs={data.endTs} />
                    </div>
                    <div className="text-[11px] uppercase tracking-wide text-muted">
                      until trading ends
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-mono text-lg">{fmtDate(data.endTs)}</div>
                    <div className="text-[11px] uppercase tracking-wide text-muted">
                      trading ended
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-no/40">
              <div className="h-full bg-yes transition-all" style={{ width: `${yesPct}%` }} />
            </div>
            <PriceChart points={data.history} />
            <p className="mt-1 text-[11px] text-muted">
              Chart: seed price + executed trade prices reconstructed from on-chain transactions.
            </p>
          </section>

          {/* stats */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "Liquidity (vault)",
                value: data.liquidityUsdc !== null ? `${fmtUsdc(data.liquidityUsdc)} USDC` : "—",
              },
              { label: "Shares outstanding", value: fmtUsdc(data.shares) },
              { label: "Opened", value: fmtDateShort(data.startTs) },
              {
                label: "Seed price",
                value: data.seedBps > 0 ? fmtPct(data.seedBps / 10_000, 0) : "50%",
              },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-panel p-3">
                <div className="text-[11px] uppercase tracking-wide text-muted">{s.label}</div>
                <div className="mt-1 font-mono text-sm">{s.value}</div>
              </div>
            ))}
          </section>

          {/* sibling legs for multi-outcome markets */}
          {data.group && (
            <section className="rounded-2xl border border-line bg-panel p-4">
              <h2 className="mb-1 font-semibold">Outcomes — “{data.group.name}”</h2>
              <p className="mb-3 text-sm text-muted">
                One of these outcomes wins. Each leg trades as its own YES/NO market on the pm-AMM,
                so leg prices are independent and can drift from a 100% total (currently{" "}
                {fmtPct(data.group.legs.reduce((s, l) => s + l.price, 0), 0)}). At resolution the
                winning leg pays 1 mUSDC per share and every other leg settles NO.
              </p>
              <ul className="space-y-2">
                {data.group.legs.map((l) => (
                  <li key={l.pda}>
                    <Link
                      href={`/market/${l.pda}`}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                        l.pda === data.pda
                          ? "border-accent bg-accent/10"
                          : "border-line bg-panel-2 hover:border-accent/50"
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate font-medium">{l.name}</span>
                      {l.winner === "yes" && (
                        <span className="rounded bg-yes/20 px-2 py-0.5 text-[11px] font-bold text-yes">
                          WINNER
                        </span>
                      )}
                      <span className="font-mono text-yes">{fmtPct(l.price)}</span>
                      <span className="hidden h-2 w-24 overflow-hidden rounded-full bg-no/40 sm:block">
                        <span
                          className="block h-full bg-yes"
                          style={{ width: `${Math.round(l.price * 100)}%` }}
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* recent trades */}
          <section className="rounded-2xl border border-line bg-panel p-4">
            <h2 className="mb-3 font-semibold">Recent trades</h2>
            {data.trades.length === 0 ? (
              <p className="text-sm text-muted">
                No trades yet on this market — be the first to move the price.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
                      <th className="py-2 pr-3 font-medium">Side</th>
                      <th className="py-2 pr-3 font-medium">Size</th>
                      <th className="py-2 pr-3 font-medium">YES price</th>
                      <th className="py-2 pr-3 font-medium">Trader</th>
                      <th className="py-2 font-medium">When</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {data.trades.slice(0, 15).map((t) => (
                      <tr key={t.signature} className="border-b border-line/50">
                        <td className={`py-2 pr-3 font-bold ${t.side === "yes" ? "text-yes" : "text-no"}`}>
                          {t.side.toUpperCase()}
                        </td>
                        <td className="py-2 pr-3">{fmtUsdc(t.usdc)} USDC</td>
                        <td className="py-2 pr-3">{fmtPct(t.price)}</td>
                        <td className="py-2 pr-3">
                          <a
                            className="hover:text-accent"
                            href={solscanTx(t.signature)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {shortAddr(t.trader)}
                          </a>
                        </td>
                        <td className="py-2 text-muted">{fmtDateShort(t.ts)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* on-chain facts */}
          <section className="rounded-2xl border border-line bg-panel p-4 text-sm">
            <h2 className="mb-2 font-semibold">On-chain details</h2>
            <dl className="space-y-1 font-mono text-[13px]">
              {[
                ["Market", data.pda],
                ["Creator (resolver)", data.authority],
                ["YES mint", data.yesMint],
                ["NO mint", data.noMint],
              ].map(([label, addr]) => (
                <div key={label} className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-muted">{label}</dt>
                  <dd className="min-w-0 truncate">
                    <a
                      className="block truncate hover:text-accent"
                      href={solscanAccount(addr)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {addr}
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-muted">
              Resolution is manual: the market creator picks the winner after trading ends (pm-AMM
              has no oracle). YES+NO pairs can always be redeemed 1:1 for USDC before resolution.
            </p>
          </section>
        </div>

        <div className="min-w-0">
          <TradeBox dto={data} onTraded={load} />
        </div>
      </div>
    </div>
  );
}
