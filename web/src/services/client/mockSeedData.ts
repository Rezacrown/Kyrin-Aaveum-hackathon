import type { KyrinAppSnapshot } from "../../types/kyrin";
import { DEFAULT_FEE_BPS, MAX_FEE_BPS, TUSD8_ADDRESS } from "../../utils/currency";

const OWNER_ADDRESS = "0x71C49A8E2B014887F1E93382D05B94A1E921a9E2";
const MERCHANT_PAYOUT = "0x94B2F0118C773A4901E2845C6F1280AA991131F8";

function isoOffset(minutesFromNow: number): string {
  return new Date(Date.now() + minutesFromNow * 60_000).toISOString();
}

export function createSeededSnapshot(): KyrinAppSnapshot {
  return {
    session: {
      authenticated: true,
      authMethod: "privy-email",
      identifier: "founder@kyrin.pay",
      ownerAddress: OWNER_ADDRESS,
      gasBalanceTqd: "0",
    },
    treasury: {
      vaultBalanceBaseUnits: "250000000", // 250.00 tUSD8
      externalWalletBalanceBaseUnits: "500000000", // 500.00 tUSD8 available to deposit
      feeBps: DEFAULT_FEE_BPS,
      maxFeeBps: MAX_FEE_BPS,
      tokenSymbol: "tUSD8",
      tokenAddress: TUSD8_ADDRESS,
      chainId: 44005,
    },
    cards: [
      {
        id: "card_human_ops",
        label: "Team SaaS & Ops",
        cardType: "HUMAN",
        signerAddress: OWNER_ADDRESS,
        last4: "4092",
        maxPerTxBaseUnits: "25000000", // 25.00
        dailyLimitBaseUnits: "100000000", // 100.00
        totalLimitBaseUnits: "500000000", // 500.00
        spentTodayBaseUnits: "10050000", // 10.05
        totalSpentBaseUnits: "35175000", // 35.175
        expiresAt: isoOffset(60 * 24 * 60),
        allowlistEnabled: false,
        merchantAllowlist: [],
        frozen: false,
        revoked: false,
        spendNonce: 3,
        createdAt: isoOffset(-60 * 24 * 6),
      },
      {
        id: "card_agent_research",
        label: "Research Bot · x402",
        cardType: "AGENT",
        signerAddress: "0x8814C92E5A4F117B2D399A1084E7C1F42B908814",
        last4: "8814",
        maxPerTxBaseUnits: "2000000", // 2.00
        dailyLimitBaseUnits: "5000000", // 5.00 (4.02 already spent -> 0.98 left today!)
        totalLimitBaseUnits: "50000000", // 50.00
        spentTodayBaseUnits: "4020000", // 4.02
        totalSpentBaseUnits: "12060000", // 12.06
        expiresAt: isoOffset(60 * 24 * 30),
        allowlistEnabled: true,
        merchantAllowlist: ["acmesaas", "datafeed"],
        frozen: false,
        revoked: false,
        spendNonce: 8,
        createdAt: isoOffset(-60 * 24 * 4),
      },
      {
        id: "card_human_travel",
        label: "Contractor Card",
        cardType: "HUMAN",
        signerAddress: OWNER_ADDRESS,
        last4: "7318",
        maxPerTxBaseUnits: "50000000", // 50.00
        dailyLimitBaseUnits: "150000000", // 150.00
        totalLimitBaseUnits: "600000000", // 600.00
        spentTodayBaseUnits: "0",
        totalSpentBaseUnits: "48240000",
        expiresAt: isoOffset(60 * 24 * 45),
        allowlistEnabled: false,
        merchantAllowlist: [],
        frozen: true,
        revoked: false,
        spendNonce: 2,
        createdAt: isoOffset(-60 * 24 * 9),
      },
      {
        id: "card_agent_legacy",
        label: "Old Crawler Key",
        cardType: "AGENT",
        signerAddress: "0x3109D44F1C7B8829E0154A339100B2E781223109",
        last4: "3109",
        maxPerTxBaseUnits: "5000000",
        dailyLimitBaseUnits: "15000000",
        totalLimitBaseUnits: "100000000",
        spentTodayBaseUnits: "0",
        totalSpentBaseUnits: "19095000",
        expiresAt: null,
        allowlistEnabled: true,
        merchantAllowlist: ["datafeed"],
        frozen: false,
        revoked: true,
        spendNonce: 4,
        createdAt: isoOffset(-60 * 24 * 14),
      },
    ],
    merchant: {
      handle: "acmesaas",
      handleHash: "0x6d3b1e8c407a9b18f92e1a66d2a4e21b7e5490b3d1c2f74a8b63c11d4289f012",
      payoutAddress: MERCHANT_PAYOUT,
      quoteSigner: OWNER_ADDRESS,
      preferredToken: "tUSD8",
      active: true,
      webhookUrl: "https://api.acmesaas.dev/webhooks/kyrin",
      webhookSecret: "whsec_kyrin_9f3c7e12a840b5d1e2f904c8",
      createdAt: isoOffset(-60 * 24 * 10),
    },
    apiKeys: [
      {
        id: "key_live_01",
        label: "Production Backend",
        keyPrefix: "kyrin_sk_live_9a2f",
        revokedAt: null,
        createdAt: isoOffset(-60 * 24 * 5),
      },
    ],
    charges: [
      {
        chargeId: "chg_demo_pro_api",
        merchantHandle: "acmesaas",
        merchantPayoutAddress: MERCHANT_PAYOUT,
        description: "Pro API Credits (10k calls)",
        subtotalBaseUnits: "10000000", // 10.00
        platformFeeBaseUnits: "50000", // 0.05
        feeBps: DEFAULT_FEE_BPS,
        totalBaseUnits: "10050000", // 10.05
        status: "OPEN",
        expiresAt: isoOffset(60 * 24),
        settledAt: null,
        txHash: null,
        cardId: null,
        cardType: null,
        cardLabel: null,
        createdAt: isoOffset(-25),
      },
      {
        chargeId: "chg_demo_enterprise",
        merchantHandle: "acmesaas",
        merchantPayoutAddress: MERCHANT_PAYOUT,
        description: "Enterprise Seat Upgrade",
        subtotalBaseUnits: "40000000", // 40.00 (exceeds Team SaaS 25.00 maxPerTx -> tests DECLINED)
        platformFeeBaseUnits: "200000", // 0.20
        feeBps: DEFAULT_FEE_BPS,
        totalBaseUnits: "40200000", // 40.20
        status: "OPEN",
        expiresAt: isoOffset(60 * 24),
        settledAt: null,
        txHash: null,
        cardId: null,
        cardType: null,
        cardLabel: null,
        createdAt: isoOffset(-15),
      },
      {
        chargeId: "chg_settled_human_01",
        merchantHandle: "acmesaas",
        merchantPayoutAddress: MERCHANT_PAYOUT,
        description: "Monthly Vector Storage",
        subtotalBaseUnits: "10000000",
        platformFeeBaseUnits: "50000",
        feeBps: DEFAULT_FEE_BPS,
        totalBaseUnits: "10050000",
        status: "SETTLED",
        expiresAt: isoOffset(60 * 2),
        settledAt: isoOffset(-180),
        txHash: "0x8a91c34f0192e8b471f02d11a8b9402e7634d55c12a8e91b03c492817f10a3b2",
        cardId: "card_human_ops",
        cardType: "HUMAN",
        cardLabel: "Team SaaS & Ops",
        createdAt: isoOffset(-190),
      },
      {
        chargeId: "chg_settled_agent_01",
        merchantHandle: "datafeed",
        merchantPayoutAddress: "0x22E78B91A10C544B00D194E1821FA3C902D17B10",
        description: "HTTP 402 · On-chain Price Snapshot",
        subtotalBaseUnits: "1000000", // 1.00
        platformFeeBaseUnits: "5000", // 0.005
        feeBps: DEFAULT_FEE_BPS,
        totalBaseUnits: "1005000", // 1.005
        status: "SETTLED",
        expiresAt: isoOffset(60),
        settledAt: isoOffset(-75),
        txHash: "0x4f72e19a803b149f70c1824b92e15a66d1803e21b9c87a401f932d110e98c401",
        cardId: "card_agent_research",
        cardType: "AGENT",
        cardLabel: "Research Bot · x402",
        createdAt: isoOffset(-76),
      },
    ],
    webhooks: [
      {
        id: "wh_deliv_01",
        chargeId: "chg_settled_human_01",
        event: "charge.settled",
        url: "https://api.acmesaas.dev/webhooks/kyrin",
        httpStatus: 200,
        signatureHeader: "sha256=6c8f41d2e90b3a7c...e491",
        deliveredAt: isoOffset(-180),
      },
    ],
    moneyFlow: [
      {
        id: "flow_01",
        kind: "CHARGE_DECLINED",
        status: "DECLINED",
        timestamp: isoOffset(-32),
        cardId: "card_agent_research",
        cardLabel: "Research Bot · x402",
        cardType: "AGENT",
        merchantHandle: "unknown-api",
        chargeId: "chg_x402_unlisted_09",
        subtotalBaseUnits: "500000",
        platformFeeBaseUnits: "2500",
        totalBaseUnits: "502500",
        errorCode: "MerchantNotAllowed",
        reasonHuman:
          "Merchant @unknown-api is not in this Agent Card's verified allowlist (@acmesaas, @datafeed).",
      },
      {
        id: "flow_02",
        kind: "CHARGE_SETTLED",
        status: "SETTLED",
        timestamp: isoOffset(-75),
        cardId: "card_agent_research",
        cardLabel: "Research Bot · x402",
        cardType: "AGENT",
        merchantHandle: "datafeed",
        chargeId: "chg_settled_agent_01",
        subtotalBaseUnits: "1000000",
        platformFeeBaseUnits: "5000",
        totalBaseUnits: "1005000",
        txHash: "0x4f72e19a803b149f70c1824b92e15a66d1803e21b9c87a401f932d110e98c401",
      },
      {
        id: "flow_03",
        kind: "CHARGE_DECLINED",
        status: "DECLINED",
        timestamp: isoOffset(-120),
        cardId: "card_agent_research",
        cardLabel: "Research Bot · x402",
        cardType: "AGENT",
        merchantHandle: "datafeed",
        chargeId: "chg_x402_spike_04",
        subtotalBaseUnits: "3000000",
        platformFeeBaseUnits: "15000",
        totalBaseUnits: "3015000",
        errorCode: "MaxPerTxExceeded",
        reasonHuman:
          "Max per-tx cap reached: payment needs 3.015 tUSD8, card limit is 2.00 tUSD8 per transaction.",
      },
      {
        id: "flow_04",
        kind: "CHARGE_SETTLED",
        status: "SETTLED",
        timestamp: isoOffset(-180),
        cardId: "card_human_ops",
        cardLabel: "Team SaaS & Ops",
        cardType: "HUMAN",
        merchantHandle: "acmesaas",
        chargeId: "chg_settled_human_01",
        subtotalBaseUnits: "10000000",
        platformFeeBaseUnits: "50000",
        totalBaseUnits: "10050000",
        txHash: "0x8a91c34f0192e8b471f02d11a8b9402e7634d55c12a8e91b03c492817f10a3b2",
      },
      {
        id: "flow_05",
        kind: "TREASURY_DEPOSIT",
        status: "SETTLED",
        timestamp: isoOffset(-420),
        totalBaseUnits: "250000000",
        txHash: "0x19e3c88b0214a92d65e38c77f01a83e2b144c90903a7d112b549f102c884a19e",
      },
    ],
  };
}

export function createEmptySnapshot(): KyrinAppSnapshot {
  return {
    session: {
      authenticated: true,
      authMethod: "privy-email",
      identifier: "founder@kyrin.pay",
      ownerAddress: OWNER_ADDRESS,
      gasBalanceTqd: "0",
    },
    treasury: {
      vaultBalanceBaseUnits: "0",
      externalWalletBalanceBaseUnits: "250000000",
      feeBps: DEFAULT_FEE_BPS,
      maxFeeBps: MAX_FEE_BPS,
      tokenSymbol: "tUSD8",
      tokenAddress: TUSD8_ADDRESS,
      chainId: 44005,
    },
    cards: [],
    merchant: null,
    apiKeys: [],
    charges: [],
    webhooks: [],
    moneyFlow: [],
  };
}
