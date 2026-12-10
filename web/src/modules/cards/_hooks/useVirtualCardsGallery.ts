"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useKyrinStore } from "@/store/useKyrinStore";
import type { CardStatus, CardType } from "@/types/kyrin";
import { generateAgentKeyPair } from "@/utils/agentKeygen";
import { deriveCardStatus, normalizeHandle, parseTusd8 } from "@/utils/currency";
import type { IssueCardFormInput } from "@/modules/wallet/_hooks/useWalletWorkspace";

export type CardTypeFilter = "ALL" | CardType;
export type CardStatusFilter = "ALL" | CardStatus;
export type CardSortKey = "NEWEST" | "DAILY_SPEND" | "LIFETIME_SPEND" | "LABEL_ASC";

const INITIAL_VISIBLE = 8;
const LOAD_STEP = 6;

export function useVirtualCardsGallery() {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const pendingAction = useKyrinStore((s) => s.pendingAction);
  const session = useKyrinStore((s) => s.session);
  const cards = useKyrinStore((s) => s.cards);
  const ephemeralAgentKey = useKyrinStore((s) => s.ephemeralAgentKey);

  const signIn = useKyrinStore((s) => s.signIn);
  const issueCardAction = useKyrinStore((s) => s.issueCard);
  const clearEphemeralAgentKey = useKyrinStore((s) => s.clearEphemeralAgentKey);

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<CardTypeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<CardStatusFilter>("ALL");
  const [sortBy, setSortBy] = useState<CardSortKey>("NEWEST");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = cards
      .map((card) => ({
        card,
        status: deriveCardStatus(card),
      }))
      .filter(({ card, status }) => {
        if (typeFilter !== "ALL" && card.cardType !== typeFilter) return false;
        if (statusFilter !== "ALL" && status !== statusFilter) return false;
        if (q) {
          const hay = [
            card.label,
            card.last4,
            card.id,
            card.signerAddress,
            ...card.merchantAllowlist,
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    matched.sort((a, b) => {
      if (sortBy === "DAILY_SPEND") {
        const diff = BigInt(b.card.spentTodayBaseUnits) - BigInt(a.card.spentTodayBaseUnits);
        return diff > 0n ? 1 : diff < 0n ? -1 : 0;
      }
      if (sortBy === "LIFETIME_SPEND") {
        const diff = BigInt(b.card.totalSpentBaseUnits) - BigInt(a.card.totalSpentBaseUnits);
        return diff > 0n ? 1 : diff < 0n ? -1 : 0;
      }
      if (sortBy === "LABEL_ASC") {
        return a.card.label.localeCompare(b.card.label);
      }
      return Date.parse(b.card.createdAt) - Date.parse(a.card.createdAt);
    });

    return matched;
  }, [cards, searchQuery, typeFilter, statusFilter, sortBy]);

  // Reset pagination back to 8 whenever filter criteria change
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE);
  }, [searchQuery, typeFilter, statusFilter, sortBy]);

  const hasMore = visibleCount < filteredCards.length;

  const loadMore = useCallback(() => {
    if (!hasMore || isLoadingMore) return;
    setIsLoadingMore(true);
    window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + LOAD_STEP, filteredCards.length));
      setIsLoadingMore(false);
    }, 240);
  }, [hasMore, isLoadingMore, filteredCards.length]);

  // Automatic scroll-triggered lazy load via IntersectionObserver
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "140px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const visibleCards = useMemo(
    () => filteredCards.slice(0, visibleCount),
    [filteredCards, visibleCount]
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    typeFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    sortBy !== "NEWEST";

  const resetFilters = () => {
    setSearchQuery("");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
    setSortBy("NEWEST");
  };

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

    setIssueModalOpen(false);
  };

  return {
    hydrated,
    loading,
    pendingAction,
    session,
    totalCardsCount: cards.length,
    filteredCount: filteredCards.length,
    visibleCards,
    hasMore,
    isLoadingMore,
    loadMore,
    sentinelRef,
    searchQuery,
    setSearchQuery,
    typeFilter,
    setTypeFilter,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    hasActiveFilters,
    resetFilters,
    issueModalOpen,
    setIssueModalOpen,
    ephemeralAgentKey,
    clearEphemeralAgentKey,
    signIn,
    handleIssueCard,
  };
}
