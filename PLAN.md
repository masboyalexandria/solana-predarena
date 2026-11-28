# PredArena — Build Plan (1–5 Dec 2026)

Hackathon: Solana Perps and Prediction Markets
Official page: https://hackathons.solana.com/hackathons/perps-and-prediction-markets
Deadline: **5 Dec 2026 21:00 UTC (Sat 6 Dec 05:00 WITA)** — submit before then.

## 1. Product (chosen)

**PredArena** — a prediction-market web app on Solana.

- One-line pitch: "Trade YES/NO on anything — priced by a real on-chain
  AMM built for prediction markets, on Solana devnet, playable in one tap."
- Core loop: browse markets → buy YES or NO → price moves → market
  resolves → winners claim.
- Differentiator vs a generic demo: the pm-AMM is the core pricing engine
  (required for the $1,000 PREDICT bounty), the app works end-to-end on
  devnet, and judges can trade without installing/configuring a wallet.

### Scope for 5 days (must-have)

1. Market list (live on-chain state, filter out expired/resolved).
2. Market detail: price, YES/NO trade box with quote, position view.
3. Create-market flow (binary YES/NO, short durations for demo).
4. One-tap onboarding for visitors (in-browser funded test wallet).
5. Resolve + claim winnings flow.
6. Deployed public URL + public repo + short demo video (< 3 min).

### Nice-to-have (only if must-haves are done)

- Multi-outcome markets ("who wins?").
- LP deposit/withdraw view.
- Simple price history chart.
- Leaderboard / volume stats (helps the PREDICT bounty "traction" criterion).

### Out of scope

- Custom on-chain AMM program, perps/leverage, mainnet deployment,
  real-money trading, oracle-based auto-resolution (manual resolution by
  the market creator is the documented behaviour of the underlying engine;
  an oracle adapter is a stretch goal only).

## 2. Architecture

```text
User browser
  └─ Next.js (or Vite) web app — market list, trade UI, wallet onboarding
       ├─ Solana web3.js + Anchor client libraries
       ├─ pm-AMM TypeScript SDK (official) — create market, swap, claim
       └─ Solana devnet RPC (public devnet endpoint; OrbitFlare free
          Developer plan if claimed at hackathon start)
Solana devnet
  └─ pm-AMM Anchor program (already deployed, same program on devnet
     and mainnet) — market accounts, outcome tokens, settlement
```

Notes:

- No custom Rust program is planned: the product is an app on top of the
  deployed pm-AMM program. This is the fastest path to a working demo.
- All funds are devnet test funds (mock USDC + devnet SOL). Nothing of
  real value moves.
- Frontend reads must be batched and polled gently (public devnet RPC is
  rate-limited); poll no faster than ~15 s, pause when the tab is hidden.
- Exact devnet addresses, SDK version, faucet details, and the burner-wallet
  pattern must be re-verified from clean official sources at the start of
  the build window — a builder-kit page fetched during research did not
  pass a safety check and was **not** used for any of these details.

## 3. Day-by-day plan

| Day | Date (WITA) | Work | Done when |
|-----|-------------|------|-----------|
| 1 | Mon 1 Dec | Re-verify live rules + submission form on the hackathon hub (browser). Confirm devnet config + SDK from clean official sources. Scaffold app, connect to devnet, read live markets. | App lists real on-chain markets. |
| 2 | Tue 2 Dec | Trade flow: quote → buy YES/NO → position view. One-tap visitor onboarding. | A visitor can trade end-to-end on devnet. |
| 3 | Wed 3 Dec | Create-market flow; resolve + claim flow; deploy public URL. | Full loop (create → trade → resolve → claim) works on the deployed URL. |
| 4 | Thu 4 Dec | Polish, edge cases, error handling, mobile check. Seed 3–5 demo markets with short durations. Record demo video (silent, per Mas's preference on past hackathons — confirm). | Demo video ready; README + run instructions complete. |
| 5 | Fri 5 Dec | Final test on deployed URL, submit on the hub before 21:00 UTC, verify submission is listed. Buffer for fixes. | Submission confirmed visible; report to Mas. |

## 4. Submission checklist

- [ ] Public GitHub repo (this repo) with README + run instructions.
- [ ] Deployed public demo URL (devnet) that judges can open and trade on.
- [ ] Short demo video.
- [ ] Submission filed on hackathons.solana.com before 5 Dec 21:00 UTC.
- [ ] PREDICT bounty selected as an additional track (pm-AMM is core).
- [ ] Rules / eligibility / payout re-verified live before submitting.
- [ ] Mas's approval obtained before submitting anything.

## 5. Hand-steps needing Mas (do NOT do silently)

- Sign-in / registration on the hackathon hub (wallet or Google).
- Demo-video approval (and voice/no-voice decision).
- Final submit approval.
- Any step asking for identity verification / KYC — stop and ask first
  (hard rule: no KYC).

## 6. Risks (honest)

- Most competitive track: only 3 main-track winners, 911 already
  registered, 0 submissions at last check. Realistic expectation: low
  win probability; the PREDICT bounty is a second, smaller chance but its
  judging weights real traction (users/trades/volume), which a 5-day
  solo build is unlikely to win.
- Payout currency/method and eligibility are **unverified** — a win could
  still require identity verification or be unpayable. Verify before
  investing the full 5 days if possible (Day 1 check).
- Devnet RPC rate limits and faucet limits can slow testing; keep the
  OrbitFlare free RPC as backup.
- The pm-AMM resolution is manual (market creator resolves); the demo
  must show this clearly rather than pretend to have an oracle.
