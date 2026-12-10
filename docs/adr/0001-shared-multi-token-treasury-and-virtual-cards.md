# ADR-0001: Shared Multi-Token Treasury, Rule-Based Virtual Cards, and Mainnet Seams

- **Status:** Accepted (Updated 2026-12-10 post Phase 1 Gate `#2`)
- **Date:** 2026-12-08 (Updated 2026-12-10)
- **Related:** `docs/glossary.md`, `docs/features/kyrin-v1.md`, `docs/research/qday-ecosystem-deep-dive.md`, `docs/diagrams/system-architecture.html`, `docs/diagrams/state-schema.html`, `docs/diagrams/lifecycle-states.html`

## Context

Kyrin needs an on-chain custody and policy model on QDay Aevum (`44005`, Shanghai EVM) that supports both Human Cards and Agent Cards while staying clean enough to ship reliably in v1 and scalable enough for QDay Mainnet (`44002`, Q1 2027), multi-chain EVM deployments (Base, Arbitrum, Ethereum, future hackathons), multi-token stablecoin settlement, and Phase 2 Post-Quantum accounts (2027).

Two core design choices were evaluated:
1. Should funds live in a single shared `Treasury` per Owner (with cards acting as spending rules), or should each `VirtualCard` hold its own isolated prepaid balance?
2. How much future-proofing (multi-token deposits, external swap/bridge routing, chain-agnostic deployment, event reconstructability, and Phase 2 ML-DSA-65 / ERC-1271 signatures) should live inside v1 contracts without introducing dead complexity or forcing vault redeployment later?

## Decision

1. **Non-custodial Shared Treasury + Rule-Based `VirtualCard`:**
   - All deposited funds for an Owner live in `treasuryBalance[owner][token]` inside `CardVault.sol`.
   - `VirtualCard` (`HUMAN` or `AGENT`) does **not** store an isolated token balance. It defines authorization (`signer`), spending guardrails (`maxPerTx`, `dailyLimit`, `totalLimit`, `expiresAt`, optional `merchantAllowlist`), lifecycle state (`frozen`, `revoked`), and replay protection (`spendNonce`).
   - Every settlement checks both card rules and `treasuryBalance[owner][token] >= quote.amount + fee`, debiting the Owner's Treasury atomically.
   - `withdrawTreasury` is always callable directly by `owner` regardless of card freeze/revoke state.

2. **Four Zero-Bloat Multi-Token & Multi-Chain Scalability Upgrades in v1:**
   - **External Pluggable `ISettlementRouter` (upgrades internal `_settleTransfer`):** `MerchantRegistry` stores `preferredToken` per merchant (default `tUSD8`). Inside `CardVault.settleCharge`, same-token settlements (`quote.token == merchant.preferredToken`) **always** run native `safeTransfer` directly with zero external contract risk. Cross-token or cross-chain settlements delegate to an optional swappable `ISettlementRouter` (`settle(tokenIn, tokenOut, amountIn, minAmountOut, recipient, routeData)`), initialized to `address(0)` in v1. Adding Q-Swap, Uniswap/Aerodrome, or cross-chain bridges later plugs in without redeploying `CardVault` or migrating user Treasuries.
   - **Universal Triple-Mode Deposit + Token Allowlist:** Alongside multi-token keying (`supportedTokens[token]`), `CardVault` exposes all three deposit entrypoints from day one: standard ERC-20 `deposit` (`approve + transferFrom`), EIP-3009 `depositWithAuthorization` (gasless for `tUSD8` / `USDC`), and EIP-2612 `depositWithPermit` (gasless for permit-enabled tokens like `DAI` or other EVM hackathon stablecoins).
   - **Zero Hardcoded Chain/Token Constants + Shanghai EVM (`0.8.24`):** Constructor-inject `initialToken`, `feeRecipient`, `merchantRegistry`, `signatureVerifier`, and optional `settlementRouter`. EIP-712 domains bind `block.chainid` and `address(this)` dynamically. Compiling for `evmVersion: "shanghai"` (no Cancun transient opcodes) runs cleanly on QDay Aevum (`44005`) while staying backward-compatible across every newer EVM network.
   - **Full Event Reconstructability + Pluggable `ISignatureVerifier`:** `CardIssued` emits `bytes32[] initialAllowlist` and `uint64 createdAt` so off-chain PostgreSQL mirrors can be rebuilt 100% deterministically from chain logs. `CardVault` delegates EIP-712 digest verification to `ISignatureVerifier` (`ECDSAVerifier.sol` in v1), allowing seamless migration to QDay Phase 2 ML-DSA-65 precompiles or ERC-1271 Safe/Smart-Wallet verifiers on other chains.

## Trade-Offs & Consequences

- **Capital efficiency & UX (Pro):** Owners deposit once and issue multiple cards without splitting balances, topping up individual cards, or sweeping leftover funds when revoking a card.
- **Zero-migration scalability (Pro):** Swapping in `ISettlementRouter` or `ISignatureVerifier` and allowlisting new ERC-20 tokens requires ~40 extra LOC today and prevents painful vault redeployments on QDay Mainnet or other EVM hackathons.
- **Shared balance contention (Con / Accepted):** If cumulative limits across multiple cards exceed the Owner's Treasury balance, later spends revert cleanly with `InsufficientTreasuryBalance`. This mirrors real corporate virtual cards (Ramp/Brex) and never permits overdrawing the Owner's balance.
- **No live DEX/bridge or PQ precompile in v1 (Accepted):** `settlementRouter` defaults to `address(0)` on Aevum Testnet (`44005`), keeping v1 auditable and focused on verified `tUSD8` flows while exposing clean production seams for Mainnet and Phase 2.
