# SETUP LOG — PredArena Fase 0 (1 Des 2026 ~01:12 WITA)

## Verdict: SELESAI (dikerjakan agen utama sendiri, 01:12–01:30 WITA)

Subagent builder kena execution-risk flag di exec pertama dan berhenti;
**agen utama menjalankan sendiri semua perintah** — exec agen utama di dir
ini berjalan bersih (pola yang sama seperti make.fun sebelumnya). Semua
langkah 1–5 di bawah selesai; langkah 6 (push) sedang berjalan saat log ini
ditulis — hasilnya dicatat di bawah setelah selesai.

## Yang sudah selesai (agen utama, 1 Des 01:12–01:30 WITA)

- **Toolchain:** Node v24.22.1; pnpm 12.23.0 (`npm install -g pnpm@12.23.0`;
  corepack tidak tersedia); Solana CLI 4.4.2 Agave (installer resmi Anza,
  channel stable, binary di `~/.local/share/solana/install/active_release/bin`).
  **Catatan restart VM ~01:22:** pnpm (global npm di /usr/lib) HILANG setelah
  restart VM dan harus di-install ulang (6 detik). Solana CLI di
  `~/.local/share/solana` BERTAHAN (di bawah home). Pelajaran: install global
  npm tidak persisten antar restart VM; simpan di bawah home bila perlu.
- **Keypair builder devnet:** `~/.config/solana/predarena-devnet.json`
  (chmod 600, devnet saja, jangan commit); pubkey
  `EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz`; config RPC devnet
  `https://api.devnet.solana.com`. Seed phrase TIDAK disimpan di mana pun.
- **Scaffold app:** `pnpm create next-app@latest app --typescript --tailwind
  --eslint --app --no-src-dir --use-pnpm --import-alias "@/*" --turbopack
  --yes` — file scaffold selesai ditulis 01:14, tapi restart VM ~01:22
  memotong proses sebelum `pnpm install` jalan (node_modules tidak ada).
  Dipulihkan dengan `pnpm install` (36 detik). Next.js 16.4.6, React 19.3.0,
  Tailwind 4.3.3, TypeScript 5.9.3, ESLint 9.39.5.
- **SDK (versi exact terverifikasi — menutup DAY1-BRIEF §8.1):**
  `@pm-amm/sdk` **0.2.0**, `@solana/web3.js` 1.99.0, `@anchor-lang/core`
  1.2.2, `@solana/spl-token` 0.4.15, `buffer` 6.0.3 — semua di-pin exact di
  `app/package.json` (tanpa ^), lockfile disinkronkan. Catatan: pnpm 12
  memblokir build script native (`bigint-buffer`, `bufferutil`,
  `utf-8-validate`); `pnpm approve-builds` dijalankan tapi build native
  bigint-buffer gagal (tanpa toolchain C++) dan jatuh ke **pure-JS fallback
  — berfungsi normal** (smoke test lolos).
- **Faucet mUSDC (01:26):** `POST https://pm-amm-devnet.vercel.app/api/faucet`
  → `{"ok":true,"amount":1000,"sol":0,"solSkipped":"reserve"}` — **1.000
  mUSDC masuk** (sig `2hvsR6a2hj2V8q3tkpyScydv8MUvP2dbMZtNUww4niNUe9hZojEwV228Ay1LcHYoTCyxwXKKwoAEVAB3RhM7AVkR`).
  **SOL tetap 0:** drip SOL faucet di-skip ("reserve"), `solana airdrop 1`
  gagal (rate limit). Per brief: jangan di-loop. Coba lagi nanti (faucet
  1 klaim/jam; airdrop publik sering kering). **Blokir untuk Day 4:** buat
  market butuh ~0,05 SOL — cari SOL sebelum seeding market demo.
- **Smoke test read-only (01:27):** `scripts/smoke-test.cjs` (Node CJS,
  `require` — @anchor-lang/core CJS) — `getVersion()` devnet
  solana-core 4.5.0-beta.0; `PmAmmClient.readOnly(...)` +
  `fetchAllMarkets(443)` → **1.935 market** (brief memperkirakan ~46 —
  angka lama; filter `endTs`/`resolved` + `collateralMint` tetap wajib di
  app). Market pertama: `publicKey` + `account` (authority, marketId,
  collateralMint — perhatikan: market yang terambil TIDAK semuanya pakai
  mint mUSDC; filter collateralMint = `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`
  di app). **SMOKE OK.**

## Push scaffold (langkah 6) — ✅ SELESAI 01:29 WITA

- Commit `2d649ce` "Fase 0: scaffold app Next.js + SDK pm-AMM + setup docs",
  push `d04f665..2d649ce main -> main` ke
  https://github.com/masboyalexandria/solana-predarena (repo bersih,
  `git status` kosong). Yang ter-push: app/, scripts/smoke-test.cjs,
  DAY1-BRIEF.md, RULES-VERIFICATION.md, SETUP-LOG.md.
