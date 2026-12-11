<div align="center">
  <img src="web/public/brand/kyrin-mascot.png" alt="Kyrin goose mascot holding a virtual card" width="160" />

  <h1>Kyrin</h1>

  <p>
    <strong>Virtual cards for people and AI agents on QDay Aevum.</strong><br />
    Pool digital dollars once in a non-custodial Treasury, set hard spending limits, pay verified merchant handles, and skip gas tokens.
  </p>

  <p>
    <a href="https://kyrin.rezacrown.fun">Live App</a> ·
    <a href="https://explorer-test.qday.info/address/0x4ee7A7f447cB429C3E183A642Db35B04538a5f62#code">CardVault Contract</a> ·
    <a href="https://explorer-test.qday.info/address/0xbE7dBebbF265F79eBFaEFDA4892b50CacF4e7B19#code">MerchantRegistry Contract</a> ·
    <a href="docs/diagrams/README.md">Architecture Diagrams</a>
  </p>
</div>

---

## What Kyrin Solves

Managing stablecoin payments today creates three practical problems for teams, businesses, and AI agent operators:

1. **Giving a wallet key to a teammate or AI agent puts the entire balance at risk.** Normal wallets are all-or-nothing. One bug, prompt injection, or compromised script can drain every token inside.
2. **Gas tokens break normal onboarding.** Standard blockchain payments force users to acquire `tQDAY` before spending `tUSD8`, and force them through separate `approve` and `transfer` prompts.
3. **Paying raw `0x...` addresses invites costly mistakes.** Copy-pasting hex addresses has no built-in payee check, and standard block explorers bury why a payment succeeded or failed under raw transaction hashes.

**Kyrin fixes all three on QDay Aevum Testnet (Chain `44005`):**

- **One Shared Treasury, Scoped Virtual Cards:** You deposit `tUSD8` once into `CardVault` under your own wallet address. You then issue `Human Cards` (for founders or teammates) and `Agent Cards` (for AI workflows) that draw from that shared pool only when every on-chain rule passes (`max per payment`, `daily cap`, `lifetime cap`, `expiry`, and `approved merchant handles`).
- **One Merchant Payment Request for Humans and AI:** A business registers a readable name such as `@rezacrown` in `MerchantRegistry` (Confirmation of Payee) and creates one `Charge`. Humans pay it via Hosted Checkout (`/pay/[chargeId]`), and AI agents pay the same rail over `HTTP 402` (`x402`).
- **Zero Gas Tokens for Payers and Merchants:** Users sign in with Privy and approve actions via gasless EIP-3009 and EIP-712 signatures (`0 tQDAY`). A transparent `0.50%` (`50 bps`) `Platform Fee` is added at settlement to cover relayer gas while delivering 100% of the merchant's listed price.

---

## How Kyrin Works

| Step | What Happens | Mascot View |
| :--- | :--- | :---: |
| **1. Pool Funds Once** | Sign in with Privy (email or wallet) and deposit `tUSD8` into your non-custodial `Treasury` inside `CardVault` using a gasless EIP-3009 authorization. Funds stay mapped strictly to your address, and you can call `withdrawTreasury` directly on-chain any time. | <img src="web/public/brand/illustrations/treasury.png" alt="Kyrin mascot next to shared Treasury vault" width="135" /> |
| **2. Issue Cards With Guardrails** | Create `Human Cards` or `Agent Cards` with per-transaction, daily, and total caps plus optional verified merchant allowlists. For `Agent Cards`, a dedicated `KYRIN_AGENT_KEY` is generated in your browser and shown once. It holds `0 tUSD8` and `0 tQDAY`, and you can freeze or permanently revoke any card in one click. | <img src="web/public/brand/illustrations/guardrails.png" alt="Kyrin mascot with on-chain card guardrails and lock" width="135" /> |
| **3. Pay via Hosted Checkout** | Merchants claim a verified `@handle` and issue a `Charge` via dashboard or `POST /api/v1/charges`. Human buyers check the verified payee name and transparent fee breakdown at `/pay/[chargeId]` and settle in one gasless signature. | <img src="web/public/brand/illustrations/checkout.png" alt="Kyrin mascot beside merchant checkout terminal" width="135" /> |
| **4. Pay via AI Agent (HTTP 402)** | Autonomous AI agents or browser sessions settle the same merchant `Charge` rail over `HTTP 402` (`x402`) using either an Agent Card's `KYRIN_AGENT_KEY` (RAM-only / CLI) or your bound Privy wallet. `CardVault` enforces the card's spending rules on-chain and triggers an HMAC-signed webhook to the merchant. | <img src="web/public/brand/illustrations/agent.png" alt="Kyrin mascot inserting virtual card into AI node" width="135" /> |
| **5. Track Every Flow** | Every deposit (`IN`), settlement (`OUT`), and blocked guardrail attempt (`BLOCKED`) appears in the `Money Flow Tracker` with human-readable reasons. When a payment breaks a rule, pre-flight simulation blocks it before spending gas and logs the exact cause. | <img src="web/public/brand/illustrations/ledger.png" alt="Kyrin mascot inspecting Money Flow ledger" width="135" /> |

