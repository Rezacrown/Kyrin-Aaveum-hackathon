"use client";

import { useEffect, useMemo, useState } from "react";
import { useKyrinStore } from "@/store/useKyrinStore";

export type FlowStatusFilter =
  | "ALL"
  | "SPENDING"
  | "DEPOSITS"
  | "WITHDRAWALS"
  | "DECLINED";
export type FlowCardTypeFilter = "ALL" | "HUMAN" | "AGENT";

export function useMoneyFlow() {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const session = useKyrinStore((s) => s.session);
  const cards = useKyrinStore((s) => s.cards);
  const moneyFlow = useKyrinStore((s) => s.moneyFlow);
  const signIn = useKyrinStore((s) => s.signIn);

  const [statusFilter, setStatusFilter] = useState<FlowStatusFilter>("ALL");
  const [cardTypeFilter, setCardTypeFilter] =
    useState<FlowCardTypeFilter>("ALL");
  const [selectedCardId, setSelectedCardId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("cardId");
    if (param) setSelectedCardId(param);
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return moneyFlow.filter((entry) => {
      if (statusFilter === "SPENDING" && entry.kind !== "CHARGE_SETTLED") {
        return false;
      }
      if (statusFilter === "DEPOSITS" && entry.kind !== "TREASURY_DEPOSIT") {
        return false;
      }
      if (statusFilter === "WITHDRAWALS" && entry.kind !== "TREASURY_WITHDRAW") {
        return false;
      }
      if (statusFilter === "DECLINED" && entry.kind !== "CHARGE_DECLINED") {
        return false;
      }

      if (cardTypeFilter !== "ALL" && entry.cardType !== cardTypeFilter) {
        return false;
      }

      if (selectedCardId !== "ALL" && entry.cardId !== selectedCardId) {
        return false;
      }

      if (q) {
        const haystack = [
          entry.merchantHandle ?? "",
          entry.cardLabel ?? "",
          entry.chargeId ?? "",
          entry.errorCode ?? "",
          entry.reasonHuman ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [moneyFlow, statusFilter, cardTypeFilter, selectedCardId, searchQuery]);

  const summary = useMemo(() => {
    let totalSpent = 0n;
    let totalDeposited = 0n;
    let declinedCount = 0;
    let humanCount = 0;
    let agentCount = 0;

    for (const entry of moneyFlow) {
      if (entry.kind === "CHARGE_SETTLED") {
        totalSpent += BigInt(entry.totalBaseUnits);
        if (entry.cardType === "AGENT") agentCount += 1;
        else if (entry.cardType === "HUMAN") humanCount += 1;
      } else if (entry.kind === "TREASURY_DEPOSIT") {
        totalDeposited += BigInt(entry.totalBaseUnits);
      } else if (entry.kind === "CHARGE_DECLINED") {
        declinedCount += 1;
      }
    }

    return {
      settledVolumeBaseUnits: totalSpent.toString(),
      depositedVolumeBaseUnits: totalDeposited.toString(),
      declinedCount,
      humanCount,
      agentCount,
    };
  }, [moneyFlow]);

  const clearFilters = () => {
    setStatusFilter("ALL");
    setCardTypeFilter("ALL");
    setSelectedCardId("ALL");
    setSearchQuery("");
  };

  return {
    hydrated,
    loading,
    session,
    cards,
    totalEntriesCount: moneyFlow.length,
    filteredEntries,
    summary,
    statusFilter,
    setStatusFilter,
    cardTypeFilter,
    setCardTypeFilter,
    selectedCardId,
    setSelectedCardId,
    searchQuery,
    setSearchQuery,
    clearFilters,
    signIn,
  };
}
