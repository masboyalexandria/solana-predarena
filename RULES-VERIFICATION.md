# RULES VERIFICATION — Solana Perps & Prediction Markets Hackathon

**Terverifikasi:** 30 November 2026 (halaman resmi di-crawl 30 Nov 2026 ~06:10–06:11 UTC / ~14:10–14:11 WITA)
**Sumber utama:** halaman resmi kompetisi + halaman resmi "How it works" hub Solana Hackathons
**Catatan lokasi:** scaffold lokal sebenarnya ada di `~/workspace/solana-perps/` (README.md + PLAN.md);
direktori `~/workspace/solana-predarena/` tidak ada sebelum file ini dibuat — file ini ditulis di path
yang diminta tugas. Repo publik: https://github.com/masboyalexandria/solana-predarena (public, dibuat
28 Nov 2026, 1 commit `d04f665`, hanya README.md + PLAN.md — scaffolding saja).

## Keputusan: GO (bersyarat)

Layak dibangun 1–5 Des 2026. Syarat: **Hari 1 (1 Des) wajib verifikasi ulang deadline +
formulir submisi langsung di hub** (lihat §4), dan **jangan asumsikan payout bebas KYC**
(lihat §2) — bila hub meminta verifikasi identitas di titik mana pun, BERHENTI dan tanya Mas
(aturan keras: tanpa KYC).

---

## 1. Total hadiah — TERVERIFIKASI (sumber resmi)

- **Total: $101,000** — main track **$100,000** + sponsor bounties **$1,000**.
- Main track: **1st $50,000 / 2nd $30,000 / 3rd $20,000**, "Awarded by the Solana
  Foundation, judged across every submission."
- Sponsor bounty (satu-satunya bounty yang tercantum): **Best use of the pm-AMM by
  PREDICT Spark — $1,000**.
- Status saat cek: **Registered 982, Submissions 0** (28 Nov: 911 terdaftar — naik 71
  dalam 2 hari).
- Sumber: https://hackathons.solana.com/hackathons/perps-and-prediction-markets
  (di-fetch 30 Nov 2026, crawl <1 menit sebelum dibaca).

## 2. Cara pembayaran hadiah + KYC/pajak — SEBAGIAN TERVERIFIKASI, SEBAGIAN TIDAK ADA

**Terverifikasi (sumber resmi):**
- Main track: "Main-track winners are contacted by Solana Foundation for prize
  payout." (https://hackathons.solana.com/how-it-works, Step 08)
- Sponsor bounties: USDC disimpan di on-chain escrow; "Sponsor bounty rewards are
  sent from the onchain escrow flow to the winning wallet." (halaman How it works,
  Step 03 + Step 08)
- PREDICT bounty: hadiahnya adalah **investasi $1,000 di proyek pemenang (BUKAN
  hibah)**, plus dukungan tim Spark untuk menggalang hingga $25,000 di Backable.
  Didanai dari treasury $PREDICT via MetaDAO futarchy proposal #002. Bila tidak ada
  submisi yang memenuhi standar, tidak ada pemenang yang dipilih. (halaman resmi
  kompetisi)

**TIDAK ditemukan di sumber resmi mana pun:**
- Mata uang payout main track (hanya tertulis "$" — tidak dinyatakan USDC vs SOL
  vs fiat).
- Syarat KYC / dokumen identitas / pajak untuk menerima hadiah main track.
- Alamat wallet / kanal payout main track.

**Catatan kehati-hatian (bukan aturan event ini):** aturan resmi Solana Foundation
untuk hackathon lama (Grizzlython 2023, dokumen terpisah) memuat syarat usia 18+,
daftar negara yang dikecualikan karena sanksi, dan kefasihan bahasa Inggris.
Dokumen itu **bukan** aturan event ini dan **tidak boleh** dianggap berlaku di sini
— tapi menunjukkan Foundation pernah menerapkan syarat semacam itu. Risiko payout
tetap terbuka dan hanya relevan bila menang.

**Sumber sekunder (bukan resmi, hanya penguat):** opengrants.io/guides/crypto-grants/
menyatakan hal yang sama (main track: Foundation menghubungi pemenang; sponsor:
USDC dari escrow).