---

## For Hackathon Judges (Aevum Builder Challenge #1)

Kyrin is live on **QDay Aevum Testnet (Chain ID `44005`)** with Blockscout-verified smart contracts, real `tUSD8` settlement, and a self-hosted PostgreSQL 16 gateway running at [https://kyrin.rezacrown.fun](https://kyrin.rezacrown.fun).

### Hackathon Track Alignment

- **Confirmation of Payee (CoP):** `MerchantRegistry.sol` maps normalized lowercase `@handles` to `payoutAddress`, `quoteSigner`, and `preferredToken`. `CardVault.settleCharge` verifies payee identity on-chain before tokens transfer.
- **Native AI Assistants (`HTTP 402` / `x402`):** `Agent Cards` pair a zero-balance `KYRIN_AGENT_KEY` with on-chain spend caps, merchant allowlists, instant kill-switches, and `settledCharges` replay protection across `PAYMENT-REQUIRED`, `PAYMENT-SIGNATURE`, and `PAYMENT-RESPONSE` headers.
- **Invoice Payments & Decentralized Payments:** One `POST /api/v1/charges` call creates a signed EIP-712 `ChargeQuote` with both a Hosted Checkout link (`/pay/[chargeId]`) and an `x402` machine quote, backed by HMAC-SHA256 merchant webhooks (`charge.settled`).

### Live Verified Contracts on QDay Aevum (`44005`)

Deployment manifest: [`contracts/deployments/aevum.json`](contracts/deployments/aevum.json) (Deploy Block: `5374079`, Fee: `50 bps` / `0.50%`, Max Fee Cap: `500 bps` / `5.00%`)

| Contract | Address | Role | Blockscout |
| :--- | :--- | :--- | :--- |
| `CardVault` | `0x4ee7A7f447cB429C3E183A642Db35B04538a5f62` | Shared non-custodial `Treasury`, card guardrails, triple-mode deposits, and `settleCharge` | [Verified Source](https://explorer-test.qday.info/address/0x4ee7A7f447cB429C3E183A642Db35B04538a5f62#code) |
| `MerchantRegistry` | `0xbE7dBebbF265F79eBFaEFDA4892b50CacF4e7B19` | Case-insensitive `@handle` Confirmation of Payee registry and gasless updates | [Verified Source](https://explorer-test.qday.info/address/0xbE7dBebbF265F79eBFaEFDA4892b50CacF4e7B19#code) |
| `ECDSAVerifier` | `0xccE3f74cD7bF49EDAecb73265A634DefeBD5f612` | `ISignatureVerifier` implementation (swappable to QDay Phase 2 `ML-DSA-65` later) | [Verified Source](https://explorer-test.qday.info/address/0xccE3f74cD7bF49EDAecb73265A634DefeBD5f612#code) |
| `tUSD8` (Official) | `0x456569838f1d43009A91ebA4263147Afd7233483` | 6-decimal Aevum test stablecoin (`EIP-3009` + `EIP-2612`, EIP-712 `tUSD8` v2) | [Explorer](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) |
| `ISettlementRouter` | `0x0000000000000000000000000000000000000000` | Optional swap/bridge adapter seam (`0x0` in v1; same-token transfers run directly) | N/A |

### Verified Live On-Chain Proof Transactions (`44005`)

Every flow below executed live on QDay Aevum Testnet (`44005`) via the Kyrin relayer (`0x2d05c3f17c4436B7A0dc91FE318ce3Cb7b44A988`):

| Flow | Contract Call | Block | Explorer Proof |
| :--- | :--- | :--- | :--- |
| Gasless Treasury Deposit (EIP-3009) | `depositWithAuthorization` | `5377907` | [`0x464518...0197`](https://explorer-test.qday.info/tx/0x464518df5548e08b44a58bc30be8cdc7a8796028b4c82735fe910545f0290197) |
| Gasless Treasury Withdrawal | `withdrawTreasuryWithSig` | `5378210` | [`0xad6022...81bae`](https://explorer-test.qday.info/tx/0xad60222e7bd7cd944be268d36a3c241b0af3cad6e104c12b33ff475b95a81bae) |
| Issue Virtual Card | `issueCardWithSig` | `5378804` | [`0x7271d5...dcaf`](https://explorer-test.qday.info/tx/0x7271d564528b89eaff48889717469ce7294909c65aa06ee4edb9284d4c92dcaf) |
| Unfreeze Virtual Card | `setCardFrozenWithSig` (`frozen: false`) | `5379501` | [`0x932314...b15e`](https://explorer-test.qday.info/tx/0x932314ccb7aabc576f696f6243131e616bf1e93021e48927934985d30603b15e) |
| Freeze Virtual Card | `setCardFrozenWithSig` (`frozen: true`) | `5380335` | [`0x85b169...7b73`](https://explorer-test.qday.info/tx/0x85b169b464f11fb55a7f6521683df37412f3e78c38a73c6a0b77ae4172557b73) |
| Permanent Card Revoke | `revokeCardWithSig` | `5379542` | [`0xd36f2e...0c4a`](https://explorer-test.qday.info/tx/0xd36f2eed6eea5e51919acffd6331eb7d8fa852949d144f2db3aa6802c70e0c4a) |
| Register Merchant (`@rezacrown`) | `registerMerchantWithSig` | `5380356` | [`0x16355c...db0e`](https://explorer-test.qday.info/tx/0x16355cd0c37cef8df2d1b0edb0322411b91ab305aa27149dc52bd6a0509ddb0e) |
| Hosted Checkout Settlement | `settleCharge` | `5380636` | [`0x00c5d7...c3cff`](https://explorer-test.qday.info/tx/0x00c5d777ee9a94aa4e32ee63b9a6af0fd3bce692586be379a97406bf179c3cff) |

---

## Architecture & Visual Diagrams

Interactive full-page HTML/SVG originals live under [`docs/diagrams/`](docs/diagrams/README.md). Each diagram below pairs the plain-English intuition for judges with how the production stack enforces it on QDay Aevum.

### 1. System Topology (Three Trust Boundaries)

<p align="center">
  <img src="docs/diagrams/images/system-architecture.png" alt="Kyrin End-to-End System Topology across Clients, Self-Hosted Docker Gateway, and QDay Aevum EVM Chain" width="100%" />
</p>

**What this shows in plain terms:** Everything stays cleanly split into three zones so no single bug or compromised session can drain your money:

1. **Clients & Signers (Left):** People log into the web app with Privy, AI agents sign payment intents with a scoped `KYRIN_AGENT_KEY` (holding `0` tokens), and merchants create invoices with an API key. Users never hold `tQDAY` gas tokens.
2. **Self-Hosted Gateway & Relayer (Center):** Your Next.js API verifies Privy logins, validates inputs, runs a free dry-run check (`eth_call`), and forwards valid transactions through the Gasless Relayer using non-blocking PostgreSQL `relay_txs` tracking while the Chain Indexer keeps PostgreSQL 16 synced with QDay Aevum.
3. **QDay Aevum Blockchain (Right):** `CardVault.sol` holds every user's pooled `tUSD8` Treasury and checks card rules on-chain, `MerchantRegistry.sol` verifies `@handle` identities (Confirmation of Payee), and pluggable adapters (`ISignatureVerifier`, `ISettlementRouter`) leave a clean upgrade path to QDay's post-quantum `ML-DSA-65` and multi-token settlement.

---

### 2. Gasless Setup & Unified Settlement Flow

<p align="center">
  <img src="docs/diagrams/images/end-to-end-flows.png" alt="Gasless Deposit, Card Setup, and Unified Checkout plus HTTP 402 Settlement Sequence" width="100%" />
</p>

**What this shows step-by-step:**

- **Steps 1–2 (Setup once, 0 gas):** You sign an off-chain EIP-3009 authorization to deposit `tUSD8` into your `CardVault` Treasury, then sign `IssueCardMeta` to create Human or Agent cards with spending limits. On Aevum `44005`, every relayer endpoint broadcasts immediately, tracks `txHash` in PostgreSQL (`relay_txs`), and polls `/api/relay/status` with live Blockscout links instead of timing out waiting for slow blocks.
- **Steps 3–4 (One invoice rail):** When a buyer opens `/pay/[chargeId]` or an AI agent requests an `HTTP 402` endpoint, the merchant's signed `ChargeQuote` locks in the verified recipient and additive `0.50%` platform fee. The card signer signs a matching `CardSpendIntent` bound by `maxFee`.
- **Steps 5–6a vs. 6b (Dry-run protection):** Before touching chain gas, the Gateway simulates `settleCharge()` via `eth_call`. If all caps and merchant allowlist rules pass, it broadcasts the settlement transaction, delivers `100%` of the invoice subtotal to the merchant, and fires an HMAC-SHA256 webhook. If the call violates any guardrail (for example over `maxPerTx`, card frozen, or unverified merchant), `eth_call` blocks it immediately at `0` gas and logs the exact `BLOCKED` reason to `Money Flow Tracker` while leaving the invoice `OPEN`.

---

### 3. VirtualCard & Charge Lifecycles

<p align="center">
  <img src="docs/diagrams/images/lifecycle-states.png" alt="VirtualCard and Charge Lifecycle State Machines" width="100%" />
</p>

**Why this matters for safety:**

- **Card Kill-Switch Precedence (`REVOKED > FROZEN > EXPIRED > ACTIVE`):** A frozen card rejects payments cleanly with `CardFrozen` and can be unfrozen any time, while revoking permanently disables the card signer on-chain. Most importantly, **freezing or revoking a card never locks your funds**—the shared `Treasury` inside `CardVault` remains 100% withdrawable by the owner wallet at all times.
- **Charge Replay & Retry Safety:** A merchant `Charge` starts `OPEN` (off-chain quote costing `0` gas). Blocked payment attempts record diagnostics without spoiling the invoice so the customer can switch to a valid card. Once `CardVault.settleCharge` mines, `settledCharges[chargeId]` prevents duplicate payments on retries.

---

### 4. Off-Chain PostgreSQL Read-Model vs. On-Chain Source of Truth

<p align="center">
  <img src="docs/diagrams/images/state-schema.png" alt="PostgreSQL 16 Read-Model Schema vs. CardVault and MerchantRegistry On-Chain Storage" width="100%" />
</p>

**What lives where:**

- **On-Chain Source of Truth (Right):** Pooled `treasuryBalance[owner][token]`, `VirtualCard` limits, `spentToday` / `totalSpent` counters, `spendNonce`, merchant `@handleHash` records, and `settledCharges[chargeId]` live inside `CardVault.sol` and `MerchantRegistry.sol`. Even if the database is reset, balances and card enforcement rules remain intact on QDay Aevum.
- **PostgreSQL 16 Mirror & Ops Data (Left):** Indexed by `chain_id` and `token_address`, Postgres stores merchant profiles, SHA-256 `api_keys`, pending/confirmed `charges`, HMAC `webhook_deliveries`, `ledger_events` (including `0`-gas blocked attempts), `relay_txs` confirmation state, and `indexer_cursors` so reads reconcile directly against chain head and pending receipts without stale caches.

---

## Technical Architecture

### 1. Smart Contracts (`contracts/src/`)

Built with **Hardhat 2 + `viem`** targeting **Shanghai EVM** (`solc 0.8.24`, OpenZeppelin `5.3.0`, avoiding Cancun-only opcodes such as `MCOPY`, `TSTORE`, and `TLOAD`):

- **`CardVault.sol`:** Holds per-owner, token-keyed balances (`treasuryBalance[owner][token]`). Exposes three deposit modes (`deposit`, EIP-3009 `depositWithAuthorization`, EIP-2612 `depositWithPermit`), direct and gasless `*WithSig` card/treasury controls, `settleCharge`, and `settledCharges[chargeId]` replay protection. Enforces additive ceiling fee math (`quoteFee`), bounded by payer-signed `intent.maxFee` and immutable `MAX_FEE_BPS = 500`. Preserves the conservation invariant: `IERC20(token).balanceOf(address(cardVault)) >= sum(treasuryBalance[owner][token])`.
- **`MerchantRegistry.sol`:** Normalizes merchant handles (`^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$`), binds `handleHash` to `owner`, `payoutAddress`, `quoteSigner`, and `preferredToken`, and provides `verifyMerchant(...)` for Confirmation of Payee checks.
- **Mainnet & Post-Quantum Seams:** Signature verification delegates to `ISignatureVerifier` (`ECDSAVerifier.sol` today, swappable to QDay Phase 2 `ML-DSA-65` precompiles or ERC-1271 wallets). Cross-token routing delegates to `ISettlementRouter` (`address(0)` in v1 so same-token `tUSD8` transfers execute native `SafeERC20.safeTransfer`).

### 2. Gateway, Relayer & PostgreSQL 16 (`web/src/server/`, `packages/kyrin-core/`)

- **Auth Boundaries:** User endpoints verify Privy JWTs via `@privy-io/node` against linked Ethereum wallets (`web/src/server/auth.ts`). Merchant charge creation (`POST /api/v1/charges`) authenticates via SHA-256 hashed API keys (`kyrin_sk_...`) or an active Privy merchant session.
- **Managed Quote Sealing:** Each merchant's quote-signing key is encrypted at rest with AES-256-GCM using `KYRIN_MASTER_KEY` and bound via AAD (`chainId:ownerAddress:handleHash`).
- **Hardened Non-Blocking Aevum Relayer (`web/src/server/relayer.ts`, `relayReconciler.ts`):** Simulates every contract call via `eth_call` before broadcasting legacy type-0 transactions (`1.25x` gas buffer, `1.3x` minimum `1.3 gwei` gas price floor) through a serialized per-relayer queue using `pending` nonces. On QDay Aevum (`44005`), all `POST /api/relay/*` routes return `PENDING` immediately with a `txHash`, store pending metadata in PostgreSQL `relay_txs`, and reconcile atomically via `/api/relay/status` and `syncChainEvents` without HTTP timeout losses.
- **9-Table Multi-Chain Schema & Hybrid Indexer:** All tables (`supported_assets`, `merchants`, `api_keys`, `virtual_cards`, `charges`, `ledger_events`, `webhook_deliveries`, `indexer_cursors`, `relay_txs`) are keyed by `chain_id`. The Hybrid Indexer backfills large gaps via Blockscout Explorer API and tails recent blocks with `getLogsChunked` (`<= 1,000` blocks/call), ignoring zero-value ERC-20 transfer logs.

### 3. Application Routes & Gateway Endpoints

| Web Route | Function |
| :--- | :--- |
| `/` | Product landing page and live protocol overview |
| `/overview` | Treasury balance summary, active card counts, and Chart.js cashflow analytics (`7D`/`14D`/`30D`) |
| `/balance` | Gasless EIP-3009 `tUSD8` deposits and Treasury withdrawals |
| `/cards`, `/cards/[cardId]` | Virtual card gallery, 3-step `IssueCardModal`, utilization meters, Freeze/Revoke controls, allowlist |
| `/transactions` | Direction-tagged `Money Flow Tracker` (`IN`, `OUT`, `BLOCKED`) with decoded guardrail reasons |
| `/agents` | `Agent Card` fleet, live `HTTP 402` runner against registered merchants, guardrail checks, and session `KYRIN_AGENT_KEY` input |
| `/merchant`, `/merchant/*` | Verified `@handle` registration, revenue analytics, `Payment Links` (`/pay/[chargeId]`), API keys, webhooks |
| `/pay/[chargeId]` | Public Hosted Checkout with Confirmation of Payee, fee breakdown, and 1-click gasless settlement |

Core API routes under `web/src/app/api/`:
- `GET /api/config`, `GET /api/snapshot`, `GET /api/balance`, `GET /api/cards`, `GET /api/transactions`, `GET /api/overview/analytics`
- `POST /api/v1/charges`, `GET /api/v1/charges/:chargeId`
- `POST /api/relay/deposit`, `/api/relay/card`, `/api/relay/merchant`, `/api/relay/settle`, `GET /api/relay/status`
- `GET /api/demo-merchant/insight` (sample `x402` HTTP `402` endpoint; auto-bootstraps `@datafeed` on local chain `31337`)

---

## Repository Layout

```text
contracts/                 Hardhat 2 + viem Solidity contracts (solc 0.8.24, Shanghai EVM)
  src/CardVault.sol          Shared Treasury, VirtualCard policy engine, and settleCharge
  src/MerchantRegistry.sol   Confirmation of Payee @handle registry
  src/ECDSAVerifier.sol      ISignatureVerifier ECDSA adapter
  src/interfaces/            IEIP3009, IMerchantRegistry, ISettlementRouter, ISignatureVerifier
  deployments/aevum.json     Verified QDay Aevum (44005) deployment manifest
  test/                      Unit and stateful conservation invariant tests
packages/kyrin-core/       Shared @kyrin/core package
  src/db/                    Drizzle PostgreSQL 16 schema (9 tables) and AES-256-GCM key sealing
  src/signing.ts             EIP-712, EIP-3009, and EIP-2612 typed-data builders
  src/x402.ts                HTTP 402 header encode/decode and Zod schemas
  src/indexer.ts             Hybrid Blockscout + chunked RPC log indexer
packages/aevum/            Base chain config and chunked log helpers (@aevum-kit/aevum)
web/                       Next.js 16 App Router UI and Gateway API routes
examples/                  Runnable TypeScript scripts including agent-x402.ts
scripts/                   End-to-end verification scripts (e2e-local.ts, e2e-live-aevum.ts)
tools/check-shanghai.mjs   Bytecode gate blocking Cancun-only opcodes
docs/                      Feature specs, glossary, ADRs, research, and HTML SVG diagrams
docker-compose.yml         PostgreSQL 16 + standalone Next.js production stack
Dockerfile                 Multi-stage standalone production build
```

---

## Local Setup, Docker & Environment Variables

### Prerequisites

- Node.js `22+`
- `pnpm` `10.8.1+`
- Docker (for PostgreSQL 16 or full Compose stack)

### Build & Verify Locally

```bash
pnpm install
make build                  # Compiles Hardhat contracts + runs tools/check-shanghai.mjs
make test                   # Runs Hardhat unit and invariant tests
pnpm --filter web typecheck # Typechecks the Next.js app & Gateway
```

### Run With Docker Compose (Coolify Production Topology)

1. Copy `.env.example` to `.env` and set `NEXT_PUBLIC_PRIVY_APP_ID`, `PRIVY_APP_SECRET`, `RELAYER_PRIVATE_KEY`, `KYRIN_MASTER_KEY`, and `NEXT_PUBLIC_APP_URL`.
2. Start PostgreSQL 16 and the Next.js Gateway:

```bash
docker compose up --build
```

Note on Docker / Coolify builds: `Dockerfile` passes `NEXT_PUBLIC_*` variables (`NEXT_PUBLIC_KYRIN_MODE`, `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_PRIVY_APP_ID`, `NEXT_PUBLIC_CARD_VAULT_ADDRESS`, `NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS`, `NEXT_PUBLIC_APP_URL`) as build `ARG`s into the Next.js client bundle, alongside runtime environment variables in `docker-compose.yml`.

### Environment Variables

| Variable | Scope | Value / Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_KYRIN_MODE` | Build + Client | `"live"` for Gateway + Aevum `44005`, `"demo"` for in-browser mock mode |
| `CHAIN_ID` / `NEXT_PUBLIC_CHAIN_ID` | Server + Build | `44005` (`31337` for local Hardhat) |
| `RPC_URL` / `NEXT_PUBLIC_RPC_URL` | Server + Build | `https://rpc-test.qday.info` |
| `EXPLORER_URL` / `EXPLORER_API_URL` | Server | `https://explorer-test.qday.info` and `https://explorer-test.qday.info/api` |
| `DEPLOY_BLOCK` | Server | `5374079` |
| `TUSD8_ADDRESS` / `NEXT_PUBLIC_TUSD8_ADDRESS` | Server + Build | `0x456569838f1d43009A91ebA4263147Afd7233483` |
| `CARD_VAULT_ADDRESS` / `NEXT_PUBLIC_CARD_VAULT_ADDRESS` | Server + Build | `0x4ee7A7f447cB429C3E183A642Db35B04538a5f62` |
| `MERCHANT_REGISTRY_ADDRESS` / `NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS` | Server + Build | `0xbE7dBebbF265F79eBFaEFDA4892b50CacF4e7B19` |
| `ECDSA_VERIFIER_ADDRESS` | Server | `0xccE3f74cD7bF49EDAecb73265A634DefeBD5f612` |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Build + Server | Privy App ID |
| `PRIVY_APP_SECRET` | Server only | Privy App Secret for `@privy-io/node` JWT verification |
| `RELAYER_PRIVATE_KEY` | Server only | Dedicated relayer key holding small `tQDAY` balance (public Anvil keys blocked on `44005`) |
| `KYRIN_MASTER_KEY` | Server only | Secret passphrase or 32-byte key for AES-256-GCM sealing of managed quote keys |
| `DATABASE_URL` | Server only | PostgreSQL 16 connection string |
| `NEXT_PUBLIC_APP_URL` | Build + Server | Public base URL (`https://kyrin.rezacrown.fun`) |

### E2E & Agent `x402` CLI Commands

```bash
# Tier 1: Local Hardhat (31337) + PostgreSQL 16 + Next.js E2E
pnpm e2e:local

# Tier 2: Live Aevum (44005) read/indexer check (pass E2E_USER_PRIVATE_KEY for live txs)
pnpm e2e:aevum

# Autonomous Agent HTTP 402 client
KYRIN_AGENT_KEY=0x... \
KYRIN_CARD_ID=0x... \
KYRIN_TARGET_URL=https://kyrin.rezacrown.fun/api/demo-merchant/insight \
pnpm --filter examples run agent-x402
```

---

## QDay Aevum Constraints, Known Limits & Mainnet Roadmap

- **Aevum Network Constraints:** QDay Aevum (`44005`) requires **Shanghai EVM** (`tools/check-shanghai.mjs` validates zero Cancun opcodes), enforces a `1,000`-block `eth_getLogs` ceiling (handled by Blockscout backfill + `getLogsChunked`), exposes HTTPS-only RPC without WebSockets, and expects legacy type-0 transactions.
- **Off-Chain vs On-Chain Boundary:** All `SETTLED` transfers, card limits, fee caps, and freeze/revoke states execute and persist on-chain in `CardVault`. `DECLINED` (`BLOCKED`) entries are off-chain Gateway records produced when `eth_call` pre-flight simulation reverts (`0` gas spent).
- **Single-Node Rate Limits:** Per-IP and per-wallet relayer rate limits live in process memory for single-instance Docker Compose; horizontal scaling requires backing them with Redis.
- **Testnet Demo Merchant Note:** `/api/demo-merchant/insight` auto-bootstraps `@datafeed` only on local Hardhat (`31337`) and returns `503` on Chain `44005` unless `@datafeed` is registered with a managed quote key.
- **QDay Mainnet (`44002`) & Phase 2 Path:** All database tables are `chain_id`-keyed, `ISignatureVerifier` isolates ECDSA for future `ML-DSA-65` post-quantum precompiles or ERC-1271 accounts, and `ISettlementRouter` allows plugging in DEX or cross-chain settlement adapters without redeploying `CardVault`.

---

## License & Attribution

MIT License. See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md).

Based on **Aevum Starter Kit** (MIT, PQA Labs).
