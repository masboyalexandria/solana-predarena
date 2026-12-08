"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { solscanAccount, solscanTx } from "@/src/lib/constants";
import { fmtUsdc, shortAddr } from "@/src/lib/format";
import { useWallet } from "@/src/lib/wallet";

export interface TxState {
  phase: "idle" | "sending" | "done" | "error";
  sig?: string;
  message?: string;
}

export function TxStatus({ tx }: { tx: TxState }) {
  if (tx.phase === "idle") return null;
  if (tx.phase === "sending")
    return (
      <div className="rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-muted">
        Sending transaction… (confirming on devnet)
      </div>
    );
  if (tx.phase === "error")
    return (
      <div className="rounded-lg border border-no/40 bg-no/10 px-3 py-2 text-sm text-no">
        {tx.message ?? "Transaction failed."}
      </div>
    );
  return (
    <div className="rounded-lg border border-yes/40 bg-yes/10 px-3 py-2 text-sm text-yes">
      {tx.message ?? "Confirmed."}{" "}
      {tx.sig && (
        <a
          className="underline underline-offset-2 hover:text-foreground"
          href={solscanTx(tx.sig)}
          target="_blank"
          rel="noreferrer"
        >
          View on Solscan
        </a>
      )}
    </div>
  );
}

/** Run an async tx action, tracking status. Returns the signature or null. */
export async function runTx(
  setTx: (t: TxState) => void,
  fn: () => Promise<string>,
  doneMessage: string,
): Promise<string | null> {
  setTx({ phase: "sending" });
  try {
    const sig = await fn();
    setTx({ phase: "done", sig, message: doneMessage });
    return sig;
  } catch (e) {
    setTx({ phase: "error", message: friendlyError(e) });
    return null;
  }
}

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/SlippageExceeded|6007/.test(msg))
    return "Price moved beyond your slippage tolerance. Refresh the quote and try again.";
  if (/insufficient|InsufficientFunds|0x1\b/.test(msg))
    return "Insufficient balance for this transaction (check mUSDC and devnet SOL for fees).";
  if (/MarketExpired|expired/i.test(msg)) return "This market has ended — trading is closed.";
  if (/MarketResolved|resolved/i.test(msg)) return "This market is already resolved.";
  if (/User rejected|rejected the request/i.test(msg)) return "Transaction rejected in wallet.";
  if (/429|Too Many Requests/.test(msg))
    return "Devnet RPC is rate-limiting. Wait a few seconds and retry.";
  return msg.length > 220 ? `${msg.slice(0, 220)}…` : msg;
}

