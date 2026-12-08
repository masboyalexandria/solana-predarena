# PredArena — Hub Submission Update (strengthened text, 8 Dec 2026)

Hub: hackathons.solana.com · submissionId `529869c3-3e91-4c68-8b34-dd18c9a7c022`
(status `submitted` since 7 Dec 22:51 WITA) · deadline 9 Dec 2026 05:00 WITA.
This file is the ready-to-paste replacement text. A browser session on the
hub account (@masboy24) must open the existing submission, replace the
fields below, save, and read the saved record back. Bounty PREDICT is
already attached — do not change the bounty selection.

## Field mapping (what to change on the hub)

| Hub field | Action |
|---|---|
| Project name | Keep: `PredArena` |
| Tagline / one-liner | Replace with the tagline below |
| Description | Replace entirely with the Description below |
| Demo / live URL | Keep: `https://predarena.vercel.app/` |
| GitHub URL | Keep: `https://github.com/masboyalexandria/solana-predarena` |
| Video URL | Keep: `https://youtu.be/0YDjnjcZAGc` |
| Bounty selection | Keep: PREDICT (already attached) |
| Contact | Keep as submitted (Telegram @ramone_01) |

The three traction slots in the Description are FILLED with tonight's
verified devnet test-activity numbers (8 Dec 2026 run; evidence in
`evidence/traction-2026-12-08.json`). The text is ready to save as-is.
Never describe test activity as organic users.

## Tagline (replace)

Prediction markets on Solana where the pm-AMM is the product: every price
is a live implied probability, every trade settles on-chain, and anyone is
trading in one tap with a burner wallet.

## Description (replace entirely)

**▶ Try it live: https://predarena.vercel.app** — tap *Connect wallet →
Create burner wallet + get test funds* and you are trading real on-chain
devnet markets in under a minute. No sign-up, no install.
**▶ Watch it (1:45): https://youtu.be/0YDjnjcZAGc** — burner funded,
itemised quote, trade settled on-chain, then create → resolve → claim on a
real 10-minute market.
**Code: https://github.com/masboyalexandria/solana-predarena**

PredArena is a prediction-market arena built entirely on PREDICT's pm-AMM.
The AMM is not a component we integrated — it is the product: its Gaussian
pricing curve sets every YES/NO price as a live implied probability, its
time-decaying liquidity shapes every quote, its YES+NO pair redemption
anchors the pair price at 1 USDC, and its multi-outcome groups power our
multi-leg markets. All trading, liquidity, resolution and payouts settle
on-chain through `@pm-amm/sdk` on Solana devnet.

### Why the pm-AMM

Prediction markets fail in two places: empty books on long-tail questions,
and prices that stop meaning "probability". The pm-AMM fixes both, and
PredArena is built around exactly those mechanics:

- **vs an order book** — a book needs a counterparty on the other side.
  PredArena indexes every live mUSDC market on the program; most
  long-tail questions would sit with an empty book and no trade at all.
  The pm-AMM gives every market a live two-sided price from the moment
  it is seeded, so a one-tap burner wallet can trade any of them
  instantly — no maker, no waiting, no spread negotiation.
- **vs LMSR** — LMSR's liquidity is constant and its worst-case loss is
  an operator subsidy (`b·ln n`) that someone must fund up front. The
  pm-AMM instead decays liquidity as `L(t) = L₀·√(T−t)`: exposure
  shrinks as expiry approaches and the outcome gets clearer, so
  permissionless LPs can provide liquidity without underwriting a
  fixed worst case. PredArena seeds opening price + liquidity in one
  transaction and shows LP positions per market.
- **vs a constant-product AMM** — `x·y=k` prices are unbounded and
  drift away from probability semantics at the extremes; outcome
  tokens must live in [0, 1] and sum to 1. The pm-AMM's Gaussian curve
  (price = Φ((y−x)/L)) keeps YES in (0, 1) by construction, and
  YES+NO pair redemption at 1 USDC anchors the pair — so the number
  on screen *is* the market's probability, which is the whole point
  of a prediction market.
- **vs parimutuel** — parimutuel pools settle once, at the end: no
  exit, no live price signal, no way to change your mind. The pm-AMM
  gives continuous tradable prices — buy, sell, or redeem a YES+NO
  pair for 1 USDC at any time before resolution. PredArena's market
  pages, charts and portfolio all read that live price.

What this makes possible in PredArena specifically: instant trading on
any of the ~2,000 live markets PredArena indexes from a fresh burner wallet; multi-outcome
markets (2–8 legs) through pm-AMM groups, settled as one event; quotes
that reproduce the program's exact math — the 2% swap fee, average
price, minimum received and payout-if-you-win are itemised before
signing (verified within 0.004% of on-chain fills); and a full
create → seed → trade → resolve → claim lifecycle anyone can run.

### Traction (honest, devnet)

PredArena is a devnet product with mock USDC, so our traction is
on-chain test activity, stated plainly as such — not organic users:

