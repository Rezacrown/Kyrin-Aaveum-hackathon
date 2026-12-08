# QDay Network (Aevum / PQA Labs / Abelian) — Deep-Dive Ekosistem, Arsitektur & Strategi

*Tanggal riset: 7 Desember 2026 (sumber primer: `qday-io/qday-wiki`, `qday-io/aevum-starter-kit`, `qday.io`, `pqalabs.xyz`, `pqabelian.io`, live Blockscout Explorer API `explorer-test.qday.info` / `explorer.qday.io` / `explorer.qday.info`, dan GitHub API).*

---

## Ringkasan Eksekutif (Key Takeaways)

1. **QDay adalah L2 EVM-compatible berbasis Polygon CDK yang menambatkan state root ke Abelian (L1 PoW tahan-kuantum)**, dikembangkan oleh **PQA Labs Limited** (Hong Kong). Saat ini berjalan di masa transisi dari **QDay Origin** (Chain `44001`/`44003`) ke arsitektur baru **QDay Aevum** (Testnet `44005`, Mainnet `44002` ditargetkan **Q1 / Februari 2027**).
2. **Realita traksi saat ini masih sangat dini (greenfield):** Mainnet QDay Origin (`44001`) memiliki trafik organik yang sangat kecil (`$27.2K` total supply `USD8`, hanya **33 holder** `USD8`; hampir 100% dari ~1.444 tx/hari adalah transaksi *keepalive* sistem otomatis 1x/menit ke `0x0000...0000`). Aktivitas developer nyata justru saat ini sedang terjadi di **Aevum Testnet (`44005`)** yang didorong oleh hackathon ini (**1.949 kontrak**, **357 terverifikasi**, **1.443 holder `tUSD8`**, **42.896 transfer `tUSD8`**).
3. **Ada gap besar antara marketing website/wiki vs realita teknis di Aevum Testnet:** Website mengklaim ERC-4337 paymaster, x402 facilitator, dan ERC-8004 "live on Aevum Testnet", tetapi commit resmi `PQA-Morris` di `aevum-starter-kit` (18–19 Nov 2026) menegaskan bahwa untuk builder eksternal di challenge ini **tidak ada bundler/paymaster yang didukung resmi** dan **registry ERC-8004 QDay masih internal testing**.
4. **Tujuan sejati Aevum Builder Challenge #1 bukan soal hadiah $1,500:** Hadiah kecil ini berfungsi sebagai **stress-test pra-mainnet** (`cdk-erigon`, faucet, `tUSD8` EIP-3009), **penyaring developer** untuk *Mainnet Builder Program* (grant, akses awal `@qday-io/sdk`, insentif berbasis kontribusi pasca-penghentian staking), dan **seeder aplikasi Day-1** menjelang mainnet Q1 2027.

---

## 1. Fakta Terverifikasi (Sumber Primer)

### 1.1 Sejarah & Arsitektur Teknis: QDay Origin vs. QDay Aevum

