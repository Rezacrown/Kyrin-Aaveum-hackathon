# Aevum Builder Challenge #1 (QDay × DoraHacks) — Panduan Mendalam

> [!IMPORTANT]
> **Deadline sangat mepet:** Batas submit adalah **Jumat, 11 Desember 2026 pukul 15:00 WIB (08:00 UTC / 16:00 HKT)**. Per 7 Desember pagi WIB, waktu efektif tersisa **~4 hari 6 jam**. Jangan buang waktu untuk setup yang salah atau mengejar scope terlalu lebar — fokus pada satu alur pembayaran `tUSD8` end-to-end yang solid, terverifikasi on-chain, dan punya kontrol keamanan nyata.

---

## 1. Gambaran Besar: Apa itu Hackathon Ini & Apa itu QDay?

**Aevum Builder Challenge #1** adalah hackathon online gratis yang diselenggarakan oleh **QDay (PQA Labs)** melalui DoraHacks. Tantangan intinya: bangun **satu alur aplikasi pembayaran stablecoin end-to-end yang benar-benar berjalan** di **QDay Aevum Testnet** (Chain ID `44005`) menggunakan stablecoin uji **`tUSD8`**.

### Posisi Teknis QDay & Aevum (Penting Agar Pitch Akurat)
QDay adalah **Layer 2 EVM-compatible** berbasis **Polygon CDK** yang melakukan settlement state root ke **Abelian** (Layer 1 PoW tahan-kuantum berbasis lattice cryptography).

Pahami pemetaan fase QDay agar tidak keliru mengklaim fitur yang belum live:

| Fase | Cakupan | Status Saat Ini |
| :--- | :--- | :--- |
| **Phase 1 (QDay Origin)** | Ledger/settlement tahan-kuantum via rollup ke Abelian; akun masih ECDSA klasik | Live sejak Q4 2025 (chain terpisah: Mainnet `44001`, Testnet `44003`) |
| **Phase 1.5 (Aevum)** | Upgrade Polygon CDK modular, `tUSD8` / `USD8`, ERC-4337 smart account & session keys, stablecoin paymaster, x402 facilitator, ERC-8004 agent identity | **Aevum Testnet (`44005`) LIVE sekarang**; Mainnet (`44002`) ditargetkan **Q1 2027** (halaman DoraHacks menyebut Februari) |
| **Phase 2 (Native PQ)** | Akun, precompile, dan tanda tangan native Post-Quantum (**ML-DSA-65 / FIPS 204** & hybrid ECDSA+ML-DSA) | Belum live — Testnet Q2 2027, Mainnet Q4 2027 |

> [!NOTE]
> Akun di Aevum hari ini masih memakai **ECDSA standar** (MetaMask, Foundry, Hardhat, viem, wagmi bekerja normal). Precompile ML-DSA-65 **belum** aktif di Aevum; beberapa peserta melakukan verifikasi ML-DSA-65 off-chain atau via port Solidity eksperimental (seperti ZKNox) sebagai nilai tambah post-quantum. Selain itu, official SDK (`@qday-io/sdk`) baru rilis **Q1 2027** — untuk hackathon ini gunakan `viem`, `wagmi`, atau `ethers.js`.

---

## 2. Timeline, Hadiah & Eligibilitas

### Jadwal Resmi

| Tahap | UTC | HKT | WIB (UTC+7) |
| :--- | :--- | :--- | :--- |
| Pre-registration | 4 Nov 2026 | — | 4 Nov 2026 |
| Registration & Starter Kit rilis | 16 Nov, 06:00 | 16 Nov, 14:00 | 16 Nov, 13:00 |
| **Build Period** | **16 Nov – 11 Des** | **16 Nov – 11 Des** | **16 Nov – 11 Des** |
| **Submissions Close (Tegas)** | **11 Des, 08:00** | **11 Des, 16:00** | **11 Des, 15:00** |
| Judging Period | 12 – 14 Des | 12 – 14 Des | 12 – 14 Des |
| **Demo Day (Top 5 Live & Pengumuman)** | **15 Des, 06:00** | **15 Des, 14:00** | **15 Des, 13:00** |

### Hadiah & Insentif
- **Total Prize Pool:** **$1,500 USDT**
  - Juara 1: **$800 USDT**
  - Juara 2: **$500 USDT**
  - Juara 3: **$200 USDT**
