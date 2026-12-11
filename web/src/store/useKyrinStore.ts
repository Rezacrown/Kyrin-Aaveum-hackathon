"use client";

import { create } from "zustand";
import { cacheSessionAgentKey } from "@/integrations/privy/privyBridge";
import { isLiveModeEnabled, kyrinService } from "@/services/client/kyrinService";
import type { SimulateAgentAttemptRequest } from "@/services/kyrinAdapter";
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
  WebhookDelivery,
} from "@/types/kyrin";

export interface EphemeralAgentSecret {
  cardId: string;
  cardLabel: string;
  address: string;
  privateKey: string;
}

export interface EphemeralApiSecret {
  label: string;
  rawSecret: string;
}

interface KyrinStoreState {
  hydrated: boolean;
  loading: boolean;
  pendingAction: string | null;
  session: SessionUser;
  treasury: TreasurySummary;
  cards: VirtualCard[];
  merchant: MerchantProfile | null;
  apiKeys: ApiKeyRecord[];
  charges: Charge[];
  webhooks: WebhookDelivery[];
  moneyFlow: MoneyFlowEntry[];

  // Memory-only one-time secrets — NEVER written to localStorage or server
  ephemeralAgentKey: EphemeralAgentSecret | null;
  ephemeralApiKey: EphemeralApiSecret | null;

  hydrate: (force?: boolean) => Promise<void>;
  signIn: (method: "email" | "wallet", identifier?: string) => Promise<void>;
  signOut: () => Promise<void>;
  depositTreasury: (amountBaseUnits: string) => Promise<void>;
  withdrawTreasury: (amountBaseUnits: string, toAddress: string) => Promise<void>;
  issueCard: (
    input: IssueCardRequest,
    clientPrivateKey?: string
  ) => Promise<VirtualCard>;
  clearEphemeralAgentKey: () => void;
  toggleCardFrozen: (cardId: string, frozen: boolean) => Promise<void>;
  revokeCard: (cardId: string) => Promise<void>;
  registerMerchant: (input: RegisterMerchantRequest) => Promise<void>;
  updateWebhook: (webhookUrl: string) => Promise<void>;
  createApiKey: (label: string) => Promise<void>;
  clearEphemeralApiKey: () => void;
  revokeApiKey: (keyId: string) => Promise<void>;
  createCharge: (input: CreateChargeRequest) => Promise<Charge>;
  settleCharge: (input: SettleChargeRequest) => Promise<SettleChargeResult>;
  simulateAgentX402: (
    input: SimulateAgentAttemptRequest
  ) => Promise<SettleChargeResult & { charge?: Charge }>;
  resetDemo: (mode: "seeded" | "empty") => Promise<void>;
}

const INITIAL_LIVE_MODE = isLiveModeEnabled();
const INITIAL_CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 44005);

const DEFAULT_SNAPSHOT_PLACEHOLDER: KyrinAppSnapshot = {
  session: INITIAL_LIVE_MODE
    ? {
        authenticated: false,
        authMethod: "privy-wallet",
        identifier: "",
        ownerAddress: "0x0000000000000000000000000000000000000000",
        gasBalanceTqd: "0",
      }
    : {
        authenticated: true,
        authMethod: "privy-email",
        identifier: "founder@kyrin.pay",
        ownerAddress: "0x71C49A8E2B014887F1E93382D05B94A1E921a9E2",
        gasBalanceTqd: "0",
      },
  treasury: {
    vaultBalanceBaseUnits: "0",
    externalWalletBalanceBaseUnits: "0",
    feeBps: 50,
    maxFeeBps: 500,
    tokenSymbol: "tUSD8",
    tokenAddress:
      process.env.NEXT_PUBLIC_TUSD8_ADDRESS?.trim() ||
      "0x456569838f1d43009A91ebA4263147Afd7233483",
    chainId: Number.isInteger(INITIAL_CHAIN_ID) && INITIAL_CHAIN_ID > 0 ? INITIAL_CHAIN_ID : 44005,
  },
  cards: [],
  merchant: null,
  apiKeys: [],
  charges: [],
  webhooks: [],
  moneyFlow: [],
};

