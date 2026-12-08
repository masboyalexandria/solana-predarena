# PredArena — STATUS (8 Dec 2026 ~23:30 WITA)

- **Live demo:** https://predarena.vercel.app (Vercel project `predarena`,
  deployment final `dpl_EEeC2uZqJf3gFdMKynV7QLUMEWVm` = main `377372f`)
- **Hub submission:** ✅ SUBMITTED 7 Dec 2026 22:51 WITA (deadline 9 Dec
  05:00 WITA) — ID `529869c3-3e91-4c68-8b34-dd18c9a7c022`, status
  `submitted`, bounty PREDICT terpasang. Readback API terverifikasi.
- **Demo video:** https://youtu.be/0YDjnjcZAGc (Unlisted, v2)
- **Repo:** https://github.com/masboyalexandria/solana-predarena
- **Smoke produksi:** / 200 · /api/markets 200 (Featured 8, berakhir
  20–24 Des) · burner drip 0,06 SOL + 250 mUSDC starter (faucet pm-AMM
  sedang cap harian; jalur 1.000 mUSDC aktif lagi sesudah cap reset) ·
  beli YES terisi persis di quote · portfolio tampil.
- **Builder wallet:** 3,6846 devnet SOL, 1.704,10 mUSDC (cukup untuk
  drip juri; refill faucet otomatis saat <1.000 mUSDC).
- **Berikutnya:** tunggu penjurian; pantau pengumuman hub. Tidak ada
  langkah tangan Mas yang tersisa untuk PredArena.

## Verifikasi penjurian — 8 Des 2026 04:40 WITA

- **Produksi:** / 200 (1,8 dtk) · /api/markets 200 (23 dtk cold read,
  di dalam maxDuration 60 dtk). Featured **8/8 live**, berakhir
  20–24 Des 2026 (ETH vs SOL, BTC dominance, SOL >$120, BTC >$130k,
  HYPE, SOL, ETH, BTC — semua authority builder). Total index 1.551
  market live.
- **Faucet 1.000 mUSDC: HIDUP LAGI** (cap harian pm-AMM sudah reset).
  Uji wallet devnet segar `3YvuLJenJmr8sF1UNa8nSp1gpFpPTD5QAuJhFpv8oBtB`
  lewat POST /api/faucet produksi: faucet ok, amount 1000, sig
  `RasixkMYoQXraCGhgjJuqbE25DHsjBnprJuRrsVNiiehNtWVBcT6BxJCuQ3YFqD3jjzgB77AUp97KvpuNKVKp71`
  (finalized); gas drip builder 0,06 SOL sig
  `eGcfXUuzxCK8MHH9etyX9oQejc5vVXygf9AEF9dDkYVBZEDkahkEKCH9QkuvdVqiWZ9nMRjj7rGD4EAa7CzfRnH`
  (finalized). Saldo on-chain terverifikasi: wallet uji 0,06 SOL +
  1.000 mUSDC. Fallback starter-drip 250 mUSDC tidak terpakai.
- **Builder wallet:** 3,6246 devnet SOL, 1.704,20 mUSDC — sehat di atas
  ambang refill 1.000; cadangan fallback utuh bila cap faucet kena lagi.
- **Tindakan:** tidak ada perubahan deployment. Jalur juri (drip →
  trade) siap.

## Perbaikan permukaan juri — 8 Des 2026 ~09:10 WITA

Dua cacat terverifikasi sebagai tamu 08:39–08:42 WITA diperbaiki,
commit `d7dca2b` (logika pm-AMM/faucet tidak disentuh):

1. **Modal Connect wallet terpotong** (judul + ✕ di luar layar pada
   1920×1000, Escape/backdrop tidak menutup): kartu modal kini flex
   column dengan `max-h-[calc(100dvh-1.5rem)]`, header `shrink-0`
   (judul + ✕ selalu terlihat), body `overflow-y-auto`; Escape
   menutup (listener keydown), klik backdrop menutup
   (`onMouseDown` target===currentTarget). File:
   `app/src/components/WalletButton.tsx`.
