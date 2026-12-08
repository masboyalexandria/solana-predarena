# PredArena — Prediction Markets on Solana (pm-AMM)

**Trade YES/NO on anything. One tap in.**

PredArena is a prediction-market arena built on the **pm-AMM** — the on-chain
automated market maker for outcome tokens by PREDICT. Every price in the app
is the AMM's live implied probability; every trade, liquidity deposit,
resolution and payout settles on-chain through the pm-AMM program. It is not
a generic DEX with a YES/NO skin: the pm-AMM's Gaussian pricing curve, its
time-decaying liquidity, its YES+NO pair redemption and its multi-outcome
groups are the product.

Built for the Solana **Perps and Prediction Markets** hackathon
(main track + PREDICT bounty). Runs on **Solana devnet** with mock USDC
(mUSDC) — test funds only, nothing of real value moves.

> **▶ Live demo:** https://predarena.vercel.app — tap **Connect wallet →
> Create burner wallet + get test funds**, and you are trading real
> on-chain devnet markets in under a minute (no sign-up, no install).
>
> **▶ Demo video (1:45):** https://youtu.be/0YDjnjcZAGc — burner funded,
> itemised quote, trade settled on-chain, then create → resolve → claim
> on a real 10-minute market.

## Try it in 10 seconds

1. Open the app → **Connect wallet** → **Create burner wallet + get test funds**
   (one tap: generates a devnet keypair in your browser, claims 1,000 mUSDC
   from the pm-AMM faucet, and tops up gas).
2. Pick a market → buy YES or NO. The quote shows the exact fee, average
   price, minimum received and payout if you win — before you sign.
3. **Create** your own market (binary or multi-outcome), seed its price and
   liquidity, trade it, resolve it when it ends, and claim.

Phantom (devnet) is also supported if you prefer your own wallet.

## What works (all verified on devnet with real transactions)

- **Market browser** — every live mUSDC market on the pm-AMM program
  (~2,100 markets indexed), search, sort by shares/liquidity/ending/newest,
  tabs for Live / Ending <24h / Resolved / All, plus a Featured rail of
  PredArena-seeded demo markets.
- **Market pages** — live YES probability (pm-AMM spot price), YES/NO price
  per share, price chart reconstructed from on-chain trade history, vault
  liquidity, shares outstanding, recent trades (parsed from chain), creator
  and mint addresses with explorer links.
- **Trading** — buy/sell YES and NO with exact fee-inclusive quotes computed
  by the official pm-AMM math (the 2% swap fee is shown on every quote,
  with 50% going to the market creator), adjustable slippage, max-buy /
  max-sell shortcuts.
- **Liquidity** — add/remove LP liquidity per market, see your LP position.
- **Pair redemption** — burn YES+NO pairs for 1 USDC each, any time before
  resolution.
- **Market creation** — binary markets with a seeded opening probability and
  seed liquidity in one transaction; **multi-outcome markets** (2–8 outcomes,
  each its own tradable leg) via pm-AMM groups.
- **Resolution & claims** — creators resolve binary markets and multi-outcome
  groups from the UI; winners claim 1 USDC per winning share; the portfolio
  page aggregates positions and claimable payouts across all markets.
- **Burner-first UX** — in-browser devnet wallet (localStorage), one-click
  faucet + gas top-up, Phantom support, mobile-responsive, no sign-up.

End-to-end lifecycle evidence (create → trade → sell → redeem → resolve →
claim, and the multi-outcome equivalent) is logged with transaction
signatures in [`SETUP-LOG.md`](./SETUP-LOG.md). The judge path (fresh
burner → faucet → gas drip → buy filled exactly at quote → portfolio
position) was re-verified end-to-end on 2 Dec 2026. Featured demo
markets are seeded with end dates through 24 Dec 2026 so they stay live
through the judging window (`scripts/seed-markets-v2.cjs`,
`scripts/seed-group-v2.cjs`).

## How the pm-AMM is the core

- **Pricing**: quotes come from the pm-AMM's own math (Gaussian CDF price
  curve with liquidity that decays as `L(t) = L₀·√(T−t)`), reproduced
  exactly in `app/src/lib/pm-amm-helpers.ts` from the SDK's reference
  helpers and cross-checked against on-chain fills (quote accuracy within
  0.004% on test trades).
