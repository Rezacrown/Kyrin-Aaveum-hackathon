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
  VirtualCard,
} from "../../types/kyrin";
import {
  calculateChargeBreakdown,
  formatTusd8,
  normalizeHandle,
} from "../../utils/currency";
import type {
  KyrinGatewayAdapter,
  SimulateAgentAttemptRequest,
} from "../kyrinAdapter";
import { createEmptySnapshot, createSeededSnapshot } from "./mockSeedData";
import {
  executeMockSettlement,
  randomHex,
  shortId,
} from "./mockSettlementEngine";

const STORAGE_KEY = "kyrin_phase1_mock_v2";

function cloneSnapshot(s: KyrinAppSnapshot): KyrinAppSnapshot {
  return JSON.parse(JSON.stringify(s)) as KyrinAppSnapshot;
}

export interface MockAdapterOptions {
  latencyMs?: number;
  persist?: boolean;
}

export function createMockKyrinAdapter(
  options: MockAdapterOptions = {}
): KyrinGatewayAdapter {
  const latencyMs = options.latencyMs ?? 280;
  const persist = options.persist ?? true;
  let memoryState: KyrinAppSnapshot | null = null;

  const wait = () =>
    latencyMs > 0
      ? new Promise<void>((resolve) => setTimeout(resolve, latencyMs))
      : Promise.resolve();

  const readState = (): KyrinAppSnapshot => {
    if (persist && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw) as KyrinAppSnapshot;
      } catch {
        // Fallback to memory snapshot
      }
    }
    if (!memoryState) {
      memoryState = createSeededSnapshot();
    }
    return cloneSnapshot(memoryState);
  };

  const writeState = (next: KyrinAppSnapshot): void => {
    memoryState = cloneSnapshot(next);
    if (persist && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  return {
    async loadSnapshot() {
      await wait();
      return readState();
    },

    async signIn(method, identifier) {
      await wait();
      const state = readState();
      const nextSession: SessionUser = {
        authenticated: true,
        authMethod: method === "wallet" ? "privy-wallet" : "privy-email",
        identifier:
          identifier?.trim() ||
          (method === "wallet" ? "0x71C4...a9E2" : "founder@kyrin.pay"),
        ownerAddress: state.session.ownerAddress,
        gasBalanceTqd: "0",
      };
      state.session = nextSession;
      writeState(state);
      return nextSession;
    },

    async signOut() {
      await wait();
      const state = readState();
      state.session = { ...state.session, authenticated: false };
      writeState(state);
    },

    async depositTreasury(amountBaseUnits) {
      await wait();
      const state = readState();
      const amount = BigInt(amountBaseUnits);
      const walletBal = BigInt(state.treasury.externalWalletBalanceBaseUnits);
      if (amount <= 0n || amount > walletBal) {
        throw new Error(
          `Wallet holds ${formatTusd8(walletBal)} tUSD8 available to deposit.`
        );
      }
      state.treasury.externalWalletBalanceBaseUnits = (
        walletBal - amount
      ).toString();
      state.treasury.vaultBalanceBaseUnits = (
        BigInt(state.treasury.vaultBalanceBaseUnits) + amount
      ).toString();

      const entry: MoneyFlowEntry = {
        id: shortId("flow"),
        kind: "TREASURY_DEPOSIT",
        status: "SETTLED",
        timestamp: new Date().toISOString(),
        totalBaseUnits: amount.toString(),
        txHash: randomHex(32),
      };
      state.moneyFlow.unshift(entry);
      writeState(state);
      return { treasury: state.treasury, entry };
    },

    async withdrawTreasury(amountBaseUnits, _toAddress) {
      await wait();
      const state = readState();
      const amount = BigInt(amountBaseUnits);
      const vaultBal = BigInt(state.treasury.vaultBalanceBaseUnits);
      if (amount <= 0n || amount > vaultBal) {
        throw new Error(
          `Treasury holds ${formatTusd8(vaultBal)} tUSD8 available to withdraw.`
        );
      }
      state.treasury.vaultBalanceBaseUnits = (vaultBal - amount).toString();
      state.treasury.externalWalletBalanceBaseUnits = (
        BigInt(state.treasury.externalWalletBalanceBaseUnits) + amount
      ).toString();

      const entry: MoneyFlowEntry = {
        id: shortId("flow"),
        kind: "TREASURY_WITHDRAW",
        status: "SETTLED",
        timestamp: new Date().toISOString(),
        totalBaseUnits: amount.toString(),
        txHash: randomHex(32),
      };
      state.moneyFlow.unshift(entry);
      writeState(state);
      return { treasury: state.treasury, entry };
    },

    async issueCard(input: IssueCardRequest) {
      await wait();
      const state = readState();
      const card: VirtualCard = {
        id: shortId(input.cardType === "AGENT" ? "card_agent" : "card_human"),
        label: input.label,
        cardType: input.cardType,
        signerAddress: input.signerAddress,
        last4: input.signerAddress.slice(-4).toUpperCase(),
        maxPerTxBaseUnits: input.maxPerTxBaseUnits,
        dailyLimitBaseUnits: input.dailyLimitBaseUnits,
        totalLimitBaseUnits: input.totalLimitBaseUnits,
        spentTodayBaseUnits: "0",
        totalSpentBaseUnits: "0",
        expiresAt: input.expiresAt,
        allowlistEnabled: input.allowlistEnabled,
        merchantAllowlist: input.merchantAllowlist.map(normalizeHandle),
        frozen: false,
        revoked: false,
        spendNonce: 0,
        createdAt: new Date().toISOString(),
      };
      state.cards.unshift(card);
      writeState(state);
      return { card };
    },

    async setCardFrozen(cardId, frozen) {
      await wait();
      const state = readState();
      const card = state.cards.find((c) => c.id === cardId);
      if (!card) throw new Error("Card not found.");
      if (card.revoked) throw new Error("Revoked cards cannot be unfrozen.");
      card.frozen = frozen;
      writeState(state);
      return { card };
    },

    async revokeCard(cardId) {
      await wait();
      const state = readState();
      const card = state.cards.find((c) => c.id === cardId);
      if (!card) throw new Error("Card not found.");
      card.revoked = true;
      card.frozen = false;
      writeState(state);
      return { card };
    },

    async registerMerchant(input: RegisterMerchantRequest) {
      await wait();
      const state = readState();
      const handle = normalizeHandle(input.handle);
      const merchant: MerchantProfile = {
        handle,
        handleHash: randomHex(32),
        payoutAddress: input.payoutAddress,
        quoteSigner: state.session.ownerAddress,
        preferredToken: "tUSD8",
        active: true,
        webhookUrl: input.webhookUrl,
        webhookSecret: `whsec_kyrin_${Math.random().toString(36).slice(2, 14)}`,
        createdAt: new Date().toISOString(),
      };
      state.merchant = merchant;
      writeState(state);
      return { merchant };
    },

    async updateWebhook(webhookUrl) {
      await wait();
      const state = readState();
      if (!state.merchant) throw new Error("Register a merchant @handle first.");
      state.merchant.webhookUrl = webhookUrl.trim();
      writeState(state);
      return { merchant: state.merchant };
    },

    async createApiKey(label) {
      await wait();
      const state = readState();
      if (!state.merchant) throw new Error("Register a merchant @handle first.");
      const suffix = Math.random().toString(36).slice(2, 14);
      const rawSecretOnce = `kyrin_sk_live_${suffix}`;
      const record: ApiKeyRecord = {
        id: shortId("key"),
        label: label.trim(),
        keyPrefix: rawSecretOnce.slice(0, 18),
        revokedAt: null,
        createdAt: new Date().toISOString(),
      };
      state.apiKeys.unshift(record);
      writeState(state);
      return { record, rawSecretOnce };
    },

    async revokeApiKey(keyId) {
      await wait();
      const state = readState();
      const record = state.apiKeys.find((k) => k.id === keyId);
      if (!record) throw new Error("API key not found.");
      record.revokedAt = new Date().toISOString();
      writeState(state);
      return { record };
    },

    async createCharge(input: CreateChargeRequest) {
      await wait();
      const state = readState();
      if (!state.merchant) {
        throw new Error("Register a verified merchant @handle first.");
      }
      const subtotal = BigInt(input.amountBaseUnits);
      const breakdown = calculateChargeBreakdown(subtotal, state.treasury.feeBps);
      const charge: Charge = {
        chargeId: shortId("chg"),
        merchantHandle: state.merchant.handle,
        merchantPayoutAddress: state.merchant.payoutAddress,
        description: input.description.trim(),
        subtotalBaseUnits: breakdown.subtotalBaseUnits,
        platformFeeBaseUnits: breakdown.platformFeeBaseUnits,
        feeBps: breakdown.feeBps,
        totalBaseUnits: breakdown.totalBaseUnits,
        status: "OPEN",
        expiresAt: new Date(
          Date.now() + input.expiresInMinutes * 60_000
        ).toISOString(),
        settledAt: null,
        txHash: null,
        cardId: null,
        cardType: null,
        cardLabel: null,
        createdAt: new Date().toISOString(),
      };
      state.charges.unshift(charge);
      writeState(state);
      return { charge };
    },

    async getCharge(chargeId) {
      await wait();
      const state = readState();
      return state.charges.find((c) => c.chargeId === chargeId) ?? null;
    },

    async settleCharge(input) {
      await wait();
      const state = readState();
      return executeMockSettlement(state, input, writeState);
    },

    async simulateAgentX402Attempt(input: SimulateAgentAttemptRequest) {
      await wait();
      const state = readState();
      const subtotal = BigInt(input.amountBaseUnits);
      const breakdown = calculateChargeBreakdown(subtotal, state.treasury.feeBps);
      const handleLower = normalizeHandle(input.merchantHandle);

      const charge: Charge = {
        chargeId: shortId("chg_x402"),
        merchantHandle: handleLower,
        merchantPayoutAddress:
          state.merchant && state.merchant.handle === handleLower
            ? state.merchant.payoutAddress
            : "0x22E78B91A10C544B00D194E1821FA3C902D17B10",
        description: input.description,
        subtotalBaseUnits: breakdown.subtotalBaseUnits,
        platformFeeBaseUnits: breakdown.platformFeeBaseUnits,
        feeBps: breakdown.feeBps,
        totalBaseUnits: breakdown.totalBaseUnits,
        status: "OPEN",
        expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        settledAt: null,
        txHash: null,
        cardId: null,
        cardType: null,
        cardLabel: null,
        createdAt: new Date().toISOString(),
      };
      state.charges.unshift(charge);

      const result = executeMockSettlement(
        state,
        {
          chargeId: charge.chargeId,
          cardId: input.cardId,
          maxFeeBaseUnits: breakdown.platformFeeBaseUnits,
        },
        writeState
      );

      return { ...result, charge: result.ok ? result.charge : charge };
    },

    async resetDemoState(mode) {
      await wait();
      const fresh =
        mode === "empty" ? createEmptySnapshot() : createSeededSnapshot();
      writeState(fresh);
      return fresh;
    },
  };
}
