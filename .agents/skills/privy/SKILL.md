---
name: privy
description: "MANDATORY skill when developing, configuring, or integrating Privy authentication, embedded wallets, server-side wallets, smart accounts, financial flows, and autonomous AI agent wallets across EVM, Solana, and other chains. Instructs the agent to dynamically fetch live documentation via read_url_content for real-time schemas, SDK methods, and guides, while strictly enforcing security invariants, authorization policies, and anti-patterns."
---

# Privy Development & Integration Skill

Privy is an end-to-end user identity and wallet infrastructure platform enabling seamless onboarding via email, SMS, social logins, passkeys, and external wallets, paired with self-custodial embedded wallets (secured by AWS Nitro Enclaves / TEEs), server-managed wallets, smart accounts (ERC-4337 / EIP-7702), financial flows (fiat/crypto onramps, swaps, yield vaults, cards), and fine-grained authorization policies.

---

## 1. Autonomous Agent Live Fetching Protocol

> ⚡ **DIRECT-FETCH ON-DEMAND ARCHITECTURE:**
> To guarantee zero hallucinated endpoints, updated SDK signatures, and complete API schemas without bloating context, this skill operates as a **dynamic documentation directory**.
>
> **Rules for Agents:**
> 1. **Do not guess SDK methods or REST payload schemas:** Look up the relevant focus area in the tables below and fetch the canonical `.md` URL using `read_url_content`.
> 2. **Canonical `.md` URLs:** Mintlify documentation pages provide pristine Markdown when accessed with the `.md` extension (e.g. `https://docs.privy.io/basics/react/setup.md`). Always prefer fetching the exact `.md` URL for token-efficient, clean markdown.
> 3. **Index Discovery:** If a specific sub-endpoint is unlisted, consult the master indexes:
>    - Root Index: `https://docs.privy.io/llms.txt`
>    - API Reference Index: `https://docs.privy.io/_llms/api-reference.md`
>    - OpenAPI Staging Schema: `https://api.staging.privy.io/v1/openapi.json`

---

## 2. Canonical Documentation URL Directory

### 2.1 Basics, Getting Started & Dashboard Configuration

| Category | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Basics** | System Overview | `https://docs.privy.io/basics/get-started/about.md` | Core architecture, embedded wallets, auth paradigms, custody model. |
| **Basics** | Account Creation | `https://docs.privy.io/basics/get-started/account.md` | Setting up Privy developer account, app provisioning, keys. |
| **Basics** | Platform Selection | `https://docs.privy.io/basics/get-started/platforms.md` | Choosing between Web (React/Next), Mobile (RN, Swift, Android), or Server. |
| **Basics** | Key Concepts | `https://docs.privy.io/basics/key-concepts.md` | Users, accounts, embedded wallets, external wallets, signers, policies. |
| **Basics** | AI & LLM Tools | `https://docs.privy.io/basics/get-started/using-llms.md` | Best practices for AI-assisted development with Privy. |
| **Dashboard** | Dashboard Overview | `https://docs.privy.io/basics/get-started/dashboard/overview.md` | Dashboard navigation, application metrics, analytics, settings. |
| **Dashboard** | App Creation | `https://docs.privy.io/basics/get-started/dashboard/create-new-app.md` | Creating environments (dev/staging/prod), retrieving App ID & Secret. |
| **Dashboard** | UI Appearance | `https://docs.privy.io/basics/get-started/dashboard/configuring-appearance.md` | Theme (dark/light), logo customization, modal headers, brand colors. |
| **Dashboard** | Login Methods | `https://docs.privy.io/basics/get-started/dashboard/configure-login-methods.md` | Toggling Email OTP, SMS, Socials, Passkeys, SIWE, Farcaster. |
| **Dashboard** | App Clients | `https://docs.privy.io/basics/get-started/dashboard/app-clients.md` | Multi-tenant environments, allowed domains, client-specific settings. |
| **Dashboard** | Teammate Roles | `https://docs.privy.io/basics/get-started/dashboard/teammate-roles.md` | Role-based access control (Admin, Developer, Viewer) for teams. |
| **Dashboard** | MFA & Security | `https://docs.privy.io/basics/get-started/dashboard/multi-factor.md` | Enforcing 2FA on developer dashboard accounts. |
| **Dashboard** | Team SSO | `https://docs.privy.io/basics/get-started/dashboard/sso.md` | SAML 2.0 SSO (Okta, Entra ID, Google Workspace) configuration. |
| **Dashboard** | Allowed Domains | `https://docs.privy.io/recipes/dashboard/allowed-domains.md` | CORS whitelist configuration for browser-based SDK calls. |
| **Dashboard** | Allowed OAuth URLs | `https://docs.privy.io/recipes/react/allowed-oauth-redirects.md` | Redirect URI security rules for mobile and web OAuth callbacks. |

---

### 2.2 Client-Side SDKs (Web & Mobile)