- **Insentif non-tunai (sering jadi nilai utama):** Peserta mendapat **fast-track ke QDay Mainnet Builder Program** menjelang peluncuran mainnet Q1 2027.
- Tidak ada token mainnet yang dijanjikan atau diterbitkan selama hackathon. Pencairan hadiah tunduk pada pengecekan eligibilitas (detail KYC/network USDT belum dirinci di publik; konfirmasi langsung ke panitia di Discord jika dibutuhkan).

### Aturan Eligibilitas & Kepatuhan
- **Tim:** Solo developer atau tim berisi **2–4 orang** (terbuka global, gratis).
- **Build Window:** Semua kode inti **wajib ditulis selama periode 16 Nov – 11 Des**. Menambahkan `tUSD8` ke produk lama atau menyubmit produk lama apa adanya **tidak sah**. Boilerplate, scaffolding, library standar, dan `aevum-starter-kit` diperbolehkan.
- **On-Chain di Aevum Wajib:** Seluruh transaksi dan settlement demo wajib berjalan di **QDay Aevum Testnet (`44005`)** memakai token test saja. Settlement di chain lain (misal x402 di Base) **tidak dihitung**.
- **Wajib Hadir Live Jika Top 5:** Minimal **1 anggota tim wajib hadir live video call** pada Demo Day (15 Des, 13:00 WIB) untuk presentasi live demo 3–5 menit. Video rekaman **tidak dapat menggantikan** kehadiran live.
- **Lisensi Open Source & Atribusi:**
  - Repo GitHub publik wajib memakai lisensi permisif (disarankan **MIT** atau **Apache-2.0**).
  - Jika berbasis `aevum-starter-kit`, pertahankan file `LICENSE` / copyright notice dan cantumkan di README: `"Based on Aevum Starter Kit (MIT, PQA Labs)"`.
  - Cantumkan sumber, author, dan lisensi di atas snippet yang dipinjam, serta daftar dependensi pihak ketiga di `README.md` atau `NOTICE.md`.

---

## 3. Delapan Track Resmi

Saat submit di DoraHacks, tersedia 8 pilihan track (proyek bisa menargetkan 1 track utama yang tajam atau kombinasi yang kohesif):

1. **Invoice Payments** — Penagihan B2B/freelance, quote bertanda tangan, pencocokan pembayaran ke order, factoring, kwitansi on-chain.
2. **Payroll and Vesting** — Penggajian terjadwal, streaming per detik, cliff/vesting, batch payout.
3. **Crowdfunding** — Penggalangan dana berbasis milestone, escrow target/refund otomatis.
4. **Confirmation of Payee (CoP)** — Verifikasi identitas penerima sebelum uang terkirim (anti salah alamat / address poisoning), cocok dipadukan dengan registry gaya ERC-8004.
5. **Decentralized Payments** — Checkout gasless, escrow, split payment, POS, subscription/pull payment.
6. **Digital Ownership** — Pay-per-access, lisensi konten digital, bukti kepemilikan/receipt on-chain.
7. **Native AI Assistants** — Agen AI otonom yang membayar API/compute (x402), vault dengan budget cap/allowlist/expiry/kill-switch.
8. **Open Innovation** — Tool pembayaran bisnis atau eksperimen stablecoin lain di atas Aevum.

---

## 4. Deliverables Wajib & Rubrik Penilaian (100 Poin)

### Deliverables yang Wajib Ada Saat Submit di DoraHacks
1. **Public GitHub/GitLab/Bitbucket Repo** — Kode bersih, terbaca, berlisensi permisif, disertai commit yang jelas.
2. **Bukti Integrasi Aevum Testnet** — Alamat kontrak di chain `44005`, link explorer (`explorer-test.qday.info`), serta **tx hash transaksi nyata** yang membuktikan alur kerja end-to-end.
3. **Live Deployment** — Demo web live (misal Vercel), antarmuka prototipe yang bisa langsung dicoba, atau Docker image siap jalan (`docker build` & `docker run`).
4. **Demo Video** — Wajib di form submission DoraHacks (buat 2–3 menit yang padat, tunjukkan flow end-to-end + tx hash di explorer + simulasi penolakan/guardrail).
5. **Dokumentasi Proyek (`README.md`)** — Masalah, arsitektur (diagram alur), spesifikasi env var, alamat kontrak testnet, cara reproduksi turnkey, batasan yang diketahui, dan roadmap menuju mainnet.

