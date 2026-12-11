export interface WorkflowStep {
  index: string;
  label: string;
  title: string;
  description: string;
  illustration: string;
  illustrationAlt: string;
  meta: string;
}

export interface ArchitecturePillar {
  index: string;
  title: string;
  description: string;
  icon:
    | "stackedCards"
    | "treasury"
    | "agent"
    | "gasless"
    | "shield"
    | "merchant";
}

export interface CodeTab {
  id: "typescript" | "curl" | "agent";
  label: string;
  filename: string;
  code: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export interface CardNarrativeItem {
  id: "human" | "agent" | "treasury";
  index: string;
  title: string;
  spec: string;
  description: string;
}

export const NAV_LINKS = [
  { label: "Cards", href: "#cards" },
  { label: "Workflow", href: "#workflow" },
  { label: "Architecture", href: "#architecture" },
  { label: "Guardrails", href: "#guardrails" },
  { label: "Developers", href: "#developers" },
  { label: "FAQ", href: "#faq" },
] as const;

export const CARD_NARRATIVE_ITEMS: CardNarrativeItem[] = [
  {
    id: "human",
    index: "01",
    title: "Human Card",
    spec: "25 / tx · 100 / day",
    description:
      "Issued for founders, contractors, or ops subscriptions. Approves verified Hosted Checkout links via Privy with 0 tQDAY gas and instant freeze.",
  },
  {
    id: "agent",
    index: "02",
    title: "Agent Card",
    spec: "HTTP 402 · Zero-custody",
    description:
      "Pairs a client-generated KYRIN_AGENT_KEY with strict per-call, daily, and merchant allowlist caps so AI agents pay APIs safely without touching your main key.",
  },
  {
    id: "treasury",
    index: "03",
    title: "Shared Treasury",
    spec: "Non-custodial CardVault",
    description:
      "All tUSD8 stays pooled under your own address in CardVault. Withdraw directly on-chain any time without relying on Kyrin servers.",
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    index: "01",
    label: "Deposit Treasury",
    title: "Pool stablecoins once under your own address.",
    description:
      "Sign in with email or a wallet via Privy and deposit tUSD8 into CardVault with an EIP-3009 authorization. Funds remain keyed to your address and require zero tQDAY gas.",
    illustration: "/brand/illustrations/treasury.png",
    illustrationAlt:
      "Editorial isometric illustration of Kyrin mascot beside a shared stablecoin Treasury vault",
    meta: "CardVault.depositWithAuthorization · 0 tQDAY gas",
  },
  {
    index: "02",
    label: "Issue Virtual Card",
    title: "Attach explicit on-chain spending rules, not separate balances.",
    description:
      "Create Human Cards for team spend or Agent Cards for automated workflows. Every card enforces per-transaction, daily, and total caps plus optional verified merchant allowlists.",
    illustration: "/brand/illustrations/mascot.png",
    illustrationAlt:
      "Editorial line-art illustration of Kyrin mascot holding a matte virtual card",
    meta: "maxPerTx · dailyLimit · totalLimit · freeze / revoke",
  },
  {
    index: "03",
    label: "Checkout or HTTP 402",
    title: "One Charge settles both human buyers and AI agents.",
    description:
      "Merchants call POST /api/v1/charges once to serve a Hosted Checkout link and an HTTP 402 machine quote. Quotes are EIP-712 signed against MerchantRegistry before settlement.",
    illustration: "/brand/illustrations/checkout.png",
    illustrationAlt:
      "Editorial isometric illustration of Kyrin mascot beside a merchant checkout terminal and receipt",
    meta: "Hosted Checkout /pay/:id · HTTP 402 / x402 · Verified @handle",
  },
  {
    index: "04",
    label: "Money Flow Ledger",
    title: "Trace every settled payment and blocked over-limit attempt.",
    description:
      "Follow funds from Treasury through each card to verified merchants. When a guardrail blocks a charge, Money Flow records the exact reason in plain language instead of raw hex.",
    illustration: "/brand/illustrations/ledger.png",
    illustrationAlt:
      "Editorial isometric illustration of Kyrin mascot reviewing a layered financial ledger",
    meta: "SETTLED · DECLINED · HMAC Webhooks · Blockscout Receipt",
  },
];

export const STATEMENT_WORDS = [
  "One",
  "non-custodial",
  "Treasury",
  "backs",
  "every",
  "card.",
  "Spending",
  "rules",
  "run",
  "on-chain,",
  "gas",
  "stays",
  "at",
  "zero,",
  "and",
  "over-limit",
  "charges",
  "stop",
  "before",
  "tUSD8",
  "leaves.",
];

export const ARCHITECTURE_PILLARS: ArchitecturePillar[] = [
  {
    index: "01",
    title: "One Charge, two payer rails",
    description:
      "A single POST /api/v1/charges call produces a Hosted Checkout URL for humans and an HTTP 402 quote for AI agents settling through the same contract.",
    icon: "stackedCards",
  },
  {
    index: "02",
    title: "Non-custodial shared Treasury",
    description:
      "CardVault maps tUSD8 directly to your owner address. Call withdrawTreasury directly on QDay Aevum any time without depending on Kyrin infrastructure.",
    icon: "treasury",
  },
  {
    index: "03",
    title: "Zero-custody Agent Keys",
    description:
      "KYRIN_AGENT_KEY is generated client-side, never stored on Kyrin servers, and holds zero funds. It can only sign intents within its card's on-chain rules.",
    icon: "agent",
  },
  {
    index: "04",
    title: "100% gasless user flow",
    description:
      "Deposits, card issuance, freeze, revoke, and settlement execute through EIP-3009 and EIP-712 meta-transactions so users start with 0 tQDAY.",
    icon: "gasless",
  },
  {
    index: "05",
    title: "Deterministic guardrails",
    description:
      "Per-tx limits, rolling daily caps, total caps, frozen states, and settledCharges replay protection are enforced in Solidity before balances move.",
    icon: "shield",
  },
  {
    index: "06",
    title: "Verified merchants & PQ seam",
    description:
      "Quotes verify against MerchantRegistry (CoP) and signature checks route through ISignatureVerifier to support QDay Phase 2 ML-DSA-65 precompiles.",
    icon: "merchant",
  },
];

export const DEVELOPER_CODE_TABS: CodeTab[] = [
  {
    id: "typescript",
    label: "TypeScript",
    filename: "create-charge.ts",
    code: `const res = await fetch("https://kyrin.rezacrown.fun/api/v1/charges", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.KYRIN_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    chainId: 44005,
    amountBaseUnits: "10000000", // 10.00 tUSD8 (6 decimals)
    description: "Pro API Credits (10k calls)",
    expiresInSeconds: 900,
  }),
});

// Returns signed ChargeQuote, Hosted Checkout URL, and x402 payload
const { checkoutUrl, x402 } = await res.json();`,
  },
  {
    id: "curl",
    label: "HTTP API",
    filename: "POST /api/v1/charges",
    code: `curl -X POST https://kyrin.rezacrown.fun/api/v1/charges \\
  -H "Authorization: Bearer kyrin_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "chainId": 44005,
    "amountBaseUnits": "10000000",
    "description": "Pro API Credits",
    "expiresInSeconds": 900
  }'`,
  },
  {
    id: "agent",
    label: "Agent x402",
    filename: "examples/src/agent-x402.ts",
    code: `import { buildCardSpendIntentTypedData, decodePaymentRequired, encodePaymentSignature, X402_HEADERS } from "@kyrin/core";

// 1. Probe API -> reads HTTP 402 PAYMENT-REQUIRED quote
const res402 = await fetch(process.env.KYRIN_TARGET_URL!);
const pr = decodePaymentRequired(res402.headers.get(X402_HEADERS.PAYMENT_REQUIRED)!);

// 2. Sign EIP-712 CardSpendIntent with zero-balance KYRIN_AGENT_KEY
const sig = await agentAccount.signTypedData(buildCardSpendIntentTypedData({ ...intentArgs }));
const paid = await fetch(process.env.KYRIN_TARGET_URL!, {
  headers: { [X402_HEADERS.PAYMENT_SIGNATURE]: encodePaymentSignature({ ...pr, cardSignature: sig }) },
});`,
  },
];

export const FEE_BREAKDOWN_ROWS = [
  {
    label: "Merchant subtotal",
    note: "Merchant receives 100% of listed price",
    amount: "10.00 tUSD8",
    emphasis: false,
  },
  {
    label: "Platform fee (0.50%)",
    note: "Additive, bound by intent.maxFee, on-chain cap 5.00%",
    amount: "0.05 tUSD8",
    emphasis: false,
  },
  {
    label: "Network gas (tQDAY)",
    note: "Sponsored by Kyrin relayer across QDay Aevum",
    amount: "0.00 tQDAY",
    emphasis: false,
  },
  {
    label: "Total debited from Treasury",
    note: "Exact quote displayed before EIP-712 signature",
    amount: "10.05 tUSD8",
    emphasis: true,
  },
] as const;

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: "custody",
    question: "Is Kyrin custodial? Can Kyrin move funds from my Treasury?",
    answer:
      "No. Stablecoins sit inside CardVault mapped directly to your owner address. Only your signature can issue cards, update limits, or withdraw funds, and you can call withdrawTreasury directly on-chain even if Kyrin's API is unavailable.",
  },
  {
    id: "virtual-card",
    question: "Does each Virtual Card store its own separate token balance?",
    answer:
      "No. Capital stays pooled in one shared Treasury per owner and token. Each Virtual Card is a rule object (per-tx cap, daily cap, total cap, expiry, allowlist, freeze state) that draws from your Treasury only when every constraint passes.",
  },
  {
    id: "fees-and-gas",
    question: "How do gasless transactions and the 0.50% platform fee work?",
    answer:
      "Kyrin sponsors tQDAY gas through EIP-3009 and EIP-712 meta-transactions so users never hold native gas tokens. Checkout shows the exact subtotal plus the additive 0.50% fee before signing, and your signature binds maxFee on-chain.",
  },
  {
    id: "agent-cards",
    question: "How does an AI agent pay safely without risking my main wallet?",
    answer:
      "Creating an Agent Card generates a dedicated KYRIN_AGENT_KEY client-side. It holds zero tUSD8 and zero tQDAY and can only sign CardSpendIntents bounded by that card's on-chain limits and optional verified merchant allowlist.",
  },
  {
    id: "retries",
    question: "What happens if an AI agent retries a timed-out HTTP 402 call?",
    answer:
      "CardVault tracks settledCharges[chargeId] on-chain. Any duplicate submission reverts deterministically with ChargeAlreadySettled, preventing double charges across network retries.",
  },
  {
    id: "post-quantum",
    question: "How does Kyrin prepare for QDay's post-quantum upgrade?",
    answer:
      "QDay Aevum Testnet (Chain 44005) runs classical ECDSA today. CardVault delegates signature verification through ISignatureVerifier so ML-DSA-65 verification can be enabled cleanly when QDay Phase 2 precompiles go live.",
  },
];

export const CLOSING_KINETIC_WORDS = [
  "under limits.",
  "without gas.",
  "on QDay.",
] as const;

export const FOOTER_COLUMNS = [
  {
    heading: "App",
    links: [
      { label: "Overview & Treasury", href: "/overview" },
      { label: "Virtual Cards", href: "/cards" },
      { label: "AI Agents (x402)", href: "/agents" },
      { label: "Payment Links", href: "/merchant/charges" },
    ],
  },
  {
    heading: "Developers",
    links: [
      { label: "Charge API", href: "#developers" },
      { label: "Merchant Console", href: "/merchant" },
      {
        label: "GitHub Repository",
        href: "https://github.com/Rezacrown/Kyrin-Aaveum-hackathon",
        external: true,
      },
    ],
  },
  {
    heading: "Network",
    links: [
      {
        label: "CardVault (44005)",
        href: "https://explorer-test.qday.info/address/0x4ee7A7f447cB429C3E183A642Db35B04538a5f62#code",
        external: true,
      },
      {
        label: "tUSD8 Contract",
        href: "https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483",
        external: true,
      },
      { label: "QDay Network", href: "https://qday.io", external: true },
    ],
  },
] as const;
