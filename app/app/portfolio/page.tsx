"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PublicKey } from "@solana/web3.js";

import Countdown from "@/src/components/Countdown";
import { StatusBadge } from "@/src/components/MarketCard";
import { TxStatus, runTx, type TxState } from "@/src/components/WalletButton";
import { RAW } from "@/src/lib/constants";
import { fmtPct, fmtShares, fmtUsdc } from "@/src/lib/format";
import type { PositionDTO } from "@/src/lib/types";
import { useWallet } from "@/src/lib/wallet";

export default function PortfolioPage() {
  const w = useWallet();
  const [positions, setPositions] = useState<PositionDTO[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [busyPda, setBusyPda] = useState<string | null>(null);
  const [funding, setFunding] = useState(false);

  const load = useCallback(async () => {
    if (!w.publicKey) return;
    setLoading(true);
    // The portfolio read can transiently fail on a cold serverless
    // instance (index build + rate-limited RPC). Retry with backoff
    // before surfacing the error state; only a persistent failure
    // shows the honest error.
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`/api/portfolio?owner=${w.publicKey.toBase58()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as { positions?: PositionDTO[]; error?: string };
        if (!res.ok) throw new Error(json.error ?? "Failed to load portfolio");
        setPositions(json.positions ?? []);
        setError(null);
        setLoading(false);
        return;
      } catch (e) {
        lastErr = e;
        if (attempt < 2)
          await new Promise((r) => setTimeout(r, attempt === 0 ? 1_000 : 2_500));
      }
    }
    setError(lastErr instanceof Error ? lastErr.message : "Failed to load portfolio");
    setLoading(false);
  }, [w.publicKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external data fetch + poll
    void load();
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 20_000);
    return () => clearInterval(t);
  }, [load]);

  const quickStart = async () => {
    const pk = w.createBurner();
    setFunding(true);
    try {
      const res = await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: pk.toBase58() }),
      });
      const data = (await res.json().catch(() => null)) as {
        balances?: { owner: string; sol: number; usdc: number } | null;
      } | null;
      if (data?.balances) w.adoptBalances(data.balances);
      else await w.refreshBalances(pk, true);
    } catch {
      /* balances poll will catch up; the wallet modal can retry funding */
    } finally {
      setFunding(false);
    }
  };

  if (!w.publicKey) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-line bg-panel p-8 text-center">
        <h1 className="text-xl font-bold">Your portfolio</h1>
        <p className="mt-2 text-muted">
          Connect a wallet to see your positions. New here? A burner wallet takes one tap and
          comes with test funds.
        </p>
        <button
          className="mt-4 rounded-full bg-accent px-5 py-2.5 font-semibold text-black hover:brightness-110 disabled:opacity-50"
          onClick={quickStart}
          disabled={funding}
        >
          {funding ? "Setting up…" : "Create burner wallet + get test funds"}
        </button>
      </div>
    );
  }

  const totalValue = positions?.reduce((s, p) => s + p.valueUsdc, 0) ?? 0;
  const totalClaimable = positions?.reduce((s, p) => s + p.claimableUsdc, 0) ?? 0;

  const claim = async (p: PositionDTO) => {
    setBusyPda(p.market.pda);
    const sig = await runTx(
      setTx,
      () => w.getClient().send.claimWinnings(new PublicKey(p.market.pda)),
      `Claimed ${fmtUsdc(p.claimableUsdc)} mUSDC from “${p.market.name}”.`,
    );
    setBusyPda(null);
    if (sig) {
      await load();
      await w.refreshBalances();
    }
  };

  const redeem = async (p: PositionDTO) => {
    setBusyPda(p.market.pda);
    const sig = await runTx(
      setTx,
      () =>
        w
          .getClient()
          .send.redeemPair(new PublicKey(p.market.pda), Math.floor(p.redeemablePairs * RAW)),
      `Redeemed ${fmtShares(p.redeemablePairs)} pairs for ${fmtUsdc(p.redeemablePairs)} mUSDC.`,
    );
    setBusyPda(null);
    if (sig) {
      await load();
      await w.refreshBalances();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Your portfolio</h1>
          <p className="mt-1 break-all font-mono text-sm text-muted">{w.publicKey.toBase58()}</p>
        </div>
        <dl className="flex gap-6 font-mono text-sm">
          <div>
            <dt className="text-[11px] uppercase tracking-wide text-muted">Cash</dt>
            <dd className="text-lg">{w.balances ? fmtUsdc(w.balances.usdc) : "…"} mUSDC</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wide text-muted">Positions value</dt>
            <dd className="text-lg">{fmtUsdc(totalValue)} mUSDC</dd>
          </div>
          {totalClaimable > 0 && (
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted">Claimable</dt>
              <dd className="text-lg text-yes">{fmtUsdc(totalClaimable)} mUSDC</dd>
            </div>
          )}
        </dl>
      </div>

      <TxStatus tx={tx} />
      {error && (
        <div className="rounded-2xl border border-no/40 bg-no/10 p-4 text-sm text-no">
          {error}{" "}
          <button className="underline underline-offset-2" onClick={load}>
            Retry
          </button>
        </div>
      )}

      {loading && !positions ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-line bg-panel" />
          ))}
        </div>
      ) : positions && positions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-panel p-8 text-center text-muted">
          <p className="mb-3">No positions yet. Pick a market and take a side.</p>
          <Link href="/" className="font-semibold text-accent underline underline-offset-2">
            Browse markets →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {positions?.map((p) => (
            <div
              key={p.market.pda}
              className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/market/${p.market.pda}`}
                    className="font-semibold hover:text-accent"
                  >
                    {p.market.groupName ? `${p.market.groupName} — ${p.market.name}` : p.market.name}
                  </Link>
                  <StatusBadge m={p.market} />
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-sm text-muted">
                  <span>
                    YES <span className="text-foreground">{fmtShares(p.yes)}</span>
                  </span>
                  <span>
                    NO <span className="text-foreground">{fmtShares(p.no)}</span>
                  </span>
                  <span>
                    YES price <span className="text-foreground">{fmtPct(p.market.price)}</span>
                  </span>
                  {p.market.status === "live" && (
                    <span>
                      Ends in <Countdown endTs={p.market.endTs} className="text-foreground" />
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="font-mono text-lg">{fmtUsdc(p.valueUsdc)}</div>
                  <div className="text-[11px] uppercase tracking-wide text-muted">mUSDC value</div>
                </div>
                {p.claimableUsdc > 0 && (
                  <button
                    onClick={() => claim(p)}
                    disabled={busyPda === p.market.pda}
                    className="rounded-xl bg-yes px-4 py-2 font-semibold text-black hover:brightness-110 disabled:opacity-50"
                  >
                    Claim {fmtUsdc(p.claimableUsdc)}
                  </button>
                )}
                {p.redeemablePairs > 0 && (
                  <button
                    onClick={() => redeem(p)}
                    disabled={busyPda === p.market.pda}
                    className="rounded-xl border border-line px-4 py-2 text-sm hover:border-accent/60 disabled:opacity-50"
                  >
                    Redeem {fmtShares(p.redeemablePairs)} pairs
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted">
        Values are mark-to-market at current pm-AMM prices. Winning shares settle at exactly 1
        mUSDC; YES+NO pairs redeem 1:1 any time before resolution.
      </p>
    </div>
  );
}
