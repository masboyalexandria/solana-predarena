import Link from "next/link";

export const metadata = {
  title: "How it works — PredArena",
  description:
    "How PredArena prices prediction markets with the pm-AMM: dynamic liquidity, exact quotes, fees, resolution and settlement.",
};

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "The 30-second version",
    body: (
      <>
        <p>
          Every market asks a yes/no question. You buy <strong>YES</strong> or <strong>NO</strong>{" "}
          shares with USDC. The price of a share is the market&apos;s implied probability: YES at
          62¢ means the market thinks YES is 62% likely. When the market resolves, each winning
          share pays exactly <strong>1 USDC</strong> and losing shares pay 0. Buy YES at 62¢ and
          you make ~61% if you&apos;re right.
        </p>
        <p>
          You can sell anytime before the market ends, and a YES+NO pair can always be redeemed
          1:1 for USDC — the two sides are fully collateralized by the market vault at all times.
        </p>
      </>
    ),
  },
  {
    title: "Why a pm-AMM (not an order book, not a generic AMM)",
    body: (
      <>
        <p>
          Prediction markets break generic AMMs: liquidity should concentrate where the price
          actually moves, and it should wind down as the event approaches — a market with an hour
          left doesn&apos;t need the same depth as one with a month left. The{" "}
          <strong>pm-AMM</strong> (by PREDICT Spark) is built for exactly this: its effective
          liquidity decays like L₀·√(T−t) toward the deadline, so quotes stay tight near the
          current probability and slippage is spent where it matters.
        </p>
        <p>
          PredArena uses the pm-AMM as its pricing core — every quote, trade and settlement goes
          through the deployed program (
          <code className="font-mono text-[13px]">GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y</code>
          ). Nothing is mocked: markets, prices, positions and payouts are all live on-chain
          state.
        </p>
      </>
    ),
  },
  {
    title: "Exact quotes, honest fees",
    body: (
      <>
        <p>
          The pm-AMM charges a <strong>2% fee on the USDC leg</strong> of each swap (split between
          the protocol DAO and the market creator; YES↔NO swaps are free). PredArena shows the fee
          on every quote before you sign — no surprises.
        </p>
        <p>
          Quotes are computed with the program&apos;s own math, including the liquidity accrual
          that happens between trades, so the number you see is the number the program will
          execute (within your slippage tolerance). We verified this end-to-end: a 10 mUSDC buy
          quoted 15.8981 YES and filled 15.8975.
        </p>
      </>
    ),
  },
  {
    title: "Resolution: manual, by the creator",
    body: (
      <>
        <p>
          The pm-AMM has no oracle. When trading ends, the market&apos;s creator resolves it by
          picking the winning side. That&apos;s a trust assumption, and PredArena surfaces it
          instead of hiding it: every market page names its creator, and creators who abandon
          their markets leave them visibly unresolved.
        </p>
        <p>
          Settlement itself is trustless: the program checks solvency on every swap, winning
          shares pay 1 USDC from the vault, and claims burn both sides atomically.
        </p>
      </>
    ),
  },
  {
    title: "Liquidity providers",
    body: (
      <>
        <p>
          Anyone can deposit USDC into a market to deepen it. Deposits scale the pool while
          preserving the current price; LPs earn from trading flow and can withdraw before
          resolution. Market creators seed the opening price (1–99%) with their first deposit.
        </p>
      </>
    ),
  },
  {
    title: "Devnet, burner wallets, and test funds",
    body: (
      <>
        <p>
          PredArena runs on Solana <strong>devnet</strong> with mock USDC (mUSDC) — nothing of
          real value moves. To make trying it instant, the app creates a{" "}
          <strong>burner wallet</strong> in your browser and funds it from the official pm-AMM
          faucet (1,000 mUSDC), plus a tiny devnet SOL drip for fees. Your burner key never leaves
          your browser; export it if you want to reuse it. Phantom works too — just switch its
          network to Devnet.
        </p>
      </>
    ),
  },
];

export default function HowPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">How PredArena works</h1>
        <p className="mt-2 text-muted">
          A prediction-market arena priced by the pm-AMM — the AMM built for prediction markets.
        </p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-4">
        {[
          ["1", "Get test funds", "One tap: burner wallet + 1,000 mUSDC from the faucet."],
          ["2", "Take a side", "Buy YES or NO at the live AMM price. Fee shown upfront."],
          ["3", "Trade the move", "Sell anytime, or redeem YES+NO pairs 1:1."],
          ["4", "Get paid", "Creator resolves; winning shares claim 1 USDC each."],
        ].map(([n, t, d]) => (
          <li key={n} className="rounded-2xl border border-line bg-panel p-4">
            <div className="font-mono text-2xl font-bold text-accent">{n}</div>
            <div className="mt-1 font-semibold">{t}</div>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </li>
        ))}
      </ol>

      {SECTIONS.map((s) => (
        <section key={s.title} className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="mb-2 text-lg font-semibold">{s.title}</h2>
          <div className="space-y-2 text-[15px] leading-relaxed text-muted [&_strong]:text-foreground">
            {s.body}
          </div>
        </section>
      ))}

      <div className="flex flex-wrap gap-3 pb-4">
        <Link
          href="/"
          className="rounded-full bg-accent px-5 py-2.5 font-semibold text-black hover:brightness-110"
        >
          Browse markets
        </Link>
        <Link
          href="/create"
          className="rounded-full border border-line px-5 py-2.5 font-semibold hover:border-accent/60"
        >
          Create a market
        </Link>
      </div>
    </div>
  );
}
