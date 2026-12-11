import type {
  ApiKeyRecord,
  Charge,
  CreateChargeRequest,
  IssueCardRequest,
  KyrinAppSnapshot,
  MerchantProfile,
  MoneyFlowEntry,
  RegisterMerchantRequest,
  SessionUser,
  SettleChargeRequest,
  SettleChargeResult,
  TreasurySummary,
  VirtualCard,
} from "@/types/kyrin";

export interface SimulateAgentAttemptRequest {
  cardId: string;
  merchantHandle: string;
  amountBaseUnits: string;
  description: string;
  agentPrivateKey?: string;
}

/**
 * Clean frontend service seam isolating Privy, Gateway REST API, and Aevum Chain 44005 contracts.
 * Phase 1 uses MockKyrinAdapter; Phase 2 swaps in LiveKyrinAdapter without touching hooks or UI.
 */
export interface KyrinGatewayAdapter {
  loadSnapshot(): Promise<KyrinAppSnapshot>;
  signIn(method: "email" | "wallet", identifier?: string): Promise<SessionUser>;
  signOut(): Promise<void>;

  depositTreasury(
    amountBaseUnits: string
  ): Promise<{ treasury: TreasurySummary; entry: MoneyFlowEntry }>;
  withdrawTreasury(
    amountBaseUnits: string,
    toAddress: string
  ): Promise<{ treasury: TreasurySummary; entry: MoneyFlowEntry }>;

  issueCard(input: IssueCardRequest): Promise<{ card: VirtualCard }>;
  setCardFrozen(cardId: string, frozen: boolean): Promise<{ card: VirtualCard }>;
  revokeCard(cardId: string): Promise<{ card: VirtualCard }>;

  registerMerchant(
    input: RegisterMerchantRequest
  ): Promise<{ merchant: MerchantProfile }>;
  updateWebhook(webhookUrl: string): Promise<{ merchant: MerchantProfile }>;
  createApiKey(
    label: string
  ): Promise<{ record: ApiKeyRecord; rawSecretOnce: string }>;
  revokeApiKey(keyId: string): Promise<{ record: ApiKeyRecord }>;

  createCharge(input: CreateChargeRequest): Promise<{ charge: Charge }>;
  getCharge(chargeId: string): Promise<Charge | null>;
  settleCharge(input: SettleChargeRequest): Promise<SettleChargeResult>;
  simulateAgentX402Attempt(
    input: SimulateAgentAttemptRequest
  ): Promise<SettleChargeResult & { charge?: Charge }>;

  resetDemoState(mode: "seeded" | "empty"): Promise<KyrinAppSnapshot>;
}