- **Everything settles on-chain** through `@pm-amm/sdk` (pinned `0.2.0`):
  `createMarket`, `swap`, `addLiquidity`, `removeLiquidity`, `redeemPair`,
  `resolveMarket`, `claimWinnings`, `flows.createGroup`, `flows.resolveGroup`.
- **Prices are probabilities**: a YES share costs the AMM's implied
  probability and pays exactly 1 USDC if YES wins. YES+NO always redeems
  1:1, which anchors the pair price.
- **Fees are explicit**: the program's 2% swap fee (half to LPs/protocol
  side, half to the market creator) is itemised on every quote — never
  hidden in the price.

## Architecture

```
app/                      Next.js 16 (App Router) + React 19 + Tailwind 4
  app/                    pages: / (browser), /market/[pda], /create,
                          /portfolio, /how
  app/api/                server data layer (see below)
  src/lib/server.ts       cached on-chain index: all mUSDC markets, vault
                          liquidity, share supplies, group questions,
                          trade-history reconstruction from parsed txs
  src/lib/wallet.tsx      burner + Phantom wallet, HTTP-polling tx
                          confirmation, faucet + gas-drip client
  src/lib/pm-amm-helpers.ts  exact quote math (official helpers)
scripts/                  devnet E2E tests + market seeding (Node, CJS)
```

The browser never reads market data from RPC directly. A server-side data
layer caches the market index (15s), batches account reads, and rebuilds
trade history from `getSignaturesForAddress` + parsed transactions — so
pages stay fast even though the public devnet RPC is rate-limited, and
quotes are computed locally from server-supplied raw market state.

Program: `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` ·
Collateral (devnet mUSDC): `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`

## Run locally

```bash
cd app
pnpm install
pnpm dev            # http://localhost:3000
# or production:
pnpm build && pnpm start
```

Optional environment (see `app/.env.example`):

- `PREDARENA_BUILDER_SECRET` — devnet keypair (JSON array or base58) used
  only to drip 0.06 devnet SOL of gas to fresh burner wallets when the
  official faucet skips SOL (0.06 covers fees + ATA rent + market
  creation). Without it, gas drip is disabled and the faucet's own SOL
  (when granted) is used.
- `NEXT_PUBLIC_SOLANA_RPC_URL` — defaults to the public devnet RPC.

## Deploy (Vercel)

```bash
cd app
vercel deploy --prod
# set PREDARENA_BUILDER_SECRET in the Vercel project env (devnet key only)
```

Or import the GitHub repo in Vercel with root directory `app/`.
Serverless note: in-memory caches are per-instance — acceptable at demo scale.

## Devnet test scripts

```bash
NODE_PATH=$PWD/app/node_modules node scripts/e2e-test.cjs     # full binary lifecycle
NODE_PATH=$PWD/app/node_modules node scripts/group-e2e.cjs    # multi-outcome lifecycle
NODE_PATH=$PWD/app/node_modules node scripts/judge-sim.cjs    # fresh burner → faucet → trade
NODE_PATH=$PWD/app/node_modules node scripts/seed-markets.cjs # featured demo markets (v1)
NODE_PATH=$PWD/app/node_modules node scripts/seed-markets-v2.cjs # featured v2: live through 24 Dec
NODE_PATH=$PWD/app/node_modules node scripts/seed-group-v2.cjs   # multi-outcome featured v2
```

## Honest limitations

- Devnet + mock USDC only; resolution is manual by the market creator
  (the pm-AMM has no oracle) — the UI says so wherever it matters.
- Price history is reconstructed from recent on-chain transactions
  (seed price + executed trades), not an archive-node feed.
- The burner wallet lives in browser localStorage — fine for test funds,
  not a custody product.
- LP positions are shown per market (no cross-market LP aggregation yet).

## Demo

- **Demo video:** recorded (silent, captioned, 2:20, real devnet flow:
  burner in one tap → trade with fee-shown quote → portfolio →
  multi-outcome → create a 10-minute market → resolve → claim). Watch: https://youtu.be/0YDjnjcZAGc (v2, 105s; v1: https://youtu.be/cp08LQMz4Oo)
- **Live demo:** https://predarena.vercel.app — open it, tap once to create a burner wallet (test USDC + gas arrive automatically), and trade.
- Script: [`docs/demo-script.md`](./docs/demo-script.md).