- **QDay Origin (Phase 1)** ([QDay, Then and Now, 9 Okt 2026](https://qday.io/news/qday-then-and-now), [QDay Roadmap](https://github.com/qday-io/qday-wiki/blob/main/guide/handbook/roadmap/qday-roadmap/index.md)):
  - Dimulai Q2 2024; Testnet v1 Q4 2024, Testnet v2 Q2 2025, **Mainnet rilis Okt 2025** di PQBD 2025 (Phuket).
  - Chain ID: `44001` (Mainnet), `44003` (Testnet). Menggunakan fork Polygon zkEVM (`qday-zkevm-node`), DA node fork Ethermint (`qday-da-node`), `cometbft`, dan `qday-abel-bridge-committer` ke Abelian L1. Origin masih tetap berjalan hingga jendela migrasi pasca-mainnet baru.
- **QDay Aevum (Phase 1.5 — Arsitektur Baru)** ([Overall Architecture](https://github.com/qday-io/qday-wiki/blob/main/knowledge/technical/02-system-architecture/01-overall-architecture/index.md), [`qday-abelian-plus-node`](https://github.com/qday-io/qday-abelian-plus-node/blob/main/Technical%20Solution.md), [Whitepaper §4.1–4.2](https://github.com/qday-io/qday-wiki/blob/main/guide/handbook/qday-whitepaper/index.md)):
  - Public testnet (`44005`) rilis **Agu–Sep 2026**; Mainnet (`44002`) dijadwalkan **Q1 2027** (Februari 2027 menurut DoraHacks).
  - **Execution L2:** Modular **Polygon CDK** (`qday-cdk`, `qday-cdk-erigon` berbasis **Shanghai EVM**, plus `qday-agglayer-contracts` untuk interoperabilitas AggLayer). Target mainnet: konfirmasi sub-detik, 4.000+ TPS, biaya sub-sen.
  - **Abelian Plus Node (menggantikan Ethermint/CometBFT):** Karena Abelian L1 (UTXO PoW) tidak punya smart contract, kontrak rollup berjalan di **Abelian Plus Node** yang menggabungkan **Reth** (EL) + **Lighthouse** (CL) + **Committer** + **Abelian Node**.
  - **Model Verifikasi Batch & Settlement:** Aevum memverifikasi batch melalui **konsensus validator independen M-of-N** (mengecek konsistensi data batch & mengeksekusi ulang transisi state). Bukti ZK validity (`PQZK Bridge`) masih di roadmap. State root final dikomit ke **Abelian L1** (PoW berbasis lattice `pqringctx`, mainnet sejak Apr 2022). Whitepaper §4.2 secara eksplisit menjelaskan bahwa Abelian L1 mencatat komitmen state dan menyediakan **quantum-resistant emergency halt**, namun **tidak mengeksekusi ulang transaksi L2 atau menegakkan threshold M-of-N secara langsung**.
- **Roadmap Post-Quantum (Phase 1 → 1.5 → 2)** ([PQC Roadmap](https://github.com/qday-io/qday-wiki/blob/main/guide/handbook/roadmap/pqc-roadmap/index.md), [Post-Quantum Architecture](https://github.com/qday-io/qday-wiki/blob/main/knowledge/technical/02-system-architecture/07-post-quantum-architecture/index.md)):
  - **Phase 1 ("The Vault", Q4 2025):** Anchoring state root ke Abelian L1; akun masih ECDSA klasik.
  - **Phase 1.5 ("The Rail", Aevum Testnet Q3 2026 → Mainnet Q1 2027):** Polygon CDK, `USD8`, ERC-4337 smart account & stablecoin paymaster, HTTP `x402`, ERC-8004 agent identity.
  - **Phase 2 ("The Shield", Testnet Q2 2027 → Mainnet Q4 2027 → migrasi penuh 2028+):** Native **ML-DSA-65 (NIST FIPS 204)** di level EVM/precompile `cdk-erigon`, metode kontrak dual `pq_*`, dan derivasi satu mnemonic BIP-39 untuk ECDSA + ML-DSA-65. Pada 5 Des 2026, repo [`qday-pqc-sdk`](https://github.com/qday-io/qday-pqc-sdk) (Go CGO + `liboqs` v0.16.0) baru mem-merge fitur keygen mnemonic FIPS 204 in-process.

### 1.2 Stablecoin `USD8`/`tUSD8`, Tokenomics `$QDAY`, & Penghentian Staking Okt 2026

- **`USD8` / `tUSD8`** ([FAQ §1.10 & §3.8](https://github.com/qday-io/qday-wiki/blob/main/guide/faq/index.md), [InvestHK Apr 2025](https://www.investhk.gov.hk/en/our-clients/pqa-labs/)):
  - Awalnya bernama `PQUSD`, kini menjadi `USD8` — stablecoin native 6 desimal, peg 1:1 USD, direncanakan 100% reserve-backed. PQA Labs juga memasarkan layanan institusional Stablecoin-as-a-Service ([SCaaS](https://www.pqalabs.xyz/stablecoin-service)).
  - Testnet `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`): ERC-20 6 desimal bergaya USDC (`FiatTokenV2`) dengan dukungan penuh **EIP-2612 `permit`** dan **EIP-3009 `transferWithAuthorization` / `receiveWithAuthorization`** (`name: "tUSD8"`, `version: "2"`).
- **Tokenomics `$QDAY`** ([Whitepaper §3.1–3.2](https://github.com/qday-io/qday-wiki/blob/main/guide/handbook/qday-whitepaper/index.md), [Migration Overview](https://github.com/qday-io/qday-wiki/blob/main/knowledge/migration/overview.mdx)):
  - Total supply: **`22,517,998,100 QDAY`** (menyamai supply maksimum ABEL): **35%** Staking Rewards, **20%** Investors & Backers (cliff 12 bln + linear 3 thn), **20%** Protocol Treasury (4 thn), **15%** Team (3 thn), **10%** Community & Ecosystem (unlocked TGE).
  - Mekanisme *value capture* saat gas dibayar pakai `USD8`: (1) **Paymaster Fee Sink** (sebagian surcharge USD8 dipakai untuk buyback `$QDAY`), (2) jaminan staking Sequencer/Prover, (3) tier diskon biaya enterprise + governance DAO.
  - Pemegang QDAY lama (dilabeli **QDAY Points / `$QDAYp`**) akan dimigrasi **1:1 ke `$QDAY` baru** melalui *migration vault* selama jendela **6–12 bulan** setelah mainnet Q1 2027.
- **Penghentian Program Staking (15 Okt 2026)** ([QDAY Staking Program Update, 9 Okt 2026](https://qday.io/news/qday-staking-program-update)):
  - Reward QDAY Staking & WABEL Staking di Origin berhenti pada **15 Okt 2026**; periode unstake/klaim dibuka sampai **31 Des 2026**.
  - Alasan resmi: reward pasif adalah sumber terbesar dilusi supply; menjelang mainnet Q1 2027, QDay menghentikan yield pasif agar insentif masa depan diarahkan pada kontribusi nyata (membangun dApp, pembayaran, dan agen AI).

### 1.3 Tim, Organisasi & Backing

- **Entitas:** **PQA Labs Limited** (Hong Kong, berdiri Jan 2024; [qday.io/about](https://qday.io/about)) mengembangkan QDay; **Abelian Foundation Ltd** ([pqabelian.io](https://pqabelian.io)) mengembangkan L1 Abelian.
- **Pimpinan Inti** ([PQA Labs Team](https://www.pqalabs.xyz/team/)):
  - **Danny Lung (Co-Founder & CEO):** 20+ tahun banking/PE/VC (Amex, Citibank), eks-kontributor Bluetooth di Ericsson Canada.
  - **Dr. Duncan Wong (Co-Founder & Chief Scientist; Founding Member Abelian Foundation):** 25+ tahun kriptografi & DLT, mantan pimpinan FinTech/Cybersecurity/Blockchain/AI di **HK ASTRI**.
  - **Pascal Lejolif (CTO):** 25+ tahun telekomunikasi & blockchain (Alcatel, Nokia, HSM custody, PQ networks).
  - **Sheldon Sung (Head of Finance):** HK CPA, eks-PwC & Legacy Trust.
  - **Belinda Chan (Director of Admin):** eks-Morgan Stanley, Goldman Sachs, HSBC, Standard Chartered, Citibank.
  - **Otto Hui (Head of BD):** eks-Web3 Harbour HK.
- **Inkubasi & Pendanaan:**
  - PQA Labs masuk **HKSTP Ideation Program** (Agu 2024), status **Malaysia Digital / MDEC** (Feb 2025), **Hong Kong Cyberport Incubation Program** (Okt 2026), dan klien InvestHK.
  - **Abelian Foundation** bermitra dengan **Draper Dragon** sebagai strategic partner & leading investor (Agu 2022, nilai tidak diungkap).
  - **Pendanaan eksternal PQA Labs / QDay:** Tidak ada ronde pendanaan publik yang diungkap (Tracxn Okt 2026 mencatat belum ada ronde terpublikasi; halaman `team/index.md` di wiki masih bertuliskan `"Investors: Coming soon."`).

### 1.4 Pertumbuhan Ekosistem & Metrik On-Chain Live (Diukur 7 Des 2026 UTC)

| Jaringan / Metrik | Nilai Terukur (7 Des 2026) | Catatan Fakta |
| :--- | :--- | :--- |
| **Aevum Testnet (`44005`)** | `5.07M` blok (`1.01s`/blok), `196,767` total tx (`1,603` hari ini), `14,335` alamat, **`1,949` kontrak (`357` verified)** | **`tUSD8`: `1,443` holders, `42,896` transfer**, supply `3.22M` tUSD8. Banyak kontrak hackathon aktif (`PayWarden`, `AgentIdentity`, `Warrant Agent`, `ERC-8004`). |
| **QDay Origin Mainnet (`44001`)** | `514,186` blok (`60s`/blok), `514,185` tx, `1,037` alamat, `185` kontrak (`35` verified, `0` baru/24j) | **50/50 tx terbaru** (~1.444 tx/hari) adalah transaksi keepalive otomatis `1e9 wei` ke `0x0000...0000`. **`USD8` hanya 33 holder (`$27,222` supply)**; `WABEL` 54 holder; `WQDAY` 31 holder; Q-Swap LP 12 holder. |
| **QDay Origin Testnet (`44003`)** | `365,615` blok (`120s`/blok), `0` tx hari ini, `2,741` alamat | Hampir tidak aktif lagi karena migrasi ke Aevum. |
| **Abelian L1 (`$ABEL`)** | Blok `#581,352+`, `71.2%` ABEL shielded | `$ABEL` di MEXC/SuperEx ~$0.08–$0.13, mcap `~$11.7M`, vol 24j `~$30K–$37K`. |
| **GitHub `qday-io` (33 repo)** | Commit aktif sampai Des 2026 (`qday-pqc-sdk`, `qday-cdk`, `aevum-starter-kit`, `qday-bundler`) | Adopsi eksternal GitHub masih sangat awal: 31/33 repo punya `0` star; `aevum-starter-kit` punya `1` star & `7` fork. |

**Status Komponen Ekosistem Lainnya:**
- **Trellis Wallet** (wallet mobile kontrol agen AI): masih **"Coming soon"** di Aevum.
- **Abelian Mobile Wallet:** hanya mendukung **Origin Mainnet** (belum Aevum).
- **Q-Swap (Uniswap v3 fork):** hanya live di **Origin Mainnet** (belum di Aevum). `QLEAP` (lending) & `Q-Finance` masih rencana.
- **Abelian Bridge v3:** live di Origin & Aevum testnet (`ABEL ⇄ WABEL`), dioperasikan federasi institusi bersertifikat TSP (belum trustless ZK bridge).
- **Partner di situs PQA Labs:** `HKNEX`, `HKVAX`, `Abelian`, `Octiv Capital`, `Kira Pay`, `AI Pay With Crypto (APC)`, `Asseto Finance`, `CipherBC`, plus vendor/auditor logo (`CertiK`, `Hashlock`, `Beosin`, `Sumsub`, `KPMG`).
- **Developer Program** ([wiki](https://github.com/qday-io/qday-wiki/blob/main/knowledge/technical/03-ecosystem/10-developer-program/index.md)): pengajuan via `support@qday.io`; menawarkan akses awal testnet/API, dukungan teknis, grant di 4 pilar QDay, dan co-marketing. `@qday-io/sdk` & `@qday-io/cli` belum ada di npm (target Q1 2027).

---

## 2. Perspektif, Posisi Pasar & Analisis Strategis

- **Narasi Resmi QDay** ([Why QDay?, 9 Okt 2026](https://qday.io/news/why-qday)): PQA Labs memosisikan QDay di titik temu dua tren 2026 — ledakan *agentic traffic* & standar `x402` (Linux Foundation x402 Foundation, 40+ anggota) dan percepatan urgensi kuantum (paper Google Quantum AI Mar 2026 + imbauan transisi PQC NSA/CISA 2 Des 2026). Tesis inti mereka: *"Chain untuk AI agent umumnya belum tahan-kuantum; chain tahan-kuantum umumnya belum siap untuk AI agent."*
- **Pengakuan Eksternal pada Abelian/QDay:** Google Quantum AI (Mar 2026) menyebut Abelian bersama QRL sebagai proyek perintis transisi PQC; LayerQu (Agu 2026) menempatkan Abelian di peringkat #1/80 untuk kesiapan PQ karena signature lattice sudah live sejak 2022.
- **Posisi QDay vs. Kompetitor Blockchain:**
  - **vs. Post-Quantum L1 (`QRL`, `QANplatform`):** `QRL` punya PQC matang sejak 2018 (~$100–$130M mcap) tapi belum punya mainnet EVM (`Project Zond` masih di testnet). `QANplatform` masih di TestNet v4 dengan traksi tipis. Keunggulan QDay: fondasi Abelian sudah live + tooling EVM standar (`cdk-erigon`, Foundry, viem) + fokus stablecoin/x402. Kelemahan QDay: PQC native di level akun baru hadir Q4 2027.
  - **vs. Chain Pembayaran AI Agent / x402 (`Base`, `Solana`):** Base & Solana sudah jauh unggul di likuiditas USDC dan trafik x402 nyata (>100M tx / $28M volume via Coinbase facilitator per Nov 2026). Keunggulan QDay ada pada diferensiasi PQC jangka panjang, positioning institusional/SCaaS Hong Kong, dan peluang *early-mover ecosystem* (sangat mudah menonjol bagi builder awal karena belum sesak).
- **Tujuan Strategis Aevum Builder Challenge #1 (Analisis):**
  Dengan hadiah tunai relatif kecil ($1,500 USDT) dan 746 pendaftar DoraHacks, hackathon ini dirancang sebagai: (1) **uji beban pra-mainnet** untuk RPC `cdk-erigon`, faucet, dan `tUSD8` EIP-3009; (2) **penyemai aplikasi pembayaran referensi Day-1** sebelum Mainnet `44002` meluncur Februari/Q1 2027 (mengingat Origin mainnet nyaris belum punya adopsi dApp/USD8); dan (3) **corong seleksi untuk Mainnet Builder Program** (grant, co-marketing, akses SDK awal, dan insentif pasca-staking).

---

## 3. Konteks, Kontradiksi & Kesenjangan Data (Gaps)

1. **Gap Marketing vs. Realita Aevum Testnet (Terbukti di Commit Repo):** Situs & wiki mengklaim ERC-4337 paymaster, x402 facilitator, dan ERC-8004 sudah live di Aevum, tetapi commit `PQA-Morris` di `aevum-starter-kit` (18–19 Nov 2026) mengonfirmasi bahwa **tidak ada bundler/paymaster yang didukung resmi** dan **ERC-8004 QDay masih internal testing** — builder diminta memakai EIP-3009 relayer atau kontrak registry/policy sendiri.
2. **Inkonsistensi Penomoran Fase:** `pqalabs.xyz/about/` menyebut Aevum & mainnet Q1 2027 sebagai "Phase 2", padahal `qday.io`, FAQ, dan Whitepaper menyebutnya **Phase 1.5** dan menempatkan Phase 2 (native ML-DSA-65) di Q2–Q4 2027.
3. **Framing ZK-Rollup vs. M-of-N Validator:** Beberapa materi lama menyebut QDay sebagai ZK-rollup, sedangkan spesifikasi teknis Aevum saat ini memakai **verifikasi validator M-of-N** (ZK prover ditunda ke roadmap).
4. **Data yang Belum Terbuka / Belum Terverifikasi:**
   - **Audit keamanan & bug bounty:** Belum ada laporan audit publik maupun program bug bounty aktif (`audit-reports/index.md` & `bug-bounty/index.md` masih stub).
   - **Attestation cadangan `USD8` & lisensi stablecoin HK:** Belum ada laporan cadangan/kustodian publik.
   - **Investor & likuiditas `$QDAY`:** Belum ada pengungkapan investor/pendanaan PQA Labs dan belum ada listing CEX utama untuk `$QDAY`.
   - **Kedalaman integrasi partner:** Logo partner di `pqalabs.xyz` belum disertai pengumuman integrasi teknis live di Aevum; `partners/index.md` di wiki masih kosong.