- 37 test trades executed on devnet through the live app's own
  trade path on 8 Dec 2026 (30 buys, 7 sells), every one recorded
  with its transaction signature in the repo evidence
  (`evidence/traction-2026-12-08.json`); 13 sampled signatures
  re-verified on-chain (all confirmed, no errors)
- 5 funded burner/test wallets traded across 11 markets (8 Featured
  plus 3 new markets created through the app the same night);
  total test volume 942.39 mUSDC (837.00 buys + 105.39 sell
  proceeds)
- 18.89 mUSDC in quoted program swap fees generated by those
  trades (2% fee; 50% to market creators)

Independently of that run, the repo's `SETUP-LOG.md` records the
verified end-to-end evidence with transaction signatures: a scripted
judge simulation (fresh burner → faucet → gas drip → buy filled exactly
at quote → portfolio position, re-verified in production on 8 Dec), a
full binary lifecycle (create → buy → sell → redeemPair 1:1 → resolve →
claim with exact payout), a full multi-outcome group lifecycle, and
eight Featured markets seeded live through the judging window
(ending 20–24 Dec 2026, including a four-outcome group).

### What works today

- Market browser over every live mUSDC market on the pm-AMM program
  (1,980 live at last check, 8 Dec), with search, sorting, Live / Ending <24h /
  Resolved tabs and a Featured rail.
- Market pages with live YES probability, price chart reconstructed
  from on-chain trades, vault liquidity, shares outstanding and recent
  trades parsed from chain.
- Buy/sell YES and NO with exact fee-inclusive quotes, adjustable
  slippage, and max-buy/max-sell shortcuts; add/remove LP liquidity;
  YES+NO pair redemption.
- Market creation: binary markets with seeded opening probability and
  liquidity in one transaction; multi-outcome markets via pm-AMM
  groups; creator resolution and winner claims from the UI; a
  portfolio page aggregating positions and claimable payouts.
- Burner-first UX: one tap creates an in-browser devnet wallet, claims
  1,000 mUSDC from the pm-AMM faucet (builder-backed starter drip if
  the faucet's daily cap is hit) and tops up gas. Phantom (devnet)
  also supported. Mobile-responsive, no sign-up.

Engineering: a server-side data layer indexes markets, vault liquidity
and share supplies and reconstructs trade history from parsed
transactions, so pages stay fast on the rate-limited public RPC;
transaction confirmation uses HTTP polling with blockhash-expiry
resend. Honest limits: devnet + mock USDC only; resolution is manual
by the market creator because the pm-AMM has no oracle (stated in the
UI); price history is reconstructed from recent on-chain transactions.

### Why Solana, and standalone potential

Prediction markets are a many-small-trades product: cheap, fast,
final settlement is what makes a one-tap trade on a long-tail question
viable at all, and Solana's fee level keeps the 2% swap fee — not gas
— as the only cost a trader sees. PredArena is built to keep running
as a live arena after judging: the same product on mainnet collateral,
with oracle-based resolution replacing manual creator resolution, is a
consumer prediction market whose moat is exactly the pm-AMM's
probability-true pricing on questions an order book cannot serve. The
PREDICT bounty is an investment in that path; the pm-AMM is already
the product core, not a roadmap item.

### Links

- Live app: https://predarena.vercel.app
- Repo: https://github.com/masboyalexandria/solana-predarena
- Demo video: https://youtu.be/0YDjnjcZAGc
- Judge contact: Telegram @ramone_01

## Claims verified for this text (8 Dec 2026, ~21:50 WITA)

- Production home `GET /` → 200 (2.5s); title "PredArena — Prediction
  markets on Solana".
- `GET /api/markets?featured=1` → 200 in 1.2s; 8 Featured markets, all
  `status: live`, ending 20–24 Dec 2026 (ETH vs SOL, BTC dominance,
  SOL >$120, BTC >$130k, plus HYPE/SOL/ETH/BTC group legs), liquidity
  populated (e.g. 179.4 mUSDC on ETH-vs-SOL).
- pm-AMM mechanics read in code (`app/src/lib/pm-amm-helpers.ts`,
  official helpers): price = Φ((y−x)/L_eff), `L_eff = L₀·√(T−t)`,
  FEE_BPS = 200 (2% on the USDC leg; YES↔NO free); SDK pinned
  `@pm-amm/sdk 0.2.0` in `app/package.json`.
- Quote accuracy 0.004%: `SETUP-LOG.md` line 156 (buy 10 mUSDC →
  15.8975 YES vs quote 15.8981, with signature).
- Judge path re-verified in production 8 Dec (faucet 1,000 mUSDC +
  0.06 SOL drip + YES buy + portfolio position, signatures in
  `STATUS.md`).
- Market count verified live 8 Dec ~21:55 WITA: `GET /api/markets`
  → 200, `total: 1980`, `stats.liveCount: 1980`,
  `resolvedCount: 11592`. Text says "~2,000 live" / "1,980 at last
  check" (README's older "~2,100" figure was not carried over).
- Video https://youtu.be/0YDjnjcZAGc (Unlisted v2, 105s, playback
  verified 7 Dec per SUBMIT-PACKAGE.md).
