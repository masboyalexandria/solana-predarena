# DAY-1 BRIEF — PredArena (Solana Perps & Prediction Markets)

**Disusun:** 30 Nov 2026, untuk build 1 Des 2026 (Day 1 dari jendela 1–5 Des)
**Status:** SIAP dipakai — semua konstanta devnet + SDK terverifikasi dari sumber resmi.
**Produk:** PredArena — prediction-market web app di Solana devnet, pm-AMM ($PREDICT) sebagai mesin harga inti.
**Repo publik:** https://github.com/masboyalexandria/solana-predarena (sejauh ini hanya README + PLAN)
**Scaffold lokal:** `~/workspace/solana-perps/` (README.md, PLAN.md, RULES-VERIFICATION.md, file ini)

> Aturan jendela: riset + scaffolding sebelum 1 Des; semua kode produk ditulis
> di dalam jendela 1–5 Des. Brief ini riset saja — bukan kode produk.

---

## 0. Posisi saat brief ditulis (30 Nov 2026, malam)

- **Mas SUDAH terdaftar** di hub (30 Nov 22:17 WITA, 1 klik Register; pendaftar 1.006).
  Akun hub: Google `masboyalexandria@gmail.com`. Tab hub dibiarkan terbuka + sudah login.
- **Deadline submit BELUM tampil di hub** (dicek 30 Nov 22:14 + 22:17, sebelum/sesudah
  login, dicari "Deadline", digulir sampai bawah). Konsensus sekunder kuat:
  **5 Des 2026 21:00 UTC = Sab 6 Des 05:00 WITA**, tapi ini **belum terkonfirmasi
  resmi**. Petunjuk durasi di hub bertentangan ("one week to build" ~8 Des vs
  How It Works "14 days"). **Tindakan wajib Day 1: buka hub, baca deadline yang
  tampil setelah peluncuran 1 Des, patuhi tanggal itu.** Target internal tetap
  5 Des 21:00 UTC sampai ada tanggal resmi. Jangan submit di menit terakhir.
