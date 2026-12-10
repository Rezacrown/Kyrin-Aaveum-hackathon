"use client";

import { useMemo, useState } from "react";
import { useKyrinStore } from "@/store/useKyrinStore";
import type { SettleChargeResult } from "@/types/kyrin";
import { parseTusd8, shortenHex } from "@/utils/currency";

export interface MerchantBanner {
  tone: "settled" | "declined";
  title: string;
  detail: string;
}

export function useMerchantConsole() {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const pendingAction = useKyrinStore((s) => s.pendingAction);
  const session = useKyrinStore((s) => s.session);
  const treasury = useKyrinStore((s) => s.treasury);
  const merchant = useKyrinStore((s) => s.merchant);
  const apiKeys = useKyrinStore((s) => s.apiKeys);
  const charges = useKyrinStore((s) => s.charges);
  const webhooks = useKyrinStore((s) => s.webhooks);
  const cards = useKyrinStore((s) => s.cards);
  const ephemeralApiKey = useKyrinStore((s) => s.ephemeralApiKey);

  const signIn = useKyrinStore((s) => s.signIn);
  const registerMerchantAction = useKyrinStore((s) => s.registerMerchant);
  const updateWebhookAction = useKyrinStore((s) => s.updateWebhook);
  const createApiKeyAction = useKyrinStore((s) => s.createApiKey);
  const clearEphemeralApiKey = useKyrinStore((s) => s.clearEphemeralApiKey);
  const revokeApiKey = useKyrinStore((s) => s.revokeApiKey);
  const createChargeAction = useKyrinStore((s) => s.createCharge);
  const settleChargeAction = useKyrinStore((s) => s.settleCharge);

  const [createChargeOpen, setCreateChargeOpen] = useState(false);
  const [banner, setBanner] = useState<MerchantBanner | null>(null);

  const stats = useMemo(() => {
    const merchantCharges = merchant
      ? charges.filter((c) => c.merchantHandle === merchant.handle)
      : charges;

    let totalNet = 0n;
    let humanNet = 0n;
    let agentNet = 0n;
    let openCount = 0;

    for (const ch of merchantCharges) {
      if (ch.status === "SETTLED") {
        const sub = BigInt(ch.subtotalBaseUnits);
        totalNet += sub;
        if (ch.cardType === "AGENT") agentNet += sub;
        else humanNet += sub;
      } else if (ch.status === "OPEN") {
        openCount += 1;
      }
    }

    return {
      totalNetBaseUnits: totalNet.toString(),
      humanNetBaseUnits: humanNet.toString(),
      agentNetBaseUnits: agentNet.toString(),
      openCount,
      merchantCharges,
    };
  }, [charges, merchant]);

  const activeAgentCard = useMemo(
    () =>
      cards.find(
        (c) => c.cardType === "AGENT" && !c.revoked && !c.frozen
      ) ?? cards.find((c) => c.cardType === "AGENT"),
    [cards]
  );

  const handleRegisterMerchant = async (input: {
    handle: string;
    payoutAddress: string;
    webhookUrl: string;
  }) => {
    await registerMerchantAction(input);
    setBanner({
      tone: "settled",
      title: `Verified @${input.handle.replace(/^@+/, "").toLowerCase()}`,
      detail:
        "Registered in MerchantRegistry (0 tQDAY gas). Quotes now bind your handle and payoutAddress.",
    });
  };

  const handleCreateCharge = async (input: {
    amountDisplay: string;
    description: string;
    expiresInMinutes: number;
  }) => {
    const amountBaseUnits = parseTusd8(input.amountDisplay).toString();
    const charge = await createChargeAction({
      amountBaseUnits,
      description: input.description,
      expiresInMinutes: input.expiresInMinutes,
    });
    setCreateChargeOpen(false);
    setBanner({
      tone: "settled",
      title: `Charge ${shortenHex(charge.chargeId, 10, 6)} created`,
      detail: `Hosted Checkout /pay/${shortenHex(charge.chargeId, 10, 6)} and HTTP 402 quote are ready.`,
    });
  };

  const handleSettleViaAgentDemo = async (
    chargeId: string,
    maxFeeBaseUnits: string
  ): Promise<SettleChargeResult | null> => {
    if (!activeAgentCard) {
      setBanner({
        tone: "declined",
        title: "No Agent Card available",
        detail: "Issue an Agent Card in Wallet first to run an HTTP 402 demo.",
      });
      return null;
    }

    const res = await settleChargeAction({
      chargeId,
      cardId: activeAgentCard.id,
      maxFeeBaseUnits,
    });

    if (res.ok) {
      setBanner({
        tone: "settled",
        title: `HTTP 402 settled by ${activeAgentCard.label}`,
        detail: `Charge ${chargeId} settled on-chain and HMAC webhook dispatched.`,
      });
    } else {
      setBanner({
        tone: "declined",
        title: `Agent HTTP 402 · ${res.errorCode}`,
        detail: res.reasonHuman,
      });
    }
    return res;
  };

  return {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    merchant,
    apiKeys,
    webhooks,
    stats,
    activeAgentCard,
    ephemeralApiKey,
    clearEphemeralApiKey,
    createChargeOpen,
    setCreateChargeOpen,
    banner,
    clearBanner: () => setBanner(null),
    signIn,
    handleRegisterMerchant,
    updateWebhook: async (url: string) => {
      await updateWebhookAction(url);
      setBanner({
        tone: "settled",
        title: "Webhook endpoint saved",
        detail: url
          ? `Settled charges will POST HMAC-SHA256 payloads to ${url}.`
          : "Webhook dispatch paused.",
      });
    },
    createApiKey: createApiKeyAction,
    revokeApiKey,
    handleCreateCharge,
    handleSettleViaAgentDemo,
  };
}