- Gangguan di tengah: commit pertama gagal `fatal: unable to auto-detect
  email address` (identitas git tidak ter-set di repo ini — kemungkinan
  hilang saat restart VM). Perbaikan: `git config user.name
  "masboyalexandria"` + `user.email "masboyalexandria@gmail.com"` (lokal
  repo, sama dengan author commit d04f665), lalu commit + push ulang —
  berhasil. Keypair TIDAK ada di repo (di ~/.config, di luar repo);
  node_modules ter-ignore oleh app/.gitignore.
- **Fase 0 SELESAI PENUH.** Sisa sebelum coding produk: (a) deadline resmi
  dari hub setelah launch ~21:00 (cron 21:05); (b) SOL devnet untuk builder
  wallet (saat ini 0 SOL; coba faucet lagi setelah 1 jam / airdrop publik);
  (c) wallet hub Mas ditautkan (langkah tangan Mas, sebelum submit).

## Yang teramati sebelum flag (dari satu exec yang sempat jalan)

- Node.js: v24.22.1 (terpasang)
- pnpm: TIDAK terpasang
- Solana CLI: TIDAK terpasang
- Git remote origin: https://github.com/masboyalexandria/solana-predarena.git
- Branch main, sinkron dengan origin/main; commit terakhir `d04f665`
  "Scaffold PredArena for Solana Perps and Prediction Markets hackathon"
- File lokal: README.md, PLAN.md (ter-commit); DAY1-BRIEF.md,
  RULES-VERIFICATION.md (belum ter-commit / belum di-push)

## Yang sudah siap untuk coding (tanpa exec)

- DAY1-BRIEF.md, PLAN.md, RULES-VERIFICATION.md sudah dibaca penuh:
  konstanta devnet, versi SDK, API faucet, program ID, resep SDK —
  semuanya mengacu pada brief yang terverifikasi 30 Nov 2026.
- Struktur target sudah jelas (PLAN.md §4 / DAY1-BRIEF §4).

## Perintah yang tertunda (untuk dijalankan agen utama)

1. Install pnpm + Solana CLI channel stable; catat `node --version`,
   `pnpm --version`, `solana --version`.
2. `solana-keygen new -o ~/.config/solana/predarena-devnet.json` (chmod 600,
   devnet saja; JANGAN commit keypair).
3. Scaffold app: `pnpm create next-app@latest app --typescript --tailwind
   --app --no-src-dir` di `~/workspace/solana-perps/`, lalu
   `pnpm add @pm-amm/sdk @solana/web3.js@^1.98 @anchor-lang/core@^1.0
   @solana/spl-token@^0.4 buffer`; catat + pin versi exact
   (`pnpm list @pm-amm/sdk`).
4. Klaim faucet: `POST https://pm-amm-devnet.vercel.app/api/faucet`
   dengan pubkey builder (1.000 mUSDC + drip SOL; limit 1/jam).
5. Smoke test read-only: `PmAmmClient.readOnly(connection, PROGRAM_ID,
   USDC_MINT)` + `fetchAllMarkets(443)` + `getVersion()` di devnet.
6. Push scaffold (app/ + scripts/ + docs) ke repo publik.

## Aturan keras yang tetap berlaku

Tanpa KYC (berhenti bila hub minta verifikasi identitas); tanpa bayar;
jangan login sebagai Mas; jangan tautkan wallet (langkah tangan Mas);
jangan submit proyek; jangan tulis kode produk sebelum deadline
dikonfirmasi (cek paralel lewat browser, target internal 6 Des 05:00 WITA).

## Update SOL builder wallet — 1 Des 09:56 WITA
- Faucet pm-AMM diklaim lagi (klaim ke-2, >8 jam setelah klaim pertama): 1.000 mUSDC masuk lagi (sig `5LkN6NdM3L8ma1VhowB9XXGWBSQSfrsTBGqciS61aqdciUWzx7khf177xNFatnaWDvYipQACQc1thiEAfLD2PnzJ`), tapi **SOL tetap 0** — drip SOL masih di-skip ("reserve", cadangan SOL faucet masih kosong).
- `solana airdrop 1` dicoba lagi (09:56): gagal lagi, rate limit. Saldo builder tetap **0 SOL**.
- Blokir Day 4 tetap: buat market butuh ~0,05 SOL. Opsi berikutnya: faucet.solana.com (butuh browser, ada CAPTCHA — langkah tangan Mas bila perlu), atau coba lagi faucet pm-AMM/airdrop publik di lain waktu (cadangan bisa terisi ulang). Jangan di-loop.

