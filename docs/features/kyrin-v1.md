# Kyrin v1 — Programmable Virtual Cards & Merchant Settlement on QDay Aevum

## Context & Goal

Kyrin is a two-sided stablecoin (`tUSD8`) payment platform on **QDay Aevum Testnet (Chain ID `44005`)** that unifies merchant monetization and controlled spending for both humans and autonomous AI agents.

- **Business & positioning context:** [`docs/product-context.md`](../product-context.md)
- **Canonical domain terms:** [`docs/glossary.md`](../glossary.md)
- **Settled architectural decisions:**
  - [`ADR-0001: Shared Multi-Token Treasury, Rule-Based Virtual Cards & Mainnet Seams`](../adr/0001-shared-multi-token-treasury-and-virtual-cards.md)
  - [`ADR-0002: 100% Gasless UX via Privy + Meta-Tx Relayer & Additive Platform Fee`](../adr/0002-gasless-relayer-privy-and-additive-platform-fee.md)
  - [`ADR-0003: Off-Chain Signed Charges, Self-Hosted Gateway + PostgreSQL 16, x402 & Tech Stack`](../adr/0003-offchain-charges-x402-postgres-and-self-hosted-stack.md)
- **Hackathon & network research:** [`docs/research/aevum-builder-challenge-1.md`](../research/aevum-builder-challenge-1.md), [`docs/research/qday-ecosystem-deep-dive.md`](../research/qday-ecosystem-deep-dive.md)

**Goal for v1:** Ship an end-to-end, production-grade payment rail where:
1. A business registers a verified `@handle` and creates one `Charge` via API or Merchant Console.
2. A spender logs in via Privy (email/social/passkey embedded wallet or external wallet), deposits `tUSD8` into their non-custodial `Treasury`, and issues scoped `Human Cards` and `Agent Cards` with **`0 tQDAY`** gas ever needed.
3. Both a human (via Hosted Checkout `/pay/[chargeId]`) and an AI agent (via HTTP `402` / `x402` using `KYRIN_AGENT_KEY`) settle the same `Charge` rail with transparent additive fee breakdown (`Subtotal + Platform Fee = Total`).
4. Every payment and blocked violation is visible in the **Money Flow Tracker** (`Treasury → Card → Merchant`), backed by verified on-chain contracts and live Aevum Testnet receipts.

---

## Behavior & Flows

### Flow 1 — Privy Onboarding & Gasless Treasury Top-Up / Withdrawal
1. User authenticates via **Privy** (email/Google/passkey auto-provisions an embedded wallet on Chain `44005`, or connects MetaMask/Rabby).
2. Frontend attaches the Privy JWT (`Authorization: Bearer <token>`) to Gateway API requests; backend verifies it via `@privy-io/node` (`privy.verifyAuthToken`).
3. **Deposit (`0 tQDAY`):** User enters a `tUSD8` amount (`6 decimals`) and signs an EIP-3009 `ReceiveWithAuthorization` typed-data message bound to `CardVault` with deterministic nonce `keccak256(abi.encode(address(cardVault), owner, salt))`. Gateway Relayer simulates and submits `CardVault.depositWithAuthorization(...)`. `treasuryBalance[owner][tUSD8]` increases atomically.
4. **Withdraw (`0 tQDAY` or direct):** Owner signs `WithdrawMeta` (relayed via `withdrawTreasuryWithSig`) or calls `withdrawTreasury` directly on-chain anytime, even when all cards are frozen or revoked.

### Flow 2 — Issuing & Controlling Human Cards and Agent Cards (100% Gasless)
1. Owner creates a card specifying: `cardType` (`HUMAN` | `AGENT`), `label` (stored in PostgreSQL metadata), `signer` address, `maxPerTx`, `dailyLimit`, `totalLimit`, `expiresAt`, and optional `merchantAllowlist` (list of `@handle` hashes).
   - For **Human Card:** `signer` defaults to the Owner's own wallet or a teammate's wallet address.
   - For **Agent Card:** Browser can generate a fresh ECDSA keypair client-side (or accept an operator-supplied public address). If generated client-side, the private key (`KYRIN_AGENT_KEY`) is displayed **once** to copy into the agent's `.env` and is **never transmitted to or stored by Kyrin's server**.