| Platform | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **React / Next.js** | Installation | `https://docs.privy.io/basics/react/installation.md` | `@privy-io/react-auth`, Solana kit `@solana/kit`, peer dependencies. |
| **React / Next.js** | Setup | `https://docs.privy.io/basics/react/setup.md` | `PrivyProvider` component, `appId`, `clientId`, `config` object schema. |
| **React / Next.js** | Quickstart | `https://docs.privy.io/basics/react/quickstart.md` | End-to-end auth, wallet provisioning, transaction submission. |
| **React / Next.js** | Features | `https://docs.privy.io/basics/react/features.md` | Hook inventory: `usePrivy`, `useWallets`, `useLogin`, `useSendTransaction`. |
| **React / Next.js** | EVM Networks | `https://docs.privy.io/basics/react/advanced/configuring-evm-networks.md` | Setting `supportedChains`, `defaultChain`, viem chain objects. |
| **React / Next.js** | Solana Networks | `https://docs.privy.io/basics/react/advanced/configuring-solana-networks.md` | Configuring `createSolanaRpc`, clusters (mainnet, devnet), RPC endpoints. |
| **React / Next.js** | Auto Wallet Creation | `https://docs.privy.io/basics/react/advanced/automatic-wallet-creation.md` | Setting `embeddedWallets.createOnLogin: 'users-without-wallets'`. |
| **React / Next.js** | Migration v3.0 | `https://docs.privy.io/basics/react/advanced/migrating-to-3.0.md` | Breaking changes, updated hook interfaces, type signature updates. |
| **React Native** | Installation & Setup | `https://docs.privy.io/basics/react-native/setup.md` | `@privy-io/react-native-auth`, polyfills, iOS CocoaPods, Android configs. |
| **React Native** | Quickstart | `https://docs.privy.io/basics/react-native/quickstart.md` | Native mobile login flows, embedded key management, biometric auth. |
| **React Native** | Advanced Config | `https://docs.privy.io/basics/react-native/advanced/configure-evm-networks.md` | EVM networks, passkeys setup, session persistence, Apple login setup. |
| **Swift (iOS/macOS)**| Swift Guide | `https://docs.privy.io/basics/swift/setup.md` | SPM package, Swift initialization, secure enclave integration, quickstart. |
| **Android (Kotlin)** | Android Guide | `https://docs.privy.io/basics/android/setup.md` | Gradle dependency, lifecycle management, passkey WebAuthn integration. |
| **Flutter** | Flutter Guide | `https://docs.privy.io/basics/flutter/setup.md` | Cross-platform Flutter plugin, platform channels, reactive state. |
| **Unity** | Game Engine Guide | `https://docs.privy.io/basics/unity/setup.md` | C# SDK, WebGL & native game wallet integration, transaction signing. |

---

### 2.3 Server-Side SDKs & Backend Frameworks

| Language / SDK | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Node.js** | Installation & Setup | `https://docs.privy.io/basics/nodeJS/setup.md` | `@privy-io/node`, `PrivyClient({appId, appSecret})`, Edge runtime support. |
| **Node.js** | Quickstart | `https://docs.privy.io/basics/nodeJS/quickstart.md` | Verifying JWTs (`verifyAuthToken`), server wallet ops, user management. |
| **Node.js** | Server-Auth Migration| `https://docs.privy.io/basics/nodeJS/advanced/migrating-from-server-auth.md` | Upgrading from legacy `@privy-io/server-auth` to unified `@privy-io/node`. |
| **Python** | Python Setup | `https://docs.privy.io/basics/python/setup.md` | `privy-client` package, client initialization, authorization context. |
| **Python** | Python Quickstart | `https://docs.privy.io/basics/python/quickstart.md` | Wallet actions, auth validation, intent workflows in Python. |
| **Go** | Go SDK Setup | `https://docs.privy.io/basics/go/setup.md` | Go module, client configuration, signing transactions in backend services. |
| **Rust** | Rust SDK Setup | `https://docs.privy.io/basics/rust/setup.md` | Cargo crate, async tokio client, memory-safe embedded wallet execution. |
| **Java** | Java SDK Setup | `https://docs.privy.io/basics/java/setup.md` | Maven / Gradle integration, enterprise backend wallet management. |
| **Ruby** | Ruby SDK Setup | `https://docs.privy.io/basics/ruby/setup.md` | `privy_ruby` gem, Rails integration, token verification. |
| **REST API** | Setup & Auth | `https://docs.privy.io/basics/rest-api/setup.md` | Basic auth (`appId:appSecret`), signature headers, direct API usage. |
| **REST API** | Quickstart | `https://docs.privy.io/basics/rest-api/quickstart.md` | Curl examples for wallet creation and transaction signing. |

---

### 2.4 Embedded, Server, Smart, and Global Wallets

