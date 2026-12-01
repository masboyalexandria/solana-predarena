# PredArena — Hub Submission Package

Solana Perps and Prediction Markets hackathon · deadline **9 Dec 2026, 05:00 WITA**
(2026-12-08T21:00:00Z) · submit at https://hackathons.solana.com

## Form fields (copy-paste ready)

- **Project name:** PredArena
- **One-line pitch:** Prediction markets on Solana where the pm-AMM is the
  product core — every price is a live implied probability, every trade
  settles on-chain, and anyone is trading in one tap with a burner wallet.
- **GitHub repo:** https://github.com/masboyalexandria/solana-predarena
- **Demo video:** `demo/predarena-demo.mp4` in this workspace (silent,
  captioned, 140s, 1920×1080, real devnet flow incl. create → resolve →
  claim on market `HyJxW276hsfncnS3mPAcDg2oedDXfkpMhz5jD6SJnMR6`) —
  **upload to YouTube as Unlisted on 7–8 Dec
  and paste the link here before submitting:** _<YOUTUBE LINK TBD>_
- **Live demo URL:** _<VERCEL URL TBD at deploy, 7–8 Dec>_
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
burner wallet (1,000 test USDC + gas arrive automatically), and trade any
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

## Remaining steps for 7–8 Dec (in order)

1. **Deploy to Vercel** (Maya, ~15 min):
   - `cd ~/workspace/solana-perps/app && vercel deploy --prod`
     (or import the GitHub repo in Vercel, root directory `app/`).
   - Set env `PREDARENA_BUILDER_SECRET` = the devnet builder keypair
     (JSON array from `~/.config/solana/predarena-devnet.json`) in the
     Vercel project — needed for the burner gas drip. **If Vercel asks
     for account login/verification, Mas signs in once (GitHub/Google)
     in his browser and Maya continues.**
   - Smoke-check the deployed URL: home loads Featured markets, burner
     + faucet works, one small trade lands.
   - Paste the URL into this file + README "Live demo" line; push.
2. **Upload the demo video** (Mas, ~5 min): YouTube → Upload →
   `demo/predarena-demo.mp4` → visibility **Unlisted** → send Maya the
   link. Maya pastes it here + README and pushes.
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
- Featured markets (devnet): SOL>$100 `EiDY19GUbML8geGuM6SFwZExqQLCkLEqeJvpNcrGaz7F`,
  BTC>$120k `D5foWUXr9qoD3X3KKupJzehuMWj65DKkDn8vyi6yVaHb`,
  ETH vs SOL `ByLnoRXGouxZSzyymbzxySUujhvmLFay9ee4e5feVaeP`,
  Fed cut `4agFD9gMMkMZQxnJQZY5LSf5wyzgQgisG3Eanj1J4Qeq`,
  group "Which asset performs best…" legs SOL/ETH/BTC/HYPE.