- **Wallet Solana WAJIB ditautkan sebelum submit** ("Link your Solana wallet —
  Required to submit projects and receive prizes"). Profil hub Mas masih
  **Wallet: Not set**. Ini langkah tangan Mas di Day 1 (lihat §5 langkah 2).
- **Tidak ada KYC** yang diminta di titik mana pun sejauh ini (login, profil,
  notifikasi). Bila hub meminta verifikasi identitas di titik mana pun,
  **BERHENTI dan tanya Mas** (aturan keras: tanpa KYC).
- **Pool $101.000** (main track $100.000: 1st $50k / 2nd $30k / 3rd $20k;
  bounty PREDICT $1.000 — investasi, bukan hibah). Terdaftar 1.006, submisi 0.
- **Syarat submit** (How It Works, semua OPTIONAL): repo GitHub open-source,
  live demo (devnet/mainnet), pitch video maks 3 mnt, technical video maks
  5 mnt, team members, sponsor tracks maks 3. PREDICT minta "working code +
  public repo + short demo" dan pm-AMM sebagai inti produk (bukan mock).
- **Payout main track BELUM terverifikasi** (mata uang + KYC tidak dinyatakan
  di sumber resmi). Hanya relevan bila menang.

---

## 1. Tooling + SDK — versi exact

| Komponen | Versi / pilihan | Status | Sumber |
|---|---|---|---|
| `@pm-amm/sdk` | **latest saat install** (versi exact dicatat + di-pin pada 1 Des) | **Belum terverifikasi** — halaman npm gagal dibuka (403, tidak diulang). Install latest, lalu `pnpm list @pm-amm/sdk` dan pin | https://predict-pm-amm.dev (install line) |
| `@solana/web3.js` | `^1.98` (peer dep SDK) | Terverifikasi | https://predict-pm-amm.dev/llms.txt |
| `@anchor-lang/core` | `^1.0` (peer dep SDK; CJS — lihat gotcha §5.5) | Terverifikasi | https://predict-pm-amm.dev/llms.txt |
| `@solana/spl-token` | `^0.4` (peer dep SDK) | Terverifikasi | https://predict-pm-amm.dev/llms.txt |
| `buffer` | latest (polyfill browser) | Terverifikasi perlu | https://predict-pm-amm.dev/llms.txt |
| `bs58` | hanya bila perlu (contoh burner kit) | Opsional | https://predict-pm-amm.dev/llms.txt |
| Node.js | LTS (20/22) yang terpasang — **tidak ada versi eksak yang dipublikasikan** di sumber yang dicek; catat `node --version` pada 1 Des | Pilihan kerja, bukan fakta resmi | — |
| pnpm | dipakai di semua contoh resmi | Terverifikasi (contoh resmi) | https://predict-pm-amm.dev/llms.txt |
| Solana CLI | **channel `stable`** (catat `solana --version` saat install; snapshot docs menampilkan 2.2.12–2.3.13) | Terverifikasi (cara install) | https://solana.com/developers/docs/intro/installation/dependencies |
| Anchor CLI | **TIDAK DIBUTUHKAN** | Terverifikasi (tidak ada program custom) | Keputusan arsitektur PLAN.md §2 |
| Rust | **TIDAK DIBUTUHKAN** | Terverifikasi (tidak ada program custom) | Keputusan arsitektur PLAN.md §2 |

**Yang TIDAK dibangun:** program Rust/Anchor custom. Produk adalah app di atas
program pm-AMM yang **sudah ter-deploy** — tidak ada `anchor build`, tidak ada
`solana program deploy`. Ini keputusan arsitektur yang sudah ditetapkan
(PLAN.md §2) dan konsisten dengan dokumen resmi ("You don't write Rust: you
build an app, a bot or a tool on top of the SDK" — predict-pm-amm.dev).

**Install SDK (perintah resmi):**
```bash
pnpm add @pm-amm/sdk @solana/web3.js @anchor-lang/core @solana/spl-token
```

---

## 2. Konstanta devnet — TERVERIFIKASI

Semua dari https://predict-pm-amm.dev (homepage) + https://predict-pm-amm.dev/llms.txt,
dicek 30 Nov 2026. **Program ID yang sama berjalan di devnet dan mainnet** —
selalu pakai mint mUSDC devnet + RPC devnet; jangan pernah tempel secret key
wallet mainnet di mana pun.

| Item | Nilai |
|---|---|
| Program ID (devnet + mainnet-beta) | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` |
| Collateral devnet (mock USDC, 6 decimals) | `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` |
| Collateral mainnet (USDC asli — HANYA referensi, JANGAN dipakai) | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` |
| RPC devnet (HTTP) | `https://api.devnet.solana.com` |
| RPC devnet (WebSocket) | `wss://api.devnet.solana.com` |
| Faucet SOL resmi | `https://faucet.solana.com` |
| Faucet mUSDC + SOL (API, lihat §3.4) | `POST https://pm-amm-devnet.vercel.app/api/faucet` |
| Reference app (devnet, ada faucet test USDC) | `https://pm-amm-devnet.vercel.app` |
| Explorer devnet | `https://solscan.io/account/<address>?cluster=devnet` |
| Dokumen SDK lengkap | `https://predict-pm-amm.dev/llms.txt` |
| SDK quickstart + API reference (baca Day 1) | Tautan ada di `llms.txt` §"Read next" (repo `sparkfun-labs/pm-amm`: `packages/sdk/README.md`, `doc/api-reference.md`) |

**Rate limit RPC devnet publik** (https://solana.com/developers/docs/references/clusters,
dicek 30 Nov 2026): maks 100 request / 10 detik / IP; 40 request / 10 detik / IP
per satu RPC method; maks 40 koneksi bersamaan / IP; 40 koneksi baru / 10 detik / IP;
100 MB data / 30 detik. Karena itu: batch read, poll ≥ 15 detik, jeda saat tab
tidak aktif (lihat §5.5).

**Ekonomi program** (homepage predict-pm-amm.dev):
- 1 program Anchor, 34 instruksi, collateral USDC. 266 test.
- Swap fee **2%** pada leg USDC (50% protocol DAO / 50% market creator);
  swap YES↔NO gratis.
- Settlement: 1 winning token = 1 USDC, tanpa fee; YES + NO selalu bisa
  ditebus 1:1 ke USDC. Setiap swap dicek solvabilitas on-chain.
- 5 tipe market: Binary (seed 50%); Binary custom seed (1–99%);
  Multi-outcome (2–32 leg); Commitment vault; Multi-outcome vault (2–8 leg).
  Plus Bet vault (lihat `llms.txt`).
- Resolusi **manual**: pembuat market adalah authority dan me-resolve setelah
  `endTs` (`send.resolveMarket(market, "yes" | "no")`). Tidak ada oracle.

---

## 3. Setup Day 1 — perintah berurutan

### 3.1 Hub (browser, sebagian langkah tangan Mas)
1. Buka tab hub yang sudah login (https://hackathons.solana.com/hackathons/perps-and-prediction-markets).
2. **Baca deadline yang tampil setelah peluncuran 1 Des; catat tanggal/jam resminya.**
   Bila formulir submisi sudah bisa dibuka, catat field yang diminta.
3. **Mas: tautkan wallet Solana di profil hub** (wajib untuk submit + terima hadiah).
   Wallet yang Mas kuasai (untuk dipilih Mas): `AaTHLmxwoJwq6kpYGM4TG3opjV9U8ioAGwfV76eXCNbs`
   dan `Dbt6qfmRBYw5sX54UT5C4DwJyhA926weHjCWePQjWDKq` (wallet payout Agensi).
   Jangan tautkan wallet yang seed-nya tidak dipegang Mas.
4. Bila muncul permintaan verifikasi identitas/KYC/paspor/selfie: **BERHENTI, lapor Mas.**

### 3.2 Toolchain lokal
```bash
node --version        # catat; pakai LTS (20/22)
pnpm --version        # bila belum ada, install pnpm dulu
sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"   # Solana CLI, channel stable
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
solana --version      # catat versi terpasang
solana config set --url https://api.devnet.solana.com
solana config get     # pastikan RPC URL = https://api.devnet.solana.com
```

### 3.3 Keypair builder (devnet SAJA — jangan pernah pakai key mainnet)
```bash
solana-keygen new -o ~/.config/solana/predarena-devnet.json   # keypair builder devnet
solana address -k ~/.config/solana/predarena-devnet.json      # catat pubkey
```
Key ini HANYA untuk devnet (membuat market demo + mendanai). Simpan seperti
secret biasa (chmod 600, jangan commit ke repo, jangan kirim ke siapa pun).

### 3.4 Dana test (mUSDC + devnet SOL)
Faucet resmi pm-AMM (terverifikasi di `llms.txt`):
```bash
curl -X POST https://pm-amm-devnet.vercel.app/api/faucet \
  -H 'content-type: application/json' \
  -d '{"wallet":"<PUBKEY_DEVNET_BUILDER>"}'
# → {"ok":true,"signature":"…","amount":1000,"sol":0.2}
```
- Memberi **1.000 mUSDC** + membuat token account. Selama event juga meneteskan
  devnet SOL ke wallet yang saldonya kecil (`sol` di respons; `0` = tidak perlu).
- Limit: **1 klaim per wallet per jam**. `429` memberi tahu berapa lama menunggu.
- Bila masih tidak ada SOL: `solana airdrop 1 <pubkey> --url devnet`, atau
  https://faucet.solana.com. Airdrop publik dibatasi per IP dan sering kering —
  bila gagal, jangan di-loop; lanjutkan dengan yang ada.
- Biaya kasar: ~0,05 SOL per market yang dibuat (angka dari dokumen resmi;
  pembuatan market dari burner pengguna TIDAK dilakukan — market demo dibuat
  dari builder wallet).

### 3.5 Scaffold app
```bash
cd ~/workspace/solana-perps
# app Next.js (App Router) — atau Vite bila lebih cepat di tangan builder.
# Rekomendasi: Next.js (punya Buffer polyfill bawaan; lihat gotcha §5.5).
pnpm create next-app@latest app --typescript --tailwind --app --no-src-dir
cd app
pnpm add @pm-amm/sdk @solana/web3.js @anchor-lang/core @solana/spl-token buffer
pnpm list @pm-amm/sdk @solana/web3.js @anchor-lang/core @solana/spl-token
# → CATAT versi terpasang, lalu pin di package.json (hapus ^ bila perlu)
```

---

## 4. Struktur proyek (target akhir Day 1)

```
solana-predarena/                 # repo publik (push dari ~/workspace/solana-perps/)
  README.md  PLAN.md  RULES-VERIFICATION.md  DAY1-BRIEF.md
  app/                            # Next.js (App Router), TypeScript
    package.json                  # @pm-amm/sdk + peer deps ter-pin (§1)
    src/lib/constants.ts          # PROGRAM_ID, USDC_MINT (devnet), RPC_URL
    src/lib/solana.ts             # Connection devnet (confirmed), provider
    src/lib/predarena.ts          # PmAmmClient (readOnly + fromProvider)
    src/lib/polyfills.ts          # Buffer polyfill — diimpor PALING PERTAMA
    src/hooks/useBurnerWallet.ts  # burner wallet pengunjung (baca README kit dulu, §5.4)
    src/app/page.tsx              # daftar market (live on-chain)
    src/app/market/[id]/page.tsx  # detail market + trade box YES/NO
    src/app/create/page.tsx       # buat market (Day 3; stub Day 1)
  scripts/                        # Node CJS (.cjs) — @anchor-lang/core itu CJS
    fund-builder.cjs              # klaim faucet untuk builder wallet
    seed-markets.cjs              # buat 3–5 market demo durasi pendek (Day 4)
  docs/
    demo-script.md                # naskah video demo (Day 4)
```

Catatan struktur:
- `app/` adalah produk. `scripts/` hanya perkakas builder (keypair devnet,
  seed market). Jangan campur keduanya.
- Jangan commit: keypair (`.json` wallet), `.env` berisi RPC key pribadi
  (pakai RPC publik devnet atau OrbitFlare setelah diklaim — §6).

---

## 5. Langkah coding pertama (Day 1) — berurutan

**Target akhir Day 1 (dari PLAN.md): app menampilkan daftar market live on-chain.**

### 5.1 Konstanta + koneksi (bukti hidup)
1. `src/lib/constants.ts` — tulis PROGRAM_ID, USDC_MINT devnet, RPC URL (§2).
2. `src/lib/solana.ts` — `new Connection("https://api.devnet.solana.com", "confirmed")`.
3. Smoke test koneksi: `getLatestBlockhash()` berhasil + `getVersion()` —
   bila 429, itu rate limit publik (lanjut ke §6 OrbitFlare; jangan retry berulang).

### 5.2 Client read-only + daftar market live
```ts
import { PmAmmClient } from "@pm-amm/sdk";

const client = PmAmmClient.readOnly(connection, PROGRAM_ID, USDC_MINT);
const markets = await client.fetchAllMarkets(443); // 443 = ukuran layout Market saat ini
```
- Tampilkan di `page.tsx`: nama, harga YES saat ini, `endTs`, status
  (`resolved` / `winningSide`: 0 = belum, 1 = YES, 2 = NO).
- **Filter:** devnet menyimpan ~46 market test kedaluwarsa — filter `endTs` /
  `resolved` (per `llms.txt`).
- **Polling:** ≥ 15 detik, jeda saat tab tersembunyi; baca market dalam satu
  panggilan (batch), posisi via `getMultipleParsedAccounts`.

### 5.3 Signing client (Node CJS, untuk scripts/ — bukan untuk browser)
```js
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
```
Di browser app (Next.js/Vite), bangun `AnchorProvider` dari wallet adapter,
bukan dari keypair file.

### 5.4 Burner wallet pengunjung (satu-tap onboarding — inti demo)
- Kit resmi ada di `https://predict-pm-amm.dev/burner/` (`burner.ts` +
  React `useBurnerWallet()`, panduan `burner/README.md`) — **baca README-nya
  dulu sebelum memakai** (isi file kit belum dibaca sesi ini; lihat §8).
- Prinsip (terverifikasi `llms.txt`): tiap pengunjung dapat wallet yang dibuat
  di browser dan **did anai otomatis** via faucet dengan role `"player"` →
  1.000 mUSDC + 0,02 SOL; faucet mengizinkan CORS. Market dibuat dari
  **builder wallet sendiri**, bukan dari burner pengunjung (membuat market
  ~0,04 SOL). Key burner tinggal di `localStorage` — devnet saja.

### 5.5 Gotcha yang sudah terverifikasi (dari `llms.txt`) — baca sebelum debug
- **Node + ESM:** `@anchor-lang/core` itu CommonJS — `import` ESM mentah di
  Node gagal pada `BN`. Pakai `require()` (`.cjs`) atau bundler.
- **Buffer browser:** Vite/bundler polos butuh polyfill (`npm i buffer`).
  `globalThis.Buffer` di `main.tsx` saja tidak cukup (import ESM di-hoist):
  taruh di `polyfills.ts`, import itu dulu, lalu import App secara dinamis.
  Next.js sudah punya.
- **Satu copy web3.js:** peer dep — dua copy `@solana/web3.js` merusak
  `PublicKey instanceof`.
- **Satuan:** `send.*` memakai USDC **human** (`50` = 50 mUSDC), **kecuali**
  `send.swap` dan `send.redeemPair` yang memakai **raw 6 desimal**
  (`5_000_000` = 5). `ix.*` selalu raw.
- **Fee 2%:** `math.estimateSwapOutput` **tidak** memperhitungkan fee —
  terapkan 2% sendiri saat menghitung `minOutput`. Quote eksak: pakai
  `quoteSwap` / `minOutput` / `marketState` dari helpers resmi
  (`llms.txt` menunjuk `pm-amm-helpers.ts`; isi file belum dibaca sesi ini —
  jangan hand-roll quote dari cadangan mentah: cadangan menua dari
  `lastAccrualTs` dan setiap swap mengakru dulu, jadi quote bisa
  over-promise +15–80% dan swap gagal `SlippageExceeded (6007)`).
- **`ix.swap` butuh KEDUA token account YES dan NO** milik user (kalau tidak:
  `AccountNotInitialized (3012)`). `send.swap` membuatnya otomatis.
- **`send.*` otomatis** menambah compute budget + membuat ATA yang hilang;
  `ix.*` tidak — susun sendiri.
- **Batas on-chain:** durasi market ≥ 300 detik; jendela commit vault ≥ 60 detik;
  commit min 1 USDC; nama 1–64 byte (nama leg 1–32); `initialPriceBps`
  100–9900 (0 = 50/50); leg group 2–32; leg vault-group 2–8. Resolusi
  hanya oleh admin (creator/resolver) — tidak ada oracle.
- **Siklus penuh** create → trade → resolve → claim sekitar 5 menit
  (durasi pendek untuk demo).

### 5.6 Resep SDK yang dipakai Day 1–3 (dari `llms.txt`, Recipes)
```ts
// Daftar market + harga (read-only)
const markets = await client.fetchAllMarkets(443);

// Buat market (satu tx)
await client.send.createMarket({ name: "Will X ship?", durationSecs: 86_400, initialPriceBps: 5000, depositUsdc: 100 });

// Beli YES 10 USDC, slippage 1% (hitung minOut off-chain via math)
await client.send.swap(market, "usdcToYes", 10_000_000, minOutMicro);

// Resolve (authority, setelah endTs) + klaim
await client.send.resolveMarket(market, "yes");
await client.send.claimWinnings(market);
```
Input `CreateMarketInput`: `{ name, durationSecs, initialPriceBps?, depositUsdc? }`.
Arah swap: `"usdcToYes" | "usdcToNo" | "yesToUsdc" | "noToUsdc" | "yesToNo" | "noToYes"`.

### 5.7 Yang TIDAK dilakukan Day 1
- Tidak menulis program Rust/Anchor; tidak deploy program.
- Tidak menyentuh mainnet (program ID sama di mainnet — selalu cek mint +
  RPC devnet sebelum kirim transaksi apa pun).
- Tidak membuat market dengan dana asli; tidak meminta Mas menautkan wallet
  pribadinya ke app (wallet hub ≠ wallet app; burner wallet untuk pengunjung).
- Tidak submit apa pun; tidak klaim OrbitFlare sebelum 1 Des (lihat §6).

---

## 6. Klaim OrbitFlare free RPC — langkah persis

**Hanya bisa dilakukan SETELAH hackathon dimulai (1 Des). Jangan daftar/klaim
sekarang.** Sumber: halaman resmi kompetisi (https://hackathons.solana.com/hackathons/perps-and-prediction-markets,
dicek 30 Nov 2026).

1. **Daftar di https://orbitflare.com** setelah hackathon dimulai.
2. **Gabung Discord OrbitFlare** dan **buka tiket support** dengan:
   - email akun OrbitFlare, dan
   - nama hackathon: **Perps and Prediction Markets**.
   (Link invite Discord **belum terverifikasi** — cari di orbitflare.com /
   halaman hackathon pada 1 Des; jangan tebak URL-nya.)
3. OrbitFlare meng-upgrade akun ke **Developer Plan gratis 7 hari, tanpa kartu**.
   Developer Plan ($49/bln): **50 RPS, 10 TPS**, devnet gRPC, chat support,
   staked connections.
4. Pakai endpoint OrbitFlare sebagai `NEXT_PUBLIC_SOLANA_RPC_URL` di app
   (ganti RPC publik devnet bila 429 mengganggu); simpan endpoint di `.env`
   (jangan commit bila mengandung API key pribadi).
5. **Fallback bila klaim tertunda:** RPC publik devnet (§2) cukup untuk Day 1;
   jangan blokir coding menunggu OrbitFlare. Paket Free OrbitFlare ($0, 10 RPS,
   1 TPS, endpoint devnet + devnet gRPC Yellowstone di
   `http://devnet.rpc.orbitflare.com:10000`) juga tersedia tanpa kartu bila
   perlu — dicek 30 Nov 2026 di https://orbitflare.com/help/getting-started/free-solana-rpc-plan.

---

## 7. Yang dinilai (ringkas — dari RULES-VERIFICATION.md §5–§6)

- **Main track** (juri pilihan Solana Foundation, skor 1–10; **tidak ada rubrik
  terperinci yang dipublikasikan**): repo + demo live + video pitch ≤ 3 mnt.
- **Bounty PREDICT ($1.000 investasi)** — kriteria berbobot terbesar:
  **traction nyata** (user, trade, volume, fee on-chain di pm-AMM), lalu
  alasan memakai pm-AMM, narasi, kedalaman integrasi, produk yang jalan
  end-to-end hari ini, potensi standalone. Realistis: build solo 5 hari
  hampir tidak mungkin menang bounty ini (butuh traksi nyata) — fokus ke
  main track dengan produk yang benar-benar bisa dipakai juri dalam satu tap.
- Demo video **tanpa suara** (keputusan Mas di hackathon sebelumnya; konfirmasi
  lagi bila perlu). Video pitch ≤ 3 mnt; technical video ≤ 5 mnt (opsional).

---

## 8. Belum terverifikasi — jangan ditebak (cek pada 1 Des)

1. **Versi exact `@pm-amm/sdk`.** Halaman npm gagal dibuka (HTTP 403, 30 Nov
   2026; tidak diulang). Tindakan Day 1: install latest, catat
   `pnpm list @pm-amm/sdk`, pin versinya di `package.json`.
2. **Isi file-file kit resmi** (`quickstart/index.cjs`, `burner.ts`,
   `useBurnerWallet.ts`, `pm-amm-helpers.ts`, `burner/README.md`,
   `packages/sdk/README.md`, `doc/api-reference.md`). **Tidak dibaca/dijalankan
   sesi ini.** Alasan: fetch `hackathon.md` (30 Nov 2026) **tidak lolos
   pemeriksaan keamanan** sehingga isinya tidak dipakai; file-file di atas
   juga tidak di-fetch/di-download/dijalankan. Fakta-fakta yang brief ini
   perlukan dari kit itu sudah terverifikasi lewat jalur lain yang bersih
   (`llms.txt` resmi: mint, faucet, burner, gotcha, resep — §2/§5).
   Tindakan Day 1: baca file-file itu dari sumber resmi sebelum memakai
   (terutama `pm-amm-helpers.ts` untuk quote eksak — jangan hand-roll quote).
3. **Deadline submit resmi.** Belum tampil di hub (30 Nov 22:17). Cek ulang
   di hub 1 Des setelah peluncuran; target internal 5 Des 21:00 UTC.
4. **Field formulir submisi.** Belum bisa dibuka (belum launch). Cek 1 Des.
5. **Link invite Discord OrbitFlare.** Belum terverifikasi; cari di
   orbitflare.com / halaman hackathon 1 Des.
6. **Mata uang + KYC payout main track.** Tidak dinyatakan di sumber resmi.
   Hanya relevan bila menang.
7. **Versi exact Node.js / Solana CLI yang terpasang.** Tidak ada versi eksak
   yang dipublikasikan untuk proyek ini; pakai LTS + channel stable, catat
   versi terpasang pada 1 Des (`node --version`, `solana --version`).

---

## 9. Sumber (semua dicek 30 Nov 2026)

| # | Sumber | Dipakai untuk | Dicek |
|---|---|---|---|
| 1 | https://predict-pm-amm.dev (homepage) | Program ID, SDK install, contoh `PmAmmClient`, tipe market, fee, settlement, reference app | 30 Nov 2026 ~22:47 WITA |
| 2 | https://predict-pm-amm.dev/llms.txt | Peer dep versions, mint devnet/mainnet, faucet API, client construction, reads/sends/flows, input/account types, quotes, limits on-chain, math, errors, resep | 30 Nov 2026 ~22:48 WITA |
| 3 | https://solana.com/developers/docs/references/clusters | RPC devnet `https://api.devnet.solana.com`, WS, rate limit, faucet SOL, `solana config set` | 30 Nov 2026 ~22:47 WITA |
| 4 | https://solana.com/developers/docs/intro/installation/dependencies | Install Solana CLI (channel stable), Anchor via AVM (tidak dipakai) | 30 Nov 2026 ~22:47 WITA |
| 5 | https://hackathons.solana.com/hackathons/perps-and-prediction-markets | Pool $101.000, bounty PREDICT, klaim OrbitFlare (3 langkah), launches 1 Des | 30 Nov 2026 (search + cek hub 22:14–22:17 WITA) |
| 6 | https://hackathons.solana.com/how-it-works | Syarat submit (semua optional), "For everyone", payout via Foundation | 30 Nov 2026 ~14:11 WITA |
| 7 | https://orbitflare.com/help/getting-started/free-solana-rpc-plan | Paket Free (10 RPS / 1 TPS, devnet gRPC) | 30 Nov 2026 ~22:47 WITA |
| 8 | https://api.orbitflare.com/pricing | Developer $49/bln: 50 RPS / 10 TPS | 30 Nov 2026 ~22:47 WITA |
| 9 | `~/workspace/solana-perps/README.md`, `PLAN.md` | Ide produk, arsitektur, rencana 1–5 Des, risiko | 30 Nov 2026 |
| 10 | `~/workspace/solana-perps/RULES-VERIFICATION.md` (§10–§11) | Checklist Day 1, hasil cek hub 30 Nov (deadline belum tampil, wallet wajib ditautkan, tanpa KYC, Mas terdaftar) | 30 Nov 2026 |

**Sumber yang TIDAK dipakai sesi ini (dan alasannya):**
- `https://predict-pm-amm.dev/hackathon.md` — fetch 30 Nov 2026 **tidak lolos
  pemeriksaan keamanan**; isinya tidak dikutip/dipakai, dan file-file yang
  disebut di dalamnya tidak di-fetch/di-download/dijalankan. Fakta yang
  dibutuhkan dari sana sudah terverifikasi lewat `llms.txt` (§2/§5).
- `https://www.npmjs.com/package/@pm-amm/sdk` — gagal dibuka (HTTP 403);
  tidak diulang lewat jalur lain. Versi exact SDK jadi item §8.1.