## 3. Syarat peserta — TERVERIFIKASI SEBAGIAN (sumber resmi)

- Halaman resmi How it works, bagian "Who can participate?": **"For everyone."**
  Builders: "Register, form teams, submit projects, and compete for prizes.
  Connect a wallet or sign in with Google."
- **Solo boleh** — pendaftaran per individu; tim bersifat opsional ("form teams").
- **Tidak ada daftar negara, batas usia, atau syarat KYC yang dipublikasikan**
  di halaman resmi kompetisi maupun How it works. Indonesia tidak tercantum
  di daftar pengecualian mana pun (karena memang tidak ada daftarnya).
- Sumber: https://hackathons.solana.com/how-it-works (di-fetch 30 Nov 2026).

## 4. Deadline submit — KONSENSUS SEKUNDER KUAT, TAPI TIDAK ADA DI HALAMAN RESMI

- **Klaim awal (5 Des 2026 21:00 UTC = Sab 6 Des 05:00 WITA) DIDUKUNG oleh
  beberapa sumber independen:**
  - web3voyager.com/blog/web3-hackathons-december-2026: "Submissions close
    December 5, with the deadline falling at 21:00 UTC." (When: December 1–5, 2026)
  - kucoin.com/news/trends/SOL/6aff4cd09278e40007d8b44c: "Dec 5, 21:00 UTC
    (Dec 6, 04:00 ICT)" — 21:00 UTC = 05:00 WITA, konsisten.
  - dev-forum.pyth.network (thread Pyth Pro): "Submissions close on 5 December
    and judging runs after that."
  - opengrants.io: "Next deadline: Dec 5, 2026".
- **Tetapi:** teks halaman resmi kompetisi yang di-fetch 30 Nov 2026 **tidak
  memuat tanggal/jam deadline sama sekali** (pencarian "Dec 5" di halaman:
  tidak ada hasil; halaman hanya menulis "Dec 1, 2026 in 1 day").
- **Satu klaim yang bertentangan:** artikel Medium (solwhalelabs) menulis
  hackathon "closes 8 December 2026 at 23:00 Asia/Nicosia" (= 21:00 UTC 8 Des).
  Jamnya sama (21:00 UTC), tanggalnya beda. Mayoritas sumber + jendela build
  "Dec 1–5" mendukung 5 Des; klaim 8 Des kemungkinan keliru / merujuk ke
  penutupan form yang berbeda — tapi ini alasan kuat untuk verifikasi ulang.
- **Cek hub 30 Nov 22:14 WITA (Mas masuk via Google, masboyalexandria@gmail.com):**
  deadline TIDAK tampil di hub sama sekali (dicari "Deadline", digulir sampai
  bawah, sebelum + sesudah masuk). Petunjuk durasi bertentangan: halaman
  kompetisi "one week to build" (~8 Des) vs How It Works "14 days from launch
  to submission deadline". Formulir submisi khusus hackathon ini belum bisa
  dibuka (belum launch, belum daftar — Register TIDAK diklik). **Tindakan
  wajib 1 Des setelah peluncuran:** buka hub lagi, baca deadline yang tampil,
  patuhi tanggal itu. Jangan submit di menit terakhir; target internal tetap
  5 Des 21:00 UTC sampai ada tanggal resmi.

## 5. Bentuk submisi — TERVERIFIKASI (sumber resmi)

Halaman How it works, "What to submit" (semua tercantum sebagai supporting
materials; "Submit before the deadline; late submissions aren't accepted"):
- **GitHub repo** — open-source code
- **Live demo** — deployed ke devnet atau mainnet
- **Pitch video** — maks 3 menit
- **Technical video** — walkthrough kode maks 5 menit
- **Team members** — invite by username
- **Sponsor tracks** — pilih maks 3 track

Syarat khusus bounty PREDICT (halaman resmi kompetisi): "Working code with a
public repo and a short demo" + pm-AMM harus jadi bagian inti produk (bukan
fitur sampingan atau mock).

Tidak ada persyaratan dokumen tertulis / whitepaper / deck di sumber resmi.