2. **Muatan pertama lambat** (skeleton ~45 dtk): jalur cepat baru
   `GET /api/markets?featured=1` membaca hanya pasar builder via
   filter memcmp authority (offset 8) + likuiditas/supply untuk ≤22
   pasar itu; beranda me-render rail Featured dari jalur ini selagi
   indeks penuh dimuat di belakangnya. Semantik Featured tidak
   berubah. File: `app/src/lib/server.ts` (`listFeaturedFast`),
   `app/app/api/markets/route.ts`, `app/app/page.tsx`.

**Deploy:** `dpl_6uDq7frezW89M6jAUgJVrdyxqfbr` READY, alias
predarena.vercel.app pindah ke build ini. Metode: 39 file (35 dirujuk
SHA dari deployment sebelumnya — SHA1 disk == UID terdeploy terverifikasi
untuk semuanya; 4 file berubah di-inline; UID terdeploy keempatnya ==
SHA1 lokal). Satu percobaan deployment override (`dpl_3TiQz3LpTx8ENoQAbN4LYCjdubi6`)
gagal build (hanya 4 file terkirim, rootDirectory tidak terwarisi) —
produksi tidak terpengaruh, alias tidak pernah pindah ke build gagal.

**Verifikasi tamu produksi (logged-out):**
- `/` 200 (1,0 dtk); HTML memuat tombol "Connect wallet", tanpa teks
  banner error. Runtime errors: hanya log retry 429 RPC devnet yang
  sudah dikenal (ditangani rpcRetry), tanpa kelas error baru.
- `/api/markets?featured=1` dingin **1,44 dtk** (target <5 dtk ✓):
  Featured 8/8 live berakhir 20–24 Des 2026, likuiditas terisi;
  daftar PDA identik dengan `featured` payload penuh.
- `/api/markets` penuh 200 (21,8 dtk cold index build — kini hanya
  memblokir daftar umum, bukan Featured).
- Bundle produksi memuat perbaikan modal persis: CSS
  `max-height:calc(100dvh - 1.5rem)` + `overflow-y:auto`; JS handler
  Escape (`"Escape"===e.key`), backdrop
  `onMouseDown:e=>{e.target===e.currentTarget&&…}`, kelas kartu
  `flex max-h-[calc(100dvh-1.5rem)] … flex-col`; entri faucet
  "Create burner wallet" + "Get test funds" tampil di chunk yang sama;
  fetch `featured=1` ada di chunk halaman. Uji klik interaktif
  (✕/Escape/backdrop) tidak bisa dijalankan subagent generik —
  bukti bundle + kode di atas; cek kesehatan 22:00 WITA memvalidasi
  build final secara interaktif.
- Alur juri produksi end-to-end (burner segar
  `GofPxbinNMXpgZKw8KMkANAeFXVBQUWZ2knW8HfP5P9D`): faucet 1.000 mUSDC
  sig `3iJAG2cmsyPo9dhGQzNTnzSTzXZWFvFv2JQrH1WSyeY5T8k9MvkSDVJAWbnBsTFpdgRyKie3SSnfHahttSABT3ao`;
  drip 0,06 SOL sig
  `2mDTvoNwQRQWa22kRFQR5ub7V6tKfCLU2Z7nBLRLkPAkPdaVx4HcZSMxMzA56VYce3AyR3pHzLx5Ff9TTGA3BDAx`;
  beli YES sig
  `5Q8Hta7Z5oF9rzWGCLjAAjoP8vF7Bo4HgYzPpfg6TWzgSDZwJLUjNGTbspUyrRwsSSGFsZPM1ryyDxndZMsaF8Vy`;
  posisi 9,800786 YES terlihat via `/api/portfolio` (cek pertama
  judge-sim balapan dengan konfirmasi — terlihat pada pembacaan
  berikutnya, 200 dua kali berturut-turut).
- Tes: `pnpm build` hijau, lint 0 error, smoke-test OK, judge-sim
  lokal JUDGE SIM OK (burner `38ngYbtio5UR4RtL5erEeqNiwNK42yczc8RGhqo4hMNE`,
  beli sig `24RL5tpPj4bjuaY6H7kyu6kG5xKemsvAVo15WbkgfN2YtD82EY6xAbgibzKSRAa7D9gyUb4WEqWcRBxYGUrHFw2h`).

