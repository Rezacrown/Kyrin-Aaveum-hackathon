# ADR-0003: Off-Chain Signed Charges, Self-Hosted Gateway + PostgreSQL 16, x402, and Tech Stack

- **Status:** Accepted (Updated 2026-12-10 post Phase 1 Gate `#2`)
- **Date:** 2026-12-08 (Updated 2026-12-10)
- **Related:** `docs/glossary.md`, `docs/adr/0002-gasless-relayer-privy-and-additive-platform-fee.md`, `docs/features/kyrin-v1.md`, `docs/diagrams/system-architecture.html`, `docs/diagrams/state-schema.html`, `docs/diagrams/end-to-end-flows.html`

## Context

Businesses integrating Kyrin create high volumes of payment requests (`Charges`), many of which may expire unpaid or experience blocked agent attempts (`DECLINED`). Meanwhile, QDay Aevum (`44005`) enforces a **1,000-block `eth_getLogs` limit**, has **HTTPS-only RPC** (no WebSockets, occasional connection resets), and has no public hosted `x402` facilitator endpoint yet.

The finalized Phase 1 UI also includes multi-dimensional analytics charts (`/overview`, `/merchant/analytics`), cursor-paginated virtual cards with human-readable `@handle` allowlists (`/cards`, `/cards/[cardId]`), and direction-tagged personal ledgers (`/transactions` with `IN`/`OUT`/`BLOCKED`). Additionally, the founder deploys via self-hosted **Coolify** and develops locally on **Windows + `pnpm`**, where Foundry introduces setup friction compared to Hardhat.

## Decision

1. **Off-Chain EIP-712 `ChargeQuote` (0 Gas to Create Charges):**
   - Creating a `Charge` via `POST /api/v1/charges` generates a random 32-byte `chargeId` (preventing sequential ID griefing), signs a `ChargeQuote` EIP-712 payload, and persists it in PostgreSQL with status `OPEN`.
   - On-chain state is written **only at settlement**, fixing `aevum-starter-kit`'s `Checkout.sol` vulnerability where any caller could front-run an order with `1` base unit.

2. **Self-Hosted Kyrin Gateway + Multi-Chain PostgreSQL 16 (Drizzle ORM) + Docker Compose:**
   - **Database:** PostgreSQL 16 (`postgres:16-alpine`) accessed via **Drizzle ORM + `pg`** with versioned SQL migrations. All 8 tables are keyed by `chain_id` from day one for zero-migration multi-chain scaling:
     - `supported_assets` (`(chain_id, token_address)` PK, symbol, decimals, `supports_eip3009`, `supports_eip2612`, status)
     - `merchants` (`(chain_id, handle_hash)` PK, metadata, encrypted managed quote signer, `preferred_token`, webhook config)
     - `api_keys` (SHA-256 hashed merchant secrets)
     - `virtual_cards` (`(chain_id, card_id)` PK — read-model mirror of on-chain limits/counters/nonce/status plus off-chain `label` and human-readable `allowlist_handles` JSONB for 8-card lazy pagination and `/cards/[cardId]`)
     - `charges` (`OPEN`/`SETTLED`/`EXPIRED`, signed quote JSON, fee breakdown, payer/card/tx links)
     - `ledger_events` (unified `IN` | `OUT` | `BLOCKED` timeline across `TREASURY_DEPOSIT`, `TREASURY_WITHDRAW`, `CHARGE_SETTLED`, and 0-gas `CHARGE_DECLINED` attempts, powering `/transactions`, `/overview`, and `/merchant/analytics`)
     - `webhook_deliveries` (URL, HMAC signature header, HTTP status, retries)
     - `indexer_cursors` (`(chain_id, contract_address)` PK tracking `last_synced_block`)
   - **Self-Hosted `x402` Facilitator:** Kyrin Gateway serves HTTP `402 Payment Required` (`PAYMENT-REQUIRED` header on `eip155:44005` for `tUSD8`), verifies `PAYMENT-SIGNATURE` via `eth_call` simulation against `CardVault.settleCharge`, relays settlement, emits HMAC-signed merchant webhooks (`charge.settled`), and responds `200 OK` with `PAYMENT-RESPONSE`.
   - **Pre-Flight `DECLINED` Audit Logging:** Because EVM reverts drop on-chain events, `CardVault` ALWAYS reverts with typed custom errors (`MaxPerTxExceeded`, `DailyLimitExceeded`, `TotalLimitExceeded`, `CardFrozen`, `CardRevoked`, `CardExpired`, `MerchantNotAllowed`, `ChargeAlreadySettled`, `FeeExceedsMax`), and the Relayer catches the simulated revert before broadcast (0 gas wasted) and writes a `BLOCKED` / `CHARGE_DECLINED` row to PostgreSQL `ledger_events`.

