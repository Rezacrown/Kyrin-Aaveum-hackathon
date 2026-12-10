# Kyrin Architecture & State Diagrams

Self-contained HTML + inline SVG reference diagrams synchronized with [`docs/features/kyrin-v1.md`](../features/kyrin-v1.md) and [`docs/adr/`](../adr/). Open any `.html` file directly in a browser (zero external JS or network dependencies) or read the inline SVG structure in agent sessions.

| Diagram | Purpose | Related Docs |
| --- | --- | --- |
| [`system-architecture.html`](./system-architecture.html) | Three trust boundaries (Clients / Privy / x402 → Self-Hosted Gateway, Relayer, PostgreSQL 16, Hybrid Indexer → Chain-Agnostic EVM `CardVault`, `MerchantRegistry`, `ISignatureVerifier`, `ISettlementRouter`). | [ADR-0001](../adr/0001-shared-multi-token-treasury-and-virtual-cards.md), [ADR-0003](../adr/0003-offchain-charges-x402-postgres-and-self-hosted-stack.md) |
| [`state-schema.html`](./state-schema.html) | Complete off-chain PostgreSQL 16 ER schema (8 `chain_id`-keyed tables) mapped alongside on-chain Solidity storage (`CardVault`, `MerchantRegistry`) and source-of-truth boundaries. | [kyrin-v1.md](../features/kyrin-v1.md), [ADR-0003](../adr/0003-offchain-charges-x402-postgres-and-self-hosted-stack.md) |
| [`lifecycle-states.html`](./lifecycle-states.html) | State machines for `VirtualCard` (`ACTIVE` ⇄ `FROZEN` → `REVOKED` / `EXPIRED`) and `Charge` (`OPEN` → `SETTLED` / `EXPIRED`, plus 0-gas `DECLINED` pre-flight self-loop). | [glossary.md](../glossary.md), [kyrin-v1.md](../features/kyrin-v1.md) |
| [`end-to-end-flows.html`](./end-to-end-flows.html) | Five-lifeline sequence diagram tracing gasless deposits, 3-step card issuance, merchant charge quotes, Hosted Checkout / `x402` `CardSpendIntent`, and `eth_call` pre-flight (`SETTLED` + HMAC webhook vs `BLOCKED/DECLINED` 0 gas). | [ADR-0002](../adr/0002-gasless-relayer-privy-and-additive-platform-fee.md), [kyrin-v1.md](../features/kyrin-v1.md) |
