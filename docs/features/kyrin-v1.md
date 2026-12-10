# Kyrin v1 — Programmable Virtual Cards & Merchant Settlement on QDay Aevum

## Context & Goal

Kyrin is a two-sided stablecoin (`tUSD8`) payment platform on **QDay Aevum Testnet (Chain ID `44005`)** that unifies merchant monetization and controlled spending for both humans and autonomous AI agents.

- **Business & positioning context:** [`docs/product-context.md`](../product-context.md)
- **Canonical domain terms:** [`docs/glossary.md`](../glossary.md)
- **Visual architecture & state diagrams:** [`docs/diagrams/README.md`](../diagrams/README.md) ([System Architecture](../diagrams/system-architecture.html), [Off-Chain ↔ On-Chain State Schema](../diagrams/state-schema.html), [Card & Charge Lifecycle States](../diagrams/lifecycle-states.html), [End-to-End Flows](../diagrams/end-to-end-flows.html))
- **Settled architectural decisions:**
  - [`ADR-0001: Shared Multi-Token Treasury, Rule-Based Virtual Cards & Mainnet Seams`](../adr/0001-shared-multi-token-treasury-and-virtual-cards.md)
  - [`ADR-0002: 100% Gasless UX via Privy + Meta-Tx Relayer & Additive Platform Fee`](../adr/0002-gasless-relayer-privy-and-additive-platform-fee.md)
  - [`ADR-0003: Off-Chain Signed Charges, Self-Hosted Gateway + PostgreSQL 16, x402 & Tech Stack`](../adr/0003-offchain-charges-x402-postgres-and-self-hosted-stack.md)
- **Hackathon & network research:** [`docs/research/aevum-builder-challenge-1.md`](../research/aevum-builder-challenge-1.md), [`docs/research/qday-ecosystem-deep-dive.md`](../research/qday-ecosystem-deep-dive.md)

**Goal for v1:** Ship an end-to-end, production-grade payment rail where:
1. A business registers a verified `@handle` and creates one `Charge` via API or Merchant Console (`/merchant/charges`).
2. A spender logs in via Privy (email/social/passkey embedded wallet or external wallet), deposits `tUSD8` into their non-custodial `Treasury` (`/balance`), and issues scoped `Human Cards` and `Agent Cards` (`/cards`, `/agents`) with **`0 tQDAY`** gas ever needed.
3. Both a human (via Hosted Checkout `/pay/[chargeId]`) and an AI agent (via HTTP `402` / `x402` using `KYRIN_AGENT_KEY`) settle the same `Charge` rail with transparent additive fee breakdown (`Subtotal + Platform Fee = Total`).
4. Every inflow, outflow, and 0-gas blocked violation is visible in `/transactions` (`IN` / `OUT` / `BLOCKED`), `/overview`, and `/merchant/analytics`, backed by verified on-chain contracts and live Aevum Testnet receipts.

---

## Behavior & Flows

### Flow 1 — Privy Onboarding & Gasless Treasury Top-Up / Withdrawal (`/balance`)
1. User authenticates via **Privy** (email/Google/passkey auto-provisions an embedded wallet on Chain `44005`, or connects MetaMask/Rabby).
2. Frontend attaches the Privy JWT (`Authorization: Bearer <token>`) to Gateway API requests; backend verifies it via `@privy-io/node` (`privy.verifyAuthToken`).
3. **Deposit (`0 tQDAY`):** User enters a `tUSD8` amount (`6 decimals`) and signs an EIP-3009 `ReceiveWithAuthorization` typed-data message bound to `CardVault` with deterministic nonce `keccak256(abi.encode(address(cardVault), owner, token, amount, salt))`. Gateway Relayer simulates and submits `CardVault.depositWithAuthorization(...)` (non-EIP-3009 tokens on Mainnet/other EVM chains use `depositWithPermit` or direct `deposit`). `treasuryBalance[owner][token]` increases atomically and Gateway writes a `TREASURY_DEPOSIT` (`IN`) row to `ledger_events`.
4. **Withdraw (`0 tQDAY` or direct):** Owner signs `WithdrawMeta` (relayed via `withdrawTreasuryWithSig`) or calls `withdrawTreasury` directly on-chain anytime, even when all cards are frozen or revoked, recording a `TREASURY_WITHDRAW` (`OUT`) row.