**Readback hub (API terautentikasi, login tanda tangan wallet builder
@masboy24):** registration-status
`{"isRegistered":true,"hasSubmitted":true,"submissionId":"529869c3-3e91-4c68-8b34-dd18c9a7c022"}`;
my-submission: project "PredArena", **status `submitted`**,
submitted_at 2026-12-07T14:51:36Z, demo_url
https://predarena.vercel.app/, github + video persis paket, bounty
PREDICT `12772788-975d-4977-b5e7-56b50127f279`. URL proyek publik
masih 404 (is_public=false; showcase belum dibuka) — record API
otoritatif. Deadline hub 2026-12-08T21:00:00Z (9 Des 05:00 WITA).

## Perbaikan modal wallet 8 Des 2026 malam (cek kesehatan 21:26 WITA)

**Defek terverifikasi interaktif di produksi:** (1) pada viewport pendek 980×577 panel modal terpotong di atas tepi layar — judul + tombol ✕ tidak terlihat/terklik mouse; (2) tidak ada backdrop — klik di luar modal tidak menutup, tanpa overlay redup.

**Akar masalah:** header di `app/layout.tsx` memakai `backdrop-blur` (backdrop-filter). Menurut CSS, backdrop-filter pada ancestor menjadikannya containing block untuk keturunan `position: fixed`, jadi `fixed inset-0` modal relatif terhadap kotak header (~57px), bukan viewport — backdrop hanya menutup strip header dan panel terpotong di atas layar. Ditambah badan scroll modal tanpa `min-h-0` (flex item menolak menyusut di bawah tinggi konten).

**Perbaikan (UI saja, `app/src/components/WalletButton.tsx`, commit `1837e7a`):** modal dirender via `createPortal` ke `document.body` (keluar dari containing block header); badan scroll diberi `min-h-0 flex-1`. Logika wallet/faucet/pasar tidak disentuh. Build hijau, lint 0 error.

**Deploy:** `dpl_EB6rpD8LcdAMWtthYB2brTEioBob` READY, alias predarena.vercel.app pindah ke build ini. Metode: upload file (39 file referensi SHA + WalletButton.tsx inline; installCommand npm karena pnpm frozen-lockfile gagal tanpa lockfile di upload dan metadata fetch pnpm gagal di Node 26; jalur gitSource terhalang rate-limit GitHub API 429 di sisi Vercel). SHA1 WalletButton.tsx terdeploy == SHA1 lokal (`d36de353…`) terverifikasi via daftar file deployment.

**Verifikasi pasca-deploy:** beranda render 200; `/api/markets?featured=1` mengembalikan 8 pasar Featured live; runtime errors hanya log retry 429 RPC devnet yang sudah dikenal, tanpa kelas error baru. Verifikasi interaktif klik ✕/backdrop/Escape pada viewport 980×577: dijalankan agen utama via browser task (subagent generik tidak dapat mengoperasikan browser langsung).

- 2026-12-08 21:46 WITA: penjurian s.d. 15 Des 2026, pemenang diumumkan di halaman hackathon sesudahnya (hackathons.solana.com/hackathons/perps-and-prediction-markets). Hadiah utama 6 peringkat: $9.900/$9.000/$8.500/…/$7.100 + bounty PREDICT $1.000.

## Cek kesehatan 22:00 WITA — 8 Des 2026 (job predarena-health-check-8des)

**Temuan: jalur juri SEMPAT PUTUS, sudah diperbaiki dan terverifikasi ulang.**
Uji judge-sim produksi pertama (~22:05 WITA): faucet pm-AMM 429 (cap harian,
"try again in 5 h") dan fallback starter-drip TIDAK mendarat (burner segar
`5V1Tx1eTqzqtZp9kUFSCQMKEVmttVeV2BZnhy2N28BYe` hanya menerima 0,06 SOL,
mUSDC 0). Akar masalah: run traksi 21:50 menguras builder 1.704 → 461,41
mUSDC lewat 5 starter-drip 250, sehingga guard cadangan lama (drip hanya
bila builder ≥750) mematikan fallback diam-diam.

**Perbaikan (dua lapis):**
1. Guard fallback diperbaiki sesi utama (commit `2eefb19`: drip 100 mUSDC,
   cadangan 50, refill faucet builder ditunggu dalam request yang sama) —
   ter-deploy `dpl_BvYkKzaBsCeKHy8GDEoJuPQTxEEP`, lalu `dpl_9CDssbzapAQiRUJXER3VXFhTr769`
   (paced RPC) dan `dpl_GUi1XCoYaMceBSwfLirRh7gcSED2` (gas-drip terverifikasi
   mendarat), semuanya READY; alias predarena.vercel.app di build terakhir.
