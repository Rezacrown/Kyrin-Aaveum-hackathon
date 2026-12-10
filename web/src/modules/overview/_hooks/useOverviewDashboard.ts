"use client";

import { useMemo, useState } from "react";
import { useKyrinStore } from "@/store/useKyrinStore";
import { generateAgentKeyPair } from "@/utils/agentKeygen";
import {
  buildOverviewAnalytics,
  type ChartRangeDays,
} from "@/utils/analytics";
import { deriveCardStatus, normalizeHandle, parseTusd8 } from "@/utils/currency";
import type { IssueCardFormInput } from "@/modules/wallet/_hooks/useWalletWorkspace";

export function useOverviewDashboard() {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const pendingAction = useKyrinStore((s) => s.pendingAction);
  const session = useKyrinStore((s) => s.session);
  const treasury = useKyrinStore((s) => s.treasury);
  const cards = useKyrinStore((s) => s.cards);
  const charges = useKyrinStore((s) => s.charges);
  const merchant = useKyrinStore((s) => s.merchant);
  const moneyFlow = useKyrinStore((s) => s.moneyFlow);
  const ephemeralAgentKey = useKyrinStore((s) => s.ephemeralAgentKey);

  const signIn = useKyrinStore((s) => s.signIn);
  const issueCardAction = useKyrinStore((s) => s.issueCard);
  const clearEphemeralAgentKey = useKyrinStore((s) => s.clearEphemeralAgentKey);
  const createChargeAction = useKyrinStore((s) => s.createCharge);

  const [rangeDays, setRangeDays] = useState<ChartRangeDays>(14);
  const [issueOpen, setIssueOpen] = useState(false);
  const [chargeOpen, setChargeOpen] = useState(false);

  const analytics = useMemo(
    () =>
      buildOverviewAnalytics(
        moneyFlow,
        charges,
        cards,
        treasury.vaultBalanceBaseUnits,
        rangeDays
      ),
    [moneyFlow, charges, cards, treasury.vaultBalanceBaseUnits, rangeDays]
  );

  const featuredCards = useMemo(() => {
    const active = cards.filter((c) => deriveCardStatus(c) === "ACTIVE");
    return (active.length > 0 ? active : cards).slice(0, 3);
  }, [cards]);

  const recentFlow = useMemo(() => moneyFlow.slice(0, 5), [moneyFlow]);

  const openChargesCount = useMemo(
    () => charges.filter((c) => c.status === "OPEN").length,
    [charges]
  );

  const handleIssueCard = async (form: IssueCardFormInput) => {
    let signerAddress = session.ownerAddress;
    let clientPrivateKey: string | undefined;

    if (form.cardType === "AGENT" && form.signerMode === "GENERATE_AGENT") {
      const pair = generateAgentKeyPair();
      signerAddress = pair.address;
      clientPrivateKey = pair.privateKey;
    } else if (form.signerMode === "CUSTOM") {
      signerAddress = form.customSignerAddress.trim();
    }

    const days = Number(form.expiryDays);
    const expiresAt =
      days > 0
        ? new Date(Date.now() + days * 24 * 60 * 60_000).toISOString()
        : null;

    const allowlist = form.allowlistEnabled
      ? (form.merchantAllowlistRaw || "")
          .split(",")
          .map((h) => normalizeHandle(h))
          .filter(Boolean)
      : [];

    await issueCardAction(
      {
        label: form.label.trim(),
        cardType: form.cardType,
        signerAddress,
        maxPerTxBaseUnits: form.maxPerTx ? parseTusd8(form.maxPerTx).toString() : "0",
        dailyLimitBaseUnits: form.dailyLimit
          ? parseTusd8(form.dailyLimit).toString()
          : "0",
        totalLimitBaseUnits: form.totalLimit
          ? parseTusd8(form.totalLimit).toString()
          : "0",
        expiresAt,
        allowlistEnabled: form.allowlistEnabled,
        merchantAllowlist: allowlist,
      },
      clientPrivateKey
    );
    setIssueOpen(false);
  };

  const handleCreateCharge = async (input: {
    amountDisplay: string;
    description: string;
    expiresInMinutes: number;
  }) => {
    const amountBaseUnits = parseTusd8(input.amountDisplay).toString();
    await createChargeAction({
      amountBaseUnits,
      description: input.description,
      expiresInMinutes: input.expiresInMinutes,
    });
    setChargeOpen(false);
  };

  return {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    merchant,
    totalCardsCount: cards.length,
    featuredCards,
    recentFlow,
    openChargesCount,
    analytics,
    rangeDays,
    setRangeDays,
    issueOpen,
    setIssueOpen,
    chargeOpen,
    setChargeOpen,
    ephemeralAgentKey,
    clearEphemeralAgentKey,
    signIn,
    handleIssueCard,
    handleCreateCharge,
  };
}