### Flow 2 — Issuing & Controlling Human Cards and Agent Cards (3-Step Flow · `/cards`, `/cards/[cardId]`, `/agents`)
1. Owner creates a card via the 3-step stepper specifying: `cardType` (`HUMAN` | `AGENT`), `label`, `token` (`tUSD8` live; Mainnet tokens visibly marked `Coming soon on Mainnet`), `signer` address, `maxPerTx`, `dailyLimit`, `totalLimit`, `expiresAt`, and optional `@handle` allowlist tags (entered via `@`-prefixed badge input).
   - For **Human Card:** `signer` defaults to the Owner's own wallet or a teammate's wallet address.
   - For **Agent Card:** Browser can generate a fresh ECDSA keypair client-side (or accept an operator-supplied public address). If generated client-side, the private key (`KYRIN_AGENT_KEY`) is displayed **once** to copy into the agent's `.env` and is **never transmitted to or stored by Kyrin's server**.
2. Owner signs `IssueCardMeta` (EIP-712) via Privy (`0 tQDAY`); Relayer calls `CardVault.issueCardWithSig(...)`, atomically inserts the mirrored `virtual_cards` row (including off-chain `label` and human-readable `allowlist_handles` JSONB), and begins the card in `ACTIVE` state.
3. **Instant Controls (`/cards/[cardId]`):** Owner views 3D metallic card details, utilization meters, and card-scoped activity; toggles `FROZEN` / `ACTIVE` (`setCardFrozenWithSig`) or permanently `REVOKED` (`revokeCardWithSig`) in one signature (~1–2s finality on Aevum). Direct on-chain `setCardFrozen` / `revokeCard` remain available without the relayer.