2. Cadangan builder dipulihkan (skrip
   `scripts/recover-builder-funds-2026-12-08.cjs`, bukti
   `evidence/recovery-2026-12-08.json`): 5 burner traksi menjual semua
   posisi + redeemPair 20,34 lalu transfer ke builder (118,66 + 118,66 +
   192,29 + 254,27 + 256,37 = 940,25 mUSDC), 3 penjualan posisi builder,
   lalu penyeimbangan leg grup (beli SOL 20/ETH 15/HYPE 12/BTC 5, trim
   jual sebagian) — leg grup akhir SOL 0,208 · ETH 0,192 · HYPE 0,221 ·
   BTC 0,285 (jumlah 0,906). Builder akhir: **2,838 devnet SOL, 1.231,21
   mUSDC** (≈12 starter-drip cadangan; klaim faucet 1.000 langsung lagi
   sesudah cap reset). Bukti traksi tidak diubah — unwind tercatat
   terpisah sebagai aktivitas lanjutan wallet proyek yang sama.

**Verifikasi pasca-perbaikan:**
- Judge-sim produksi LULUS: burner `BmGRPzF7AxwB9T5QMWTJWsoFXEAQPoAcRiUt9Xh97LUx`
  → faucet 429 cap → starter 100 mUSDC + drip 0,06 SOL (sig
  `RhcFE93UdnadfQVSz3BmzYsKZEmCNCoTHS3EeJWFWD53zTy7jmnsUD2RJxAnMDzDxGihMWSWqYZF72tAvk9BNZa`)
  → beli YES 10 mUSDC terisi persis di quote 16,3982 (sig
  `3HN8fvkkDsLarW6rGC8vhasHVMQ3p6k1XGLRTSjngN2aqmh296GMQKK865nNe6oAzyCTFXGfcgA1DxwjcjKGzZii`)
  → posisi tampil di `/api/portfolio`.
- `/` 200 (~1 dtk); `/api/markets?featured=1` 200: **Featured 8/8 live**
  berakhir 20–24 Des, likuiditas 88–225 mUSDC.
- Browser interaktif (22:09–22:11 WITA, tamu): rel Featured 8 pasar tampil
  tanpa banner galat; modal wallet — judul + ✕ terlihat penuh, backdrop
  redup menutupi halaman, tutup via ✕/Escape/klik backdrop LULUS semua
  (diuji pada 1536×784; resize ke tepat 980×577 tidak tersedia di
  lingkungan browser ini — perbaikan portal + `max-h-[calc(100dvh-1.5rem)]`
  + `min-h-0` ada di bundle produksi). Burner UI: "Create burner wallet" →
  "Get test funds (1,000 mUSDC + gas)" → pesan "Faucet is capped today —
  PredArena sent a 100 mUSDC starter drip instead. PredArena dripped 0.06
  devnet SOL for fees."; saldo tampil 100,00 mUSDC + 0,0600 SOL dan
  bertahan sesudah reload. Tanpa perdagangan dipasang dari UI.
- **Hub readback (API terautentikasi, login tanda tangan wallet builder
  @masboy24):** registration-status
  `{"isRegistered":true,"hasSubmitted":true,"submissionId":"529869c3-3e91-4c68-8b34-dd18c9a7c022"}`;
  my-submission: status **`submitted`**, submitted_at 2026-12-07T14:51:36Z,
  github/demo/video/kontak persis paket, bounty PREDICT
  `12772788-975d-4977-b5e7-56b50127f279` terpasang. Teks deskripsi di hub
  saat readback masih versi submisi awal — pembaruan teks penguatan
  (`SUBMISSION-UPDATE.md`, angka traksi terisi commit `18a3515`) dikerjakan
  sesi utama malam ini sebelum deadline 9 Des 05:00 WITA.
- **Tangan Mas:** tidak ada yang dibutuhkan untuk PredArena.

## Audit jalur juri menyeluruh — 8 Des 2026 malam (~21:49–23:30 WITA)

