# PredArena mobile 390px verification — 8 Dec 2026

Method: headless Chromium (Playwright-core, cached chromium-1255) on the VM,
viewport **390×700**, deviceScaleFactor 2, mobile UA + touch. Production:
https://predarena.vercel.app. Egress via a local relay to the VM proxy
(Chromium cannot tunnel the egress proxy directly). Programmatic overflow
scan (every visible element's bounding rect vs clientWidth, excluding
intentional horizontal-scroll rails) + visual screenshot review.

Final production deployment: **`dpl_41NpTiHR5GC3H36cJV3YwvzghRgu` READY**
(aliases predarena.vercel.app + predarena-mas-boy1.vercel.app).
Commits: `488da00`, `e23b7fa`, `f94b011` (pushed to main).

## Final verification (post-fix, all PASS)

| Check | Result | Evidence |
|---|---|---|
| Home: no horizontal overflow | PASS — scrollWidth 390 | `01-home-390.png` |
| Home: mobile nav present/usable | PASS — logo, Connect wallet, Markets/Create/Portfolio/How-it-works row all in view | `01-home-390.png` |
| Home: market cards stack readable | PASS — 68 market links, cards 358px wide stacked (16px margins) | `01-home-390.png` |
| Wallet modal fits + ✕ visible | PASS — bottom-sheet modal fully in 390×700, ✕ at (332,421) in view | `02-wallet-modal-390.png` |
| Burner auto-funded after create | PASS — 15s: "Faucet is capped today — PredArena sent a 100 mUSDC starter drip instead. PredArena dripped 0.06 devnet SOL" | `07-burner-funded-390.png` |
| Market page: no horizontal overflow | PASS — scrollWidth 390, zero offenders | `08-market-tradepanel-loaded-390.png` |
| Trade panel: YES/NO toggle, quick amounts, quote | PASS — Buy/Sell, YES 65.9¢/NO 34.1¢, quick 10/25/50, itemised quote (receive/avg/fee/min/payout), slippage, Buy YES | `09-market-quote-390.png` |
| On-chain detail addresses | PASS — ellipsized inside card, no spill | `11-onchain-details-390.png` |
| Portfolio: no overflow, address fits, funded cash | PASS — 44-char address wraps (break-all), CASH 100.00 mUSDC | `10-portfolio-funded-390.png`, `06-portfolio-390.png` |
| Console | PASS — clean (no page errors, no 5xx in final run) | `results-verify-final.json` |

## Defects found in the first pass (pre-fix deployment dpl_EEeC2uZqJf3gFdMKynV7QLUMEWVm)

1. **Market page horizontal overflow: scrollWidth 484 at 390px.** The
   probability card was clipped at the right edge ("NO 3…", "UNTIL T…"
   cut off). Root cause: grid children (`lg:grid-cols-[1fr_380px]`) lacked
   `min-w-0`, so min-content sizing stretched the column to 467px.
   Fix (`488da00`): `min-w-0` on both grid children. Follow-up (`e23b7fa`):
   on-chain detail address links `block truncate` so the link box itself
   fits (previously clipped only by the parent `dd`).
2. **Fresh burner stranded at 0 mUSDC in the real UI flow.** Two causes:
   (a) `createBurner()` never funded — funding needed a second click on
   "Get test funds", despite the modal promising "funded automatically";
   closing the modal stranded the judge at 0. (b) `/api/faucet` ran the
   upstream faucet claim, gas drip (≤45s confirm), and starter drip (≤60s
   confirm) **sequentially**, exceeding the 60s function limit; the
   platform killed it mid-flight (502 observed in console).
   Fix (`488da00`): burner creation auto-funds immediately; faucet route
   runs faucet claim + gas drip concurrently, starter-drip refill only
   when the builder cannot cover the drip, confirm deadlines 30s/35s;
   client retries the idempotent funding call up to 3× until balances
   show ≥100 mUSDC and ≥0.004 SOL.
3. **`/api/balances` intermittent 502** (observed once per run): both RPC
   reads lacked retry, so a public-RPC 429 failed the route.
   Fix (`f94b011`): wrap both reads in the existing `rpcRetry`.

## Remaining imperfections (stated plainly)

- Cold-instance latency: right after a deploy, first hits measured
  featured 8.8s, market detail 57s (near the 60s limit), full markets
  list 24–35s. Warm: detail 1.09s, featured 1.2s. Endpoints were warmed
  after the final deploy; a judge hitting a fresh cold instance can
  still see a slow first market load (skeleton shows meanwhile). This is
  the known public-RPC-429 cold-index cost, not a layout defect.
- Market panel time-to-render in headless runs: 16–21s (cold), ~1–2s warm.
- The upstream pm-AMM faucet is at its daily cap; judges get the honest
  100 mUSDC starter drip + 0.06 SOL instead (message states this).

## Files

Screenshots: `01` home, `02` wallet modal, `03` after burner create,
`04` market (pre-fix skeleton), `05` market panel (pre-fix),
`06` portfolio, `07` burner funded, `08` market loaded, `09` quote,
`10` portfolio funded, `11` on-chain details.
Machine results: `results-final1.json`, `results-verify-final.json`
(earlier passes: `results.json`, `results-pass2.json`, `results-pass3.json`).