3. **Atomic Write-Through + Hybrid Money Flow Indexing (Aevum-Safe):**
   - Every successful relayed transaction atomically updates PostgreSQL projections (`virtual_cards`, `charges`, `ledger_events`) so UI reads reflect changes immediately.
   - A background **Hybrid Indexer** reconciles external/direct on-chain transactions via Blockscout Explorer API backfill from `DEPLOY_BLOCK` plus `getLogsChunked` (<= 1,000 blocks/request) over HTTPS RPC with retry logic, persisted in `indexer_cursors`, and explicitly ignores zero-value ERC-20 transfers per QDay safety guidance.

4. **Settled Application Tech Stack (Hardhat 2 + `viem`):**
   - **Contracts:** **Hardhat 2 + `@nomicfoundation/hardhat-toolbox-viem` (TypeScript)** in `contracts/` as a `pnpm` workspace package (`solc 0.8.24`, `evmVersion: "shanghai"`, OpenZeppelin v5 without `*Transient` modules). Foundry remnants (`foundry.toml`, `lib/`, `.gitmodules`) are removed for frictionless Windows + `pnpm` workflows, and `tools/check-shanghai.mjs` is adapted to inspect Hardhat bytecode artifacts directly.
   - **Shared Chain Core:** `packages/kyrin-core` (TypeScript, `viem`, chain `44005` config extensible to `44002`/other EVMs, Hardhat-generated ABIs, EIP-712/EIP-3009/EIP-2612 typed-data builders, Zod schemas, chunked/Blockscout log reader).
   - **Frontend & Gateway:** Next.js (App Router), TypeScript, Tailwind CSS, **shadcn/ui** (Radix UI) primitives, **Chart.js** (`react-chartjs-2`), **Zustand**, **Zod**, **GSAP**, **Privy** (`@privy-io/react-auth`, `@privy-io/node`), `viem`.
   - **2-Tier Verification & Deployment:**
     - **Tier 1 (Local Automated E2E):** Run local `hardhat node` (`127.0.0.1:8545`) + local PostgreSQL 16 for full end-to-end automated verification across `#3`–`#5` on Linux VM and Windows (`pnpm`) before touching testnet.
     - **Tier 2 (Coolify Staging & Production):** Deploy verified contracts directly to **QDay Aevum Testnet (`44005`)** via Hardhat + Blockscout verification (`hardhat-verify`), and run Coolify (`web` + `gateway` + `postgres:16-alpine`) directly against Aevum `44005` — no hosted local blockchain container on Coolify.
   - **Branch & Coolify Discipline:** `main` (`https://kyrin.rezacrown.fun`) serves as the stable Phase 1 Checkpoint until final launch (`#7`); all Phase 2 development and staging deploys run on `feat/app-dashboard-v2` (`https://development-kyrin.rezacrown.fun`).

## Trade-Offs & Consequences

- **Zero gas for unpaid charges & rejected attacks (Pro):** Merchants generate unlimited checkout links and HTTP 402 quotes freely, and blocked agent attempts cost zero gas while still appearing in `ledger_events`.
- **Unified `viem` + TypeScript stack across Windows & Linux (Pro):** Hardhat 2 + `hardhat-toolbox-viem` eliminates Foundry Windows friction and guarantees identical EIP-712 signing between contract tests, relayer, and frontend.
- **Instant analytics & pagination (Pro):** Storing `virtual_cards` and `ledger_events` in PostgreSQL serves 7D/14D/30D charts, 8-card lazy loading, and human-readable `@handle` allowlists in `< 10ms` without hammering RPC logs.
- **Off-chain `DECLINED` logs are server-attested (Honest limit):** `SETTLED` transfers and card rules are cryptographically enforced on-chain; `BLOCKED` / `DECLINED` entries are Gateway audit records backed by deterministic contract simulation, which is explicitly documented for judges.