Audit penuh (rute, angka, mobile, performa, error runtime, faucet/trade)
+ perbaikan, deployment final `dpl_EEeC2uZqJf3gFdMKynV7QLUMEWVm` READY
(main `377372f`; commit `70b771c`, `2eefb19`, `eaf0858`, `2693e42`,
`a54cd31`, `377372f`). Build hijau, tsc bersih, lint 0 error.

**Cacat diperbaiki:**
1. **CRITICAL — burner juri baru dapat 0 mUSDC:** faucet pm-AMM cap
   harian (429, reset ~03:10 WITA) dan builder turun ke 458 mUSDC di
   bawah ambang drip lama 750. Starter drip kini **100 mUSDC** dengan
   cadangan 50 (ambang 150) + refill faucet builder di-await dan saldo
   dibaca ulang segar. Builder kini **1.131,21 mUSDC / 2,78 SOL**.
2. **gasDrip silent-null:** semua hasil kini eksplisit (`dripStatus`:
   dripped/already-funded/capped/builder-wallet), retry terbatas 3×,
   pendaratan gas diverifikasi via baca saldo pasca-drip; respons tidak
   pernah sukses diam-diam saat saldo SOL <0,004.
3. **Daftar trades flaky/502:** `getParsedTransactions` kehabisan kuota
   per-method di egress Vercel → diganti `getTransaction` singular
   ter-pacing; hasil degraded tidak di-cache sebagai kosong (TTL 45 dtk
   bersih / 10 dtk degraded-nonempty / tanpa cache degraded-kosong);
   detail fallback ke baca langsung bila indeks gagal.
4. **Detail dingin lambat:** instance dingin kini baca pasar langsung
   tanpa membangun indeks ~2k pasar (lokal 1,8–2,9 dtk vs 9,6 dtk);
   percobaan paralelisme burst dibatalkan — memicu badai retry 429 di
   produksi (featured 502), kembali ke pacing terbukti.
5. **Angka multi-outcome:** leg sempat berjumlah 122% sementara teks UI
   mengklaim "~100%" — teks kini jujur (leg independen, bisa drift,
   jumlah terkini ditampilkan). Rail Featured menampilkan 8/8 (sebelumnya
   6). Fast-vs-full featured identik terverifikasi.
6. **Feedback faucet:** TradeBox/portfolio/create kini menampilkan hasil
   klaim (termasuk starter drip saat cap + peringatan gas), saldo segar
   langsung diadopsi dari respons faucet; tombol burner di portfolio &
   create kini sekalian mendanai. Copy drip SOL diperbaiki 0,02→0,06.
7. **Mobile:** alamat wallet di portfolio `break-all` (overflow 390px);
   modal wallet terverifikasi via analisis kelas (panel + ✕ selalu di
   layar pada 390px) — klik interaktif tetap untuk cek browser utama.
8. PDA tidak valid/tidak ada kini 404 "market not found" (sebelumnya 502).

**Verifikasi produksi (bukti tercatat):**
- Jalur juri end-to-end burner segar `Eyvmjd8r7GBfaZk6pkoeKxcE2PditResXBHnSUZTVvPH`:
  faucet 100 mUSDC sig `4PWbcAWGNpuiXZrnZ8ybVkm1ifmQxk34mpM5edmM82XqS41K3Yo5ZCZimsxxZG9aqCgmKpErV9r2UpJdeHTkZSh1`;
  gas 0,06 SOL sig `2MwbumjVFvz3WN42WdZ3kezM8xquCSL3GBvMXaPxmzJdizAbZDTBtberXVTAkXUvKfUNMsPZMnL8y7ev1oqGTArm`
  (`dripStatus=dripped`); beli YES 10 mUSDC sig
  `2LVLHYfx94qjTdHMdBMmAHJV5rgwW8gHC2nFjzNYntP98R67PzTVKoGvyTmgywoapqWhkvVGWTs131z8h32vYpAN`
  → 21,026161 YES, posisi tampil via `/api/portfolio`. Burner kedua
  `DEXEiSTKgKeYqsBxa4FksYNCGqnvZ98WUYMA8TDuGLUM` pada deployment final:
  100 mUSDC + 0,06 SOL (`dripStatus=dripped`).
- Trades: 10/10 panggilan `/api/market/HWU8dYRc…` → 200, trades=9
  konsisten, tanpa 502.