### Flow 3 — Merchant Onboarding, Analytics & Unified Charge Creation (`/merchant`, `/merchant/analytics`, `/merchant/charges`, `/merchant/developers`)
1. A business registers a unique case-insensitive `@handle` (e.g., `@acme-api`) with `payoutAddress`, `quoteSigner` (can default to the merchant's Privy wallet or a dedicated backend quote-signing key managed for their Gateway API key), and `preferredToken` (`tUSD8`) via `MerchantRegistry.registerMerchantWithSig(...)` (gasless) or direct call.
2. Merchant generates an API Key (stored as SHA-256 hash in PostgreSQL, shown once) and configures a `webhookUrl` + `webhookSecret` in `/merchant/developers`.
3. Merchant (via external backend `POST /api/v1/charges` with `Authorization: Bearer kyrin_sk_...`, or via `/merchant/charges`) creates a `Charge`: `{ amount, description, expiresInSeconds, metadata }`.
4. Gateway computes the transparent fee preview (`platformFee`, `feeBps`, `total`), generates a random 32-byte `chargeId`, produces the EIP-712 `ChargeQuote` signature, persists the `Charge` as `OPEN` in PostgreSQL, and returns both `checkoutUrl` (`/pay/<chargeId>`) and `x402` payment metadata.
5. `/merchant/analytics` aggregates revenue, Human vs Agent split, and settlement counts over `7D`/`14D`/`30D` filterable by `chain_id` and `token`.

### Flow 4 — Human Checkout (`/pay/[chargeId]`)
1. Buyer opens `/pay/[chargeId]`. Page displays verified Merchant `@handle` + `payoutAddress` (resolved live against `MerchantRegistry`), item description, explicit breakdown (`Subtotal`, `Kyrin Platform & Gas Fee (0.50%)`, `Total Charged`, `Gas: 0 tQDAY`), and expiration countdown.
2. Buyer logs in via Privy (if not already authenticated). No card is pre-selected by default; buyer opens the bounded scrollable `HumanCardPickerDialog` (filtered to active `HUMAN` cards matching the charge's `(chain_id, token_address)` and connected signer), selects a card, and clicks **Pay**.
3. Buyer signs `CardSpendIntent` (binding `cardId`, `chargeId`, `amount`, `maxFee`, `deadline`, `nonce`) — **1 signature, 0 `tQDAY`**.
4. Gateway Relayer simulates `CardVault.settleCharge(...)`, broadcasts legacy tx to Aevum `44005`, atomically updates `charges`, `virtual_cards`, and `ledger_events` (`OUT` / `CHARGE_SETTLED`), fires HMAC-signed `charge.settled` webhook to merchant, and shows the confirmed on-chain receipt + Blockscout tx link.

### Flow 5 — AI Agent Payment via HTTP `402` (`x402`)
1. An AI agent (e.g. our production-style TypeScript CLI/SDK client using `KYRIN_AGENT_KEY`, or the live test bench on `/agents` & `/cards/[cardId]`) requests a paywalled merchant resource (including Kyrin's built-in paid API demo endpoint `/api/demo-merchant/insight`).
2. Endpoint creates a `Charge` and replies **`HTTP 402 Payment Required`** with Base64-JSON `PAYMENT-REQUIRED` header containing `{ version: "2", scheme: "kyrin-card-exact", network: "eip155:44005", asset: TUSD8, chargeId, quote, merchantSignature, subtotal, platformFee, total, feeBps, settleEndpoint }`.
3. Agent performs local sanity checks (chain ID `44005`, price <= local budget), signs `CardSpendIntent` off-chain with `KYRIN_AGENT_KEY` (0 `tQDAY`, 0 `tUSD8` on the agent key), and retries the exact HTTP request with Base64-JSON `PAYMENT-SIGNATURE` header.
4. Kyrin Gateway / Facilitator simulates and settles `CardVault.settleCharge(...)`, updates PostgreSQL projections, fires merchant webhook, and returns **`HTTP 200 OK`** with the paid resource body + `PAYMENT-RESPONSE` header containing `{ txHash, explorerUrl, chargeId, settledTotal }`.

### Flow 6 — Guardrail Enforcement, Retries & `DECLINED` (`BLOCKED`) Audit Trail
- **Exceeded limits / frozen / revoked / expired / unallowed merchant / wrong fee / duplicate charge:** `CardVault.settleCharge` reverts deterministically with a typed custom error during Relayer's `eth_call` simulation.
  - **0 gas is spent**, on-chain state is untouched, and the Charge stays `OPEN`.
  - Gateway decodes the custom error into plain language (e.g., `"Daily limit reached: payment needs 10.05 tUSD8, only 2.00 tUSD8 remains today"`), writes a `BLOCKED` / `CHARGE_DECLINED` row to PostgreSQL `ledger_events`, and returns structured HTTP `402`/`403` to the caller.
- **Network timeout / Agent retry after settlement:** Because `settledCharges[chargeId]` is permanently stored on-chain, a retried `PAYMENT-SIGNATURE` for an already-settled `chargeId` cannot double-charge. Gateway detects `ChargeAlreadySettled` and (when signed by the same `cardId`) returns the idempotent receipt rather than charging again.

### Flow 7 — Transactions Ledger & Overview Analytics (`/transactions`, `/overview`)
- `/transactions` renders the unified direction-tagged ledger (`IN` deposits, `OUT` withdrawals & settled spends, `BLOCKED` 0-gas guardrail rejections) from `ledger_events`, filterable by direction, `HUMAN` vs `AGENT`, card, and search query, with Blockscout tx links.
- `/overview` combines live Treasury balance, active card count, and SQL-aggregated Chart.js spend & inflow timelines (`7D`/`14D`/`30D`).
- Background **Hybrid Indexer** backfills from `DEPLOY_BLOCK` via Blockscout Explorer API + reconciles recent blocks via `getLogsChunked` (<= 1,000 blocks/call) tracked in `indexer_cursors`, explicitly ignoring zero-value ERC-20 transfers per QDay safety guidance.

---

## Contracts & Decisions

### 1. On-Chain Smart Contracts (Hardhat 2 + `viem` TypeScript · `solc 0.8.24` · `evmVersion = "shanghai"`)

All contracts MUST compile cleanly for **Shanghai EVM** (`node tools/check-shanghai.mjs` passes with 0 Cancun opcodes against Hardhat artifacts; never import OpenZeppelin `*Transient` modules; use `ReentrancyGuard` standard + `SafeERC20` + `ECDSA` + `EIP712`). All chain/token dependencies are constructor-injected (zero hardcoded addresses or chain IDs) so the exact same bytecode deploys to QDay Aevum (`44005`), QDay Mainnet (`44002`), Base, Arbitrum, or any EVM chain.

#### `ISignatureVerifier.sol` & `ECDSAVerifier.sol` (PQ / Smart-Account Ready Seam)
```solidity
interface ISignatureVerifier {
    function verify(address expectedSigner, bytes32 digest, bytes calldata signature) external view returns (bool);
}
```
`ECDSAVerifier` verifies standard 65-byte ECDSA signatures (`ECDSA.tryRecover`) with `expectedSigner != address(0)`. Swappable by vault owner to QDay Phase 2 ML-DSA-65 precompile or ERC-1271 smart-wallet verifier later.

#### `ISettlementRouter.sol` (External Multi-Token / Cross-Chain Swap & Bridge Seam)
```solidity
interface ISettlementRouter {
    function settle(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        address recipient,
        bytes calldata routeData
    ) external returns (uint256 amountOut);
}
```
Initialized to `address(0)` in v1. Same-token settlements (`quote.token == merchant.preferredToken`) **never** touch `settlementRouter` and execute native `SafeERC20.safeTransfer` directly. Cross-token or cross-chain settlements delegate to `settlementRouter` once configured on Mainnet without redeploying `CardVault`.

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
- **Constructor Injection (Chain/Token Agnostic):**
  `constructor(address initialToken, address feeRecipient_, address merchantRegistry_, address signatureVerifier_, address settlementRouter_)`
  (allowlists `initialToken` automatically; `settlementRouter_` may be `address(0)`).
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
- **Key Entrypoints (direct `msg.sender` + gasless `*WithSig`):**
  - **Triple-Mode Deposits:**
    - `deposit(address token, uint256 amount)` (standard ERC-20 `approve + transferFrom`)
    - `depositWithAuthorization(address token, address owner, uint256 amount, uint256 validAfter, uint256 validBefore, bytes32 salt, uint8 v, bytes32 r, bytes32 s)` (EIP-3009 `receiveWithAuthorization` with parameter-bound nonce)
    - `depositWithPermit(address token, address owner, uint256 amount, uint256 deadline, uint8 v, bytes32 r, bytes32 s)` (EIP-2612 `permit` + `safeTransferFrom`)
  - `withdrawTreasury(address token, address to, uint256 amount)` & `withdrawTreasuryWithSig(...)`
  - `issueCard(...)` & `issueCardWithSig(...)` (accepts initial `bytes32[] merchantAllowlist`, emits `CardIssued` including `bytes32[] initialAllowlist` and `uint64 createdAt` for full off-chain reconstructability)
  - `setCardFrozen(bytes32 cardId, bool frozen)` & `setCardFrozenWithSig(...)`
  - `revokeCard(bytes32 cardId)` & `revokeCardWithSig(...)`
  - `setCardMerchantAllowlist(bytes32 cardId, bytes32[] handles, bool allowed)` & `setCardMerchantAllowlistWithSig(...)`
  - `settleCharge(ChargeQuote calldata quote, bytes calldata merchantSig, CardSpendIntent calldata intent, bytes calldata cardSig)`
  - Admin config (owner-gated): `setSupportedToken(address token, bool supported)`, `setSettlementRouter(address router)`, `setSignatureVerifier(address verifier)`, `setFeeConfig(uint16 newFeeBps, address newRecipient)`.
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
     - **Settlement routing:** If `quote.token == merchant.preferredToken`, execute direct `IERC20(quote.token).safeTransfer(quote.payoutAddress, quote.amount)`. Otherwise require `address(settlementRouter) != address(0)` (`SettlementRouterNotConfigured`), `forceApprove(address(settlementRouter), quote.amount)`, call `settlementRouter.settle(...)`, and reset approval to `0`.
     - If `fee > 0`, `safeTransfer(feeRecipient, fee)`
     - Emit `ChargeSettled(chargeId, cardId, cardType, owner, merchantHandleHash, payoutAddress, token, amount, fee)`
- **Conservation Invariant:** At all times for every supported token, `IERC20(token).balanceOf(address(cardVault)) >= sum(treasuryBalance[owner][token])`.

### 2. Gateway API & `x402` Contracts (Next.js App Router + Zod + `@privy-io/node`)

All payloads validated with **Zod**; all monetary values transmitted as base-unit decimal strings (never JS floats) and parsed into `bigint`.

- **Auth boundaries:**
  - User routes (`/api/relay/*`, `/api/overview/analytics`, `/api/balance`, `/api/cards`, `/api/cards/:cardId`, `/api/transactions`, `/api/merchant/profile`, `/api/merchant/analytics`, `/api/merchant/keys`): require valid Privy JWT (`Authorization: Bearer <privy-token>`), verified via `privy.verifyAuthToken(token)` and checked against linked EVM wallet addresses.
  - External merchant API (`/api/v1/charges`): authenticates via Merchant API Key (`Authorization: Bearer kyrin_sk_...`, looked up by SHA-256 hash) OR authenticated Privy merchant owner in Console.
  - Public read routes: `GET /api/v1/charges/:id` (for Hosted Checkout), `GET /api/config` (active chain/token matrix, contract addresses, live `feeBps`), `GET /api/demo-merchant/insight` (HTTP `402` demo service).
- **Read & Analytics routes (backed by PostgreSQL projections):**
  - `GET /api/overview/analytics?range=7d|14d|30d&chainId=44005&token=...`
  - `GET /api/cards?type=HUMAN|AGENT&status=...&q=...&cursor=...&limit=8` & `GET /api/cards/:cardId`
  - `GET /api/transactions?direction=IN|OUT|BLOCKED&cardType=HUMAN|AGENT&cursor=...`
  - `GET /api/merchant/analytics?range=7d|14d|30d&chainId=44005&token=...`
- **Relayer endpoints (strictly whitelisted, atomic write-through on success):**
  - `POST /api/relay/deposit` → simulates & relays `depositWithAuthorization` (EIP-3009) or `depositWithPermit` (EIP-2612), writes `ledger_events` (`IN` / `TREASURY_DEPOSIT`)
  - `POST /api/relay/card` → simulates & relays `issueCardWithSig`, `setCardFrozenWithSig`, `revokeCardWithSig`, `setCardMerchantAllowlistWithSig`, `withdrawTreasuryWithSig`, atomically updates `virtual_cards` & `ledger_events`
  - `POST /api/relay/merchant` → simulates & relays `registerMerchantWithSig`, `updateMerchantWithSig`, atomically updates `merchants`
  - `POST /api/relay/settle` → simulates & relays `settleCharge`; on success atomically updates `charges`, `virtual_cards`, and `ledger_events` (`OUT` / `CHARGE_SETTLED`); on simulated revert, decodes custom error, writes `BLOCKED` / `CHARGE_DECLINED` row to `ledger_events`, returns HTTP `402`/`403` with `{ code, message, declinedId }` and spends `0` gas.
- **Webhook delivery:** On every `SETTLED` charge with a configured `webhookUrl`, Gateway POSTs `{ event: "charge.settled", chargeId, merchantHandle, cardType, subtotal, platformFee, total, txHash, explorerUrl, settledAt }` signed with header `X-Kyrin-Signature: sha256=<HMAC-SHA256(body, webhookSecret)>` and logs status in `webhook_deliveries`.

### 3. PostgreSQL 16 Schema (Drizzle ORM + `pg` · Multi-Chain Keyed by `chain_id`)

See [`docs/diagrams/state-schema.html`](../diagrams/state-schema.html) for full column relationships and on-chain mapping. All 8 tables are keyed by `chain_id`:
- `supported_assets`: `(chain_id, token_address) PK`, `symbol`, `decimals`, `supports_eip3009`, `supports_eip2612`, `status (LIVE|COMING_SOON)`.
- `merchants`: `(chain_id, handle_hash) PK`, `handle (unique per chain)`, `owner_address`, `payout_address`, `quote_signer_address`, `managed_quote_key_enc`, `preferred_token`, `webhook_url`, `webhook_secret`, `active`, `created_at`.
- `api_keys`: `id (PK)`, `chain_id`, `merchant_handle_hash (FK)`, `label`, `key_prefix`, `key_hash (unique SHA-256)`, `revoked_at`, `created_at`.
- `virtual_cards`: `(chain_id, card_id) PK`, `owner_address`, `signer_address`, `token_address`, `card_type (HUMAN|AGENT)`, `label`, `last4`, `max_per_tx_base_units`, `daily_limit_base_units`, `total_limit_base_units`, `spent_today_base_units`, `last_spend_day`, `total_spent_base_units`, `spend_nonce`, `allowlist_enabled`, `allowlist_handles (jsonb)`, `frozen`, `revoked`, `expires_at`, `created_at`, `updated_at`.
- `charges`: `charge_id (PK bytes32 hex)`, `chain_id`, `merchant_handle_hash (FK)`, `token_address`, `token_symbol`, `subtotal_base_units (text)`, `fee_base_units (text)`, `total_base_units (text)`, `fee_bps`, `description`, `status (OPEN|SETTLED|EXPIRED)`, `quote_json (jsonb)`, `merchant_signature`, `payer_owner_address`, `card_id`, `card_type`, `tx_hash`, `expires_at`, `settled_at`, `created_at`.
- `ledger_events`: `id (PK)`, `chain_id`, `owner_address`, `token_address`, `direction (IN|OUT|BLOCKED)`, `kind (TREASURY_DEPOSIT|TREASURY_WITHDRAW|CHARGE_SETTLED|CHARGE_DECLINED)`, `status (SETTLED|DECLINED)`, `card_id`, `card_type`, `merchant_handle`, `charge_id`, `subtotal_base_units`, `fee_base_units`, `total_base_units`, `tx_hash`, `block_number`, `error_code`, `reason_human`, `created_at`.
- `webhook_deliveries`: `id (PK)`, `charge_id (FK)`, `event`, `url`, `http_status`, `signature_header`, `attempt_count`, `response_snippet`, `delivered_at`, `created_at`.
- `indexer_cursors`: `(chain_id, contract_address) PK`, `last_synced_block`, `updated_at`.

### 4. Frontend Application Architecture (Next.js App Router · Phase 1 Approved)

Organized cleanly using downward modular layers (`_components` → `_hooks` → `utils/` → `services/` → `integrations/` → `lib/`), isolated behind [`KyrinGatewayAdapter`](../../web/src/services/kyrinAdapter.ts):
- **Privy + Viem integration (Phase 2 `#6`):** `PrivyProvider` configured with `aevumTestnet` (`defineChain`, Chain ID `44005`, HTTPS RPC `https://rpc-test.qday.info`) as `defaultChain` and `supportedChains`, `embeddedWallets.ethereum.createOnLogin: "users-without-wallets"`.
- **State, Validation, Charts & Motion:** **Zustand** store, **Zod** schemas, **shadcn/ui** (Radix UI) primitives, **Chart.js** (`react-chartjs-2`), **GSAP** animations.
- **Finalized Routes (10 App Pages + Landing + Hosted Checkout):**
  - `/` — Editorial Kyrin landing page with layered mascot & progressive blur hero
  - `/overview` — Personal dashboard overview with live `tUSD8` Treasury summary and Chart.js cashflow analytics
  - `/balance` (legacy `/wallet` redirects here) — Multi-token Treasury balance table (`tUSD8` live; Mainnet assets visibly disabled `Coming soon on Mainnet`), gasless deposit & withdraw modals
  - `/cards` — Standalone metallic 3D virtual cards (8-card initial render + scroll lazy load, Radix filters) + 3-step `IssueCardModal` with `@handle` badge tag input (`HandleTagInput`)
  - `/cards/[cardId]` — Card detail page with 3D flip, utilization meters, instant Freeze switch, Revoke confirmation, allowlist display, and card-scoped activity/x402 bench
  - `/transactions` (legacy `/activity` redirects here) — Direction-tagged **Money Flow Ledger** (`IN`, `OUT`, `BLOCKED`), Human vs Agent filters, decoded guardrail reasons, and explorer links
  - `/agents` — Dedicated AI Agent workspace (Active Agent Cards, one-time `KYRIN_AGENT_KEY` flow, live `x402` simulator & CLI snippet)
  - `/merchant` — Merchant profile & `@handle` registration overview
  - `/merchant/analytics` — Merchant revenue analytics (`7D`/`14D`/`30D`, Token & Network filters, 3 Chart.js charts: revenue trend, Human vs Agent volume, settlement count)
  - `/merchant/charges` — Unified Charge creation form & live charge table with shareable `/pay/[chargeId]` links
  - `/merchant/developers` — API key issuance/revocation (`kyrin_sk_...`), Webhook URL/HMAC secret settings, delivery log
  - `/pay/[chargeId]` — Hosted Checkout page (verified `@handle`, transparent `Subtotal + Fee = Total`, default-empty single metallic card slot + bounded scrollable `HumanCardPickerDialog`, 1-click gasless settlement & receipt)

---

## Verification Seams

1. **Smart Contract Unit, Property & Conservation Invariant Seam (`pnpm --filter contracts test` — Hardhat 2 + `viem`):**
   - Test every `MerchantRegistry`, `ECDSAVerifier`, and `CardVault` path directly and via `*WithSig` meta-tx, including all 3 deposit modes (`deposit`, EIP-3009 `depositWithAuthorization`, EIP-2612 `depositWithPermit`) and `ISettlementRouter` mock cross-token path.
   - Negative/security cases carry equal weight: caller-supplied amount tampering, forged merchant/card signatures, expired quotes/intents/cards, fee > `maxFee`, `maxPerTx` / `dailyLimit` (plus 24h rollover) / `totalLimit` / `InsufficientTreasuryBalance`, `CardFrozen`, `CardRevoked`, `CardExpired`, `MerchantNotAllowed`, `MerchantNotVerified`, `ChargeAlreadySettled` replay, cross-chain domain replay, unauthorized `withdrawTreasury`, `SettlementRouterNotConfigured`.
   - Conservation invariant test asserting `token.balanceOf(cardVault) >= sum(treasuryBalances)` across randomized multi-actor sequences.
2. **Shanghai Bytecode Gate (`pnpm check:shanghai`):**
   - `node tools/check-shanghai.mjs` (adapted for Hardhat `contracts/artifacts/src`) passes with 0 Cancun opcodes (`MCOPY`, `TSTORE`, `TLOAD`, `BLOBHASH`, `BLOBBASEFEE`).
3. **Full Local Hardhat Node Automated E2E Seam (`#5` — Tier 1 before Testnet):**
   - Automated E2E test suite running against local `npx hardhat node` (`127.0.0.1:8545`, `MocktUSD8` EIP-3009 + deployed Kyrin contracts) + local `postgres:16-alpine` + Kyrin Gateway verifying: Privy JWT guard, gasless deposit, 3-step card issuance, `POST /api/v1/charges`, Human Checkout settlement, Agent `x402` (`402 → 200`), HMAC webhook delivery, idempotent retry (no double-charge), 0-gas `BLOCKED`/`DECLINED` log, instant freeze/revoke, and Hybrid Indexer reconciliation.
4. **Live Chain `44005` Deployment, Coolify Staging & Verification Seam (`#6`–`#7` — Tier 2):**
   - Deploy `ECDSAVerifier`, `MerchantRegistry`, and `CardVault` to Chain `44005` via Hardhat (legacy tx) and verify all source code on Blockscout (`explorer-test.qday.info/?tab=contract`).
   - Run Coolify staging (`development-kyrin.rezacrown.fun`: `web` + `gateway` + `postgres`) directly against Aevum `44005` with live Privy auth & real `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`), record live tx hashes for happy paths and guardrail defense, and document in `JUDGE.md` and `README.md`.

---

## Out of Scope (v1 Explicit Non-Goals)

- **No live DEX swaps or cross-chain bridges in v1** (only the multi-token storage and external `ISettlementRouter` seam are built with `settlementRouter = address(0)` default; Q-Swap/AggLayer/Uniswap adapters plug in post-hackathon without vault redeployment).
- **No hosted local blockchain container on Coolify** (local Hardhat node is used for automated E2E in Tier 1; Coolify staging connects directly to QDay Aevum Testnet `44005`).
- **No ERC-4337 bundler/paymaster dependency in v1** (QDay's public paymaster is not officially supported on Aevum Testnet).
- **No experimental on-chain ML-DSA-65 verification in v1** (only the `ISignatureVerifier` adapter seam is built; native precompile plugs in during QDay Phase 2 in 2027).
- **No custodial storage of `KYRIN_AGENT_KEY`** on Kyrin's backend.
- **No fiat bank on-ramp/off-ramp or KYC/KYB flows.**
