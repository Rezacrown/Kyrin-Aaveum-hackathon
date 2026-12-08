# Kyrin Product Context

Shared business, user, positioning, and strategic reference for every session working on Kyrin (contracts, backend, frontend, docs, and hackathon presentation).

> **Note on Visual Design & Styling:** Visual design, layout polish, color palettes, and mascot/UI styling are intentionally **not** prescribed in technical specs or backend docs. The founder will iterate on visual direction directly with frontend sessions.

---

## 1. Product Overview

- **Product Name:** Kyrin
- **Tagline:** `Programmable virtual cards and merchant settlement on QDay.`
- **What it does:** Kyrin is a two-sided stablecoin (`tUSD8` / future `USD8`) payment platform on QDay Aevum that serves both merchants and spenders through one rail. Businesses integrate a single `Charge` API to accept payments from humans (via Hosted Checkout) and AI agents (via HTTP `402` / `x402`) with instant webhook settlement. Spenders deposit stablecoins into a non-custodial `Treasury` via Privy and issue scoped `Human Cards` and `Agent Cards` with on-chain limits, instant freeze/revoke, zero gas tokens (`0 tQDAY`), and end-to-end money-flow visibility.
- **Category:** Stablecoin payment gateway + programmable virtual cards for human and agentic commerce.
- **Business Model:** Transparent additive `Platform Fee` in stablecoins (e.g., `0.50%` / `50 bps`, hard-capped on-chain at `500 bps`) paid on settlement and routed to Kyrin's `feeRecipient`. This funds `tQDAY` gas sponsorship for 100% gasless UX and provides sustainable protocol revenue without taxing merchants' net subtotal.