| Wallet Type | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Embedded Wallets**| Architecture | `https://docs.privy.io/wallets/overview/embedded.md` | Shamir Secret Sharing / TEE secure hardware architecture. |
| **Embedded Wallets**| Lifecycle & Creation | `https://docs.privy.io/wallets/wallets/create/create-a-wallet.md` | REST/SDK wallet creation: Ethereum, Solana, Bitcoin, Tempo, Sui. |
| **Embedded Wallets**| Soft Deletion / Archive| `https://docs.privy.io/wallets/wallets/archive-a-wallet.md` | Archiving wallets, preventing sign ops while preserving historical data. |
| **Embedded Wallets**| Key Export | `https://docs.privy.io/wallets/wallets/export.md` | User-driven export of private keys, security warnings, iframe modal. |
| **Embedded Wallets**| External Identifiers | `https://docs.privy.io/wallets/wallets/external-ids.md` | Tagging wallets with custom `ext_wal_` strings for database mapping. |
| **Import Wallets** | HD Wallets & Keys | `https://docs.privy.io/wallets/wallets/import-a-wallet/hd-wallets.md` | Migrating seed phrases and private keys into Privy enclaves safely. |
| **Import Wallets** | Security Architecture | `https://docs.privy.io/wallets/wallets/import-a-wallet/architecture.md` | Zero-knowledge enclave transport preventing server or MITM entropy leaks. |
| **Server Wallets** | Server-Side Access | `https://docs.privy.io/wallets/wallets/server-side-access.md` | Allowing backend to sign on behalf of users within policy bounds. |
| **Server Wallets** | Offline Actions | `https://docs.privy.io/wallets/wallets/offline-actions.md` | Delegated offline signing, session keys, background operations. |
| **Agent Wallets** | Autonomous Agents | `https://docs.privy.io/wallets/overview/solutions/agent-wallets.md` | Dedicated wallets for autonomous AI agents with strict spending limits. |
| **Custodial Wallets**| App-Managed Custody | `https://docs.privy.io/wallets/custodial-wallets/overview.md` | Full custodial control for enterprise apps on Base, Solana, Tempo. |
| **Digital Accounts**| Multi-Chain Units | `https://docs.privy.io/wallets/accounts/overview.md` | Unified accounts holding balance across multiple chain types. |
| **Global Wallets** | Cross-App Wallets | `https://docs.privy.io/wallets/global-wallets/overview.md` | Sharing wallet identity across multiple Privy apps on a common domain. |
| **Global Wallets** | RainbowKit & ConnectKit| `https://docs.privy.io/wallets/global-wallets/integrate-a-global-wallet/rainbowkit-connector.md` | Standard Web3 modal connectors for Privy Global Wallets. |
| **Smart Wallets** | Account Abstraction | `https://docs.privy.io/wallets/using-wallets/evm-smart-wallets/overview.md` | ERC-4337 smart contract accounts, batched transactions, paymasters. |
| **Smart Wallets** | Setup & Providers | `https://docs.privy.io/wallets/using-wallets/evm-smart-wallets/setup/configuring-sdk.md` | Integrating Alchemy Light Account, ZeroDev Kernel, or Biconomy Safe. |
| **Smart Wallets** | EIP-7702 | `https://docs.privy.io/recipes/react/eip-7702.md` | Signing EIP-7702 authorizations to upgrade EOAs to smart contracts. |

---

### 2.5 External Wallets & Connectors

| Ecosystem | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Connectors** | Overview | `https://docs.privy.io/wallets/connectors/overview.md` | Connecting MetaMask, Phantom, Coinbase Wallet, Rabby, WalletConnect. |
| **Connectors** | Chain Configuration | `https://docs.privy.io/wallets/connectors/setup/configuring-external-connector-chains.md` | Enabling EVM vs Solana external connector support in UI. |
| **Connectors** | Wallet List Config | `https://docs.privy.io/wallets/connectors/setup/configuring-external-connector-wallets.md` | Ordering, grouping, and displaying specific wallet entry lists. |
| **Ethereum** | Viem Integration | `https://docs.privy.io/wallets/connectors/ethereum/integrations/viem.md` | Creating `custom(wallet.getEthereumProvider())` viem WalletClients. |
| **Ethereum** | Wagmi Integration | `https://docs.privy.io/wallets/connectors/ethereum/integrations/wagmi.md` | Syncing Privy auth state with `@privy-io/wagmi` and `useAccount`. |
| **Ethereum** | Ethers Integration | `https://docs.privy.io/wallets/connectors/ethereum/integrations/ethers.md` | Instantiating `BrowserProvider` / `Web3Provider` and `JsonRpcSigner`. |
| **Solana** | `@solana/web3.js` | `https://docs.privy.io/wallets/connectors/solana/web3-integrations.md` | Adapting Privy Solana wallet into standard `Connection` / `Transaction`. |
| **Solana** | `@solana/kit` | `https://docs.privy.io/wallets/connectors/solana/kit-integrations.md` | Modern Solana Kit transaction compilation and signing workflows. |
| **Solana** | Standard Wallets | `https://docs.privy.io/recipes/solana/standard-wallets.md` | Wallet Standard compliance for Solana dApps. |

---

### 2.6 Multi-Chain Signatures & Transaction Execution

