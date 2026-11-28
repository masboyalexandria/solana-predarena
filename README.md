# PredArena — Prediction Markets on Solana

Hackathon entry (planned) for **Solana Perps and Prediction Markets**
— https://hackathons.solana.com/hackathons/perps-and-prediction-markets

> Status (29 Nov 2026, pre-build window): **research + scaffolding only**.
> Build window is 1–5 Dec 2026. No submission product code has been written
> yet, and nothing has been submitted.

## The hackathon (verified from the official page, fetched 28 Nov 2026)

- Organiser: Solana Foundation.
- Prize pool: **$101,000** — main track **$100,000** (1st $50,000 / 2nd $30,000 /
  3rd $20,000) + **$1,000** PREDICT bounty.
- The PREDICT bounty is a **$1,000 investment in the winning project, not a
  grant**, plus support to raise up to $25,000 on Backable. It is awarded for
  the best use of the **$PREDICT pm-AMM** (an automated market maker for
  outcome tokens on Solana) as a core part of the product — not a side feature
  or a mock. Eligibility per the official page: working code with a public
  repo and a short demo.
- Registered at time of check: **911**, submissions: **0**.
- Build: **1–5 Dec 2026**, online. Deadline: **5 Dec 2026 21:00 UTC**
  (Sat 6 Dec 2026 05:00 WITA).
- Free OrbitFlare Developer-plan RPC for one week is offered to participants
  (claim once the hackathon starts; no card required per the official page).

## What is NOT yet verified (honest status)

The fetched official page text contained **no full rules document** — no
link to terms/rules was present in the page text, and a text search for
"rule" on the page returned nothing. Therefore, from the official page
alone, these are **unverified**:

- (a) Eligibility: no country list, team-size rule, age rule, or KYC
  requirement appears on the fetched page. A secondary aggregator
  (opengrants.io guide) describes the hub as "open to everyone, register
  with a wallet or Google sign-in, no country or KYC limits listed" — that
  is **not** an official source and must be re-checked against the live
  rules/registration flow before submitting.
- (b) Payout currency + method: the official page states prize amounts in
  dollars only. It does not state USDC vs SOL vs fiat, nor the payout
  channel. Secondary source claims main-track winners are contacted by the
  Solana Foundation for payout and sponsor bounties are paid in USDC from
  on-chain escrow — again **secondary only, not verified**.
- (c) Main-track submission format: the official page states for the
  PREDICT bounty "working code with a public repo and a short demo". No
  separate main-track submission checklist (repo / deployed URL / video
  length) was visible in the fetched page text.
- (d) Build-window restriction: no rule was found that forbids research or
  scaffolding before 1 Dec, and none was found that explicitly allows
  pre-window product code either. Precaution taken: **only research +
  scaffolding before 1 Dec**; all submission product code is written
  inside the 1–5 Dec window.

Action required before submitting: open the live hackathon hub in a
browser, read the full rules/terms and the submission form, and confirm
(a)–(c). Do not assume KYC-free payout.

## Product idea: PredArena

A simple, end-to-end prediction-market web app on Solana, with the
$PREDICT pm-AMM as its core pricing engine:

- Users open a market (YES/NO question), trade YES/NO outcome tokens, see
  live prices, and claim winnings after resolution.
- Devnet-first (test funds only, no real money), so anyone — including the
  judges — can try it in one tap with no wallet setup friction.
- Why this idea: it is the simplest product that is genuinely usable
  end-to-end in 5 days, it targets **both** the main track and the PREDICT
  bounty (pm-AMM as core, not a mock), and it does not require writing a
  custom on-chain AMM program from scratch.
- Why not perps: a perps product (leverage, liquidation, oracle prices)
  is materially harder to make safe and demoable in 5 days, and a
  half-working perps demo scores worse than a fully working prediction
  market.

See `PLAN.md` for the architecture and the day-by-day build plan.

## Repo layout (scaffolding)

```text
solana-perps/
  README.md   — this file
  PLAN.md     — architecture + build plan 1–5 Dec + submission checklist
  app/        — (to be created in the build window) web frontend
  docs/       — (to be created in the build window) notes, demo script
```

## Run locally

To be filled in during the build window (1 Dec), once the dependency list
and devnet configuration have been re-verified from clean sources.
Do not install or configure anything from unverified third-party
builder-kit pages before then.

## Rules for this project

- No spending, no KYC / identity verification, no real-money transactions.
- Devnet only for the demo; never use a mainnet wallet or seed phrase.
- Nothing is submitted without Mas's approval.