## 6. Kriteria penilaian / juri — TERVERIFIKASI SEBAGIAN

- **Main track:** "Awarded by the Solana Foundation, judged across every
  submission." (halaman resmi kompetisi). How it works: juri main track dipilih
  Solana Foundation, "review all submissions, score 1 to 10". **Tidak ada
  rubrik/kriteria terperinci yang dipublikasikan untuk main track.**
- **Bounty PREDICT — kriteria lengkap dipublikasikan** (halaman resmi):
  1. **Traction (bobot terbesar):** jumlah user nyata, trades, volume, dan fees
     yang dihasilkan di pm-AMM — hasil on-chain nyata, bukan rencana/proyeksi.
  2. **Why the pm-AMM:** pemahaman teknologi + kenapa pm-AMM lebih baik dari
     alternatif (order book, LMSR, constant-product AMM, parimutuel).
  3. **Narrative:** kenapa produk ini penting, kenapa sekarang.
  4. **Depth of pm-AMM integration:** seberapa sentral dan seberapa baik
     integrasinya.
  5. **Product today:** harus bekerja end-to-end saat ini.
  6. **Standalone potential:** bisakah jadi proyek nyata setelah hackathon.
- Sponsor lain memilih pemenangnya sendiri (How it works, Step 07).

## 7. Sign-in / pendaftaran di hub + biaya — TERVERIFIKASI

- **Wajib sign-in untuk mendaftar + submit:** "Connect a wallet or sign in
  with Google" (How it works). Ini langkah tangan Mas (sudah dicatat di PLAN.md).
- **Tidak ada biaya apa pun** yang disebutkan di sumber resmi untuk ikut serta.
- **OrbitFlare free RPC:** paket Developer ($49/bln) gratis 1 minggu sejak
  hackathon dimulai; cara klaim: daftar di orbitflare.com setelah hackathon
  dimulai, gabung Discord, buka tiket support dengan email akun + nama
  hackathon; "no card required". (halaman resmi kompetisi)
- Proyek tetap privat sampai judging selesai; pemenang selalu ditampilkan
  (How it works).

## 8. Jendela build — TERVERIFIKASI

- **Build: 1–5 Des 2026, online.** (halaman resmi kompetisi + web3voyager)
- Tidak ditemukan aturan yang melarang riset/scaffolding sebelum 1 Des, dan
  tidak ditemukan pula aturan yang secara eksplisit mengizinkan kode produk
  pra-jendela. Sikap yang sudah diambil (dan benar): riset + scaffolding saja
  sebelum 1 Des; semua kode produk ditulis di dalam jendela 1–5 Des.

## 9. Risiko jujur (untuk keputusan GO)

1. **Sangat kompetitif:** 982 terdaftar, hanya 3 pemenang main track.
   Peluang menang realistis rendah — ini sudah dicatat di PLAN.md §6.
2. **Bounty PREDICT hampir tidak mungkin dimenangkan build solo 5 hari:**
   kriteria berbobot terbesar adalah traksi nyata (user/trade/volume/fees
   on-chain) — produk baru tanpa pengguna hampir pasti kalah dari proyek yang
   sudah punya pengguna.
3. **Payout main track belum terverifikasi** (mata uang + KYC, §2) — hadiah
   bisa saja sulit dicairkan bila menang. Risiko ini hanya terwujud bila menang.
4. **Deadline belum terkonfirmasi di halaman resmi** (§4) — wajib cek ulang
   di hub pada 1 Des.
5. **Tidak ada rubrik penilaian main track yang dipublikasikan** — penjurian
   bersifat subjektif (skor 1–10 oleh juri pilihan Foundation).

## 10. Checklist Hari 1 (1 Des, sebelum coding)

- [ ] Buka hub hackathons.solana.com di browser; baca deadline + formulir
      submisi yang tampil; catat tanggal/jam resminya.
- [ ] Konfirmasi daftar submisi yang diminta formulir (repo / demo URL / video).
- [ ] Daftar/registrasi (langkah tangan Mas: wallet atau Google sign-in).
- [ ] Klaim OrbitFlare free RPC (daftar + tiket Discord) bila dibutuhkan.
- [ ] Re-verifikasi konfigurasi devnet + SDK pm-AMM dari sumber resmi
      (predict-pm-amm.dev) sebelum menulis kode.