### Bobot Penilaian Resmi (7 Kriteria, Total 100 Poin)

| Kriteria | Bobot | Apa yang Dicari Juri |
| :--- | :---: | :--- |
| **1. Innovation and originality** | **20 poin** | Pendekatan segar di luar template/checkout standar; mekanisme agentic payment, primitif pembayaran baru, atau model bisnis on-chain yang berbeda. |
| **2. User experience and presentation** | **15 poin** | UI responsif (desktop/mobile), onboarding mulus, status transaksi jelas, error handling bahasa manusia (bukan raw hex revert), pitch terstruktur. |
| **3. Technical quality and platform integration** | **15 poin** | Pemanfaatan idiomatis fitur Aevum (EIP-3009 gasless, smart account/vault, scoped session keys, spend limits, ERC-8004 identity, x402), kode bersih & teruji (Foundry unit + fork test), resilient terhadap retry & async confirmation. |
| **4. Real-world utility & market potential** | **15 poin** | Solusi praktis untuk audiens nyata (merchant/bisnis/operator agen), mudah masuk ke workflow riil, punya model monetisasi & jalur adopsi ke mainnet. |
| **5. Safety, trust and controls** | **15 poin** | Least-privilege, expiry, spend cap (per-tx & harian), allowlist penerima, proteksi dari compromised key / runaway agent / prompt injection, review & approval jelas, **instant revoke**, audit trail on-chain. |
| **6. Demo clear and well-structured** | **10 poin** | Walkthrough rapi & reproducible (happy path + edge case/penolakan) dengan bukti tx hash, link explorer, dan perubahan state on-chain yang bisa diverifikasi. |
| **7. Comprehensive documentation** | **10 poin** | Setup turnkey, diagram arsitektur, tabel env var, alamat kontrak, contoh API/CLI, known limitations, dan roadmap. |

> [!TIP]
> Perhatikan bahwa di Q&A DoraHacks sempat muncul pertanyaan tentang rubrik lama yang menyebut 8 kriteria ("Ecosystem contribution"). Baik halaman resmi `qday.io/builder-challenge` maupun `dorahacks.io/hackathon/qday/detail` saat ini sudah sinkron menggunakan **7 kriteria (100 poin)** di atas.

---

## 5. Spesifikasi Teknis Aevum Testnet (Terverifikasi dari Repo Resmi)

### Parameter Jaringan

| Parameter | Nilai |
| :--- | :--- |
| **Network Name** | `QDay Aevum` (atau `QDay Aevum Testnet`) |
| **Chain ID** | `44005` (`0xABE5`) — **JANGAN** pakai `44001` (Origin Mainnet) atau `44003` (Origin Testnet)! |
| **RPC URL (HTTPS)** | `https://rpc-test.qday.info` |
| **WebSocket RPC** | **Tidak berfungsi** meski tertulis di wiki — gunakan HTTPS polling (`http()` di viem) |
| **Block Explorer** | `https://explorer-test.qday.info` (Blockscout) |
| **Native Gas Token** | `tQDAY` (**18 desimal**), gas price ~1 gwei (deploy kontrak < 0.01 `tQDAY`) |
| **EVM Version** | **Shanghai** (kritis — lihat bagian Gotchas!) |
| **x402 Network ID** | `eip155:44005` |

### Alamat Kontrak Resmi di Aevum Testnet (`44005`)

| Kontrak / Token | Alamat | Catatan Teknis |
| :--- | :--- | :--- |
| **`tUSD8` (Wajib dipakai)** | `0x456569838f1d43009A91ebA4263147Afd7233483` | **6 desimal**! Implementasi USDC-style (`FiatTokenV2`): mendukung **EIP-2612 `permit`** dan **EIP-3009** (`transferWithAuthorization` & `receiveWithAuthorization`). Domain EIP-712: `name: "tUSD8"`, `version: "2"`. |
| **Multicall3** | `0xcA11bde05977b3631167028862bE2a173976CA11` | Standar multicall |
| `WABEL` | `0x4668107253E28C2b569E76Edb14B1E88c3b93de1` | 18 desimal |
| `WQDAY` | `0x915E807e7EC1665889172902781FB851202A54dF` | 18 desimal |
| **ERC-4337 EntryPoint v0.7** *(undocumented)* | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` | Live via bundler `https://bundler.qday.info` (tidak didukung resmi oleh tim challenge, tapi sudah dibuktikan jalan oleh builder) |
| **Kernel v3.1 Factory** *(undocumented)* | `0xaac5D4240AF87249B3f71BC8E4A2cae074A3E419` | **Tidak ter-stake** di EntryPoint (lihat workaround di bawah) |