| Chain Family | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **General** | Signatures & Txns | `https://docs.privy.io/wallets/signatures-and-transactions.md` | General overview of async wallet actions, terminal states, RPC calls. |
| **EVM** | `eth_sendTransaction`| `https://docs.privy.io/wallets/using-wallets/ethereum/send-a-transaction.md` | Sending transactions, gas estimation, user confirmation prompts. |
| **EVM** | `personal_sign` | `https://docs.privy.io/wallets/using-wallets/ethereum/sign-a-message.md` | Signing UTF-8 / hex messages with EIP-191 prefix. |
| **EVM** | `eth_signTypedData_v4`| `https://docs.privy.io/wallets/using-wallets/ethereum/sign-typed-data.md` | EIP-712 structured data signing (domain, types, message). |
| **EVM** | Batch Calls | `https://docs.privy.io/recipes/batch-transactions.md` | `wallet_sendCalls` (EIP-5792) batched calls for smart accounts. |
| **EVM** | Network Switching | `https://docs.privy.io/wallets/using-wallets/ethereum/switch-chain.md` | Prompting or programmatically switching active chain ID. |
| **Solana** | Send Transaction | `https://docs.privy.io/wallets/using-wallets/solana/send-a-transaction.md` | `useSignAndSendTransaction`, blockhash handling, fee payer setup. |
| **Solana** | Sign Message | `https://docs.privy.io/wallets/using-wallets/solana/sign-a-message.md` | `signMessage` for Solana arbitrary byte verification. |
| **Solana** | SPL Token Transfer | `https://docs.privy.io/recipes/solana/send-spl-tokens.md` | Creating Associated Token Accounts and transferring SPL tokens. |
| **Tempo** | Type 118 Transactions| `https://docs.privy.io/wallets/using-wallets/tempo/send-a-transaction.md` | Sending and signing Tempo transactions with type 118 formatting. |
| **Tron** | TRON Transactions | `https://docs.privy.io/wallets/using-wallets/tron/send-a-transaction.md` | Broadcast & sign Tron transactions, Transatron gas sponsorship. |
| **Bitcoin** | Spark BTC / Lightning| `https://docs.privy.io/wallets/using-wallets/bitcoin/sign-transaction-inputs.md` | UTXO input signing, static deposit claiming, Lightning invoices. |
| **Sui & Others** | Raw Signing | `https://docs.privy.io/wallets/using-wallets/other-chains/index.md` | Arbitrary secp256k1 and ed25519 hash signing for custom L1s. |

---

### 2.7 Financial Flows (Deposits, Payouts, Swaps, Earn, Cards)

| Module | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Financials** | Flow Architecture | `https://docs.privy.io/financial-flows/overview.md` | Unified financial primitives: Fund -> Move -> Grow -> Spend. |
| **Deposits** | Fiat Deposits | `https://docs.privy.io/wallets/funding/fiat-deposits/overview.md` | Bridge Virtual Accounts for bank wire/ACH deposits settling onchain. |
| **Deposits** | Crypto Deposits | `https://docs.privy.io/wallets/funding/crypto-deposits/overview.md` | Dedicated cross-chain deposit addresses with automated sweeping/swaps. |
| **Deposits** | Card Onramps | `https://docs.privy.io/wallets/funding/fiat-onramp.md` | Integrated credit card, Apple Pay, Google Pay crypto purchase flows. |
| **Deposits** | Headless Onramps | `https://docs.privy.io/wallets/funding/headless-fiat-onramp.md` | Embedded Stripe Components with Privy wallets for 1-tap checkout. |
| **Payouts** | Fiat Offramps | `https://docs.privy.io/financial-flows/transfers/fiat-payouts/overview.md` | Single-call crypto liquidations settling to external bank accounts. |
| **Payouts** | Bank Registration | `https://docs.privy.io/financial-flows/transfers/fiat-payouts/register-bank-account.md` | Creating and verifying external ACH/SEPA destination bank accounts. |
| **Transfers** | Cross-Chain Transfers| `https://docs.privy.io/wallets/actions/transfer/overview.md` | Automated cross-chain bridging with developer fee collection. |
| **Transfers** | Fixed Rate Transfers | `https://docs.privy.io/wallets/actions/transfer/fixed-rates.md` | Guaranteed output amounts across chains with app covering routing cost. |
| **Swaps** | In-App Swaps | `https://docs.privy.io/wallets/actions/swap/overview.md` | DEX aggregator quotes and automated token allowance/approval execution. |
| **Swaps** | Dev Fee Collection | `https://docs.privy.io/wallets/actions/swap/collect-fees.md` | Adding platform basis-point fees to swap and bridge routes. |
| **Earn** | Yield Vaults Overview | `https://docs.privy.io/wallets/actions/earn/overview.md` | ERC-4626 vault deposits, withdrawals, yield accrual, and TVL monitoring. |
| **Earn** | Morpho / Aave / Veda | `https://docs.privy.io/wallets/actions/earn/providers/morpho.md` | Direct yield integrations with leading DeFi credit markets. |
| **Cards** | Stablecoin Debit Cards| `https://docs.privy.io/financial-flows/cards/overview.md` | Issuing virtual/physical debit cards funded by wallet stablecoin balances. |
| **Cards** | Prebuilt Card UI | `https://docs.privy.io/financial-flows/cards/pre-built-components/react-integration.md` | Bank-approved React components for card issuance and PIN management. |
| **Treasury** | Treasury Management | `https://docs.privy.io/treasury-management/overview.md` | Multi-sig and quorum management for high-value organizational reserves. |