- Rute / /how /portfolio /create 200 (~1 dtk); featured=1 1,06 dtk (8/8);
  runtime errors hanya retry 429 RPC devnet yang ditangani, tanpa kelas
  error baru; timeout 60 dtk terakhir di deployment lama.
- Catatan: kunci burner verifikasi `Eyvmjd8r…` hilang saat /tmp terhapus
  restart layanan (~90 mUSDC + 21 YES test funds tidak bisa diklaim —
  tidak material). File kunci burner traksi sempat ter-commit ke repo
  oleh `git add -A` (`70b771c`), sudah dihapus dari HEAD (`a3b24f1`) +
  `.gitignore` — riwayat git masih memuatnya; keputusan scrub riwayat
  di sesi utama (kunci devnet test saja).

- 2026-12-08 22:24 WITA hardening run (Mas: "perkuat lagi, jangan ada kesalahan apapun"): judge-path audit fixed faucet starter drip (fresh burner verified: 100 mUSDC + gas + real trade), gasDrip silent-null, trades-list flakiness (10/10 clean), cold detail 9.6s→~1s warm, honest group-leg copy, featured rail 8/8, mobile overflow, market 404s. Traction: 37 test trades / 942.39 mUSDC volume / 18.89 fees / 3 new markets (evidence/traction-2026-12-08.json), honestly labeled test activity. README first screen fixed (75e5c4e); SUBMISSION-UPDATE.md ready with traction numbers filled (18a3515) — hub save+read-back still needed (device browser). Burner keys briefly entered git history (70b771c); history scrubbed via filter-repo + force-push (ce496c1); HEAD clean, local keys chmod 600; old commit object may remain fetchable by SHA on GitHub until GC — burner funds already recovered to builder (recovery-2026-12-08.json), residual risk = resolution rights on 3 traction markets after 30 Dec (post-judging). Final deploy dpl_EEeC2uZqJf3gFdMKynV7QLUMEWVm READY.

- 2026-12-08 22:27 WITA: Mas memutuskan membiarkan objek commit lama GitHub (kunci burner devnet yang sudah di-scrub dari history) tanpa permintaan purge ke GitHub Support — risiko dinilai kecil (kunci test devnet, dana sudah dipulihkan).

- 2026-12-08 22:37 WITA: Hub submission diperkuat dan dibaca kembali — tagline baru terpasang persis; deskripsi versi ringkas 4.982/5.000 karakter tersimpan utuh (versi pertama terpotong batas 5.000, diganti versi ringkas di description-condensed.txt); status tetap Submitted; bounty PREDICT, demo/GitHub/video/kontak tidak berubah. Uji klik produksi 980px lulus semua jalur juri (modal ✕/backdrop/Escape, burner 100 mUSDC+0.06 SOL, beli YES 10 mUSDC tx 4ZwrRr1D…, posisi tampil). Cacat tersisa: Recent trades belum menampilkan trade terbaru — perbaikan berjalan. Uji 390px dipindah ke browser cloud.

- 2026-12-09 03:20–04:05 WITA: **Cadangan drip juri dipulihkan + drip 50 mUSDC LIVE.** Faucet pm-AMM berubah dari HTTP 500 menjadi 402 DEPLOYMENT_DISABLED (deployment Vercel upstream mati total; root juga 402) — sumber mUSDC satu-satunya selain cadangan builder. Cadangan builder dipulihkan 231,56 → **317,75 mUSDC** dengan menjual posisi builder di pasar live + transfer sisa burner (bukti `evidence/recovery-2026-12-09.json`; bukti 8 Des utuh). Drip 100→50 mUSDC + teks UI (commit `729bcd2`) awalnya gagal deploy lewat upload file (lockfile melebihi batas argumen tool; tiga build gagal, produksi tidak terpengaruh); Mas memasang aplikasi GitHub Vercel 03:48 WITA, lalu deployment git `dpl_EoQ4hKGLe5T9ievD8BTCa3as5kxs` dari main `729bcd2` READY. Verifikasi produksi 04:0x WITA: root 200, Featured 8/8, burner segar `AcVRes3v…` menerima tepat 50 mUSDC + 0,06 SOL (usdcDripSig `4crcbikS…`), builder tersisa **267,75 mUSDC / 2,17 SOL** — cukup ±5 drip juri (guard cadangan 50). Penjaga cadangan harian 08:00 WITA tetap mencoba klaim faucet; bila deployment pm-AMM pulih, cadangan terisi lagi dan drip bisa dinaikkan kembali. Root cause: `loadTradesCached` served stale via SWR but never kept its background refresh alive past the response (no `after()`), so on serverless the refresh froze with the instance and stale trades survived minutes (22:33 trade invisible on reopen; 22:39 trade lagged ~4 min) while price/liquidity updated via the `cached()` index path (which uses `after()`). Fix (commits 7d856fc + e0ad615): clean TTL 45s→15s, degraded 10s→8s, expired hit races refresh (3s) + `after()` keep-alive; 502/rate-limit protections intact. Portfolio hardened: client load retries 3× with backoff before error state; server token-accounts read via rpcRetry. Deployed `dpl_CXxn1XFKvnSPgxyfBL4Nc6i2a76R` READY (deployed file SHA1s match local). Verification (devnet test activity): fresh burner trade `4j9CzezU…` confirmed 14:47:11Z, present in production Recent trades on the first poll after confirmation (~20s incl. cold-instance fetch); portfolio first load 200 with position. Evidence: `evidence/recent-trades-fix-2026-12-08.json`.