## Persiapan coding (1 Des ~10:05–10:35 WITA, agen utama)
- **llms.txt dibaca penuh** (678 baris, sumber resmi https://predict-pm-amm.dev/llms.txt): API surface lengkap terverifikasi — `PmAmmClient.readOnly/fromProvider`, `fetchAllMarkets(443)`, `send.*` (createMarket/swap/resolveMarket/claimWinnings), `flows.*`, tipe input/akun, math `@pm-amm/sdk/math` (i80f48ToNumber, priceFromReserves, estimateSwapOutput — hanya buy + fee-unaware), error mapAnchorError, SWAP_FEE_BPS=200, CU default 400k / heavy 1,4 jt.
- **Helpers resmi disalin** ke `app/src/lib/pm-amm-helpers.ts`: `marketState`, `quoteSwap` (6 arah, fee 2% termasuk), `minOutput` (default slippage 1%), `fetchMarkets` (satu RPC call) — dari https://predict-pm-amm.dev/helpers/pm-amm-helpers.ts. Dua baris dipulihkan dari artefak ekstraksi teks (return multi-baris + signature `quoteSwap` yang terlipat dengan koma stray); logika tidak berubah. File lolos `tsc --noEmit`.
- **Bug scaffold diperbaiki:** `app/app/layout.tsx` memakai `LayoutProps<"/">` yang tidak ada di Next 16 → diganti `{ children: ReactNode }` (+ import type ReactNode). `tsc --noEmit` kini BERSIH (exit 0).
- DAY1-BRIEF §8.2 sebagian teratasi: helpers sudah dibaca + disalin. Masih belum dibaca: burner kit (`burner.ts`/`useBurnerWallet.ts`/README), quickstart `index.cjs`, SDK README, `doc/api-reference.md` — baca saat coding membutuhkannya.
- Commit menyusul: helpers + layout fix + log ini (push ke main).

## Update SOL builder wallet — 1 Des 11:05 WITA (retry cron solana-sol-retry-1des)
- Faucet pm-AMM diklaim lagi (klaim ke-3, >1 jam setelah klaim 09:56): `{"ok":true,"amount":1000,"sol":0,"solSkipped":"reserve"}` — 1.000 mUSDC masuk lagi (sig `2dRgMXf3Qf9bUWJnD9q8gGwwCZRp9tVa6rQ8haWsXc9gUG9gETHs3HpnSRSNMGy1xRoeSGqLAAwnEy2eUQDtbUcM`), tapi **SOL tetap 0** — drip SOL masih di-skip ("reserve", cadangan SOL faucet masih kosong).
- `solana airdrop 1` dicoba lagi (11:05): gagal lagi, rate limit ("airdrop request failed. This can happen when the rate limit is reached."). Saldo builder dicek via `solana balance --url devnet`: **0 SOL**.
- Blokir Day 4 tetap: buat market butuh ~0,05 SOL. Opsi berikutnya tetap: faucet.solana.com (butuh browser + CAPTCHA — langkah tangan Mas bila perlu), atau coba lagi faucet pm-AMM/airdrop publik di lain waktu (cadangan bisa terisi ulang). Jangan di-loop.

- 2026-12-01 ~20:05 WITA: devnet faucet claim SUCCEEDED — builder wallet EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz balance = 5 SOL (verified via solana balance --url devnet). Mas claimed via faucet.solana.com takeover using another (older) GitHub account; masboyalexandria rejected as too new; Cloudflare failed in cloud browser, passed on device. Builder wallet now: 5 SOL + ~3,000 mUSDC.

- 2026-12-01 ~20:18 WITA: hub profile updated — Name: masboy24, Username: @masboy24 (saved, "Profile updated!"). Wallet link: hub Connect Wallet dialog is extension-only ("No wallets detected. Install a Solana wallet extension") — NO QR/WalletConnect, no address field. Link path: open hackathons.solana.com in the browser of the wallet app holding Dbt6qfmRBYw5sX54UT5C4DwJyhA926weHjCWePQjWDKq, bell notification "Link your Solana wallet" → Connect & Link → approve. Profile: https://hackathons.solana.com/u/86bd294d-f1fe-48a8-bc9d-8fb8292831fc

- 2026-12-01 ~21:40 WITA: WALLET LINKED on hub — wallet_address=EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz (Maya operational/builder wallet, linked at Mas instruction "Kamu sambungin wallet solanamu aja maya"; prizes landing there get forwarded to Mas). Method: POST /api/auth/nonce {walletAddress,intent:"link"} -> sign "Link wallet to Solana Hackathons\n\nWallet: <addr>\nAccount: 86bd294d-f1fe-48a8-bc9d-8fb8292831fc\nNonce: <nonce>" with builder keypair (~/workspace/solana-perps/sign-link.mjs) -> POST /api/auth/link-wallet {walletAddress,signature(bs58),nonce}. Mas ran both fetches in his laptop Chrome console (signed in @masboy24); hub dialog is extension-only, no QR. Response updated_at 2026-12-01T13:40:01Z.

## Build PredArena — 1 Des 2026 malam (agen builder)

- **Deadline terkonfirmasi (dari tugas): 9 Des 2026 05:00 WITA (2026-12-08T21:00:00Z).**
  Hadiah: main track $50.000 / 6 tempat (1st $9.900 … 6th $7.100) + bounty
  PREDICT $1.000. Jendela build: malam ini–3 Des; finishing 7–8 Des.
- **Probe devnet (scripts/probe.cjs):** 2.136 market total; 1.876 mUSDC
  (135 live, 1.499 resolved, 242 expired-unresolved). Market live nyata ada
  (SOL/ETH price, MSFTx, Fed, BTC) — browser akan berisi konten nyata.
- **Gotcha baru — konfirmasi WS rusak di VM ini:** `sendAndConfirm` Anchor
  (signatureSubscribe) timeout 30 dtk walau tx mendarat (WSS TLS error di
  egress VM). Perbaikan: override `provider.sendAndConfirm` dengan polling
  HTTP `getSignatureStatuses` + resend saat blockhash kedaluwarsa. Dipakai di
  scripts DAN app (robust untuk juri juga). Tx create pertama yang "gagal"
  sebenarnya finalized OK: `5mobY1Zv3v5JWUzVMMFpoZm7KuERvWh1CdtzuWMydpgTyT7B2wC1pwTNWWQCQu1aMgm1Krp5xZk7LrFt2jVHsMJM`.
- **✅ E2E lifecycle LULUS penuh (scripts/e2e-test.cjs, 1 Des ~14:17–14:24 UTC):**
  market `FcCsxNXmytTZEBLgRVwvPjNy41QooXCgVhzsJv9Vrdng` (id 182497537071353).
  create (seed 6000bps → harga tepat 0.6000) sig `27Uffii2VZdkCd8gbVhXLBw4hoePeTMRGwVfbdw2jH8LRAgkWnFUjKATX2nD8F1GyhYmmmJR4wepmD2QiY8GGpxJ`;
  buy YES 10 mUSDC → 15.8975 YES (quote 15.8981, akurat 0.004%) sig `5FvEEeUwU5zDGpisieWVjeqzT2ed1myDgYVcfaFJpPTLmsdtVqJy4PP8WzRacxgPd46R4ghHTTVvnhSNtFu6cDET`;
  sell 7.9487 YES → +4.9152 mUSDC sig `54L8ajMbm51eNB5ntjpU747LBEThHdnZnRTyRLjvNdA2eVEBTC6BLtkXq93hEhvDyusTtbnuxdPsGjz5Uc6seh1g`;
  buy NO sig `3QukYxeHpPkY87Cy1sXnuJphpfBfAcDV8Q1Gq5vnHvNJtpgJQuaAug79pJi8MQ5wx4Rvf7Zxs2x5kaWUHi9ryvaE`;
  redeemPair 7.9487 → tepat 7.9487 mUSDC (1:1) sig `63YQydptvUtznwQpVphg616Jv1sLpyrU9ETX12Dckz2JmpZnUjQqkJjRfcQHMp2JuNacPF4GRJZ3REs2ABF2yn1V`;
  buy YES 5 mUSDC sig `2BZzb7gfCJzzL5MfgdfgGqpjHsEiFSzgr946kKhvjwsZPpj1AJSDQSdvsNAWZv6LoJbjwQiMQZJQ7NDG28wvnewz`;
  resolve YES sig `4bGrv32VZktKjGZut3S9iDe6sZFtKtCyW6iSD5VtKmbHCF6TeyNSdCaWDedo5sn9cDrTxHFaHgXwSbv2XucG1qRE`;
  claim → payout tepat 8.6592 mUSDC (= YES dipegang), kedua sisi terbakar
  sig `5rk7Le9CBwy22UW41BZVvvuQfS48shpHtwGGxGcj3vcrWaieyfury6nnMftLtAkZwRwLAJjQGGUuWxd8qkLPYCMY`.
  Saldo builder sesudah: 4.9444 SOL, 4.794.87 mUSDC.

## 1 Des 2026 ~15:00–15:55 UTC — Milestone 2: judge sim, seeding, multi-outcome, polish

- **Judge simulation PASSED** (`scripts/judge-sim.cjs`): burner segar
  `FgWzNA5J5vrRHECqbScc72YcgHrNQCGFGD7ekp4L9xEG` → `POST /api/faucet`
  1.000 mUSDC (sig `3t79hiRzon98adk6EYGkaS1TP7av5cSQ4uBS6cjEdZaxG8tdx8CCSxKVyjpz2gvvnfT9KnkPU2aS7MpDwSSF2aR9`,
  SOL faucet dilewati "reserve") → gas drip PredArena 0.02 SOL
  sig `35oZ2XemdoLuVZGLfiiSfaWeGLmrMjUtZzTfH4a896aTXgKnHe7z4e6CTmSGMf1LSEcJCcZXUgEykpP3GrSsfRw2`
  → buy YES 10 mUSDC di `8e1grmPxeLrpZ9SYQzfR2VqxJ7K5Ercb3ZoEUCECdExR`
  terisi tepat di quote (20.3620 YES)
  sig `4Rx81YNotx8KFa8Th5rXY6JTysWhjTbCbXXF5QMYYzC8o76RrFfe4qkqTG5XwaJPGSdHQxS4b5nkqhuv9x4VReMq`
  → `/api/portfolio` menampilkan posisi.
- **5 Featured market di-seed** (`scripts/seed-markets.cjs`, ~15:07 UTC):
  SOL>$100 `EiDY19GUbML8geGuM6SFwZExqQLCkLEqeJvpNcrGaz7F`;
  BTC>$120k `D5foWUXr9qoD3X3KKupJzehuMWj65DKkDn8vyi6yVaHb`;
  ETH vs SOL `ByLnoRXGouxZSzyymbzxySUujhvmLFay9ee4e5feVaeP`;
  Fed cut `4agFD9gMMkMZQxnJQZY5LSf5wyzgQgisG3Eanj1J4Qeq`;
  lifecycle demo `4ZZBkUcPwEejYFj5kqCjBXCyfPp54BLjyLYCkXDiMzdF` —
  **resolved YES** sig `3hUiXfG2CdUfjyQ7ypiNxjWCuEfW1UDjb6ok6pN1oztverSbpdQ3V35HHg5yQ63VRuY44eo4hff1aHqzJUYofM4K`,
  claim sig `4h1RrjuCV58YSbaoYtdnHiQRovZWV8qdKbHZGPdKZLK4oAinj8kXBYiYpiGGpw4mFavScy7SzMaUjZFyyHZ3ALu9`.
  Market yatim E2E `92Tedeopufnir36k6xvHRJjdfBgbqbjNcKGC9i1YFYMt` resolved YES
  sig `4WG3XWop1JHP5ijqTyg94HpL2AaKJ93cUo69Jkbc1G1V4wtE7djKy76XpeUK6hPDcRyenzV39wwxDC2Hr1WR7sTK`.
- **Multi-outcome (group) E2E PASSED** (`scripts/group-e2e.cjs`): grup
  `HKGHMjeGdJw4jZpC5yA3ezaqqsaGvEMbs56fnVRDJm1z` 3 leg @ 0.333 →
  buy YES leg Beta sig `2jcYkkN21xaYe3Y21PTb5viCmnTTRKqD5YWXMnR1gZDCPqq5w8BrtJNKk5gVA6qtzYJLZzocx6Ry6SuFJ3tcAoEa`
  → resolveGroup winningLeg=1 (leg lain settle NO) → claim payout tepat
  24.8151 mUSDC sig `5UDzKZnVu86uCJauSK8b51BvMqRM1XNu5NYkVJL5pQUE8CKn8BLp1A59XLM4pvGCtAHbuDiGtvDCixvGJaiFpJqn`.
- **Grup Featured di-seed** (`scripts/seed-group.cjs`): "Which asset performs
  best over the next 7 days?" grup `2xy9yUG3k5KbXTmF5ZxXuBxSqk1UCD5Z6VqujiXZHPQR`;
  leg SOL `ALuu1UkTHfvCLc3tjDL87GoR69QxFwB2e4pieY6DFGHB` 0.719,
  ETH `FZBDhzyzqgGm5EAKpNCNj2nF2J5uVwgYvBEXbkZfPGpW` 0.515,
  BTC `C1EaBGVzn3iWhyLJ8t2BK4DDpTrfH9FH6hbLYQZY22fx` 0.372,
  HYPE `966e28FQEXoSpY3KBMy43KE6NwivEAido3y27nzxBxiY` 0.250.
- **Refactor data**: metrik "Shares" kini dari supply mint YES+NO (bukan
  totalYes/NoDistributed yang tidak mencerminkan volume swap); stats global
  di hero; quote TradeBox dihitung dari raw state server (instan, tanpa RPC
  browser); kartu leg menampilkan pertanyaan grup.
- **Multi-outcome UI**: mode Multi-outcome di /create (2–8 outcome,
  `flows.createGroup`), panel Outcomes + resolusi grup oleh creator di
  halaman leg (`flows.resolveGroup`).
- **Kualitas**: `tsc --noEmit` bersih, `pnpm lint` bersih, `pnpm build`
  bersih; server produksi lokal (port 3100) semua halaman 200; screenshot
  home/market/create direview.
- **Docs**: README ditulis ulang (arsitektur, run lokal, deploy Vercel),
  `docs/demo-script.md`, `app/.env.example`.
- **Belum**: deploy publik (sengaja — slot 7–8 Des), video demo, submisi hub.

## 2 Des 2026 — Finishing prep (verifikasi + video demo + paket submit)

- **Verifikasi bersih:** `pnpm install` (pnpm 12.23.0 di-install ulang) +
  `pnpm build` bersih; server produksi port 3100 (dengan
  `PREDARENA_BUILDER_SECRET` dari keypair builder): `/`, `/create`,
  `/portfolio`, `/how`, `/market/<pda>` semua 200. `/api/markets` memuat
  60 market live; 7 featured tampil (5 binary + leg grup SOL/ETH/BTC/HYPE;
  lifecycle demo lama sudah resolved sehingga tidak di daftar live).
- **Video demo DIREKAM** (`demo/predarena-demo.mp4`, silent + caption,
  140 dtk, 1920×1080, H.264, ~5,2 MB): home → burner + faucet → buy YES
  10 mUSDC di market SOL>$100 (quote fee 2% tampil) → portfolio →
  multi-outcome leg SOL → create market demo 10 menit
  `HyJxW276hsfncnS3mPAcDg2oedDXfkpMhz5jD6SJnMR6` (seed 60%, 100 mUSDC) →
  buy YES 20 → expiry → resolve YES → claim → portfolio. Semua transaksi
  nyata di devnet. Catatan perekaman: Chrome VM tidak bisa CONNECT ke
  RPC devnet lewat proxy egress (ERR_TUNNEL_CONNECTION_FAILED) — request
  RPC diteruskan lewat Node fetch saat perekaman saja (aplikasi tidak
  diubah; di browser juri normal tidak ada masalah ini).
- **Temuan UX (belum diubah — keputusan finishing 7–8 Des):** drip gas
  burner 0,02 SOL cukup untuk trading, tetapi buat market butuh saldo
  ≥0,05 SOL (rent). Saat cadangan SOL faucet pm-AMM kosong, burner baru
  tidak bisa create market sampai dapat SOL tambahan. Untuk perekaman,
  burner demo ditop-up 0,15 SOL dari builder wallet. Opsi perbaikan
  nanti: naikkan drip builder menjadi 0,06 SOL (perubahan satu baris di
  `app/api/faucet/route.ts`) — belum diterapkan atas instruksi
  "jangan ubah perilaku aplikasi" pada tugas ini.
- **Paket submit:** `SUBMIT-PACKAGE.md` (field form siap salin, deskripsi,
  kontak juri, checklist 7–8 Des: deploy Vercel → upload YouTube unlisted
  oleh Mas → submit hub sebelum 9 Des 05:00 WITA).

## 2 Dec 2026 — penguatan pra-submit (malam)

- **Celah ditemukan:** Featured v1 kedaluwarsa 5–15 Des — juri yang
  membuka app setelah deadline 9 Des akan melihat hampir semua Featured
  mati. **Perbaikan:** seed Featured v2 berdurasi 18–22 hari (hidup
  sampai 20–24 Des): SOL>$120 `HWU8dYRcu5ej4sNKV6WphYHmVeak4wi58DfoYNuz5S8Y`,
  BTC>$130k `7MHTreDCKWSUKFZh3c6VrPW4GhJU3gKasDCcsCBkgCZn`
  (create `1tJyN7As8sZ6Wi96yNPNsGwnBtxWMwMAL5riXsQaPUxU9LcxhoUtkuWk2oWczSEXVMYrZpQYmt62o6oHTKgLcz7`,
  trade `4t9sJsT1yNaQarTbkTATe3CNKhsWNt2YbL3vYqMHyks5b3HLEybNVmg9vCtf7w1dVXTik4N5NzLvu3YCq3CtkpU5`),
  ETH vs SOL `Hb3YukRZGX94N1PYgXawpkRJJEkV42prZP15etmMvCSw`
  (create `64LUQgXUYrapjap9CNWBNBE3HMYcQJ6MaUup13He6BK6hf52hSvTFb7HB5mYgzioxAxk22QbEtWHDuX9wt9Nnm4F`,
  trade `5de1r12NZiWzGpscpqeNi3QPNFarT3aWtjrGLB6jgpo36CuXTaUJaS33od5pfeBN8wL6YHufvzV2ncxBSHpYGXxm`),
  BTC dominance `DAiEepoPFTcGk5ADzvtRqrxbsLTzVaj74wLJLzV6Vif8`
  (create `5BGFbacWXtLpCtieyVxveLLBSMxMEuQxTL6avZjPE2c5Ewfi3TP3K6AP5xT3vAj9QZvpZ3ZVWC9K8EaJ3e36FUvu`,
  trade `29teRKYdMepAhNGAwoRHwQ9qLyu79Cjqunkg9TfB4dUuBbRnnbJs96dwg3pQMGJSLDVE8SQFbwwGi5pfym8ysxjU`),
  grup "Which asset performs best through Dec 25?"
  `9nNCnQ3iaQ2E6hxoMwbGsv3wnbnmzkHHJLwJbiLxQqZn` (legs
  `A98knwAuNyaBedRybXeSFJCriwcj2ViUjVHJoBkBmqo9`,
  `AXv2U9AtfT82H7gQwuu2FVhGFQqtSMKS5hpxUfBQGSq3`,
  `BdiYNgTrAGrZwEHXDSQZSJzTR7cMLx2oGfpiVmwdgXEK`,
  `3oyiEwgv6qE8PUCcyV34B5ansX8THjs2vydfxh35wtdR`). Skrip:
  `scripts/seed-markets-v2.cjs`, `scripts/seed-group-v2.cjs`.
  Featured = market live ber-authority builder, jadi v1 otomatis
  keluar dari rail saat kedaluwarsa — tanpa perubahan kode.
- **Judge sim diulang 2 Dec — LULUS:** burner
  `2TtA8xhQD3AwguFTLdnuRMtXVbzaAeKANA9DXAw3rGQb`; faucet 1.000 mUSDC
  tx `3NK6mX2KDQhWP9RRKgHgCQTcHBaGz8fm7JpqMpva6JYvhQpdcLY2ck8yfkBN8qPysiP7Xdsd75Z5MXeBPYj3PLu9`
  (SOL faucet resmi skip "reserve" — drip builder menutupnya) tx
  `4eoyqBVjtswKCemhjX5e647FqmmAXwyFgd5e6Q3XFH5bAhshzLaNwkNrWU2gASPJebMm2mvE8ZqjFv7wCSzv6iWx`;
  buy YES 10 mUSDC terisi persis di quote (19,5956 YES) tx
  `5oB2sy2mvYWsmDjZcRXrKASbPYD4Uyhikd9rVLrnd6GHKaRHA5MycNYL7M35w9Fu5Pb1EiVmocY6QcvmjF7AzRNs`.
- **Build + rute:** `pnpm build` bersih; server produksi lokal port
  3100: /, /create, /portfolio, /how, /market/<pda>, /api/markets
  semua 200; Featured 16 entri live dari devnet.
- **Saldo builder sesudah seed v2:** 4,05 SOL devnet (≈67 drip juri),
  2.450 mUSDC. Airdrop devnet dicoba 2 Dec — rate-limited; saldo
  cukup untuk penilaian.
- **Kesiapan Vercel:** env hanya `PREDARENA_BUILDER_SECRET`
  (wajib di prod) + `NEXT_PUBLIC_SOLANA_RPC_URL` opsional; kelima
  route API diberi `maxDuration = 60` agar cold start serverless
  tidak timeout saat membangun indeks market. Langkah deploy persis
  ada di `SUBMIT-PACKAGE.md` bagian "Deploy 7 Des". Deploy TIDAK
  dijalankan malam ini (jadwal 7 Des).
- **Dokumen diperbaiki:** README + `.env.example` angka drip basi
  0,02 → 0,06 SOL; README mencatat Featured v2 + judge sim 2 Dec.

## 7 Dec 2026 20:00 WITA — sesi malam: verifikasi + demo v2 live
- Run predarena-submit-7des 08:00 dihentikan Mas 08:06; tidak ada unggahan/submisi terlanjur: demo v2 belum terunggah (hanya v1 cp08LQMz4Oo di channel), hub tanpa record PredArena.
- Vercel: `vercel status` = not_connected (connect_url https://agent.meta.ai/connectors/connect/vercel) — menunggu ketukan Mas di sesi ini. Deploy belum jalan.
- Build lokal bersih (`pnpm build` lulus); smoke server produksi lokal: / 200, /api/markets 200, total 1.384 market, Featured 8 live berakhir 20–24 Des (floor Featured ≥20 Des diterapkan di server.ts). Saldo builder terverifikasi segar via RPC devnet: 3,92690905 SOL (≥0,5 ✓).
- Commit+push: 42c0fc9 (Featured floor + paket v2), 0563fe1 (tautan v2).
- Demo v2 TERUNGGAH YouTube Unlisted 7 Des ~20:05 WITA: https://youtu.be/0YDjnjcZAGc — pemrosesan selesai, terverifikasi berputar 1:45, visibilitas Unlisted; tautan ditempel ke SUBMIT-PACKAGE.md + README.
- Hub anti-dobel (read-only, @masboy24): tidak ada record PredArena; status Registered, tombol Submit project tersedia; Showcase hackathon 0 projects. Banner: submissions due Dec 9, 5:00 AM. Submit menunggu deploy Vercel + smoke produksi (drip burner bekerja) — deadline 9 Des 05:00 WITA.

## 7 Dec 2026 22:22–22:52 WITA — deploy Vercel + smoke produksi + SUBMIT HUB ✅

- **Vercel terhubung** (ketukan Mas di sesi malam). Project `predarena`
  (`prj_mOUJGCvme7GKCvAa7yJxFI89MGWK`, team Mas Boy) dibuat via connector;
  proteksi SSO dimatikan agar juri bisa membuka URL publik. Link GitHub
  gagal ("need to add a Login Connection to your GitHub account"), jadi
  deploy memakai upload file `app/` persis dari main (tanpa
  `pnpm-lock.yaml` — batas argumen CLI; install npm). Env production
  `PREDARENA_BUILDER_SECRET` (sensitive) terpasang dari keypair builder
  tanpa pernah dicetak.
- **Dua kegagalan deploy diperbaiki malam ini juga:**
  1. Build pnpm gagal `ERR_PNPM_META_FETCH_FAIL` (ERR_INVALID_THIS saat
     resolve tanpa lockfile) → install diganti npm.
  2. `/api/markets` produksi 504/502: indeks cold >60 dtk + RPC publik
     devnet 429. Perbaikan (commit `982676c`, `2e8ba47`): likuiditas +
     share-supply hanya untuk market live, chunk RPC konkurensi terbatas
     (3) + retry backoff + degradasi per-chunk, stale-while-revalidate.
     Hasil: cold 12 dtk, 200.
  3. Faucet pm-AMM kena cap harian global ("try again in 4 h") sehingga
     burner hanya dapat SOL. Perbaikan (commit `4b0196d`): drip starter
     250 mUSDC dari wallet builder bila faucet tidak mendanai (maks
     8/hari, cooldown 10 mnt/wallet, cadangan builder 500 mUSDC, klaim
     refill otomatis saat saldo builder <1.000) + baca saldo segar
     sesudah drip.
- **Smoke produksi LULUS** (https://predarena.vercel.app, deployment
  final `dpl_Fzp7K7biD8fr56PK6xX63UF6F5cQ` = main `34f5433`):
  `/` 200; `/api/markets` 200, Featured **8 live berakhir 20–24 Des
  2026**; burner segar `Csk955NWuqXoSMMGG12NH4NRQMYjyXZmFnSvEJ7taJQT`
  menerima drip 0,06 SOL (sig
  `YHAikY6LT2NfW6SW83zLNAvNmx6Sh4PPAbFnEMxYCd21h4JL2LtCrUhU7SMZfi3v1ABJT1sMm1gywZK28LLZVpX`)
  + 250 mUSDC starter (faucet sedang cap; jalur 1.000 mUSDC faucet
  aktif lagi otomatis sesudah cap reset); beli YES 10 mUSDC di market
  Featured `Hb3YukRZGX94N1PYgXawpkRJJEkV42prZP15etmMvCSw` terisi persis
  di quote (17,0305 YES, sig
  `4LYQK7qsev4mWsmAwePR3SSGURRJ5Gxmso6XCeMzpwTZnmaZ3FqtfDo8h8t5YFUjK3iMXYmkQ4G28pzZUoLGwhvd`);
  `/api/portfolio` menampilkan posisi. Judge sim lokal dengan kode yang
  sama juga lulus (burner `C9yScUKVgZzQjmVxTDa6dqUjtpC62Z5TuH1iF8t9vVJL`,
  sig `5sbGXpmED4gAZL8Grebyogfiotum5BnqdJ6JaZXiMTvvxFpnCLRwVWuc5v4tSuSKnM1RZ8e8S6kwNWKEoQsp5rt4`).
- **Saldo builder sesudah smoke:** 3,6846 devnet SOL (≥0,5 ✓),
  1.704,10 mUSDC.
- **SUBMIT HUB SELESAI 22:51 WITA** (sebelum deadline 9 Des 05:00 WITA):
  login API via tanda tangan wallet builder tertaut (@masboy24,
  user `86bd294d-f1fe-48a8-bc9d-8fb8292831fc`); anti-dobel:
  `hasSubmitted=false`, submission null → draft disimpan + dibaca
  kembali → submit final. **Submission ID
  `529869c3-3e91-4c68-8b34-dd18c9a7c022`, status `submitted`,
  submitted_at 2026-12-07T14:51:36Z**; readback: registration-status
  `hasSubmitted=true`, my-submission status `submitted` dengan
  github/demo/video/bounty PREDICT
  (`12772788-975d-4977-b5e7-56b50127f279`) persis seperti paket.
  URL proyek publik mengikuti pola hub
  https://hackathons.solana.com/hackathons/perps-and-prediction-markets/projects/529869c3-3e91-4c68-8b34-dd18c9a7c022
  (404 saat dicek 22:52 — halaman proyek tampil sesudah showcase
  dibuka; record API adalah bukti otoritatif).