---

### 2.8 Controls, Signers, Key Quorums & Policies

| Security Layer | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Controls** | System Architecture | `https://docs.privy.io/controls/overview.md` | Separation of wallet ownership, signers, approval quorums, policies. |
| **Owners & Keys** | Key Owners | `https://docs.privy.io/controls/authorization-keys/owners/overview.md` | Root authorization keys, delegation models, and signing authority. |
| **Signers** | Additional Signers | `https://docs.privy.io/wallets/using-wallets/signers/overview.md` | Registering session keys / backend signers to act without user prompts. |
| **Signers** | Add / Remove Signers | `https://docs.privy.io/wallets/using-wallets/signers/add-signers.md` | Granting scoped permissions to third-party or server public keys. |
| **Quorum** | Multi-Party Quorum | `https://docs.privy.io/controls/key-quorum/overview.md` | M-of-N signature quorums (e.g., 2-of-2 server + user co-signing). |
| **Policies** | Policy Engine | `https://docs.privy.io/controls/policies/overview.md` | Rule evaluation before signing: spending caps, contract whitelists. |
| **Policies** | Condition Sets | `https://docs.privy.io/controls/policies/condition-sets.md` | Composable conditions (`ALLOWED_METHODS`, `MAX_AMOUNT_USD`, `RECIPIENTS`). |
| **Policies** | Stateful Policies | `https://docs.privy.io/controls/policies/stateful-policies.md` | Rolling rate limits (e.g. maximum $500 per 24 hours). |
| **Policies** | Template Variables | `https://docs.privy.io/controls/policies/template-variables.md` | Dynamic policy evaluation based on signing wallet address. |
| **Intents** | Intent Architecture | `https://docs.privy.io/transaction-management/intents/overview.md` | Asynchronous 2-stage execution: Propose intent -> Collect approvals -> Execute. |
| **Intents** | Authorize & Reject | `https://docs.privy.io/transaction-management/intents/sign-intents.md` | Signing or rejecting proposed transaction / policy change intents. |
| **Automations** | Event Automations | `https://docs.privy.io/controls/automations/overview.md` | Triggering automated wallet actions on onchain events (e.g. sweep on deposit). |
| **Gas Policy** | Gas Sponsorship | `https://docs.privy.io/wallets/gas-and-asset-management/gas/overview.md` | Sponsoring gas on Ethereum (ERC-4337) and Solana, spend controls. |

---

### 2.9 Identity, Authentication Methods & User Management

| Auth Subsystem | Focus Area | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **Auth** | Provider Overview | `https://docs.privy.io/authentication/user-authentication/privy-auth.md` | Auth flows, session lifecycles, user tokens, refresh tokens. |
| **Auth** | Tokens & Validation | `https://docs.privy.io/authentication/user-authentication/tokens.md` | Access tokens, Identity tokens, backend token verification. |
| **Auth** | Whitelabel UI | `https://docs.privy.io/authentication/user-authentication/whitelabel.md` | Fully custom UI forms bypassing Privy modal defaults. |
| **Methods** | Email OTP | `https://docs.privy.io/authentication/user-authentication/login-methods/email.md` | Passwordless email login via 6-digit verification code. |
| **Methods** | SMS & WhatsApp | `https://docs.privy.io/authentication/user-authentication/login-methods/sms-whatsapp.md` | Phone authentication via SMS and WhatsApp passcodes. |
| **Methods** | Passkeys | `https://docs.privy.io/authentication/user-authentication/login-methods/passkey.md` | FIDO2 / WebAuthn biometric login across iOS, Android, and Web. |
| **Methods** | Social OAuth | `https://docs.privy.io/authentication/user-authentication/login-methods/oauth.md` | Google, Apple, Twitter/X, Discord, GitHub, TikTok, LinkedIn. |
| **Methods** | Farcaster | `https://docs.privy.io/authentication/user-authentication/login-methods/farcaster.md` | Sign in with Farcaster (SIWF / FIP-11) authentication. |
| **Methods** | Guest Accounts | `https://docs.privy.io/authentication/user-authentication/login-methods/guest.md` | Instant zero-friction onboarding, converting guest accounts to persistent. |
| **Custom Auth**| JWT-Based Auth | `https://docs.privy.io/authentication/user-authentication/jwt-based-auth/overview.md` | Bringing Auth0, Firebase, Supabase, or AWS Cognito tokens to Privy. |
| **MFA** | Multi-Factor Auth | `https://docs.privy.io/authentication/user-authentication/mfa/overview.md` | Mandatory MFA prompts for wallet signing, key export, and recovery. |
| **Users** | User Object Schema | `https://docs.privy.io/user-management/users/the-user-object.md` | User ID `did:privy:...`, linked accounts array, wallet references. |
| **Users** | Account Linking | `https://docs.privy.io/user-management/users/linking-accounts.md` | Linking secondary emails, wallets, and social accounts to one DID. |
| **Users** | Custom Metadata | `https://docs.privy.io/user-management/users/custom-metadata.md` | Storing arbitrary JSON attributes on Privy user records. |
| **Compliance** | KYC & KYB (Bridge) | `https://docs.privy.io/kyc-kyb/overview.md` | Individual identity verification & business verification for regulated apps. |

