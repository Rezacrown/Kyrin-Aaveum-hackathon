# ADR-0002: 100% Gasless UX via Privy + Meta-Tx Relayer and Transparent Additive Platform Fee

- **Status:** Accepted (Updated 2026-12-10)
- **Date:** 2026-12-08 (Updated 2026-12-10)
- **Related:** `docs/glossary.md`, `docs/adr/0001-shared-multi-token-treasury-and-virtual-cards.md`, `docs/features/kyrin-v1.md`, `docs/research/qday-ecosystem-deep-dive.md`, `docs/diagrams/end-to-end-flows.html`

## Context

Kyrin targets both Web2-friendly human spenders/merchants and autonomous AI agents. Users onboard with **Privy**, which auto-creates an embedded EVM wallet on QDay Aevum (`44005`) for email/Google/passkey logins alongside external wallets (MetaMask/Rabby).

Two real constraints shape transaction execution on Aevum Testnet today:
1. Newly created Privy embedded wallets and AI Agent Signing Keys hold **`0 tQDAY`** (no native gas token). If card management (`issueCard`, `freeze`, `revoke`, `withdraw`) or merchant registration required native gas, email-login users would stall before making their first payment.
2. Per `qday-io/aevum-starter-kit`, QDay does not officially support a public ERC-4337 paymaster for external hackathon contracts during Phase 1.5 testnet (`bundler.qday.info` has undocumented quirks including unstaked Kernel factories and strict header/gas-pricing behavior). Meanwhile, `tUSD8` natively supports **EIP-3009 `receiveWithAuthorization`** (and EIP-2612 `permit`).
3. Sponsoring gas for every action is unsustainable in production without a clear, transparent revenue/cost-recovery mechanism.

## Decision

1. **100% Gasless UX via EIP-3009 / EIP-2612 + EIP-712 Meta-Transactions (Relayer-Sponsored):**
   - **Treasury Deposit:** Primary flow uses `tUSD8` EIP-3009 `receiveWithAuthorization` via `CardVault.depositWithAuthorization(...)` with a parameter-bound nonce so relayers cannot front-run or redirect deposits. `CardVault` also exposes EIP-2612 `depositWithPermit(...)` and direct ERC-20 `deposit(...)` so non-EIP-3009 tokens on Mainnet or other EVM chains remain compatible.
   - **All Owner, Card, & Merchant Actions:** Every state-changing user flow (`issueCard`, `setCardFrozen`, `revokeCard`, `updateCardAllowlist`, `withdrawTreasury`, `registerMerchant`, `updateMerchant`, `settleCharge`) exposes both:
     - a **direct permissionless `msg.sender` entrypoint** (so users retain full self-custody even if Kyrin's server is down), and
     - a **gasless `*WithSig` EIP-712 meta-transaction entrypoint** verified with strict `ownerNonce[owner]++` (or `card.spendNonce++`), `deadline`, `chainId`, and `verifyingContract`, submitted by Kyrin's Gasless Relayer using legacy (type 0) transactions.
   - **Zero-Custody Agent Key:** `KYRIN_AGENT_KEY` is generated client-side (or provided by the operator), shown once, never stored on Kyrin's server, and only signs `CardSpendIntent` off-chain.

2. **Transparent Additive Platform Fee on Settlement:**
   - `CardVault` configures `feeBps` (default `50 bps` = `0.50%`, hard-capped on-chain by `MAX_FEE_BPS = 500` = `5.00%`) and `feeRecipient`.
   - Fee calculation: `fee = Math.ceilDiv(quote.amount * feeBps, 10_000)` (or `0` if `feeBps == 0`).
   - **Additive breakdown:** Merchant receives **100% of `quote.amount`**. Payer's Treasury and card caps (`maxPerTx`, `dailyLimit`, `totalLimit`) are debited **`total = quote.amount + fee`**.
   - **Anti-front-running invariant:** `CardSpendIntent` binds `maxFee`. `CardVault.settleCharge` reverts with `FeeExceedsMax` if computed `fee > intent.maxFee`, making mid-flight fee inflation impossible.
   - Both Hosted Checkout UI and `x402` quotes explicitly display `subtotal`, `platformFee`, `feeBps`, `total`, and `gasCost: 0 tQDAY` before signing.

3. **Privy Security Hard-Gates:**
   - `PRIVY_APP_SECRET` stays strictly server-side (`@privy-io/node`); frontend uses `NEXT_PUBLIC_PRIVY_APP_ID` only.
   - Every authenticated Gateway API route extracts and cryptographically verifies the `Authorization: Bearer <privy-token>` JWT via `privy.verifyAuthToken(token)` — never trusting client-supplied `userId` or `walletAddress`.

## Trade-Offs & Consequences

- **Zero-friction onboarding (Pro):** Email/Privy users and AI agents complete the entire lifecycle without ever holding `tQDAY`, while avoiding ERC-4337 testnet bundler/paymaster fragility.
- **Sustainable economics (Pro):** Every settled payment transparently recovers relayer gas cost and generates protocol revenue in `tUSD8`.
- **Relayer abuse surface (Mitigated):** The Relayer wallet only calls whitelisted functions on `CardVault` / `MerchantRegistry`, always runs `eth_call` simulation before broadcasting (0 gas spent on invalid/declined calls), enforces per-IP and per-wallet rate limits, and holds only a small operational `tQDAY` balance.
- **ERC-4337 deferred (Accepted):** Native QDay Stablecoin Paymaster + ERC-4337 smart accounts remain an additive upgrade path once QDay publishes official Mainnet `44002` paymaster endpoints in Q1 2027.
