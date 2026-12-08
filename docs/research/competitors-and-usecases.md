# Aevum Builder Challenge #1 — Peta Kompetitor, Saturasi Track & Peluang Use Case

*Tanggal audit: 7 Desember 2026 (~4 hari menjelang deadline 11 Des 2026, 15:00 WIB). Sumber primer: GitHub Search API (pencarian alamat `tUSD8`, `44005`, `Aevum Builder Challenge`, dan fork `aevum-starter-kit`), halaman BUIDL DoraHacks terindeks, `qday.io`, dan `qday-io/aevum-starter-kit`.*

---

## Ringkasan Eksekutif (Key Takeaways)

1. **Skala kompetisi lebih ketat dari kelihatannya:** Dari **746 hacker terdaftar** di DoraHacks, pencarian GitHub menemukan **329 repo unik** (320 repo kompetitor distinct + 7 fork polos + 2 repo resmi). Ekor panjangnya memang banyak kloning tipis `Checkout.sol`, tetapi **top ~15–20 proyek memiliki standar rekayasa sangat tinggi** (deploy live di `44005`, kontrak terverifikasi di Blockscout, demo web tanpa harus punya wallet/faucet, integrasi live `bundler.qday.info` EntryPoint v0.7, bahkan verifikasi tanda tangan post-quantum on-chain).
2. **Jangan masuk ke kategori generik "AI Agent Budget Vault" atau "Basic Invoice Checkout":** Track **Native AI Assistants (~175 repo)** dan **Invoice Payments (~156 repo)** sudah penuh sesak dan didominasi kontender kelas berat (`Allowance`, `Hashgate`, `Aevum Clearing House`, `Salda`, `Signatory`, `Undo Pay`).
3. **Celah paling lebar ada di `Digital Ownership` (~5–6 proyek nyata) dan `Crowdfunding` (~10–15 proyek nyata)** — disusul mekanisme baru di `Open Innovation` / `Decentralized Payments` yang memecahkan friksi bisnis nyata tanpa bersaing head-to-head melawan 100+ kloningan vault agen.
4. **Enam standar eksekusi Top-5 sudah jelas terlihat:** live demo *zero-wallet* (relayer-sponsored), file `JUDGE.md` (panduan verifikasi 3 menit + link tx explorer untuk *happy path* dan *adversarial revert*), kontrak terverifikasi Blockscout, Shanghai + real-`tUSD8` fork tests, jujur soal batasan Phase 1.5 + seam `ISignatureVerifier` siap Phase 2 PQ, dan video demo <3 menit.

---

## 1. Fakta Terverifikasi vs. Celah Data (Gaps)

### Fakta Terverifikasi
- **Jejak GitHub publik (per 7 Des 2026):** 329 repo unik (320 proyek kompetitor) menggunakan/mereferensikan `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`) dan Chain ID `44005`.
- **Infrastruktur yang terbukti dipakai kompetitor di Chain `44005`:**
  - `tUSD8` EIP-3009 (`receiveWithAuthorization`) + EIP-2612 (`permit`) dipakai luas untuk UX gasless.
  - Blockscout verification (`explorer-test.qday.info/?tab=contract`) berhasil dipakai oleh 6+ kontender (`Salda`, `Bountwin`, `SeatRelist`, `Return Ledger`, `Lugha`, `ForgeLattice`).
  - `bundler.qday.info` (Rundler EntryPoint v0.7 `0x0000000071727De22E5E9d8BAf0edAc6f37da032`) terbukti live dan dipakai oleh `Allowance`, `Hashgate`, `SeatRelist`, dan `RenewPay` (dengan custom `BasePaymaster` masing-masing).