---

### 2.10 AI Agents, Autonomous Workflows & Production Recipes

| Recipe Domain | Scenario | Canonical Docs URL (.md) | Key Knowledge Retrieved via `read_url_content` |
| :--- | :--- | :--- | :--- |
| **AI & Agents** | Agentic Wallets Overview| `https://docs.privy.io/recipes/agent-integrations/agentic-wallets.md` | Architecture for autonomous AI agents holding and transacting crypto. |
| **AI & Agents** | Agent CLI | `https://docs.privy.io/recipes/agent-integrations/agent-cli.md` | Command-line agent authorization and wallet provisioning tool. |
| **AI & Agents** | Robinhood Chain Agent | `https://docs.privy.io/recipes/agent-integrations/robo-advisor-agent.md` | Building an automated robo-advisor using Hermes agents on Robinhood Chain. |
| **AI & Agents** | Machine Payments (MPP) | `https://docs.privy.io/recipes/agent-integrations/mpp.md` | Machine Payments Protocol integration for autonomous agent settlements. |
| **AI & Agents** | x402 Agent Payments | `https://docs.privy.io/recipes/agent-integrations/x402.md` | HTTP 402 payment required handling for agentic web resource consumption. |
| **AI & Agents** | Bedrock AgentCore | `https://docs.privy.io/recipes/agent-integrations/agentcore-payments.md` | AWS Bedrock agent integration with Privy policy-guarded wallets. |
| **AI & Agents** | Virtuals EconomyOS | `https://docs.privy.io/recipes/agent-integrations/virtuals-economyos.md` | Agentic token economies with Virtuals Protocol and Privy wallets. |
| **Trading** | Telegram Trading Bot | `https://docs.privy.io/recipes/telegram-bot.md` | Building serverless Telegram trading bots with embedded user wallets. |
| **Trading** | Lighter Perpetuals | `https://docs.privy.io/recipes/lighter-guide.md` | Connecting Privy wallets to Lighter perp DEX order books. |
| **Trading** | Polymarket Builder Codes| `https://docs.privy.io/recipes/polymarket-guide.md` | Placing prediction market bets and earning Polymarket builder fees. |
| **Trading** | Hyperliquid Integration| `https://docs.privy.io/recipes/hyperliquid-guide.md` | Trading on Hyperliquid L1, HyperEVM, and managing sub-accounts. |
| **Mini Apps** | Farcaster Mini Apps | `https://docs.privy.io/recipes/farcaster/mini-apps.md` | Building embedded frames and mini apps inside Warpcast. |
| **Mini Apps** | World Mini Apps | `https://docs.privy.io/recipes/world/mini-apps.md` | World App mini apps with World ID verification and Privy wallets. |
| **Performance**| Speeding up Transactions| `https://docs.privy.io/recipes/speeding-up-transactions.md` | Webhook-triggered replacement transactions (bumped gas) for EVM. |
| **Security** | 2-of-2 Server Co-Signing| `https://docs.privy.io/recipes/wallets/two-of-two-server-in-the-loop.md` | Requiring both user biometric signature and server fraud check before broadcast. |

---

### 2.11 High-Frequency REST API & Webhooks Endpoints

