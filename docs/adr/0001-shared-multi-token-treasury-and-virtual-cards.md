# ADR-0001: Shared Multi-Token Treasury, Rule-Based Virtual Cards, and Mainnet Seams

- **Status:** Accepted
- **Date:** 2026-12-08
- **Related:** `docs/glossary.md`, `docs/features/kyrin-v1.md`, `docs/research/qday-ecosystem-deep-dive.md`

## Context

Kyrin needs an on-chain custody and policy model on QDay Aevum (`44005`, Shanghai EVM) that supports both Human Cards and Agent Cards while staying clean enough to ship reliably in v1 and scalable enough for QDay Mainnet (`44002`, Q1 2027) and Phase 2 Post-Quantum accounts (2027).

Two core design choices were evaluated:
1. Should funds live in a single shared `Treasury` per Owner (with cards acting as spending rules), or should each `VirtualCard` hold its own isolated prepaid balance?
2. How much future-proofing (multi-token support, future Q-Swap/AggLayer swaps, Phase 2 ML-DSA-65 signatures) should live inside v1 contracts without introducing dead complexity?

## Decision

1. **Non-custodial Shared Treasury + Rule-Based `VirtualCard`:**
   - All deposited funds for an Owner live in `treasuryBalance[owner][token]` inside `CardVault.sol`.
   - `VirtualCard` (`HUMAN` or `AGENT`) does **not** store an isolated token balance. It defines authorization (`signer`), spending guardrails (`maxPerTx`, `dailyLimit`, `totalLimit`, `expiresAt`, optional `merchantAllowlist`), lifecycle state (`frozen`, `revoked`), and replay protection (`spendNonce`).
   - Every settlement checks both card rules and `treasuryBalance[owner][token] >= quote.amount + fee`, debiting the Owner's Treasury atomically.
   - `withdrawTreasury` is always callable directly by `owner` regardless of card freeze/revoke state.

2. **Three Zero-Bloat Mainnet Seams in v1:**
   - **Multi-token keying:** Key Treasury balances, cards, and quotes by `address token` gated by `supportedTokens[token]`. Enable `tUSD8` on Aevum (`44005`) in v1; adding `USD8`, `WABEL`, or other stablecoins on Mainnet (`44002`) requires only allowlisting the token address.
   - **Pluggable settlement hook (`_settleTransfer`):** `MerchantRegistry` stores `preferredToken` per merchant (default `tUSD8`), and `CardVault` funnels outgoing transfers through an internal `_settleTransfer(payerToken, merchantToken, amount, recipient)` boundary. In v1 `payerToken == merchantToken` executes a direct ERC-20 transfer; on Mainnet, swap/bridge adapters (Q-Swap / AggLayer) plug into this seam without rewriting card policy logic.
   - **Pluggable signature verifier (`ISignatureVerifier`):** `CardVault` delegates EIP-712 digest verification to an `ISignatureVerifier` contract (`ECDSAVerifier.sol` in v1 for Shanghai EVM), creating a clean migration boundary when QDay Phase 2 exposes native ML-DSA-65 precompiles.

## Trade-Offs & Consequences

- **Capital efficiency & UX (Pro):** Owners deposit once and issue multiple cards without splitting balances, topping up individual cards, or sweeping leftover funds when revoking a card.
- **Shared balance contention (Con / Accepted):** If cumulative limits across multiple cards exceed the Owner's Treasury balance, later spends revert cleanly with `InsufficientTreasuryBalance`. This mirrors real corporate virtual cards (Ramp/Brex) and never permits overdrawing the Owner's balance.
- **No live DEX/bridge or PQ precompile in v1 (Accepted):** Attempting to build custom swap pools or experimental Solidity lattice verifiers on Aevum Testnet adds high risk for zero testnet liquidity; explicit seams keep v1 auditable and honest while preparing cleanly for QDay Mainnet and Phase 2.