export const useKyrinStore = create<KyrinStoreState>((set, get) => ({
  hydrated: false,
  loading: false,
  pendingAction: null,
  ...DEFAULT_SNAPSHOT_PLACEHOLDER,
  ephemeralAgentKey: null,
  ephemeralApiKey: null,

  hydrate: async (force = false) => {
    if (get().hydrated && !force) return;
    set({ loading: true });
    try {
      const snap = await kyrinService.loadSnapshot();
      set({ ...snap, hydrated: true, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  signIn: async (method, identifier) => {
    set({ pendingAction: "signin" });
    try {
      const session = await kyrinService.signIn(method, identifier);
      set({ session, pendingAction: null });
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  signOut: async () => {
    set({ pendingAction: "signout" });
    try {
      await kyrinService.signOut();
      set((s) => ({
        session: { ...s.session, authenticated: false },
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  depositTreasury: async (amountBaseUnits) => {
    set({ pendingAction: "deposit" });
    try {
      const { treasury, entry } = await kyrinService.depositTreasury(amountBaseUnits);
      set((s) => ({
        treasury,
        moneyFlow: [entry, ...s.moneyFlow.filter((m) => m.id !== entry.id)],
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  withdrawTreasury: async (amountBaseUnits, toAddress) => {
    set({ pendingAction: "withdraw" });
    try {
      const { treasury, entry } = await kyrinService.withdrawTreasury(
        amountBaseUnits,
        toAddress
      );
      set((s) => ({
        treasury,
        moneyFlow: [entry, ...s.moneyFlow.filter((m) => m.id !== entry.id)],
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  issueCard: async (input, clientPrivateKey) => {
    set({ pendingAction: "issueCard" });
    try {
      const { card } = await kyrinService.issueCard(input);
      if (clientPrivateKey) {
        cacheSessionAgentKey(card.id, clientPrivateKey);
      }
      set((s) => ({
        cards: [card, ...s.cards.filter((c) => c.id !== card.id)],
        ephemeralAgentKey: clientPrivateKey
          ? {
              cardId: card.id,
              cardLabel: card.label,
              address: card.signerAddress,
              privateKey: clientPrivateKey,
            }
          : s.ephemeralAgentKey,
        pendingAction: null,
      }));
      return card;
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  clearEphemeralAgentKey: () => set({ ephemeralAgentKey: null }),

  toggleCardFrozen: async (cardId, frozen) => {
    set({ pendingAction: `freeze:${cardId}` });
    try {
      const { card } = await kyrinService.setCardFrozen(cardId, frozen);
      set((s) => ({
        cards: s.cards.map((c) => (c.id === cardId ? card : c)),
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  revokeCard: async (cardId) => {
    set({ pendingAction: `revoke:${cardId}` });
    try {
      const { card } = await kyrinService.revokeCard(cardId);
      set((s) => ({
        cards: s.cards.map((c) => (c.id === cardId ? card : c)),
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  registerMerchant: async (input) => {
    set({ pendingAction: "registerMerchant" });
    try {
      const { merchant } = await kyrinService.registerMerchant(input);
      set({ merchant, pendingAction: null });
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  updateWebhook: async (webhookUrl) => {
    set({ pendingAction: "updateWebhook" });
    try {
      const { merchant } = await kyrinService.updateWebhook(webhookUrl);
      set({ merchant, pendingAction: null });
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  createApiKey: async (label) => {
    set({ pendingAction: "createApiKey" });
    try {
      const { record, rawSecretOnce } = await kyrinService.createApiKey(label);
      set((s) => ({
        apiKeys: [record, ...s.apiKeys],
        ephemeralApiKey: { label: record.label, rawSecret: rawSecretOnce },
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  clearEphemeralApiKey: () => set({ ephemeralApiKey: null }),

  revokeApiKey: async (keyId) => {
    set({ pendingAction: `revokeKey:${keyId}` });
    try {
      const { record } = await kyrinService.revokeApiKey(keyId);
      set((s) => ({
        apiKeys: s.apiKeys.map((k) => (k.id === keyId ? record : k)),
        pendingAction: null,
      }));
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  createCharge: async (input) => {
    set({ pendingAction: "createCharge" });
    try {
      const { charge } = await kyrinService.createCharge(input);
      set((s) => ({
        charges: [charge, ...s.charges],
        pendingAction: null,
      }));
      return charge;
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  settleCharge: async (input) => {
    set({ pendingAction: "settleCharge" });
    try {
      const res = await kyrinService.settleCharge(input);
      if (res.ok) {
        set((s) => ({
          treasury: res.treasury,
          cards: s.cards.map((c) => (c.id === res.card.id ? res.card : c)),
          charges: s.charges.map((ch) =>
            ch.chargeId === res.charge.chargeId ? res.charge : ch
          ),
          moneyFlow: [res.entry, ...s.moneyFlow],
          webhooks: res.webhook ? [res.webhook, ...s.webhooks] : s.webhooks,
          pendingAction: null,
        }));
      } else {
        set((s) => ({
          moneyFlow: [res.declinedEntry, ...s.moneyFlow],
          pendingAction: null,
        }));
      }
      return res;
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  simulateAgentX402: async (input) => {
    set({ pendingAction: `x402:${input.cardId}` });
    try {
      const res = await kyrinService.simulateAgentX402Attempt(input);
      if (res.ok) {
        set((s) => {
          const exists = s.charges.some((c) => c.chargeId === res.charge.chargeId);
          return {
            treasury: res.treasury,
            cards: s.cards.map((c) => (c.id === res.card.id ? res.card : c)),
            charges: exists
              ? s.charges.map((ch) =>
                  ch.chargeId === res.charge.chargeId ? res.charge : ch
                )
              : [res.charge, ...s.charges],
            moneyFlow: [res.entry, ...s.moneyFlow],
            webhooks: res.webhook ? [res.webhook, ...s.webhooks] : s.webhooks,
            pendingAction: null,
          };
        });
      } else {
        set((s) => {
          const chargeToAdd = res.charge;
          const exists =
            !chargeToAdd ||
            s.charges.some((c) => c.chargeId === chargeToAdd.chargeId);
          return {
            charges:
              chargeToAdd && !exists ? [chargeToAdd, ...s.charges] : s.charges,
            moneyFlow: [res.declinedEntry, ...s.moneyFlow],
            pendingAction: null,
          };
        });
      }
      return res;
    } catch (err) {
      set({ pendingAction: null });
      throw err;
    }
  },

  resetDemo: async (mode) => {
    set({ loading: true });
    try {
      const fresh = await kyrinService.resetDemoState(mode);
      set({
        ...fresh,
        hydrated: true,
        loading: false,
        ephemeralAgentKey: null,
        ephemeralApiKey: null,
      });
    } catch {
      set({ loading: false });
    }
  },
}));