| Resource | HTTP Method & Path | Canonical Docs URL (.md) | Purpose |
| :--- | :--- | :--- | :--- |
| **Wallets** | `POST /v1/wallets` | `https://docs.privy.io/api-reference/wallets/create.md` | Programmatically create an embedded or custodial wallet. |
| **Wallets** | `GET /v1/wallets/{id}` | `https://docs.privy.io/api-reference/wallets/get.md` | Retrieve wallet details, addresses, and owner configurations. |
| **Wallets** | `POST /v1/wallets/{id}/archive` | `https://docs.privy.io/api-reference/wallets/archive.md` | Archive a wallet to prevent further signing operations. |
| **EVM RPC** | `POST /v1/wallets/{id}/rpc` (`eth_sendTransaction`) | `https://docs.privy.io/api-reference/wallets/ethereum/eth-send-transaction.md` | Submit raw EVM transaction from server on behalf of wallet. |
| **EVM RPC** | `POST /v1/wallets/{id}/rpc` (`personal_sign`) | `https://docs.privy.io/api-reference/wallets/ethereum/personal-sign.md` | Sign arbitrary EIP-191 message via REST API. |
| **Solana RPC**| `POST /v1/wallets/{id}/rpc` (`signAndSendTransaction`)| `https://docs.privy.io/api-reference/wallets/solana/sign-and-send-transaction.md` | Sign and broadcast a serialized Solana transaction. |
| **Swaps** | `POST /v1/wallets/{id}/swap/quote` | `https://docs.privy.io/api-reference/wallets/swap/quote.md` | Get executable quote for token swap across EVM/Solana. |
| **Swaps** | `POST /v1/wallets/{id}/swap` | `https://docs.privy.io/api-reference/wallets/swap/tokens.md` | Execute token swap with automated approvals. |
| **Policies** | `POST /v1/policies` | `https://docs.privy.io/api-reference/policies/create.md` | Create onchain spending cap or contract whitelist policy. |
| **Intents** | `POST /v1/intents/rpc` | `https://docs.privy.io/api-reference/intents/rpc.md` | Propose an asynchronous RPC transaction intent. |
| **Intents** | `POST /v1/intents/{id}/authorize`| `https://docs.privy.io/api-reference/intents/authorize.md` | Authorize pending intent with authorization signature. |
| **Users** | `GET /v1/users/{id}` | `https://docs.privy.io/api-reference/users/get.md` | Query user record, linked accounts, and wallet IDs. |
| **Users** | `POST /v1/users/custom-metadata` | `https://docs.privy.io/api-reference/users/custom-metadata/create.md` | Add custom application metadata to user profile. |
| **Webhook** | `user.authenticated` | `https://docs.privy.io/api-reference/webhooks/user/authenticated.md` | Triggered upon successful user authentication. |
| **Webhook** | `wallet.funds_deposited` | `https://docs.privy.io/api-reference/webhooks/wallet/funds_deposited.md` | Triggered when tokens or fiat land in a wallet. |
| **Webhook** | `transaction.confirmed` | `https://docs.privy.io/api-reference/webhooks/transaction/confirmed.md` | Triggered when onchain transaction reaches finality. |
| **Webhook** | `wallet_action.swap.succeeded` | `https://docs.privy.io/api-reference/webhooks/wallet-action/swap/succeeded.md` | Triggered when all steps of a swap action complete. |

---

## 3. HARD-GATES (Critical Security & Architecture Invariants)

<HARD-GATE>
1. **NEVER Expose `appSecret` on the Client Side:**
   The `appSecret` has full administrative power to create wallets, sign transactions, and bypass user policies. It must ONLY exist in secure backend environments (`process.env.PRIVY_APP_SECRET`). The frontend React/Mobile SDKs must strictly use `appId` and optionally `clientId`.

2. **ALWAYS Verify Auth Tokens on the Backend:**
   Never trust user data (e.g. `userId`, `walletAddress`) passed in the body of a client request. The backend MUST extract the `privy-token` Bearer header and verify it using `privy.verifyAuthToken(authToken)` from `@privy-io/node` before performing any database write or privileged action.

3. **ENFORCE Idempotency on Financial Operations:**
   Every financial REST call (`/swap`, `/transfer`, `/payout`) MUST include a unique `privy-idempotency-key` header (UUID v4) and a `privy-request-expiry` timestamp. This prevents double-spend attacks caused by network retries.

4. **NEVER Enable Open-Ended Gas Sponsorship:**
   Always attach strict condition sets or spending caps to paymaster policies. An unrestricted gas sponsorship policy allows malicious actors to drain your sponsorship balance via transaction loops.

5. **DISTINGUISH Embedded Wallets from External Connectors:**
   When interacting with `useWallets()`, embedded wallets have `walletClientType === 'privy'`, while external wallets have types like `'metamask'`, `'phantom'`, or `'coinbase_wallet'`. Never assume an embedded wallet is present without checking `wallets.find(w => w.walletClientType === 'privy')` or configuring `createOnLogin: 'users-without-wallets'`.

6. **ISOLATE Chain Ecosystems in Multi-Chain Apps:**
   EVM addresses (`0x...`, 20 bytes) and Solana addresses (Base58, 32 bytes) are not interchangeable. Ensure your `PrivyProvider` explicitly declares separate configurations for EVM chains and Solana RPCs (`createSolanaRpc`).

7. **RESPECT Quorum & Intent States:**
   When working with multi-party quorums (e.g. 2-of-2 server + user approval), transactions CANNOT be broadcast immediately. You must create an `intent`, collect required signatures via `/v1/intents/{id}/authorize`, and await the `intent.executed` webhook or status.
</HARD-GATE>

---

## 4. Full-Stack Quick Reference & Boilerplates

### 4.1 React / Next.js Setup (`@privy-io/react-auth`)

Wrap your application root with `PrivyProvider`. For Next.js App Router, put this in a client component (`providers.tsx`):

```tsx
'use client';

import { PrivyProvider } from '@privy-io/react-auth';
import { arbitrum, mainnet, base } from 'viem/chains';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
      config={{
        // Customize appearance
        appearance: {
          theme: 'dark',
          accentColor: '#3B82F6',
          logo: 'https://your-domain.com/logo.png',
          showWalletLoginFirst: false,
        },
        // Auto-create embedded wallets on user signup
        embeddedWallets: {
          ethereum: {
            createOnLogin: 'users-without-wallets',
          },
          solana: {
            createOnLogin: 'users-without-wallets',
          },
        },
        // Supported chains
        supportedChains: [arbitrum, base, mainnet],
        defaultChain: arbitrum,
      }}
    >
      {children}
    </PrivyProvider>
  );
}
```

