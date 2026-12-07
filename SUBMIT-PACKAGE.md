# PredArena — Hub Submission Package

Solana Perps and Prediction Markets hackathon · deadline **9 Dec 2026, 05:00 WITA**
(2026-12-08T21:00:00Z) · submit at https://hackathons.solana.com

## Form fields (copy-paste ready)

- **Project name:** PredArena
- **One-line pitch:** Prediction markets on Solana where the pm-AMM is the
  product core — every price is a live implied probability, every trade
  settles on-chain, and anyone is trading in one tap with a burner wallet.
- **GitHub repo:** https://github.com/masboyalexandria/solana-predarena
- **Demo video:** `demo/predarena-demo-v2.mp4` in this workspace (silent,
  captioned, 105s, 1920×1080, re-cut 7 Dec 2026 to the first-screen
  standard: arena → burner funded → itemised quote → trade sending at
  ~30s → settled position at ~38s → create → resolve → claim on market
  `HyJxW276hsfncnS3mPAcDg2oedDXfkpMhz5jD6SJnMR6`; frames verified at
  5/16/30/38/60/100s) — **YouTube (Unlisted): https://youtu.be/0YDjnjcZAGc**
  (uploaded 7 Dec 2026, processing complete, playback verified 1:45;
  v1 fallback: https://youtu.be/cp08LQMz4Oo)
- **Live demo URL:** https://predarena.vercel.app
- **Judge contact:** Telegram @ramone_01 · masboyalexandria@gmail.com
- **Hub account:** @masboy24 (wallet EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz linked)

## Description (for the hub form)

PredArena is a prediction-market arena built entirely on PREDICT's pm-AMM.
The AMM is not a component we integrated — it is the product: its Gaussian
pricing curve sets every YES/NO price as a live implied probability, its
time-decaying liquidity shapes every quote, its YES+NO pair redemption
anchors the pair price at 1 USDC, and its multi-outcome groups power our
multi-leg markets. All trading, liquidity, resolution and payouts settle
on-chain through `@pm-amm/sdk` on Solana devnet.

What a judge can do in under a minute: open the app, tap once to create a
burner wallet (test USDC + gas arrive automatically — 1,000 mUSDC from the
pm-AMM faucet, with a builder-backed starter drip if the faucet's daily
cap is hit), and trade any
of ~2,100 live pm-AMM markets or our seeded Featured markets. Quotes use
the pm-AMM's exact math — the 2% swap fee, average price, minimum received
and payout-if-you-win are itemised before signing (verified quote accuracy
within 0.004% of on-chain fills). Anyone can also create a binary or
multi-outcome market, seed its opening price and liquidity, trade it,
resolve it, and claim — the full lifecycle, demonstrated end-to-end in the
demo video on a real 10-minute market.

Traction evidence (all real devnet transactions, signatures in
`SETUP-LOG.md` in the repo): a scripted judge simulation (fresh burner →
faucet → gas drip → buy filled exactly at quote → portfolio position),
a full binary lifecycle test (create → buy → sell → redeemPair 1:1 →
resolve → claim with exact payout), a full multi-outcome group lifecycle,
and five seeded Featured markets plus a four-outcome group ("Which asset
performs best over the next 7 days?") live on devnet today.

Engineering notes: a server-side data layer indexes all mUSDC markets,
vault liquidity and share supplies and reconstructs trade history from
parsed transactions, so pages stay fast on the rate-limited public RPC;
transaction confirmation uses HTTP polling with blockhash-expiry resend
(WebSocket confirmation proved unreliable); Phantom (devnet) is supported
alongside the burner wallet.

Honest limits: devnet + mock USDC only; resolution is manual by the
market creator because the pm-AMM has no oracle (stated in the UI);
price history is reconstructed from recent on-chain transactions.

## Why this fits the PREDICT bounty

The bounty asks for the pm-AMM as the product core with traction weighted
most. PredArena's core loop — price discovery, trading, liquidity,
group settlement, resolution, claims — is pm-AMM mechanics end to end,
with seeded live markets and a judge path that reaches a real trade in
under a minute. The $1,000 PREDICT bounty is an investment; PredArena is
built to keep running as a live devnet arena after judging.

## Deploy 7 Des (exact steps — prepared & verified 2 Dec)

Preconditions already verified 2 Dec 2026: `pnpm build` clean (Next
16.4.6), production server smoke-checked locally (/, /create,
/portfolio, /how, /market/<pda>, /api/markets all 200; 16 Featured
entries live, newest batch through 24 Dec), judge simulation re-run
green (fresh burner → faucet 1,000 mUSDC → 0.06 SOL drip → buy filled
exactly at quote → portfolio verified). API routes carry
`maxDuration = 60` so cold serverless starts cannot time out the
first judge request. Builder wallet at prep time: 4.05 devnet SOL
(~67 burner drips), 2,450 mUSDC.

1. Toolchain (VM may have restarted): `npm install -g pnpm@12.23.0`
   and `npm install -g vercel` if missing. `cd ~/workspace/solana-perps/app`.
2. `pnpm install && pnpm build` — must succeed before deploying.
3. `vercel deploy --prod` (first run: link/create project
   `predarena`; root directory is `app/` — run from inside `app/`).
   **If Vercel asks for account login/verification, Mas signs in once
   (GitHub/Google) in his browser; Maya continues after.**
   Alternative: import the GitHub repo in the Vercel dashboard with
   root directory `app/`.
4. In the Vercel project → Settings → Environment Variables, set
   `PREDARENA_BUILDER_SECRET` = the JSON array from
   `~/.config/solana/predarena-devnet.json` (devnet key only;
   Production environment). `NEXT_PUBLIC_SOLANA_RPC_URL` optional —
   leave unset (public devnet RPC) unless a dedicated endpoint is
   available. Redeploy after setting env (`vercel deploy --prod`).
5. Smoke-check the production URL:
   - `/` loads and the Featured rail shows live markets ending
     20–24 Dec (not expired ones).
   - `/api/markets` returns 200 JSON with `featured` non-empty.
   - Create a burner in the UI → faucet grants 1,000 mUSDC and the
     0.06 SOL drip lands (proves the env secret works in prod).
   - One small YES buy on a Featured market fills; portfolio shows it.
   - If the burner SOL drip fails, check the env var is set for
     Production and redeploy — do not ship without a working drip.
6. Paste the production URL into "Live demo URL" above + README
   "Live demo" line; commit + push; confirm the deployed build
   matches `main` (`git status` clean).
7. Builder SOL check before submitting: needs ≥0.5 SOL for judging
   drips (4.05 SOL at prep). Top up via the pm-AMM builder faucet
   (Mas's older GitHub) only if it ever drops below that.

## Remaining steps for 7–8 Dec (in order)

1. ~~Deploy to Vercel~~ — DONE 7 Dec 2026: https://predarena.vercel.app
   (production smoke-checked: Featured 8 live 20–24 Dec, burner drip +
   buy + portfolio verified end-to-end).
2. ~~Upload demo video v2~~ — DONE 7 Dec 2026: https://youtu.be/0YDjnjcZAGc
   (Unlisted, playback verified). v1 https://youtu.be/cp08LQMz4Oo is fallback only.
3. **Final repo pass** (Maya): README live-demo + video links, confirm
   `git status` clean, confirm the deployed build matches `main`.
4. **Submit on the hub** (Maya drives, Mas's account already signed in
   via takeover if needed): hackathons.solana.com → submit project →
   fill the form fields above → submit **before 9 Dec 05:00 WITA**.
   No KYC, no wallet field in the form (verified 1 Dec).
5. **After submit:** screenshot the confirmation, log it in
   SETUP-LOG.md, report to Mas.

## Evidence index

- `SETUP-LOG.md` — full build log with transaction signatures (E2E
  lifecycle, judge sim, group E2E, seeded market PDAs).
- `scripts/e2e-test.cjs`, `scripts/group-e2e.cjs`, `scripts/judge-sim.cjs`
  — reproducible devnet tests.
- Featured markets v1 (devnet, expire 5–15 Dec): SOL>$100 `EiDY19GUbML8geGuM6SFwZExqQLCkLEqeJvpNcrGaz7F`,
  BTC>$120k `D5foWUXr9qoD3X3KKupJzehuMWj65DKkDn8vyi6yVaHb`,
  ETH vs SOL `ByLnoRXGouxZSzyymbzxySUujhvmLFay9ee4e5feVaeP`,
  Fed cut `4agFD9gMMkMZQxnJQZY5LSf5wyzgQgisG3Eanj1J4Qeq`,
  group "Which asset performs best…next 7 days" legs SOL/ETH/BTC/HYPE.
- Featured markets v2 (seeded 2 Dec, live through judging):
  SOL>$120 `HWU8dYRcu5ej4sNKV6WphYHmVeak4wi58DfoYNuz5S8Y` (ends 24 Dec), BTC>$130k
  `7MHTreDCKWSUKFZh3c6VrPW4GhJU3gKasDCcsCBkgCZn` (24 Dec),
  ETH vs SOL `Hb3YukRZGX94N1PYgXawpkRJJEkV42prZP15etmMvCSw` (20 Dec),
  BTC dominance `DAiEepoPFTcGk5ADzvtRqrxbsLTzVaj74wLJLzV6Vif8` (20 Dec),
  group "Which asset performs best through Dec 25?"
  `9nNCnQ3iaQ2E6hxoMwbGsv3wnbnmzkHHJLwJbiLxQqZn` (legs
  `A98knwAuNyaBedRybXeSFJCriwcj2ViUjVHJoBkBmqo9`,
  `AXv2U9AtfT82H7gQwuu2FVhGFQqtSMKS5hpxUfBQGSq3`,
  `BdiYNgTrAGrZwEHXDSQZSJzTR7cMLx2oGfpiVmwdgXEK`,
  `3oyiEwgv6qE8PUCcyV34B5ansX8THjs2vydfxh35wtdR`).
  Create/trade signatures are in the 2 Dec entry of `SETUP-LOG.md`.
- Judge simulation re-run 2 Dec 2026: burner
  `2TtA8xhQD3AwguFTLdnuRMtXVbzaAeKANA9DXAw3rGQb`, faucet tx
  `3NK6mX2KDQhWP9RRKgHgCQTcHBaGz8fm7JpqMpva6JYvhQpdcLY2ck8yfkBN8qPysiP7Xdsd75Z5MXeBPYj3PLu9`,
  drip tx `4eoyqBVjtswKCemhjX5e647FqmmAXwyFgd5e6Q3XFH5bAhshzLaNwkNrWU2gASPJebMm2mvE8ZqjFv7wCSzv6iWx`,
  buy tx `5oB2sy2mvYWsmDjZcRXrKASbPYD4Uyhikd9rVLrnd6GHKaRHA5MycNYL7M35w9Fu5Pb1EiVmocY6QcvmjF7AzRNs`
  (filled exactly at quote).

## Penguatan 4 Des 2026 (pelajaran Even Realities — saringan pertama)
- README repo: layar pertama = tautan live demo + instruksi "tap once to trade" + screenshot arena; detail arsitektur di bawahnya.
- Featured v2 markets wajib LIVE selama masa penjurian (20–24 Des) agar juri melihat showcase penuh, bukan pasar kedaluwarsa.
- Verifikasi sebelum submit: buka live demo sebagai pengunjung baru — burner wallet + trade pertama harus selesai <60 detik tanpa bantuan.
- Video: 30 detik pertama = trade nyata selesai (bukan intro/logo).
