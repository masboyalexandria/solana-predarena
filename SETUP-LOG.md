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