### 4.2 Client Authentication & Embedded Wallet Hook Usage

```tsx
'use client';

import { usePrivy, useWallets, useSendTransaction } from '@privy-io/react-auth';
import { parseEther } from 'viem';

export function WalletActionComponent() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const { sendTransaction } = useSendTransaction();

  // Find the user's Privy embedded EVM wallet
  const embeddedWallet = wallets.find((w) => w.walletClientType === 'privy');

  const handleSendETH = async () => {
    if (!embeddedWallet) return;

    // Send transaction via Privy hook (prompts confirmation UI if required by policy)
    const { hash } = await sendTransaction({
      to: '0x1234567890123456789012345678901234567890',
      value: parseEther('0.01'),
      chainId: 42161, // Arbitrum One
    });
    console.log('Transaction broadcasted:', hash);
  };

  if (!ready) return <div>Loading Privy...</div>;

  if (!authenticated) {
    return <button onClick={login}>Log In / Connect</button>;
  }

  return (
    <div>
      <p>Logged in as: {user?.id}</p>
      <p>Embedded Wallet: {embeddedWallet?.address ?? 'None'}</p>
      <button onClick={handleSendETH}>Send 0.01 ETH</button>
      <button onClick={logout}>Log Out</button>
    </div>
  );
}
```

### 4.3 Node.js Server Client & Token Verification (`@privy-io/node`)

Initialize the server SDK in your backend API route or microservice:

```typescript
import { PrivyClient } from '@privy-io/node';

// Initialize server client with App ID and Secret
export const privy = new PrivyClient(
  process.env.PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!
);

// Example Next.js API Route / Express Middleware: Authenticating User
export async function authenticateRequest(authorizationHeader?: string) {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header');
  }

  const token = authorizationHeader.replace('Bearer ', '');
  
  // Cryptographically verifies JWT using Privy's public keys
  const verifiedClaims = await privy.verifyAuthToken(token);
  const userId = verifiedClaims.userId;

  // Retrieve user profile and linked wallets
  const user = await privy.getUser(userId);
  return { userId, user };
}
```

### 4.4 Server-Side AI Agent Wallet Execution

For autonomous AI agents or backend services executing transactions with policy-restricted server wallets:

```typescript
import { PrivyClient } from '@privy-io/node';
import { encodeFunctionData, parseAbi } from 'viem';

const privy = new PrivyClient(
  process.env.PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!
);

export async function executeAgentTrade(walletId: string, recipient: `0x${string}`, amount: bigint) {
  const erc20Abi = parseAbi(['function transfer(address to, uint256 amount) returns (bool)']);
  const calldata = encodeFunctionData({
    abi: erc20Abi,
    functionName: 'transfer',
    args: [recipient, amount],
  });

  // Execute transaction directly from the server-managed enclave wallet
  const response = await privy.walletApi.ethereum.sendTransaction({
    walletId,
    caip2: 'eip155:42161', // Arbitrum One
    transaction: {
      to: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // USDC on Arbitrum
      data: calldata,
      value: 0,
    },
  });

  console.log('Agent transaction submitted, hash:', response.hash);
  return response.hash;
}
```

---

## 5. Anti-Patterns & Common Traps

| Anti-Pattern | Why it fails with Privy | Correct Pattern |
| :--- | :--- | :--- |
| **Using `window.ethereum` directly** | Doesn't automatically bind to Privy embedded wallets, ignores session states | Use `wallet.getEthereumProvider()` from `useWallets()`, or viem/wagmi adapters |
| **Checking `user.wallet.address`** | Legacy pattern; modern users may have multiple wallets (EVM, Solana, Smart Accounts) | Inspect `user.linkedAccounts` or use `useWallets()` filtering by `walletClientType` |
| **Exposing App Secret in frontend** | Full security compromise; anyone can sign or dump wallet private keys | Keep `PRIVY_APP_SECRET` strictly in backend environment variables |
| **Skipping `verifyAuthToken`** | Trusting `req.body.userId` allows trivial user impersonation | Always verify bearer token claims on backend with `privy.verifyAuthToken(token)` |
| **Ignoring asynchronous wallet action status** | Cross-chain transfers and swaps take multiple blocks / bridge confirmations | Track `status === 'pending'` and listen to `wallet_action.*` webhooks |
| **Calling raw sign on EVM without EIP-191 prefix** | Produces invalid signatures for SIWE or offchain verifiers expecting standard format | Use `personal_sign` or `signTypedData` rather than raw secp256k1 sign |
| **Assuming instant smart account deployment** | ERC-4337 smart wallets are counterfactually deployed on the first UserOperation | Do not check contract code size (`extcodesize`) before the first sponsored txn |
| **Missing Idempotency keys on API calls** | Network drops causing retries can submit duplicate swaps or transfers | Always supply unique `privy-idempotency-key` header on write endpoints |