---

## 11. Cek hub langsung — 30 Nov 2026 22:14 WITA (Mas masuk sendiri via Google)

- **Masuk:** ya, via Continue with Google (Mas Boy, masboyalexandria@gmail.com).
  Profil hub menampilkan email itu. Tidak ada CAPTCHA.
- **Deadline:** TIDAK DITAMPILKAN hub — dicari "Deadline", digulir sampai bawah,
  sebelum dan sesudah masuk. Yang tampil hanya: SCHEDULED, "Launches Dec 1,
  2026", "One week to build perpetuals and prediction markets on Solana", pool
  $101.000, Registered 1.005, Submissions 0. Deadline 5 Des 21:00 UTC / 6 Des
  05:00 WITA **belum terkonfirmasi**. Petunjuk durasi bertentangan ("one week"
  ~8 Des vs How It Works "14 days"). Perbandingan: halaman Stocklana yang sudah
  selesai menampilkan kolom "Deadline" + bagian "Timeline" — jadi hub memang
  menerbitkan deadline di halaman detail, tapi untuk hackathon ini belum
  diterbitkan; kemungkinan muncul saat/setelah peluncuran 1 Des. **Cek ulang
  1 Des setelah peluncuran.**
- **Formulir/persyaratan (How It Works, "What to submit" — semua OPTIONAL):**
  GitHub repo open-source; live demo (devnet/mainnet); pitch video maks 3 mnt;
  technical video maks 5 mnt; team members; sponsor tracks maks 3. Stocklana
  "Submitting": "Register, then Submit Project before the deadline. Include at
  least one link: GitHub, live demo, or video. Edits are allowed until
  submissions close."
- **Verifikasi identitas:** TIDAK ada yang diminta di titik mana pun (login,
  profil, notifikasi) — tidak ada KYC/paspor/selfie. Satu-satunya persyaratan
  yang ditandai hub: **"Link your Solana wallet — Required to submit projects
  and receive prizes"**; profil menampilkan **Wallet: Not set** — belum
  ditautkan.
- **Tidak dilakukan:** tidak ada pengiriman, tidak ada pembayaran. Tab hub
  dibiarkan terbuka dalam keadaan sudah masuk.
- **Update 22:17 WITA — Mas TERDAFTAR:** satu klik "Register" langsung
  mendaftarkan (tanpa form, tanpa konfirmasi, tanpa KYC, tanpa bayar, tanpa
  diminta tautkan wallet). Tombol berubah "✓ Registered" (hijau), notifikasi
  "Registered!", jumlah Registered 1.005 → 1.006, profil kini "1 hackathons"
  dengan status Registered. Deadline tetap tidak tampil di hub.

---

## Sumber yang dipakai

1. https://hackathons.solana.com/hackathons/perps-and-prediction-markets — halaman resmi kompetisi (fetch 30 Nov 2026 ~14:10 WITA)
2. https://hackathons.solana.com/how-it-works — panduan resmi hub (fetch 30 Nov 2026 ~14:11 WITA)
3. https://web3voyager.com/blog/web3-hackathons-december-2026 — deadline 5 Des 21:00 UTC (sekunder)
4. https://www.kucoin.com/news/trends/SOL/6aff4cd09278e40007d8b44c — deadline 5 Des 21:00 UTC (sekunder)
5. https://dev-forum.pyth.network/t/pyth-pro-equity-entitlement-for-the-solana-perps-and-prediction-markets-hackathon/865 — "Submissions close on 5 December" (sekunder)
6. https://opengrants.io/guides/crypto-grants/ — payout + pendaftaran (sekunder)
7. https://github.com/masboyalexandria/solana-predarena — repo publik (fetch 30 Nov 2026 ~14:11 WITA)
8. https://medium.com/@solwhalelabs/how-a-team-of-ai-bots-builds-solana-tools-a3397ba0ac54 — klaim bertentangan: tutup 8 Des 23:00 Asia/Nicosia (sekunder, dicatat sebagai konflik)
