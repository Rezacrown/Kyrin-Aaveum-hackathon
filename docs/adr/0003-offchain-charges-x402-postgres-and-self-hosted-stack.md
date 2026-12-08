# ADR-0003: Off-Chain Signed Charges, Self-Hosted Gateway + PostgreSQL 16, x402, and Tech Stack

- **Status:** Accepted
- **Date:** 2026-12-08
- **Related:** `docs/glossary.md`, `docs/adr/0002-gasless-relayer-privy-and-additive-platform-fee.md`, `docs/features/kyrin-v1.md`

## Context

Businesses integrating Kyrin create high volumes of payment requests (`Charges`), many of which may expire unpaid or experience blocked agent attempts (`DECLINED`). Meanwhile, QDay Aevum (`44005`) enforces a **1,000-block `eth_getLogs` limit**, has **HTTPS-only RPC** (no WebSockets, occasional connection resets), and has no public hosted `x402` facilitator endpoint yet.

Kyrin will be deployed on the founder's own server (self-hosted Docker) and must run persistently without serverless in-memory state loss.

## Decision

1. **Off-Chain EIP-712 `ChargeQuote` (0 Gas to Create Charges):**
   - Creating a `Charge` via `POST /api/v1/charges` generates a random 32-byte `chargeId` (preventing sequential ID griefing), signs a `ChargeQuote` EIP-712 payload, and persists it in PostgreSQL with status `OPEN`.
   - On-chain state is written **only at settlement**, fixing `aevum-starter-kit`'s `Checkout.sol` vulnerability where any caller could front-run an order with `1` base unit.

2. **Self-Hosted Kyrin Gateway + PostgreSQL 16 (Drizzle ORM) + Docker Compose:**
   - **Database:** PostgreSQL 16 (`postgres:16-alpine`) accessed via **Drizzle ORM + `pg`** with versioned SQL migrations. Stores off-chain operational records: `merchants` (metadata + webhook config), `api_keys` (SHA-256 hashed), `charges` (`OPEN`/`SETTLED`/`EXPIRED` + signed quote JSON + `txHash`), `declined_attempts` (cardId, chargeId, decoded revert reason, timestamp), and `webhook_deliveries` (URL, HMAC signature status, retries).
   - **Self-Hosted `x402` Facilitator:** Kyrin Gateway serves HTTP `402 Payment Required` (`PAYMENT-REQUIRED` header on `eip155:44005` for `tUSD8`), verifies `PAYMENT-SIGNATURE` via `eth_call` simulation against `CardVault.settleCharge`, relays settlement, emits HMAC-signed merchant webhooks (`charge.settled`), and responds `200 OK` with `PAYMENT-RESPONSE`.
   - **Pre-Flight `DECLINED` Audit Logging:** Because EVM reverts drop on-chain events, `CardVault` ALWAYS reverts with typed custom errors (`MaxPerTxExceeded`, `DailyLimitExceeded`, `TotalLimitExceeded`, `CardFrozen`, `CardRevoked`, `CardExpired`, `MerchantNotAllowed`, `ChargeAlreadySettled`, `FeeExceedsMax`), and the Relayer catches the simulated revert before broadcast (0 gas wasted) and writes a structured `DECLINED` row to PostgreSQL.

3. **Hybrid Money Flow Indexing (Aevum-Safe):**
   - Historical settled events from `DEPLOY_BLOCK` are fetched via Blockscout Explorer API (`https://explorer-test.qday.info/api?module=logs&action=getLogs...`), topped up with recent blocks via `getLogsChunked` (<= 1,000 blocks/request) over HTTPS RPC with retry logic, and merged with PostgreSQL `declined_attempts` to render complete `Treasury → Card → Merchant` Money Flow history.

4. **Settled Application Tech Stack:**
   - **Contracts:** Foundry (`solc 0.8.24`, `evm_version = "shanghai"`, OpenZeppelin v5 without `*Transient` modules, `tools/check-shanghai.mjs` gate).
   - **Shared Chain Core:** `packages/kyrin-core` (TypeScript, `viem`, chain `44005` config ready for `44002`, ABIs, EIP-712/EIP-3009 typed-data builders, chunked/Blockscout log reader).
   - **Frontend & Gateway:** Next.js (App Router), TypeScript, Tailwind CSS, **shadcn/ui** base primitives, **Zustand** client state stores, **Zod** schema validation across all API boundaries/env/forms, **GSAP** animations, **Privy** (`@privy-io/react-auth`, `@privy-io/node`), `viem`.
   - **Deployment:** Single `docker-compose.yml` running `web` (Next.js standalone) + `postgres:16-alpine`.

## Trade-Offs & Consequences

- **Zero gas for unpaid charges & rejected attacks (Pro):** Merchants can generate unlimited checkout links and HTTP 402 quotes freely, and blocked agent attempts cost zero gas while still appearing in the Money Flow audit trail.
- **Persistent, turnkey deployment (Pro):** Self-hosted Docker + PostgreSQL avoids Vercel serverless cold-start rate-limit/state loss and also satisfies the hackathon's Docker deployment deliverable.
- **Off-chain `DECLINED` logs are server-attested (Honest limit):** `SETTLED` transfers and card rules are cryptographically enforced on-chain; `DECLINED` entries are Gateway audit records backed by deterministic contract simulation, which is explicitly documented for judges.