### Kesenjangan Data (Gaps)
- **Tab Builds DoraHacks masih di-gate panitia:** `dorahacks.io/hackathon/qday/build` masih menampilkan *"The organizer is reviewing Builds"*, sehingga jumlah total submit resmi tidak bisa dihitung langsung dari UI tab (namun ~25+ BUIDL terindeks di search engine dan 320 repo publik GitHub mencerminkan mayoritas besar karena repo publik wajib).
- **Repo privat / submit menit akhir:** Tim yang baru membuka repo pada 10–11 Desember tidak terlihat di audit ini.
- **Alamat ERC-8004 yang disebut salah satu peserta:** `ngominhtam1998/aevum-stream` menyebut `0x4Aa5cb072f836ed0Bc7fb69E2861F13862B7Ba6b` sebagai ERC-8004 Identity Registry di `44005` (kemungkinan dibagikan di Discord), padahal commit `PQA-Morris` di starter kit menyatakan ERC-8004 QDay masih internal testing — verifikasi dulu via `cast code` jika ingin berinteraksi dengannya.

---

## 2. Inventaris Kompetitor Tier-1 (Kandidat Kuat Top-5)

| Proyek | Repo / DoraHacks | Track | Diferensiator Utama | Tech Stack | Kematangan (44005 / UI / Test) | Catatan Kekuatan & Celah |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Allowance** | [`noegng/Allowance`](https://github.com/noegng/Allowance) · [#53147](https://dorahacks.io/build/53147) | Native AI Assistants, CoP | Smart account agen dengan ERC-8004 VoP, spend cap, hold queue anti-lookalike, + **otorisasi ML-DSA-65 on-chain** | ERC-4337 (Rundler), custom tUSD8 paymaster, x402, ERC-8004, **ZKNox ML-DSA-65 (port Shanghai)**, MCP server | Live di 44005 (`0xB0B9...3229`), demo tanpa wallet (`allowance-tau.vercel.app`), tx Claude MCP nyata, fork test | **Flex teknis AI+PQ terkuat.** Verifier ML-DSA eksperimental; rate paymaster masih fixed. |
| **Hashgate** | [`vibhanshu-s/hashgate`](https://github.com/vibhanshu-s/hashgate) · [#51330](https://dorahacks.io/build/51330) | Native AI Assistants | Smart account ERC-4337 di mana tiap `UserOp` diotorisasi **tanda tangan PQ sekali pakai berbasis hash (WOTS)** di `validateUserOp` | ERC-4337 (Rundler), custom paymaster, EIP-1167 factory, WOTS Solidity, EIP-3009/x402 | Live di 44005, demo tanpa wallet (`hashgate-three.vercel.app`), video narasi + deck | PQ murni di Shanghai tanpa beban gas lattice; bundler menolak spend ilegal sebelum masuk blok. Fokus sempit ke agent wallet. |
| **Aevum Clearing House (ACH)** | [`codeswithroh/aevum-clearing-house`](https://github.com/codeswithroh/aevum-clearing-house) | Native AI Assistants, Decentralized Payments | **Multilateral netting untuk x402 AI agent:** ribuan voucher off-chain diselesaikan per epoch dalam 1 tx hanya memindahkan saldo bersih (hemat likuiditas 95%) | x402 signed vouchers, multilateral net settlement, `JUDGING.md` + `SECURITY.md` | Teruji fork `tUSD8` asli (6.120 bayar → 7 tx epoch, 0.80 vs 16.85 tUSD8) | Sangat orisinal di sisi infrastruktur finansial. Butuh siklus multi-agen agar nilainya terasa. |
| **Salda** | [`Dominion116/Salda`](https://github.com/Dominion116/Salda) | Invoice Payments | **Multilateral debt netting B2B:** saling hapus utang-piutang melingkar antar-UKM, hanya selisih bersih yang dibayar atomik | EIP-3009, EIP-2612, ERC-8004, Next.js 16 | Live 44005, **Blockscout verified**, UI (`salda-nu.vercel.app`), video YouTube, fork test | Cerita bisnis UKM super jelas ("15.00 lunas dengan 2.00"), UX rapi & kontrak terverifikasi. |
| **SeatRelist** | [`astrorehan/seatrelist`](https://github.com/astrorehan/seatrelist) | Digital Ownership, Native AI Assistants | **Antrean standby tiket event harga resmi (anti-calo):** fans otorisasi buy-intent agen berbatas; begitu tiket kembali, 1 tx atomik bayar penjual `tUSD8` & transfer tiket gasless | EIP-3009, ERC-4337 (`bundler.qday.info`), ERC-721, `JUDGE.md` | Live 44005 (`0x22fe...ECC3`), **Blockscout verified**, UI (`aevum-ticketing.vercel.app`) | **Paling kuat di Digital Ownership** untuk niche tiket konser; UX gasless + panduan juri bagus. |
| **Signatory** | [`a252937166/signatory`](https://github.com/a252937166/signatory) | Invoice Payments, Open Innovation | Akun bisnis `tUSD8` dengan kunci pengeluaran **ML-DSA-65 on-chain:** 1 tanda tangan PQ menyetujui batch tagihan vendor | ML-DSA-65 verifier Solidity, integrasi Checkout, `THREAT_MODEL.md` | Live 44005, UI (`signatory.axiqo.xyz`), video YouTube | Narasi B2B finance rapi & threat model transparan. |
| **AevumStream** | [`ngominhtam1998/aevum-stream`](https://github.com/ngominhtam1998/aevum-stream) · [#52674](https://dorahacks.io/build/52674) | Payroll & Vesting, CoP | Streaming gaji per detik + cliff + batch (50 penerima) + **wajib ERC-8004 CoP & deteksi ownership-drift**, pendanaan EIP-3009 & klaim gasless EIP-712 | EIP-3009, EIP-712, ERC-8004, Foundry 2.048-call stateful invariants | Live 44005, UI GH Pages, 5 bukti tx live | **Kontender terkuat di Payroll & Vesting.** Matematika zero-dust & klaim karyawan tanpa gas. |
| **PaySentry** | [`xxcode66-source/PaySentry`](https://github.com/xxcode66-source/PaySentry) · [#52514](https://dorahacks.io/build/52514) | Confirmation of Payee | CoP trustless (`Full/Close/No Match/Not Found`) + atestasi verifier + sesi agen berbatas | Solidity, Next.js, **MCP server, TypeScript SDK, aplikasi Android** | Live 44005, video 2:50, fork test | Permukaan distribusi terluas (web + MCP + SDK + Android). |
| **Undo Pay** | [`scottof/undo-pay`](https://github.com/scottof/undo-pay) | Decentralized Payments, Native AI Assistants | **Checkout bisa refund tapi merchant cair instan:** pembeli dapat escrow jendela refund, LP beli klaim fee 1%, bond merchant serap risiko, AI berbatas tangani refund | EIP-3009, advance LP pool + merchant bond, capped AI refund key | Live 44005, UI (`undo-pay.vercel.app`), video 3m | Desain mekanisme ekonomi sangat cerdas; memecahkan sifat *irreversible* stablecoin. |
| **Shaida** | [`DrApkFile/Shaida`](https://github.com/DrApkFile/Shaida) | Open Innovation, Decentralized Payments | **Pembayaran `tUSD8` privat + ZK income proof yang bisa di-revoke** untuk tuan tanah/pemberi pinjaman tanpa membocorkan riwayat wallet | Shielded pool + ZK proofs, privacy self-audit | Live 44005, demo tanpa wallet (`shaida.onrender.com`) | Orisinalitas tinggi di privasi & compliance. |
| **Quire** | [`Akinbola247/quire-aevum`](https://github.com/Akinbola247/quire-aevum) · [#52339](https://dorahacks.io/build/52339/milestones) | Native AI Assistants, CoP | Meja AP (Accounts Payable) AI membaca invoice lokal, bayar hanya vendor ERC-8004 + PQ co-sig batch besar + ekspor Xero/QuickBooks | ERC-8004, PQ co-sig, Docker + web app | Live 44005, UI GH Pages, Docker | Kecocokan workflow akuntansi bisnis kuat. |
| **Return Ledger** | [`coo001/aevum-return-ledger`](https://github.com/coo001/aevum-return-ledger) | Invoice / Decentralized Payments | Escrow kebijakan retur/refund on-chain dengan agen AI refund berbatas + receipt order publik | EIP-3009, `JUDGE.md`, Foundry | Live 44005, **Blockscout verified**, UI Vercel, 4 tx live | Pengalaman juri sangat rapi, ruang lingkup lebih sempit dari Undo Pay. |

**Klaster Mid-Tier & Spesialis Lain yang Perlu Diketahui:**
- *Subscriptions & Metering:* `MeterPass` (x402 batching Kernel v3.1), `RenewPay` (langganan SaaS berulang Kernel v3.1 + paymaster).
- *Escrow & Micro-task:* `Bountwin` (GitHub issue bounty split reviewer + fixer, verified), `Lugha` (micro-task data AI bahasa Afrika, verified), `LotLatch` (pembelian grosir kolektif MOQ untuk kafe/UKM).
- *Arisan / Rotating Savings:* 5 proyek (`TrustCircle`, `ajo-aevum`, `sovereign`, `arisanguard`, `arisan-aevum`) — sudah mulai jenuh.
- *Crowdfunding:* `AevumFund`, `Stableon ProofCrowd`, `Qubico Launchpad` — masih sedikit dan rata-rata model standar.
- *Digital Ownership lain:* `OwnRide` (cicilan/sewa-beli kendaraan), `TIMO` (tiket), `FactorFlow` (factoring invoice NFT, baru fork-only per 3 Des).
- *Klaster Padat Agent-Vault:* `SpendShield`, `Agent Allowance Vault`, `ImmuneVault`, `Tab402`, `Float`, `Jatah`, `Leash`, `MandatePay`, `VaultIQ`, `ExactPay`, `Aevum tUSD8 PayStream`, `Aevum Agent Commerce`, plus 4+ tim berbeda yang semuanya memakai nama **"AgentPay"**.

---

## 3. Analisis Saturasi 8 Track Resmi

| Track Resmi | Estimasi Volume Repo | Tingkat Saturasi | Kualitas Papan Atas | Penilaian Strategis |
| :--- | :---: | :---: | :--- | :--- |
| **Native AI Assistants** | ~175 repo | **EKSTREM** | Sangat Tinggi (`Allowance`, `Hashgate`, `ACH`, `Quire`) | **Hindari vault budget generik.** Juri akan melihat 100+ repo identik ("deposit → cap harian/per-tx + allowlist + kill switch"). |
| **Invoice Payments** | ~156 repo | **EKSTREM** | Sangat Tinggi (`Salda`, `Signatory`, `Return Ledger`) | Zona kloning starter kit terpadat. Memperbaiki bug `Checkout.sol` sudah jadi standar minimal, bukan pembeda. |
| **Confirmation of Payee** | ~93 repo | **TINGGI** | Tinggi (`PaySentry`, `Allowance`, `AevumStream`) | Hampir semua proyek serius menempelkannya. Gunakan CoP sebagai **lapisan keamanan bawaan**, bukan satu-satunya jualan. |
| **Decentralized Payments** | ~87 repo | **SEDANG–TINGGI** | Tinggi (`Undo Pay`, `RenewPay`, `LotLatch`) | Padat di split-bill (5+) & arisan (5+), **tapi masih terbuka** untuk rel B2B baru (SLA bonds, fair-exchange, refundable commerce). |
| **Crowdfunding** | ~10–15 proyek nyata | **RENDAH–SEDANG** | Sedang (`AevumFund`, `Stableon`, `Qubico`) | **Peluang kuat.** Hampir semua masih mengirim dana langsung ke EOA kreator (belum ada proteksi anti-rug/vendor-locked). |
| **Payroll and Vesting** | ~14 repo | **RENDAH** | Tinggi (`AevumStream` kuat; lainnya linear dasar) | Sepi, tetapi harus melampaui streaming linear biasa agar menang melawan `AevumStream`. |
| **Digital Ownership** | **~5–6 proyek nyata** | **SANGAT RENDAH (Terlebar)** | Sedang–Tinggi (`SeatRelist` di tiket) | **Track paling kosong.** Nyaris nol di lisensi software/API/dataset komersial atau serah-terima IP/deliverable atomik. |
| **Open Innovation** | ~10–15 proyek non-standar | **RENDAH (Varians Tinggi)** | Sangat Tinggi (`Shaida`, `Bountwin`, `ACH`) | Jalur terbaik untuk primitif kepercayaan/finansial baru yang memaksimalkan bobot **20 poin Innovation**. |

---

## 4. Matriks Kapabilitas Nyata Aevum Testnet (Hari Ini, Des 2026)

- **Aman & Teruji Dipakai Sekarang:**
  - `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`, 6 desimal) dengan **EIP-3009 `receiveWithAuthorization`** + **EIP-2612 `permit`** untuk UX tanpa `tQDAY` via `/api/relay`.
  - Solidity `0.8.24` target **Shanghai EVM** (`evm_version = "shanghai"` + `tools/check-shanghai.mjs`), transaksi `--legacy`, dan verifikasi kontrak di **Blockscout** (`explorer-test.qday.info`).
  - `eth_getLogs` maksimal 1.000 blok per call (pakai `getLogsChunked` atau Blockscout Explorer API untuk backfill).
  - *Opsional:* `bundler.qday.info` (EntryPoint v0.7) live, tapi butuh custom `BasePaymaster` sendiri dan penuh jebakan (User-Agent 403, priority fee pricing, KernelFactory tidak ter-stake). Untuk sprint 4 hari, **EIP-3009 relayer + custom policy/escrow contract jauh lebih minim risiko**.
- **Belum Live / Jangan Diandalkan Secara Native:**
  - Precompile ML-DSA-65 (masih `address(0)`, target Q2–Q4 2027) → jika ingin menyentuh visi PQ QDay secara jujur, pasang interface seam `ISignatureVerifier` yang siap upgrade ke Phase 2.
  - `@qday-io/sdk` & `@qday-io/cli` (belum di npm, target Q1 2027) → pakai `viem` / `wagmi`.
  - Oracle harga (Chainlink/DEX) tidak ada di `44005` → pastikan seluruh ekonomi kontrak 100% berdenominasi `tUSD8`.

---

## 5. Lima Kandidat Use Case Terbaik (Skor Tinggi, Minim Tabrakan, Realistis 4 Hari)

### Opsi 1 (Rekomendasi #1): **LicenseRail** — Lisensi Kursi Software / API / Dataset yang Bisa Ditransfer, Di-refund Pro-Rata, & Didelegasikan ke Agen AI
- **Track:** **Digital Ownership** (paling sepi: ~5 proyek) + Decentralized Payments
- **Masalah:** Vendor SaaS B2B, penyedia dataset, dan penyedia API AI tidak bisa menjual lisensi/kuota prabayar dalam stablecoin yang aman bagi pembeli (tidak terikat kontrak tahunan hangus) sekaligus aman bagi vendor (tanpa kebocoran API key), sementara AI agent butuh akses kursi API sementara tanpa memegang kepemilikan lisensi atau dana.
- **Mekanisme Inti (`LicenseVault.sol` + `LicenseToken.sol` ERC-721):**
  1. **Gasless Mint + Streaming Escrow:** Pembeli bayar lisensi dengan `tUSD8` via **EIP-3009** (0 `tQDAY`). NFT lisensi terbit ke pembeli; dana masuk escrow dan *vesting* secara linear ke vendor per detik.
  2. **Pro-Rata Instant Cancel & Refund:** Pembeli dapat mengembalikan/membakar lisensi kapan saja dan langsung menerima **100% sisa `tUSD8` yang belum ter-vest** (nol risiko rug/lock-in).
  3. **Secondary Resale Berbatas + Delegasi Kursi Agen AI:** Pemegang bisa menjual sisa masa aktif (harga dibatasi ≤ nilai pro-rata tersisa + royalti vendor), **ATAU** mendelegasikan akses **berbatas waktu & bisa dicabut seketika** (`setSeatDelegate(tokenId, agentAddr, expiry)`) agar AI agent bisa menandatangani request EIP-712 ke live API gateway tanpa pernah memegang dana atau hak transfer NFT.
- **Kenapa Kuat di Rubrik:** Innovation 19/20 (nol kompetitor di lisensi SaaS/API), Safety 15/15 (dana belum ter-vest terlindungi, delegasi least-privilege + instant revoke), Utility 15/15 (jembatan B2B SaaS + agentic API access), UX 14/15 (demo live: Beli Gasless → Delegasi ke Agen → Panggil API Berbayar → Revoke & Lihat API Menolak 403 → Cancel & Terima Refund Pro-Rata).

### Opsi 2: **VendorLock Fund** — Crowdfunding Anti-Rug Berbasis Milestone Terkunci ke Vendor Terverifikasi + Hak Veto Backer
- **Track:** **Crowdfunding** (~10–15 proyek, kualitas moderat) + Confirmation of Payee
- **Masalah:** Semua proyek crowdfunding di hackathon ini mencairkan dana langsung ke wallet pribadi kreator begitu target tercapai — backer tidak punya perlindungan terhadap rug pull.
- **Mekanisme Inti (`DirectedCampaign.sol` + `VendorRegistry.sol`):**
  1. Backer berdonasi/pledge `tUSD8` secara gasless via EIP-3009 (all-or-nothing refund jika target tidak tercapai).
  2. **Kreator tidak pernah menyentuh uang tunai:** Dana terbagi dalam budget milestone yang **hanya bisa cair langsung ke alamat vendor pihak ketiga terverifikasi CoP** (pabrik hardware, auditor, penyedia cloud) berdasarkan **EIP-712 invoice quote bertanda tangan vendor**.
  3. **Timelock Backer Veto:** Setiap pencairan masuk jendela tantang singkat; jika ≥X% bobot backer memveto, pencairan batal dan sisa dana milestone terbuka untuk **refund pro-rata ke backer**.
- **Kenapa Kuat:** Sangat mudah didemokan sisi *Safety* (15 poin) lewat skenario adversarial: kreator mencoba mencairkan ke alamat sendiri → revert on-chain; backer memveto pengeluaran mencurigakan → refund otomatis.

### Opsi 3: **AtomicHandover (CodeDrop)** — Fair-Exchange Escrow File/Kode/Dataset Terenkripsi + Sertifikat Hak IP NFT Atomik
- **Track:** **Digital Ownership** (paling sepi) + Decentralized Payments
- **Masalah:** Freelancer, penjual dataset/template, dan agen coding menghadapi dilema *fair exchange*: kirim hasil dulu takut tidak dibayar, bayar dulu takut dapat file kosong/rusak.
- **Mekanisme Inti (`HandoverEscrow.sol` + `IPTitleNFT.sol`):**
  1. Pembeli mengunci `tUSD8` gasless (EIP-3009) terhadap spesifikasi deliverable (+ optional bond penjual).
  2. Penjual mengenkripsi file di sisi klien (Web Crypto AES-256-GCM), mengunggah ciphertext, dan mengomit `ciphertextHash`, `plaintextHash`, serta `keyHash = keccak256(key)` di on-chain.
  3. **Settlement Atomik (`revealKeyAndSettle`):** Saat penjual mengungkap `key` di on-chain (`keccak256(key) == keyHash`), dalam **satu transaksi atomik**: kunci terbit agar browser pembeli langsung mendekripsi file dan memverifikasi `sha256(plaintext) == plaintextHash`, **ERC-721 IP Assignment Certificate** dicetak ke pembeli, dan `tUSD8` cair ke penjual. Jika kunci tidak cocok / lewat deadline, ada slash bond & refund otomatis.
- **Kenapa Kuat:** Momen demo paling berkesan ("klik settle → transaksi Chain 44005 konfirmasi → file terkunci otomatis terbuka di browser + NFT hak cipta terbit"). Kontrak ringkas (~200 baris Solidity Shanghai).

### Opsi 4: **BondedSLA** — Jaminan Penalti SLA & Auto-Rebate Terprogram untuk Layanan API & Agen AI
- **Track:** **Open Innovation** / **Decentralized Payments**
- **Masalah:** Pembayaran stablecoin bersifat final; jika penyedia API, compute, atau agen AI gagal memenuhi batas waktu/latensi SLA, pembeli tidak punya ganti rugi otomatis.
- **Mekanisme Inti (`SLABondEscrow.sol`):**
  1. Penyedia menyetor **SLA Collateral Bond** dalam `tUSD8` (dijaga invariant solvabilitas `bond >= maxConcurrentExposure`).
  2. Pembeli/agen membayar pesanan/jendela SLA secara gasless (EIP-3009) dengan parameter SLA eksplisit (`deadline`, `penaltyBpsPerInterval`).
  3. Pengiriman tepat waktu mencairkan pembayaran + menaikkan **SLA Reliability Score** on-chain; keterlambatan atau kegagalan terverifikasi otomatis mengembalikan dana pembeli **plus kompensasi penalti yang dipotong langsung dari bond penyedia**.
- **Kenapa Kuat:** Nol kompetitor langsung, sangat selaras dengan tesis *high-frequency agentic commerce* QDay, dan punya demo live menyuntikkan latensi/timeout yang memicu *auto-rebate* on-chain.

### Opsi 5: **RetainerGuard** — Payroll Kontraktor Kelas Bisnis (Base Stream + Capped Overage + Atomic Tax Split + Dead-Man Pause)
- **Track:** **Payroll and Vesting** (~14 repo) + Confirmation of Payee
- **Masalah:** `AevumStream` sudah bagus di streaming linear, tetapi tim nyata butuh retainer + klaim lembur/expense berbatas, pemisahan otomatis ke vault pajak/sub-kontraktor saat klaim gasless, dan auto-pause jika kontraktor tidak *check-in* (mencegah dana bocor pada stream terlupakan).
- **Catatan Risiko:** Perbandingan langsung dengan `AevumStream` jauh lebih ketat dibanding Opsi 1–3 yang track-nya nyaris kosong.

---

## 6. Enam Standar Eksekusi Wajib untuk Menembus Top-5

1. **Zero-Wallet Live Demo:** Host di Vercel dengan data live Chain `44005` langsung tampil saat halaman dibuka + alur demo interaktif bersponsor relayer agar juri bisa memicu transaksi nyata di `44005` dalam <60 detik tanpa cari faucet.
2. **File `JUDGE.md` (Panduan 3 Menit):** Petakan 7 kriteria rubrik (100 poin) langsung ke file kode, hasil test, URL live, dan link `explorer-test.qday.info/tx/...` untuk *happy path* MAUPUN *adversarial revert*.
3. **Foundry Unit + Invariant + Real-`tUSD8` Fork Tests + `check-shanghai.mjs`:** Pastikan 100% hijau di CI dan README.
4. **Kontrak Terverifikasi di Blockscout (`?tab=contract`) + Pin Commit Hash Deploy:** Jangan biarkan kontrak tidak terverifikasi.
5. **Jujur Soal Batasan + Seam Post-Quantum (`ISignatureVerifier`):** Jangan memalsukan precompile ML-DSA atau `@qday-io/sdk`; tulis `THREAT_MODEL.md` singkat dan siapkan adapter siap Phase 2.
6. **Video Demo Narasi <3 Menit:** Tampilkan eksekusi live di Chain `44005`, buka link tx di explorer, dan demokan skenario serangan/pelanggaran yang ditolak secara deterministik oleh smart contract.