### Cara Mendapatkan Test Token (`tQDAY` & `tUSD8`)
1. **Discord Faucet (Paling mulus, tanpa syarat saldo ETH mainnet):** Join [QDay Discord](https://discord.gg/bYPhjmrSfK) → react ✅ di `#verify` → jalankan `/faucet <alamat_wallet>` di `#faucet`. Dapat **1 `tQDAY` + 5 `tUSD8`** (1× per akun Discord & alamat).
2. **Web Faucet:** `https://faucet.qday.info/en` — klaim hingga 5 `tQDAY` per 24 jam + `tUSD8` (catatan: web faucet sempat punya aturan anti-bot/saldo tertentu di awal event; jika ditolak, pakai Discord faucet atau minta manual drip di channel Builder Challenge).
3. **Local Fork (Unlimited saldo untuk dev & testing):** `aevum-starter-kit` menyediakan `make fork` (berjalan di `127.0.0.1:8555`, Chain ID `440050`, menyalin state Aevum + real `tUSD8`) dan `make deal TO=<address>` untuk memberi saldo `tUSD8` & `tQDAY` tak terbatas secara lokal.

---

## 6. Jebakan Teknis & Temuan Lapangan (Wajib Baca Sebelum Ngoding!)

Bagian ini dirangkum langsung dari `qday-io/aevum-starter-kit` dan laporan isu nyata peserta di GitHub (Issue #1–#7). Ini akan menghemat banyak jam debugging:

1. **Shanghai EVM Only (`invalid opcode`):**
   Aevum **tidak mendukung** opcode Cancun (`MCOPY`, `TSTORE`/`TLOAD`, blob ops). Kontrak yang dicompile untuk Cancun bisa di-deploy tanpa error, lalu **revert `invalid opcode` saat dipanggil**.
   - **Solusi:** Wajib set `evm_version = "shanghai"` di `foundry.toml` (atau `evmVersion: "shanghai"` di Hardhat). **Jangan** pakai kontrak `*Transient` dari OpenZeppelin v5 (`ReentrancyGuardTransient`, dll).
   - **Jebakan Anvil:** `anvil --fork-url` default memakai Cancun sehingga bug ini lolos di tes lokal. Wajib pakai `anvil --hardfork shanghai` dan jalankan checker bytecode (`tools/check-shanghai.mjs` dari starter kit).

2. **`tUSD8` adalah 6 Desimal, `tQDAY` adalah 18 Desimal:**
   Jangan pernah memakai `parseEther` untuk `tUSD8`! Selalu pakai `parseUnits(amount, 6)` dan simpan nominal sebagai `bigint` integer dari awal sampai akhir (25 `tUSD8` = `25_000_000n`).

3. **Limit `eth_getLogs` Maksimal 1.000 Blok + Shortcut Explorer API:**
   RPC `rpc-test.qday.info` menolak query log > 1.000 blok (`block range too large, max range: 1000`).
   - Gunakan `getLogsChunked` dari `@aevum-kit/aevum` untuk blok terbaru, **ATAU** ambil histori lama dalam sekali panggil lewat Blockscout Explorer API:
     `https://explorer-test.qday.info/api?module=logs&action=getLogs&fromBlock=<DEPLOY_BLOCK>&toBlock=latest&address=<CONTRACT>`
     lalu top-up beberapa blok terbaru via RPC (karena explorer bisa tertinggal beberapa blok).
   - Tambahkan retry logic karena `rpc-test.qday.info` sesekali mengalami `connection reset by peer`.

4. **Gunakan Transaksi Legacy (Type 0) di Script:**
   Di `forge script` tambahkan `--legacy`, dan di viem gunakan `type: "legacy"`. (Base fee blok hanya ~7 wei sementara priority fee ~1 gwei; jika pakai EIP-1559 dengan estimasi dari base fee saja, transaksi bisa ditolak atau stuck).

5. **Contract Verification SEKARANG SUDAH BERFUNGSI (Update Penting!):**
   README starter kit masih menulis verifier belum jalan, **padahal sejak 21 Nov `forge verify-contract` sudah bekerja** dengan Blockscout:
   ```bash
   forge verify-contract <CONTRACT_ADDRESS> src/MyContract.sol:MyContract \
     --chain-id 44005 \
     --verifier blockscout \
     --verifier-url https://explorer-test.qday.info/api/ \
     --constructor-args $(cast abi-encode "constructor(...)" ...) \
     --compiler-version 0.8.24 --watch
   ```
   Jika men-deploy salinan kedua dengan bytecode identik (misal akun dari factory), Blockscout menandainya sebagai "verified twin" dan `forge` akan skip — verifikasi lewat endpoint `POST https://explorer-test.qday.info/api/v2/smart-contracts/<address>/verification/via/standard-input`. **Kontrak terverifikasi di explorer memberi poin kepercayaan besar di mata juri.**

6. **Perlukah ERC-4337 Account Abstraction?**
   - **Jawaban resmi Starter Kit FAQ:** **TIDAK WAJIB**, dan tidak ada dukungan/debugging resmi untuk bundler/paymaster selama challenge. Kombinasi **EIP-3009 (`receiveWithAuthorization`) + relayer** atau **smart-contract Policy Vault** sudah 100% sah dan lebih stabil untuk sprint 4 hari.
   - **Jika tetap ingin memakai ERC-4337:** `https://bundler.qday.info` sebenarnya hidup (EntryPoint v0.7), tapi perhatikan 3 jebakan: (a) bundler membalas **HTTP 403** ke `User-Agent: Python-urllib/...` (ganti User-Agent), (b) ambil gas price dari `rundler_maxPriorityFeePerGas` (~1 gwei), bukan `baseFeePerGas`, dan (c) `KernelFactory v3.1` tidak ter-stake, jadi deploy smart account dulu lewat transaksi biasa ke factory sebelum mengirim `UserOperation` tanpa `initCode`.

7. **Jangan Biarkan Celah Contoh `Checkout.sol` Terbawa ke Proyekmu!**
   `Checkout.sol` di starter kit sengaja menyisakan kelemahan yang didokumentasikan di README: siapa pun bisa memanggil `pay(orderId, 1)` (0.000001 `tUSD8`) untuk mengklaim `orderId` sebagai `isPaid` dan melakukan front-run pembeli asli. Jika membangun di atas starter kit, **wajib perbaiki ini** — misalnya dengan **merchant EIP-712 signed quote** (mengunci `orderId`, `amount`, `merchant`, `expiry`) atau key berdasarkan `keccak256(payer, orderId)`.

---

## 7. Peta Kompetisi & Cara Memenangkan Penilaian dalam 4 Hari

Ada **~746–759 hacker terdaftar** di DoraHacks (mayoritas belum submit; proyek masih dalam review panitia). Dari proyek yang sudah dipublikasikan di DoraHacks & GitHub, pola kompetitor paling padat saat ini adalah:

- **AI Agent Budget Vault + x402 + ERC-8004 + ML-DSA-65 (Sangat Ramai & Kompetitif):**
  - *Allowance* (ERC-4337 + QDay bundler + tUSD8 paymaster + x402 + ERC-8004 + on-chain ML-DSA-65 verifier).
  - *Agent Allowance Vault* (vault budget, HTTP 402 quote, dual ECDSA+ML-DSA-65 sig, reputasi terikat receipt).
  - *AgentPay*, *SpendShield*, *ImmuneVault*, *AevumAgentPay*, *Aevum Agent Commerce*, *PayRail*.
- **All-in-One Payment Suite:**
  - *Aevum tUSD8 PayStream* (streaming payroll + invoice factoring + CoP + escrow + session key).
- **Niche / Real-World Utility yang Masih Relatif Sepi:**
  - *TrustCircle* / *ArisanOnChain* (arisan / rotating savings circles dalam `tUSD8`).
  - *aevum-escrow* (freelance escrow).
  - **Crowdfunding berbasis milestone**, **Digital Ownership / pay-per-asset**, **B2B Payroll & Vesting yang fokus UX bisnis**, atau **Merchant POS / Subscription Pull-Payment dengan proteksi CoP** jauh lebih sedikit pesaingnya dibanding "generic AI agent vault".

### Strategi Menang untuk Sprint 4 Hari
1. **Jangan bikin "10 fitur setengah matang"**: Juri hanya butuh **satu alur pembayaran end-to-end yang benar-benar tajam**, bisa dicoba langsung, dan punya bukti transaksi nyata di Aevum.
2. **Kejar 20 poin Innovation + 15 poin Safety + 15 poin UX secara bersamaan:**
   - Pilih problem spesifik dengan **audiens jelas** (bukan demo abstrak "Alice bayar Bob").
   - Gunakan **EIP-3009 gasless `receiveWithAuthorization`** milik `tUSD8` — user/pembayar tidak butuh `tQDAY` sama sekali, UX langsung terasa Web2-grade!
   - Enforced **on-chain guardrails** yang bisa didemokan gagalnya (misal: cap per transaksi, cap harian, allowlist/Confirmation of Payee, expiry, replay protection, instant kill-switch/revoke). Menunjukkan **transaksi yang sengaja ditolak oleh guardrail** di demo video sangat kuat untuk kriteria #5 (Safety, 15 poin) & #6 (Demo, 10 poin).
3. **Maksimalkan 20 poin "Free Money" (Dokumentasi 10 + Demo 10):**
   - Tulis bagian **"For the Judges (2-minute verification)"** di bagian atas `README.md` berisi link live app, alamat kontrak **terverifikasi** di `explorer-test.qday.info`, dan 3–5 link transaksi nyata (happy path + rejected edge case).
   - Sertakan **unit test + live Aevum fork test** (`forge test`) dan output `check-shanghai.mjs` di CI/README.
   - Siapkan skrip presentasi live 3–5 menit untuk jaga-jaga lolos Top 5 Demo Day (15 Des, 13:00 WIB).

---

## 8. Rencana Eksekusi Cepat (4 Hari Menuju 11 Des, 15:00 WIB)

- **Hari 1 (7 Des) — Setup, Ide & Arsitektur:**
  Daftar di DoraHacks, join Discord & klaim `/faucet` (1 `tQDAY` + 5 `tUSD8`), clone `qday-io/aevum-starter-kit`, pastikan `make test-fork` jalan, kunci 1 use-case tajam & arsitektur kontrak.
- **Hari 2 (8 Des) — Smart Contract & Pengujian:**
  Tulis kontrak inti (Solidity `0.8.24`, `evm_version = "shanghai"`), tulis Foundry unit tests + edge-case tests (cap, revoke, replay, wrong amount) + Aevum fork test terhadap `tUSD8` asli. Deploy ke Aevum (`44005`) dan **verifikasi kontrak** via `forge verify-contract`.
- **Hari 3 (9 Des) — Frontend / Relayer / Agent Flow & Deployment:**
  Bangun UI bersih (Next.js + viem/wagmi dari starter kit), integrasikan EIP-3009 gasless atau flow utama, deploy live (Vercel/Docker), dan jalankan transaksi uji nyata di Aevum (happy path + attack/rejection cases) untuk mengumpulkan tx hash.
- **Hari 4 (10 Des – 11 Des pagi) — Polish, Docs, Video & Submit Awal:**
  Lengkapi `README.md` (arsitektur, tabel kontrak, tx hash, lisensi MIT, `NOTICE.md`), rekam demo video 3 menit yang crisp, test fresh setup dari nol, dan **submit minimal 6 jam sebelum deadline** (Jumat pagi WIB) untuk menghindari gangguan RPC/DoraHacks di menit akhir.

---

## 9. Daftar Link Resmi Terverifikasi

- **Halaman Hackathon DoraHacks:** https://dorahacks.io/hackathon/qday/detail
- **Halaman Resmi Challenge (QDay):** https://qday.io/builder-challenge
- **Official Starter Kit (GitHub):** https://github.com/qday-io/aevum-starter-kit
- **QDay Developer Portal:** https://qday.io/build
- **QDay Wiki / Docs:** https://wiki.qday.info/guide/intro (source: https://github.com/qday-io/qday-wiki)
- **Official Links & Addresses:** https://qday.io/official-links
- **Aevum Testnet Explorer:** https://explorer-test.qday.info
- **Aevum Web Faucet:** https://faucet.qday.info/en
- **QDay Discord (Faucet `/faucet` & Support HKT 10:00–18:00 Sen–Jum):** https://discord.gg/bYPhjmrSfK
