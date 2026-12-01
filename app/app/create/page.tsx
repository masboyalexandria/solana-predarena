"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { TxStatus, runTx, type TxState } from "@/src/components/WalletButton";
import { bytesOf, fmtPct, fmtUsdc } from "@/src/lib/format";
import { useWallet } from "@/src/lib/wallet";

const DURATIONS: { label: string; secs: number }[] = [
  { label: "10 min (demo)", secs: 600 },
  { label: "1 hour", secs: 3600 },
  { label: "6 hours", secs: 6 * 3600 },
  { label: "24 hours", secs: 86400 },
  { label: "3 days", secs: 3 * 86400 },
  { label: "7 days", secs: 7 * 86400 },
];

export default function CreatePage() {
  const w = useWallet();
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [duration, setDuration] = useState(86400);
  const [customHours, setCustomHours] = useState("");
  const [seedPct, setSeedPct] = useState(50);
  const [seedUsdc, setSeedUsdc] = useState("100");
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [funding, setFunding] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const qBytes = bytesOf(question.trim());
  const qValid = qBytes >= 1 && qBytes <= 64;
  const customSecs = Math.floor((Number(customHours) || 0) * 3600);
  const durationSecs = customHours ? customSecs : duration;
  const durationValid = durationSecs >= 300;
  const seedNum = Number(seedUsdc) || 0;
  const usdcBal = w.balances?.usdc ?? 0;
  const solBal = w.balances?.sol ?? 0;
  const canAfford = seedNum <= usdcBal && solBal >= 0.05;

  const fund = async () => {
    if (!w.publicKey) return;
    setFunding(true);
    try {
      await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: w.publicKey.toBase58() }),
      });
      await w.refreshBalances();
    } finally {
      setFunding(false);
    }
  };

  const create = async () => {
    let pda = "";
    const sig = await runTx(
      setTx,
      async () => {
        const res = await w.getClient().send.createMarket({
          name: question.trim(),
          durationSecs,
          initialPriceBps: Math.round(seedPct * 100),
          depositUsdc: seedNum > 0 ? seedNum : undefined,
        });
        pda = res.marketPda;
        return res.signature;
      },
      "Market created — opening it now…",
    );
    if (sig && pda) {
      await w.refreshBalances();
      setTimeout(() => router.push(`/market/${pda}`), 900);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Create a market</h1>
        <p className="mt-1 text-muted">
          Ask a yes/no question, seed the opening price, add liquidity — the pm-AMM prices every
          trade from there. You resolve the market after it ends, and you earn 50% of the 2% swap
          fee as creator.
        </p>
      </div>

      <section className="space-y-5 rounded-2xl border border-line bg-panel p-5">
        <div>
          <label className="text-xs uppercase tracking-wide text-muted">Question</label>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Will SOL close above $100 this week?"
            className="mt-1 w-full rounded-xl border border-line bg-panel-2 px-3 py-2.5 outline-none focus:border-accent/60"
          />
          <div className={`mt-1 text-xs ${qBytes > 64 ? "text-no" : "text-muted"}`}>
            {qBytes}/64 bytes{qBytes > 64 ? " — too long for the on-chain name field" : ""}
          </div>
        </div>

        <div>
          <label className="text-xs uppercase tracking-wide text-muted">Trading duration</label>
          <div className="mt-1 flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button
                key={d.secs}
                onClick={() => {
                  setDuration(d.secs);
                  setCustomHours("");
                }}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  !customHours && duration === d.secs
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-line text-muted hover:border-muted hover:text-foreground"
                }`}
              >
                {d.label}
              </button>
            ))}
            <span className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-sm">
              <input
                type="number"
                min="0"
                step="any"
                value={customHours}
                onChange={(e) => setCustomHours(e.target.value)}
                placeholder="custom"
                className="w-16 bg-transparent font-mono outline-none"
              />
              <span className="text-muted">hours</span>
            </span>
          </div>
          {!durationValid && (
            <p className="mt-1 text-xs text-no">Minimum duration is 5 minutes (300s on-chain).</p>
          )}
          {durationValid && nowMs !== null && (
            <p className="mt-1 text-xs text-muted">
              Trading ends{" "}
              {new Date(nowMs + durationSecs * 1000).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                timeZoneName: "short",
              })}
            </p>
          )}
        </div>

        <div>
          <label className="text-xs uppercase tracking-wide text-muted">
            Opening YES probability — <span className="font-mono text-foreground">{fmtPct(seedPct / 100, 0)}</span>
          </label>
          <input
            type="range"
            min={1}
            max={99}
            value={seedPct}
            onChange={(e) => setSeedPct(Number(e.target.value))}
            className="mt-2 w-full accent-[#f5b544]"
          />
          <div className="flex justify-between text-[11px] text-muted">
            <span>1% (long shot)</span>
            <span>50% (coin flip)</span>
            <span>99% (near certain)</span>
          </div>
        </div>

        <div>
          <label className="text-xs uppercase tracking-wide text-muted">
            Seed liquidity (mUSDC)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={seedUsdc}
            onChange={(e) => setSeedUsdc(e.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-panel-2 px-3 py-2.5 font-mono outline-none focus:border-accent/60"
          />
          <p className="mt-1 text-xs text-muted">
            Deposited in the same transaction. More liquidity = deeper market, less slippage. You
            can withdraw later. {w.publicKey && <>Balance: {fmtUsdc(usdcBal)} mUSDC.</>}
          </p>
        </div>

        <div className="rounded-xl bg-panel-2 p-3 font-mono text-[13px]">
          <div className="flex justify-between">
            <span className="text-muted">Seed liquidity</span>
            <span>{fmtUsdc(seedNum)} mUSDC</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Rent + fees (est.)</span>
            <span>~0.05 devnet SOL</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Your creator fee share</span>
            <span>1% of every swap (half of 2%)</span>
          </div>
        </div>

        {!w.publicKey ? (
          <button
            className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-black hover:brightness-110"
            onClick={() => w.createBurner()}
          >
            Create burner wallet to continue
          </button>
        ) : !canAfford ? (
          <button
            onClick={fund}
            disabled={funding}
            className="w-full rounded-xl bg-yes px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-50"
          >
            {funding ? "Claiming…" : "Get test funds (1,000 mUSDC + gas)"}
          </button>
        ) : (
          <button
            onClick={create}
            disabled={!qValid || !durationValid || tx.phase === "sending"}
            className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-50"
          >
            {tx.phase === "sending" ? "Creating…" : "Create market"}
          </button>
        )}
        <TxStatus tx={tx} />
      </section>

      <section className="rounded-2xl border border-line bg-panel p-5 text-sm text-muted">
        <h2 className="mb-2 font-semibold text-foreground">Creator responsibilities</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Resolution is manual: after trading ends, you pick the winner on the market page.</li>
          <li>Write questions with an unambiguous, checkable outcome and a clear deadline.</li>
          <li>Traders trust your resolution — markets you abandon stay unresolved and unclaimable.</li>
          <li>Everything here is devnet test funds. No real money is at stake.</li>
        </ul>
      </section>
    </div>
  );
}
