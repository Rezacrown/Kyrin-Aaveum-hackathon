# Kyrin Domain Glossary

Canonical terms shared across smart contracts, backend APIs, PostgreSQL schemas, frontend stores, and agent sessions. Reuse these exact nouns instead of inventing synonyms.

## Core Entities

- **Kyrin**: Two-sided stablecoin payment infrastructure on QDay Aevum combining a merchant payment gateway with programmable virtual spending cards for humans and AI agents. Tagline: *"Programmable virtual cards and merchant settlement on QDay."*
- **Owner (Treasury Owner)**: A user authenticated via Privy (embedded wallet or external EVM wallet) who deposits stablecoins into `CardVault` and retains full non-custodial sovereignty over their `Treasury` and `VirtualCard` rules.
- **Treasury**: An Owner's non-custodial, token-keyed balance inside `CardVault` (`treasuryBalance[owner][token]`). All cards issued by an Owner draw from this shared pool; Kyrin's server and relayer can never withdraw or redirect Treasury funds.
- **VirtualCard**: An on-chain spending authorization and policy object (`cardId`) bound to one `Owner`, one `token`, one `signer` address, and one `CardType` (`HUMAN` or `AGENT`). A card does not hold its own isolated balance; it enforces rules when drawing from the Owner's `Treasury`.
- **Human Card**: A `VirtualCard` (`CardType.HUMAN`) assigned to the Owner or a human teammate. Used via Hosted Checkout with gasless 1-click EIP-712 signing (0 `tQDAY`, no raw hex addresses, isolated from the main Treasury).
- **Agent Card**: A `VirtualCard` (`CardType.AGENT`) assigned to an autonomous AI agent or backend service via its `Agent Signing Key`. Enforces strict caps (`maxPerTx`, `dailyLimit`, `totalLimit`), expiry, optional merchant allowlist, and instant freeze/revoke.
- **Agent Signing Key (`KYRIN_AGENT_KEY`)**: A dedicated ECDSA keypair generated client-side (or supplied by the operator) whose public address is bound on-chain as `card.signer`. Holds `0 tUSD8` and `0 tQDAY`. Shown once upon issuance and stored only by the operator (never persisted by Kyrin's server).
- **Merchant**: A business, SaaS, store, or API provider registered in `MerchantRegistry` under a unique, case-insensitive `@handle` (`handleHash = keccak256(lowercaseHandle)`), bound to a `payoutAddress`, a `quoteSigner`, and a `preferredToken`.
- **Confirmation of Payee (CoP)**: On-chain verification performed by `CardVault` against `MerchantRegistry` on every settlement to guarantee that `quote.payoutAddress` and `quote.quoteSigner` match an active, registered `@handle` before funds move.

## Payment & Protocol Primitives

- **Charge**: A single merchant payment request (`chargeId`, random 32 bytes) created off-chain via `POST /api/v1/charges` (0 gas). One Charge can be settled by either a Human Card (Hosted Checkout) or an Agent Card (`x402`) through the same settlement rail.
- **ChargeQuote**: An EIP-712 typed payload signed by a Merchant's `quoteSigner` locking `chargeId`, `merchantHandleHash`, `token`, `payoutAddress`, `amount`, and `expiresAt` so neither payer nor relayer can tamper with price or destination.
- **CardSpendIntent**: An EIP-712 typed payload signed by `card.signer` authorizing `CardVault` to settle a specific `chargeId` using `cardId`, binding `amount`, `maxFee`, `deadline`, and `nonce`.
- **Platform Fee (`feeBps`)**: Transparent, additive protocol fee calculated on-chain from `quote.amount` (capped by immutable `MAX_FEE_BPS = 500` / 5%) and routed to `feeRecipient` to sustainably fund gas sponsorship and platform revenue. Merchant receives 100% of `quote.amount`; Payer's Treasury and card limits are debited `quote.amount + fee`, bounded by `intent.maxFee`.
- **`ISettlementRouter`**: Optional external settlement adapter seam configured on `CardVault` (defaults to `address(0)` in v1). Same-token settlements (`quote.token == merchant.preferredToken`) always execute native ERC-20 `safeTransfer` with zero external dependency; cross-token or cross-chain settlements delegate to `ISettlementRouter` (`settle(tokenIn, tokenOut, amountIn, minAmountOut, recipient, routeData)`) without redeploying `CardVault`.
- **x402**: Open HTTP `402 Payment Required` wire protocol (`PAYMENT-REQUIRED` → `PAYMENT-SIGNATURE` → `PAYMENT-RESPONSE`) used by Kyrin Gateway as the machine-to-machine payment interface for Agent Cards on network `eip155:44005`.
- **Gasless Relayer**: Server-side component holding `tQDAY` that simulates (`eth_call`) and submits whitelisted EIP-3009 / EIP-2612 / EIP-712 meta-transactions as legacy (type 0) transactions on QDay Aevum so Privy users and AI agents need `0 tQDAY`.
- **LedgerEvent / Money Flow Tracker**: Unified `chain_id`-scoped audit timeline (`ledger_events` in PostgreSQL) combining atomic write-throughs, Hybrid Indexer chain reconciliation (Blockscout Explorer API backfill + `getLogsChunked` <= 1,000-block RPC tail, ignoring zero-value ERC-20 transfers), and 0-gas `DECLINED` attempts. Every row carries an explicit direction (`IN`, `OUT`, or `BLOCKED`) and event kind (`TREASURY_DEPOSIT`, `TREASURY_WITHDRAW`, `CHARGE_SETTLED`, `CHARGE_DECLINED`) powering `/transactions`, `/overview`, and `/merchant/analytics`.

## Lifecycle Statuses

- **Card statuses**: `ACTIVE` (can spend within rules), `FROZEN` (temporarily paused by Owner; reversible via `unfreeze`), `REVOKED` (permanently killed by Owner), `EXPIRED` (derived automatically when `block.timestamp >= expiresAt`). Off-chain read-model state (including human-readable `label` and `allowlist_handles` JSONB) is mirrored in PostgreSQL `virtual_cards`.
- **Charge statuses**: `OPEN` (off-chain signed quote awaiting payment), `SETTLED` (paid once on-chain; permanently idempotent), `EXPIRED` (unpaid past `quote.expiresAt`).
- **Attempt status `DECLINED` (`BLOCKED`)**: Off-chain audit log recorded in PostgreSQL `ledger_events` when pre-flight simulation (`eth_call`) reverts against a `CardVault` / `MerchantRegistry` guard (0 gas spent, 0 on-chain mutation, Charge remains `OPEN`).

## QDay Network Terms

- **QDay Aevum Testnet**: Upgraded Polygon CDK Layer 2 testnet (Chain ID `44005` / `0xABE5`, Shanghai EVM, HTTPS-only RPC `https://rpc-test.qday.info`, Blockscout explorer `https://explorer-test.qday.info`). Mainnet (`44002`) is scheduled for Q1 2027.
- **`tUSD8`**: Official 6-decimal USDC-style (`FiatTokenV2`) test stablecoin on Aevum (`0x456569838f1d43009A91ebA4263147Afd7233483`) supporting EIP-2612 `permit` and EIP-3009 `receiveWithAuthorization` (EIP-712 `name: "tUSD8"`, `version: "2"`).
- **`tQDAY`**: 18-decimal native gas token on Aevum Testnet (~1 gwei), held only by Kyrin's Gasless Relayer (or users who choose direct permissionless on-chain calls).