2. Owner signs `IssueCardMeta` (EIP-712) via Privy (`0 tQDAY`); Relayer calls `CardVault.issueCardWithSig(...)`. Card begins in `ACTIVE` state.
3. **Instant Controls:** Owner can toggle `FROZEN` / `ACTIVE` (`setCardFrozenWithSig`) or permanently `REVOKED` (`revokeCardWithSig`) in one signature (~1s finality on Aevum). Direct on-chain `setCardFrozen` / `revokeCard` remain available without the relayer.

### Flow 3 — Merchant Onboarding & Unified Charge Creation
1. A business registers a unique case-insensitive `@handle` (e.g., `@acme-api`) with `payoutAddress`, `quoteSigner` (can default to the merchant's Privy wallet or a dedicated backend quote-signing key managed for their Gateway API key), and `preferredToken` (`tUSD8`) via `MerchantRegistry.registerMerchantWithSig(...)` (gasless) or direct call.
2. Merchant generates an API Key (stored as SHA-256 hash in PostgreSQL, shown once) and configures a `webhookUrl` + `webhookSecret`.
3. Merchant (via external backend `POST /api/v1/charges` with `Authorization: Bearer kyrin_sk_...`, or via Merchant Console) creates a `Charge`: `{ amount, description, expiresInSeconds, metadata }`.
4. Gateway computes the transparent fee preview (`platformFee`, `feeBps`, `total`), generates a random 32-byte `chargeId`, produces the EIP-712 `ChargeQuote` signature, persists the `Charge` as `OPEN` in PostgreSQL, and returns both `checkoutUrl` (`/pay/<chargeId>`) and `x402` payment metadata.

### Flow 4 — Human Checkout (`/pay/[chargeId]`)
1. Buyer opens `/pay/[chargeId]`. Page displays verified Merchant `@handle` + `payoutAddress` (resolved live against `MerchantRegistry`), item description, explicit breakdown (`Subtotal`, `Kyrin Platform & Gas Fee (0.50%)`, `Total Charged`, `Gas: 0 tQDAY`), and expiration countdown.
2. Buyer logs in via Privy (if not already authenticated), selects an active `Human Card` whose signer matches their connected wallet, and clicks **Pay**.
3. Buyer signs `CardSpendIntent` (binding `cardId`, `chargeId`, `amount`, `maxFee`, `deadline`, `nonce`) — **1 signature, 0 `tQDAY`**.
4. Gateway Relayer simulates `CardVault.settleCharge(...)`, broadcasts legacy tx to Aevum `44005`, updates Charge to `SETTLED`, fires HMAC-signed `charge.settled` webhook to merchant, and shows the confirmed on-chain receipt + Blockscout tx link.

### Flow 5 — AI Agent Payment via HTTP `402` (`x402`)
1. An AI agent (e.g. our production-style TypeScript CLI/SDK client using `KYRIN_AGENT_KEY`) requests a paywalled merchant resource (including Kyrin's built-in real paid API demo endpoint `/api/demo-merchant/insight`).
2. Endpoint creates a `Charge` and replies **`HTTP 402 Payment Required`** with Base64-JSON `PAYMENT-REQUIRED` header containing `{ version: "2", scheme: "kyrin-card-exact", network: "eip155:44005", asset: TUSD8, chargeId, quote, merchantSignature, subtotal, platformFee, total, feeBps, settleEndpoint }`.
3. Agent performs local sanity checks (chain ID `44005`, price <= local budget), signs `CardSpendIntent` off-chain with `KYRIN_AGENT_KEY` (0 `tQDAY`, 0 `tUSD8` on the agent key), and retries the exact HTTP request with Base64-JSON `PAYMENT-SIGNATURE` header.
4. Kyrin Gateway / Facilitator simulates and settles `CardVault.settleCharge(...)`, fires merchant webhook, and returns **`HTTP 200 OK`** with the paid resource body + `PAYMENT-RESPONSE` header containing `{ txHash, explorerUrl, chargeId, settledTotal }`.

### Flow 6 — Guardrail Enforcement, Retries & `DECLINED` Audit Trail
- **Exceeded limits / frozen / revoked / expired / unallowed merchant / wrong fee / duplicate charge:** `CardVault.settleCharge` reverts deterministically with a typed custom error during Relayer's `eth_call` simulation.
  - **0 gas is spent**, on-chain state is untouched, and the Charge stays `OPEN`.
  - Gateway decodes the custom error into plain language (e.g., `"Daily limit reached: payment needs 10.05 tUSD8, only 2.00 tUSD8 remains today"`), writes a `DECLINED` record to PostgreSQL `declined_attempts`, and returns structured HTTP `402`/`403` to the caller.
- **Network timeout / Agent retry after settlement:** Because `settledCharges[chargeId]` is permanently stored on-chain, a retried `PAYMENT-SIGNATURE` for an already-settled `chargeId` cannot double-charge. Gateway detects `ChargeAlreadySettled` and (when signed by the same `cardId`) returns the idempotent receipt rather than charging again.

### Flow 7 — Money Flow Tracker (`Treasury → Card → Merchant`)
- Displays unified real-time cashflow for both Spenders (by Treasury & Card, filterable by `HUMAN` vs `AGENT` and `SETTLED` vs `DECLINED`) and Merchants (incoming `tUSD8` revenue broken down by Human vs Agent payers, webhook delivery status, and Blockscout links).
- Uses Blockscout Explorer API backfill from `DEPLOY_BLOCK` + `getLogsChunked` RPC tail (<= 1,000 blocks/call) merged with PostgreSQL `declined_attempts` and charge metadata.

---

## Contracts & Decisions

### 1. On-Chain Smart Contracts (Foundry · `solc 0.8.24` · `evm_version = "shanghai"`)

All contracts MUST compile cleanly for **Shanghai EVM** (`tools/check-shanghai.mjs` passes with 0 Cancun opcodes; never import OpenZeppelin `*Transient` modules; use `ReentrancyGuard` standard + `SafeERC20` + `ECDSA` + `EIP712`).

#### `ISignatureVerifier.sol` & `ECDSAVerifier.sol` (PQ-Ready Seam)
```solidity
interface ISignatureVerifier {
    function verify(address expectedSigner, bytes32 digest, bytes calldata signature) external view returns (bool);
}
```
`ECDSAVerifier` verifies standard 65-byte ECDSA signatures (`ECDSA.tryRecover`) with `expectedSigner != address(0)`.

#### `MerchantRegistry.sol`
- **Storage:**
  ```solidity
  struct Merchant {
      address owner;
      address payoutAddress;
      address quoteSigner;
      address preferredToken;
      bool active;
      string handle; // normalized lowercase display, e.g. "acme-api"
  }
  mapping(bytes32 => Merchant) public merchants;      // handleHash => Merchant
  mapping(address => uint256) public nonces;          // owner => meta-tx nonce
  ```
- **Entrypoints:**
  - `registerMerchant(string handle, address payoutAddress, address quoteSigner, address preferredToken)`
  - `registerMerchantWithSig(address owner, string handle, address payoutAddress, address quoteSigner, address preferredToken, uint256 deadline, bytes sig)`
  - `updateMerchant(...)` & `updateMerchantWithSig(...)` (owner can rotate `payoutAddress`, `quoteSigner`, `preferredToken`, or deactivate `active = false`)
  - `verifyMerchant(bytes32 handleHash, address payoutAddress, address quoteSigner) external view returns (bool)`
- **Events:** `MerchantRegistered(bytes32 indexed handleHash, address indexed owner, address payoutAddress, address quoteSigner, address preferredToken, string handle)`, `MerchantUpdated(...)`.
- **Invariants:** Handles are normalized lowercase ASCII (`[a-z0-9-]`, 3–32 chars), globally unique, never re-assignable to another owner, and zero addresses are rejected.

#### `CardVault.sol`
- **Core Structs & Storage:**
  ```solidity
  enum CardType { HUMAN, AGENT }

  struct VirtualCard {
      address owner;
      address signer;
      address token;
      CardType cardType;
      uint256 maxPerTx;          // 0 = unlimited up to daily/total
      uint256 dailyLimit;        // rolling 24h window (block.timestamp / 1 days)
      uint256 totalLimit;        // lifetime cap (0 = unlimited up to treasury)
      uint256 spentToday;
      uint64  lastSpendDay;
      uint256 totalSpent;
      uint64  expiresAt;         // 0 = no expiry
      bool    allowlistEnabled;
      bool    frozen;
      bool    revoked;
      uint256 spendNonce;
  }

  struct ChargeQuote {
      bytes32 chargeId;
      bytes32 merchantHandleHash;
      address token;
      address payoutAddress;
      uint256 amount;            // net merchant subtotal (6 decimals for tUSD8)
      uint64  expiresAt;
  }

  struct CardSpendIntent {
      bytes32 cardId;
      bytes32 chargeId;
      uint256 amount;            // must equal quote.amount
      uint256 maxFee;            // payer-approved max additive fee
      uint64  deadline;
      uint256 nonce;             // must equal card.spendNonce
  }

  struct SettlementReceipt {
      bytes32 cardId;
      bytes32 merchantHandleHash;
      address owner;
      address token;
      uint256 amount;
      uint256 fee;
      uint64  settledAt;
  }
  ```
- **Platform Fee Config:**
  - `uint16 public constant MAX_FEE_BPS = 500;` (5% immutable ceiling)
  - `uint16 public feeBps;` (initialized to `50` = `0.50%`)
  - `address public feeRecipient;`
  - `function quoteFee(uint256 amount) public view returns (uint256)` → `feeBps == 0 ? 0 : (amount * feeBps + 9_999) / 10_000` (ceiling division so micro-payments never silently round to 0 unless `feeBps == 0`).
- **Key Entrypoints (all state transitions available both directly by `owner` and gaslessly `*WithSig`):**
  - `deposit(address token, uint256 amount)`
  - `depositWithAuthorization(address token, address owner, uint256 amount, uint256 validAfter, uint256 validBefore, bytes32 salt, uint8 v, bytes32 r, bytes32 s)` — computes `nonce = depositAuthorizationNonce(owner, token, amount, salt)` and invokes EIP-3009 `receiveWithAuthorization` on `token`.
  - `withdrawTreasury(address token, address to, uint256 amount)` & `withdrawTreasuryWithSig(...)`
  - `issueCard(...)` & `issueCardWithSig(...)` (accepts initial `bytes32[] merchantAllowlist` array)
  - `setCardFrozen(bytes32 cardId, bool frozen)` & `setCardFrozenWithSig(...)`
  - `revokeCard(bytes32 cardId)` & `revokeCardWithSig(...)`
  - `setCardMerchantAllowlist(bytes32 cardId, bytes32[] handles, bool allowed)` & `setCardMerchantAllowlistWithSig(...)`
  - `settleCharge(ChargeQuote calldata quote, bytes calldata merchantSig, CardSpendIntent calldata intent, bytes calldata cardSig)`
- **Exact `settleCharge` Verification Order & Invariants:**
  1. `quote.amount > 0` and `quote.amount == intent.amount`
  2. `block.timestamp <= quote.expiresAt` (`QuoteExpired`) and `block.timestamp <= intent.deadline` (`IntentExpired`)
  3. `settledCharges[quote.chargeId].settledAt == 0` (`ChargeAlreadySettled`)
  4. `supportedTokens[quote.token]` (`UnsupportedToken`) and `card.token == quote.token` (`TokenMismatch`)
  5. Card checks: exists, `!card.revoked` (`CardRevoked`), `!card.frozen` (`CardFrozen`), `card.expiresAt == 0 || block.timestamp < card.expiresAt` (`CardExpired`), `intent.nonce == card.spendNonce` (`InvalidNonce`)
  6. Allowlist check: if `card.allowlistEnabled`, require `cardMerchantAllowed[cardId][quote.merchantHandleHash]` (`MerchantNotAllowed`)
  7. Signature checks via `signatureVerifier`:
     - Verify `merchantSig` recovers `merchant.quoteSigner` AND `merchantRegistry.verifyMerchant(quote.merchantHandleHash, quote.payoutAddress, merchant.quoteSigner)` (`MerchantNotVerified` / `InvalidMerchantSignature`)
     - Verify `cardSig` recovers `card.signer` (`InvalidCardSignature`)
  8. Fee & budget checks:
     - `uint256 fee = quoteFee(quote.amount);` require `fee <= intent.maxFee` (`FeeExceedsMax`)
     - `uint256 total = quote.amount + fee;`
     - Daily reset: `uint64 today = uint64(block.timestamp / 1 days);` if `today > card.lastSpendDay`, reset `spentToday = 0; lastSpendDay = today;`
     - Check `card.maxPerTx == 0 || total <= card.maxPerTx` (`MaxPerTxExceeded`)
     - Check `card.dailyLimit == 0 || card.spentToday + total <= card.dailyLimit` (`DailyLimitExceeded`)
     - Check `card.totalLimit == 0 || card.totalSpent + total <= card.totalLimit` (`TotalLimitExceeded`)
     - Check `treasuryBalance[card.owner][quote.token] >= total` (`InsufficientTreasuryBalance`)
  9. Effects before Interactions (CEI + `nonReentrant`):
     - Deduct `treasuryBalance[card.owner][quote.token] -= total`
     - Update `card.spentToday += total`, `card.totalSpent += total`, `card.spendNonce += 1`
     - Record `settledCharges[quote.chargeId] = SettlementReceipt(...)`
     - Call `_settleTransfer(quote.token, merchant.preferredToken, quote.amount, quote.payoutAddress)` (v1 enforces `payerToken == merchantToken` direct `safeTransfer`; Mainnet swap/bridge seam)
     - If `fee > 0`, `safeTransfer(feeRecipient, fee)`
     - Emit `ChargeSettled(chargeId, cardId, cardType, owner, merchantHandleHash, payoutAddress, token, amount, fee)`
- **Conservation Invariant:** At all times, `tUSD8.balanceOf(address(cardVault)) >= sum(treasuryBalance[owner][tUSD8])`.

### 2. Gateway API & `x402` Contracts (Next.js App Router + Zod + `@privy-io/node`)

All payloads validated with **Zod**; all monetary values transmitted as base-unit decimal strings (never JS floats) and parsed into `bigint`.

- **Auth boundaries:**
  - User routes (`/api/relay/*`, `/api/wallet/*`, `/api/merchant/keys`, `/api/merchant/profile`): require valid Privy JWT (`Authorization: Bearer <privy-token>`), verified via `privy.verifyAuthToken(token)` and checked against linked EVM wallet addresses.
  - External merchant API (`/api/v1/charges`): authenticates via Merchant API Key (`Authorization: Bearer kyrin_sk_...`, looked up by SHA-256 hash) OR authenticated Privy merchant owner in Console.
  - Public read routes: `GET /api/v1/charges/:id` (for Hosted Checkout), `GET /api/config` (chain `44005`, contract addresses, live `feeBps`), `GET /api/demo-merchant/insight` (HTTP `402` demo service).
- **Relayer endpoints (strictly whitelisted):**
  - `POST /api/relay/deposit` → simulates & relays `depositWithAuthorization`
  - `POST /api/relay/card` → simulates & relays `issueCardWithSig`, `setCardFrozenWithSig`, `revokeCardWithSig`, `setCardMerchantAllowlistWithSig`, `withdrawTreasuryWithSig`
  - `POST /api/relay/merchant` → simulates & relays `registerMerchantWithSig`, `updateMerchantWithSig`
  - `POST /api/relay/settle` → simulates & relays `settleCharge`; on simulated revert, decodes custom error, writes `declined_attempts` row, returns HTTP `402`/`403` with `{ code, message, declinedId }` and spends `0` gas.
- **Webhook delivery:** On every `SETTLED` charge with a configured `webhookUrl`, Gateway POSTs `{ event: "charge.settled", chargeId, merchantHandle, cardType, subtotal, platformFee, total, txHash, explorerUrl, settledAt }` signed with header `X-Kyrin-Signature: sha256=<HMAC-SHA256(body, webhookSecret)>` and logs status in `webhook_deliveries`.

### 3. PostgreSQL 16 Schema (Drizzle ORM + `pg`)

- `merchants`: `handle_hash (PK)`, `handle (unique)`, `owner_address`, `payout_address`, `quote_signer_address`, `managed_quote_key_enc` (encrypted server-side signer for API-created charges when merchant opts into Gateway signing), `webhook_url`, `webhook_secret`, `created_at`.
- `api_keys`: `id (PK)`, `merchant_handle_hash (FK)`, `key_prefix`, `key_hash (unique SHA-256)`, `label`, `revoked_at`, `created_at`.
- `charges`: `charge_id (PK bytes32 hex)`, `merchant_handle_hash (FK)`, `token_address`, `amount_base_units (text)`, `fee_base_units (text)`, `total_base_units (text)`, `description`, `status (OPEN|SETTLED|EXPIRED)`, `quote_json (jsonb)`, `merchant_signature`, `tx_hash`, `card_id`, `card_type`, `expires_at`, `settled_at`, `created_at`.
- `card_metadata`: `card_id (PK bytes32 hex)`, `owner_address`, `label`, `card_type`, `created_at` (human-readable card nicknames kept off-chain to save gas and avoid on-chain PII).
- `declined_attempts`: `id (PK)`, `charge_id`, `card_id`, `card_type`, `owner_address`, `merchant_handle_hash`, `attempted_amount (text)`, `error_code`, `reason_human`, `created_at`.
- `webhook_deliveries`: `id (PK)`, `charge_id (FK)`, `url`, `http_status`, `response_snippet`, `attempt_count`, `delivered_at`, `created_at`.

### 4. Frontend Application Architecture (Next.js App Router)

Organized cleanly using downward modular layers (`_components` → `_hooks` → `utils/` → `services/` → `integrations/` → `lib/`):
- **Privy + Viem integration:** `PrivyProvider` configured with `aevumTestnet` (`defineChain`, Chain ID `44005`, HTTPS RPC `https://rpc-test.qday.info`) as `defaultChain` and `supportedChains`, `embeddedWallets.ethereum.createOnLogin: "users-without-wallets"`.
- **State & Validation:** **Zustand** stores for Wallet/Cards state, Merchant Console state, and Money Flow filter/feed state; **Zod** schemas shared between forms and API handlers.
- **UI Primitives & Motion:** **shadcn/ui** base primitives + **GSAP** for interactive transitions/animations. *(Exact visual styling, color theme, and mascot placement are intentionally left open for founder-led frontend iteration.)*
- **Core Routes:**
  - `/` — Product overview, live Chain `44005` status & quick navigation
  - `/wallet` — Treasury balance, gasless deposit/withdraw, Human & Agent Card issuance/management, one-time `KYRIN_AGENT_KEY` reveal, Freeze/Revoke
  - `/activity` — **Money Flow Tracker** (`Treasury → Card → Merchant`, `SETTLED` + `DECLINED` timeline, Human vs Agent filters, explorer links)
  - `/merchant` — Merchant `@handle` registration, API Key & Webhook manager, Create Charge form, incoming revenue & Human/Agent breakdown
  - `/pay/[chargeId]` — Hosted Checkout page (verified `@handle`, transparent `Subtotal + Fee = Total`, 1-click gasless Human Card payment & live receipt)

---

## Verification Seams

1. **Smart Contract Unit, Fuzz & Invariant Seam (`forge test`):**
   - Test every `MerchantRegistry` and `CardVault` path directly and via `*WithSig` meta-tx.
   - Negative/security cases carry equal weight: caller-supplied amount tampering, forged merchant/card signatures, expired quotes/intents/cards, fee > `maxFee`, `maxPerTx` / `dailyLimit` (plus 24h rollover) / `totalLimit` / `InsufficientTreasuryBalance`, `CardFrozen`, `CardRevoked`, `MerchantNotAllowed`, `ChargeAlreadySettled` replay, cross-chain domain replay, unauthorized `withdrawTreasury`.
   - Stateful invariant test asserting `tUSD8.balanceOf(cardVault) >= sum(treasuryBalances)` and zero dust/leakage.
2. **Shanghai Bytecode Gate (`make build`):**
   - `node tools/check-shanghai.mjs contracts/out` passes with 0 Cancun opcodes (`MCOPY`, `TSTORE`, `TLOAD`, `BLOBHASH`).
3. **Live Aevum Fork Seam (`make test-fork`):**
   - Foundry fork tests against real `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`) on `https://rpc-test.qday.info` proving real EIP-3009 `depositWithAuthorization` + full `settleCharge` fee split.
4. **Gateway, `x402`, Relayer & PostgreSQL Integration Seam:**
   - End-to-end tests against local Shanghai Anvil fork + PostgreSQL verifying: Privy auth guard, `POST /api/v1/charges`, `HTTP 402` → `PAYMENT-SIGNATURE` → `200 OK` + `PAYMENT-RESPONSE`, HMAC webhook delivery, and simulated revert → `DECLINED` log with 0 gas spent.
5. **Live Chain `44005` Deployment & Verification Seam:**
   - Deployed `ECDSAVerifier`, `MerchantRegistry`, and `CardVault` verified on Blockscout (`explorer-test.qday.info/?tab=contract`), live `tUSD8` transactions recorded for deposit, Human Card checkout, Agent Card `x402`, and `DECLINED` guardrail defense, documented in `JUDGE.md` and `README.md`.

---

## Out of Scope (v1 Explicit Non-Goals)

- **No live DEX swaps or cross-chain bridges in v1** (only the multi-token storage and `_settleTransfer` seam are built; Q-Swap/AggLayer adapters follow on QDay Mainnet `44002`).
- **No ERC-4337 bundler/paymaster dependency in v1** (QDay's public paymaster is not officially supported on Aevum Testnet).
- **No experimental on-chain ML-DSA-65 verification in v1** (only the `ISignatureVerifier` adapter seam is built; native precompile plugs in during QDay Phase 2 in 2027).
- **No custodial storage of `KYRIN_AGENT_KEY`** on Kyrin's backend.
- **No prescribed visual styling / color palette in this spec** (owned by the founder during frontend pairing).
- **No fiat bank on-ramp/off-ramp or KYC/KYB flows.**
