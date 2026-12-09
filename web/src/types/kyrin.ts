export type CardType = "HUMAN" | "AGENT";

export type CardStatus = "ACTIVE" | "FROZEN" | "REVOKED" | "EXPIRED";

export type ChargeStatus = "OPEN" | "SETTLED" | "EXPIRED";

export type GuardrailErrorCode =
  | "QuoteExpired"
  | "ChargeAlreadySettled"
  | "CardRevoked"
  | "CardFrozen"
  | "CardExpired"
  | "MerchantNotAllowed"
  | "FeeExceedsMax"
  | "MaxPerTxExceeded"
  | "DailyLimitExceeded"
  | "TotalLimitExceeded"
  | "InsufficientTreasuryBalance"
  | "MerchantNotVerified";

export interface SessionUser {
  authenticated: boolean;
  authMethod: "privy-email" | "privy-wallet";
  identifier: string;
  ownerAddress: string;
  gasBalanceTqd: "0";
}

export interface TreasurySummary {
  vaultBalanceBaseUnits: string;
  externalWalletBalanceBaseUnits: string;
  feeBps: number;
  maxFeeBps: number;
  tokenSymbol: "tUSD8";
  tokenAddress: string;
  chainId: 44005;
}

export interface VirtualCard {
  id: string;
  label: string;
  cardType: CardType;
  signerAddress: string;
  last4: string;
  maxPerTxBaseUnits: string;
  dailyLimitBaseUnits: string;
  totalLimitBaseUnits: string;
  spentTodayBaseUnits: string;
  totalSpentBaseUnits: string;
  expiresAt: string | null;
  allowlistEnabled: boolean;
  merchantAllowlist: string[];
  frozen: boolean;
  revoked: boolean;
  spendNonce: number;
  createdAt: string;
}

export interface MerchantProfile {
  handle: string;
  handleHash: string;
  payoutAddress: string;
  quoteSigner: string;
  preferredToken: "tUSD8";
  active: boolean;
  webhookUrl: string;
  webhookSecret: string;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  label: string;
  keyPrefix: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface Charge {
  chargeId: string;
  merchantHandle: string;
  merchantPayoutAddress: string;
  description: string;
  subtotalBaseUnits: string;
  platformFeeBaseUnits: string;
  feeBps: number;
  totalBaseUnits: string;
  status: ChargeStatus;
  expiresAt: string;
  settledAt: string | null;
  txHash: string | null;
  cardId: string | null;
  cardType: CardType | null;
  cardLabel: string | null;
  createdAt: string;
}

export interface WebhookDelivery {
  id: string;
  chargeId: string;
  event: "charge.settled";
  url: string;
  httpStatus: number;
  signatureHeader: string;
  deliveredAt: string;
}

export type MoneyFlowKind =
  | "TREASURY_DEPOSIT"
  | "TREASURY_WITHDRAW"
  | "CHARGE_SETTLED"
  | "CHARGE_DECLINED";

export interface MoneyFlowEntry {
  id: string;
  kind: MoneyFlowKind;
  status: "SETTLED" | "DECLINED";
  timestamp: string;
  cardId?: string;
  cardLabel?: string;
  cardType?: CardType;
  merchantHandle?: string;
  chargeId?: string;
  subtotalBaseUnits?: string;
  platformFeeBaseUnits?: string;
  totalBaseUnits: string;
  txHash?: string;
  errorCode?: GuardrailErrorCode;
  reasonHuman?: string;
}

export interface KyrinAppSnapshot {
  session: SessionUser;
  treasury: TreasurySummary;
  cards: VirtualCard[];
  merchant: MerchantProfile | null;
  apiKeys: ApiKeyRecord[];
  charges: Charge[];
  webhooks: WebhookDelivery[];
  moneyFlow: MoneyFlowEntry[];
}

export interface IssueCardRequest {
  label: string;
  cardType: CardType;
  signerAddress: string;
  maxPerTxBaseUnits: string;
  dailyLimitBaseUnits: string;
  totalLimitBaseUnits: string;
  expiresAt: string | null;
  allowlistEnabled: boolean;
  merchantAllowlist: string[];
}

export interface RegisterMerchantRequest {
  handle: string;
  payoutAddress: string;
  webhookUrl: string;
}

export interface CreateChargeRequest {
  amountBaseUnits: string;
  description: string;
  expiresInMinutes: number;
}

export interface SettleChargeRequest {
  chargeId: string;
  cardId: string;
  maxFeeBaseUnits: string;
}

export type SettleChargeResult =
  | {
      ok: true;
      charge: Charge;
      card: VirtualCard;
      treasury: TreasurySummary;
      entry: MoneyFlowEntry;
      webhook?: WebhookDelivery;
    }
  | {
      ok: false;
      errorCode: GuardrailErrorCode;
      reasonHuman: string;
      declinedEntry: MoneyFlowEntry;
    };