export default function WalletButton() {
  const w = useWallet();
  const [open, setOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [funding, setFunding] = useState(false);
  const [fundMsg, setFundMsg] = useState<string | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [copied, setCopied] = useState(false);

  // Escape closes the wallet modal (backdrop click and the ✕ button too).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const fund = async (pkOverride?: { toBase58: () => string }) => {
    const pk = pkOverride ?? w.publicKey;
    if (!pk) return;
    setFunding(true);
    setFundMsg(null);
    // The funding route is idempotent (balance checks + drip throttles),
    // so retry transient failures — a single attempt once stranded a
    // fresh burner at 0 mUSDC when the route timed out mid-flight.
    type FundData = {
      faucet?: { status: number; body?: { ok?: boolean; amount?: number; error?: string } };
      dripSig?: string | null;
      dripError?: string | null;
      usdcDripSig?: string | null;
      balances?: { owner: string; sol: number; usdc: number } | null;
    };
    let data: FundData | null = null;
    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        if (attempt > 1) setFundMsg(`Funding still in progress — retrying (${attempt}/3)…`);
        const res = await fetch("/api/faucet", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ wallet: pk.toBase58() }),
        });
        data = (await res.json().catch(() => null)) as FundData | null;
        if (!data) throw new Error(`funding request failed (${res.status})`);
        const b = data.balances;
        if (b && b.usdc >= 100 && b.sol >= 0.004) break;
        if (attempt < 3) await new Promise((r) => setTimeout(r, 2500));
      } catch (e) {
        lastErr = e;
        if (attempt < 3) await new Promise((r) => setTimeout(r, 2500));
      }
    }
    try {
      if (!data) throw lastErr instanceof Error ? lastErr : new Error("funding failed");
      const parts: string[] = [];
      if (data.faucet?.body?.ok) parts.push(`Faucet sent ${data.faucet.body.amount ?? 1000} mUSDC.`);
      else if (data.usdcDripSig)
        parts.push("Faucet is capped today — PredArena sent a 100 mUSDC starter drip instead.");
      else if (data.faucet?.status === 429) parts.push("Faucet rate-limited (1 claim/hour per wallet).");
      else parts.push("Faucet claim did not go through — try again shortly.");
      if (data.dripSig) parts.push("PredArena dripped 0.06 devnet SOL for fees.");
      if (data.dripError) parts.push(`Gas drip: ${data.dripError}`);
      setFundMsg(parts.join(" "));
      if (data.balances) w.adoptBalances(data.balances);
      else await w.refreshBalances(undefined, true);
    } catch (e) {
      setFundMsg(friendlyError(e));
    } finally {
      setFunding(false);
    }
  };

  return (
    <>
      {w.publicKey ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full border border-line bg-panel-2 px-3 py-1.5 text-sm hover:border-accent/60"
        >
          <span className="h-2 w-2 rounded-full bg-yes" />
          <span className="font-mono">{shortAddr(w.publicKey.toBase58())}</span>
          <span className="hidden font-mono text-muted sm:inline">
            {w.balances ? `${fmtUsdc(w.balances.usdc)} mUSDC` : "…"}
          </span>
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-black hover:brightness-110"
        >
          Connect wallet
        </button>
      )}

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col rounded-2xl border border-line bg-panel">
            <div className="flex shrink-0 items-center justify-between px-5 pb-4 pt-5">
              <h2 className="text-lg font-semibold">Wallet</h2>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="-mr-1 rounded-lg px-2 py-1 text-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">

            {w.publicKey ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-line bg-panel-2 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono break-all">{w.publicKey.toBase58()}</span>
                    <a
                      className="shrink-0 text-accent underline underline-offset-2"
                      href={solscanAccount(w.publicKey.toBase58())}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Solscan
                    </a>
                  </div>
                  <div className="mt-2 flex gap-4 font-mono text-muted">
                    <span>
                      mUSDC{" "}
                      <span className="text-foreground">
                        {w.balances ? fmtUsdc(w.balances.usdc) : "…"}
                      </span>
                    </span>
                    <span>
                      SOL{" "}
                      <span className="text-foreground">
                        {w.balances ? w.balances.sol.toFixed(4) : "…"}
                      </span>
                    </span>
                    <span className="ml-auto">{w.kind === "burner" ? "burner" : "Phantom"}</span>
                  </div>
                </div>

                <button
                  onClick={() => void fund()}
                  disabled={funding}
                  className="w-full rounded-xl bg-yes px-4 py-2.5 font-semibold text-black hover:brightness-110 disabled:opacity-50"
                >
                  {funding ? "Claiming…" : "Get test funds (1,000 mUSDC + gas)"}
                </button>
                {fundMsg && <p className="text-sm text-muted">{fundMsg}</p>}

                {w.kind === "burner" && (
                  <div className="rounded-xl border border-line p-3 text-sm">
                    <p className="text-muted">
                      This burner key lives only in your browser (devnet test funds — never use it
                      for real assets). Export it to reuse the same wallet elsewhere.
                    </p>
                    {showSecret ? (
                      <div className="mt-2 flex items-center gap-2">
                        <code className="min-w-0 flex-1 truncate rounded bg-black/40 px-2 py-1 font-mono text-xs">
                          {w.exportBurner()}
                        </code>
                        <button
                          className="shrink-0 rounded border border-line px-2 py-1 text-xs hover:border-accent/60"
                          onClick={() => {
                            const s = w.exportBurner();
                            if (s) void navigator.clipboard.writeText(s);
                            setCopied(true);
                          }}
                        >
                          {copied ? "Copied" : "Copy"}
                        </button>
                      </div>
                    ) : (
                      <button
                        className="mt-2 text-accent underline underline-offset-2"
                        onClick={() => setShowSecret(true)}
                      >
                        Show secret key
                      </button>
                    )}
                  </div>
                )}

                <button
                  onClick={() => {
                    w.disconnect();
                    setOpen(false);
                  }}
                  className="w-full rounded-xl border border-line px-4 py-2 text-sm hover:border-no/60 hover:text-no"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  PredArena runs on Solana <strong className="text-foreground">devnet</strong> with
                  mock USDC. The fastest way in: a one-tap burner wallet, funded automatically.
                </p>
                <button
                  className="w-full rounded-xl bg-accent px-4 py-2.5 font-semibold text-black hover:brightness-110"
                  onClick={() => {
                    const pk = w.createBurner();
                    setError(null);
                    // Fund immediately — the modal promises a burner
                    // "funded automatically", and closing the modal
                    // before clicking Get test funds stranded judges
                    // at 0 mUSDC.
                    void fund(pk);
                  }}
                >
                  Create burner wallet
                </button>
                {w.phantomAvailable && (
                  <button
                    className="w-full rounded-xl border border-line px-4 py-2.5 font-semibold hover:border-accent/60"
                    onClick={() =>
                      w.connectPhantom().catch((e) => setError(friendlyError(e)))
                    }
                  >
                    Connect Phantom (set network to Devnet)
                  </button>
                )}
                <div className="pt-1">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Import burner secret (base58 or JSON array)
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder="Paste secret key…"
                      className="min-w-0 flex-1 rounded-lg border border-line bg-panel-2 px-3 py-2 font-mono text-sm outline-none focus:border-accent/60"
                    />
                    <button
                      className="shrink-0 rounded-lg border border-line px-3 py-2 text-sm hover:border-accent/60"
                      onClick={() => {
                        try {
                          w.importBurner(importText);
                          setError(null);
                          setImportText("");
                        } catch (e) {
                          setError(friendlyError(e));
                        }
                      }}
                    >
                      Import
                    </button>
                  </div>
                </div>
                {error && <p className="text-sm text-no">{error}</p>}
              </div>
            )}
            </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