### Strategic Mission (Hackathon + Beyond)
1. **Immediate goal (Aevum Builder Challenge #1 — Deadline Dec 11, 2026 08:00 UTC / 15:00 WIB):** Ship a production-grade, end-to-end working v1 on QDay Aevum Testnet (`44005`) with verified Blockscout contracts, real `tUSD8` transactions (happy paths + guardrail `DECLINED` rejections), live self-hosted deployment (Docker + PostgreSQL), and crisp judge verification (`JUDGE.md` + <3 min demo video).
2. **Ecosystem growth & Mainnet goal (QDay Mainnet `44002`, Q1 2027):** Qualify for the Top 5 Demo Day (Dec 15, 2026 06:00 UTC / 13:00 WIB) and fast-track into the **QDay Mainnet Builder Program**. Kyrin is architected from Day 1 with clean mainnet seams (multi-token Treasury, future swap/bridge settlement hook, PQ-ready signature verifier) so transitioning from Aevum Testnet to QDay Mainnet `44002` requires configuration and adapter extensions, not a rewrite.

---

## 2. Target Audience & Jobs to Be Done

### Side A — Merchants (Businesses, SaaS Founders, API & Data Providers)
- **Primary scenario:** A Web2/Web3 business wants to accept stablecoin payments from both human customers and autonomous AI agents without building separate billing systems, managing raw wallet addresses, or teaching buyers how to acquire gas tokens.
- **Job to be done:** *"Let me create one charge (like Stripe/Midtrans), receive 100% of my price in `USD8` whether a person clicks checkout or an AI agent calls my API, verify settlement via webhook, and see every incoming payment in one ledger."*

### Side B — Spenders / Treasury Owners (Individuals, Ops Teams, AI Agent Operators)
- **Primary scenario:** A user or company wants to fund everyday purchases, team expenses, or autonomous AI agents in stablecoins without exposing their main wallet private key, juggling gas tokens, or losing track of where funds went.
- **Job to be done:** *"Let me sign in easily (even with email via Privy), fund one Treasury once, issue separate virtual cards for people and AI agents with strict spending limits and an instant kill-switch, and track every dollar from Treasury → Card → Merchant."*

---

## 3. Problems & Switching Friction

- **Dual-token UX barrier:** Standard EVM payments require holding native gas (`tQDAY`) alongside stablecoins, plus multi-step `approve` + `transfer` prompts. Non-crypto users drop off immediately.
- **All-or-nothing wallet risk:** Giving an AI agent or teammate access to a normal EOA wallet exposes the entire balance to prompt injection, bugs, or misuse. Manual approval per micro-payment breaks automation.
- **Fragmented merchant integration:** Raw `x402` serves machines over HTTP 402 but provides no spending controls, no human checkout UI, no merchant identity verification, and no business webhook/dashboard layer.
- **Address blindness & silent failures:** Paying raw `0x...` addresses invites typos and address poisoning; standard blockchain explorers bury real payment intent under opaque transaction hashes.

---

## 4. Differentiation (Concrete Mechanisms, Not Adjectives)

- **One Charge, Two Payer Rails:** A single `POST /api/v1/charges` produces both a human Hosted Checkout (`/pay/:id`) and an `x402` machine-payable quote settling through the same `CardVault.sol` contract and webhook pipeline.
- **100% Gasless Privy-to-Settlement Flow:** Because Privy email/social users start with `0 tQDAY`, Kyrin relays not only `tUSD8` deposits (EIP-3009) and payments, but also card issuance, freeze/unfreeze, revoke, withdrawals, and merchant registration via EIP-712 meta-transactions — while keeping direct permissionless contract calls open for full user sovereignty.
- **Non-Custodial Shared Treasury + Scoped Virtual Cards:** Money stays in `CardVault` under the Owner's address (never Kyrin custody). Cards act as enforceable on-chain rules (`maxPerTx`, `dailyLimit`, `totalLimit`, `expiresAt`, optional merchant allowlist, `frozen`, `revoked`).
- **Zero-Custody Agent Key Model:** `KYRIN_AGENT_KEY` is generated client-side, shown once like an API key, never stored on Kyrin's server, and holds `0 tUSD8` / `0 tQDAY`.
- **Transparent Anti-Tamper Pricing & Fees:** Merchant quotes are EIP-712 signed (fixing `aevum-starter-kit`'s caller-supplied amount bug), verified against `MerchantRegistry` (CoP), and payer signatures bind `maxFee` so neither relayer nor platform can inflate fees mid-flight.
- **Mainnet-Ready Seams Without v1 Bloat:** Token-keyed Treasury (`treasuryBalance[owner][token]`), `_settleTransfer` seam for future Q-Swap/AggLayer adapters, and `ISignatureVerifier` seam for QDay Phase 2 ML-DSA-65 post-quantum precompiles.

---

## 5. Objections & Anti-Personas

- **"Is Kyrin custodial? Can your server steal my Treasury?"** No. `CardVault.sol` holds `tUSD8` mapped directly to `owner`. Only `owner` can call `withdrawTreasury` (directly on-chain even if Kyrin's server goes offline) or sign meta-transactions with their own key.
- **"Why pay a platform fee instead of calling `tUSD8.transfer` directly?"** Direct transfer requires `tQDAY` gas, has no spending limits, no CoP verification, no merchant checkout/webhooks, and exposes the main wallet key. Kyrin's fee (explicitly shown before signing) pays for sponsored gas, policy enforcement, and gateway infrastructure.
- **"What if my AI agent retries a timed-out HTTP 402 request?"** `CardVault` tracks `settledCharges[chargeId]` on-chain; any duplicate attempt reverts deterministically with `ChargeAlreadySettled`, preventing double charges.
- **Anti-personas (explicitly NOT built for):** Yield farmers / speculative DeFi traders looking for APY, or teams needing live cross-chain swaps/fiat bank offramps in v1.

---

## 6. Customer Language & Canonical Vocabulary

- **Use consistently:** `Treasury`, `Virtual Card`, `Human Card`, `Agent Card`, `Charge`, `Hosted Checkout`, `HTTP 402 / x402`, `Platform Fee`, `Verified Merchant (@handle)`, `Money Flow Tracker`, `Settled`, `Declined`, `Frozen`, `Revoked`.
- **Avoid:** Web3 hype words (*revolutionary, seamless, next-gen, blazing-fast, Web3 magic, paradigm, empower*), vague aliases (do not cycle between "budget", "mandate", "allowance", "sub-wallet" when referring to a `VirtualCard`).

---

## 7. Brand Voice

1. **Calm & Literal:** State exactly what happens to the money.
   - *Means:* `"Subtotal 10.00 tUSD8 + Platform Fee 0.05 tUSD8 = 10.05 tUSD8 total. 0 tQDAY gas required."`
   - *Does not mean:* `"Experience frictionless zero-gas next-generation payments!"`
2. **Sharp & Guarded:** Surface declined actions and risk controls plainly without panic.
   - *Means:* `"Declined: Daily limit reached. Remaining today: 1.50 tUSD8."`
   - *Does not mean:* `"Oops! Transaction failed: execution reverted 0x82b42900."`
3. **Developer-Respecting:** Show real endpoints, verifiable contract addresses, and honest limits.
   - *Means:* `"Aevum Testnet runs classical ECDSA today; CardVault routes signature checks through ISignatureVerifier to support QDay Phase 2 ML-DSA-65 when precompiles launch."`

---

## 8. Verified Proof Points & Pending Evidence

- **Architecture verified against Aevum Testnet (`44005`):** Shanghai EVM `solc 0.8.24` bytecode audit (`tools/check-shanghai.mjs`), live `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`) EIP-3009 fork tests passing against `https://rpc-test.qday.info`.
- `[NEED: Deployed and Blockscout-verified MerchantRegistry and CardVault addresses on QDay Aevum Chain 44005]`
- `[NEED: Real Aevum Testnet transaction hashes for depositWithAuthorization, Human Card settleCharge, Agent Card x402 settleCharge, and live DECLINED guardrail logs]`
- `[NEED: Foundry unit, fuzz, invariant, and fork test pass counts after contract implementation]`
- `[NEED: Public live deployment URL and <3-minute Demo Video link prior to DoraHacks submission]`