- 2026-12-08 ~23:00 WITA mobile 390px verification (headless Chromium, evidence/mobile-390-2026-12-08/): found + fixed 3 defects — (1) market page overflow 484px at 390px viewport (grid children lacked min-w-0; probability card clipped) fixed 488da00 + e23b7fa; (2) fresh burner stranded at 0 mUSDC in real UI flow (createBurner never auto-funded + /api/faucet sequential confirm waits exceeded 60s function limit → 502) fixed 488da00 (auto-fund on create, parallel faucet+gas drip, client 3× retry; verified: funded in 15s, 100 mUSDC starter drip + 0.06 SOL, portfolio cash 100.00); (3) /api/balances intermittent 502 on RPC 429 fixed f94b011 (rpcRetry). Final deploy dpl_41NpTiHR5GC3H36cJV3YwvzghRgu READY; final 390px run 9/9 PASS, console clean. Residual: cold-instance first market load can take ~16–57s (warm ~1.1s); endpoints warmed post-deploy.

## Error sweep 9 Des 2026 ~01:00 WITA (sebelum deadline 05:00 WITA)

- **Produksi sehat:** / 200 · featured 8/8 live (20–24 Des) · market detail
  200 · portfolio 200 · balances 200. Repo publik, README layar pertama
  (demo + jalur juri + video) utuh; video youtu.be/0YDjnjcZAGc 200.
- **Temuan:** faucet pm-AMM upstream HTTP 500 (kosong) 00:46 WITA; cadangan
  builder turun ke 331,46 mUSDC (burner verifikasi malam). Jalur juri
  dibuktikan ulang live di bawah keadaan faucet-500: burner segar
  7YnmJZUZjjo2QCELRhiH9hP3qhwWTEpcPJeJ3F1dB3yC → starter drip 100 mUSDC +
  gas 0,06 SOL → beli YES 10 mUSDC terisi persis di quote (sig
  5NUeq4y97dbHTTih4Nzzo2DeWCXLAptHdtHrti85LmrFuVw5u6jRsZfsyehPMmmPHm83Gpg8f9R8gRYzUBv2DepR)
  → posisi tampil. Builder sesudah tes: 231,56 mUSDC / 2,23 SOL.
- **Penjaga cadangan dipasang:** `predarena-reserve-check-9des-0320`
  (9 Des 03:20 WITA, sesudah reset faucet) + `predarena-reserve-guard`
  (harian ~08:55 WITA s.d. penjurian selesai 15 Des; klaim faucet builder,
  verifikasi cadangan ≥500 + kesehatan produksi, uji jalur juri + alert
  bila faucet gagal dan cadangan <300).
- **Hub:** URL proyek publik 404 (showcase belum dibuka, is_public=false);
  readback otoritatif 8 Des 22:09–22:37 WITA tetap: status submitted,
  demo/github/video persis, bounty PREDICT terpasang, deskripsi 4982/5000.
- Detail: ~/workspace/goals/monday-saturday-crypto-money-hunt/hidden_files/error-sweep-9des-deadline-lanes.md
