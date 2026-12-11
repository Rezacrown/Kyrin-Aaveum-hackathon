"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useKyrinStore } from "@/store/useKyrinStore";
import type { CardType, SettleChargeResult } from "@/types/kyrin";
import { generateAgentKeyPair } from "@/utils/agentKeygen";
import { deriveCardStatus, normalizeHandle, parseTusd8 } from "@/utils/currency";

export type CardFilter = "ALL" | CardType;

export interface WalletFeedbackBanner {
  tone: "settled" | "declined";
  title: string;
  detail: string;
}

export interface IssueCardFormInput {
  label: string;
  cardType: CardType;
  signerMode: "OWNER" | "CUSTOM" | "GENERATE_AGENT";
  customSignerAddress: string;
  maxPerTx: string;
  dailyLimit: string;
  totalLimit: string;
  expiryDays: "0" | "7" | "30" | "90";
  allowlistEnabled: boolean;
  merchantAllowlistRaw: string;
}

export function useWalletWorkspace() {
  const gridRef = useRef<HTMLDivElement>(null);

  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const pendingAction = useKyrinStore((s) => s.pendingAction);
  const session = useKyrinStore((s) => s.session);
  const treasury = useKyrinStore((s) => s.treasury);
  const merchant = useKyrinStore((s) => s.merchant);
  const cards = useKyrinStore((s) => s.cards);
  const ephemeralAgentKey = useKyrinStore((s) => s.ephemeralAgentKey);

  const signIn = useKyrinStore((s) => s.signIn);
  const depositTreasury = useKyrinStore((s) => s.depositTreasury);
  const withdrawTreasury = useKyrinStore((s) => s.withdrawTreasury);
  const issueCardAction = useKyrinStore((s) => s.issueCard);
  const clearEphemeralAgentKey = useKyrinStore((s) => s.clearEphemeralAgentKey);
  const toggleCardFrozen = useKyrinStore((s) => s.toggleCardFrozen);
  const revokeCard = useKyrinStore((s) => s.revokeCard);
  const simulateAgentX402 = useKyrinStore((s) => s.simulateAgentX402);

  const [filter, setFilter] = useState<CardFilter>("ALL");
  const [transferMode, setTransferMode] = useState<"deposit" | "withdraw" | null>(
    null
  );
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [banner, setBanner] = useState<WalletFeedbackBanner | null>(null);

  const filteredCards = useMemo(() => {
    const list =
      filter === "ALL" ? cards : cards.filter((c) => c.cardType === filter);
    return list.map((card) => ({
      ...card,
      derivedStatus: deriveCardStatus(card),
    }));
  }, [cards, filter]);

  const counts = useMemo(
    () => ({
      all: cards.length,
      human: cards.filter((c) => c.cardType === "HUMAN").length,
      agent: cards.filter((c) => c.cardType === "AGENT").length,
    }),
    [cards]
  );

  // Subtle staggered entrance when cards hydrate or filter changes
  useEffect(() => {
    const container = gridRef.current;
    if (!container || filteredCards.length === 0) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-wallet-card]", {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, container);

    return () => ctx.revert();
  }, [hydrated, filter, filteredCards.length]);

  const handleDeposit = async (amountDisplay: string) => {
    const baseUnits = parseTusd8(amountDisplay).toString();
    await depositTreasury(baseUnits);
    setTransferMode(null);
    setBanner({
      tone: "settled",
      title: "Treasury topped up (0 tQDAY gas)",
      detail: `Deposited ${amountDisplay} tUSD8 into your non-custodial CardVault Treasury via EIP-3009.`,
    });
  };

  const handleWithdraw = async (amountDisplay: string, toAddress: string) => {
    const baseUnits = parseTusd8(amountDisplay).toString();
    await withdrawTreasury(baseUnits, toAddress);
    setTransferMode(null);
    setBanner({
      tone: "settled",
      title: "Treasury withdrawal settled",
      detail: `Withdrew ${amountDisplay} tUSD8 directly to ${toAddress.slice(0, 6)}...${toAddress.slice(-4)}.`,
    });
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
    setBanner({
      tone: "settled",
      title: `${form.cardType === "AGENT" ? "Agent Card" : "Human Card"} issued`,
      detail: `${form.label.trim()} rules are live on your shared Treasury (0 tQDAY gas).`,
    });
  };

  const handleToggleFreeze = async (cardId: string, freeze: boolean, label: string) => {
    try {
      await toggleCardFrozen(cardId, freeze);
      setBanner({
        tone: "settled",
        title: freeze ? `${label} frozen` : `${label} unfrozen`,
        detail: freeze
          ? "Any payment attempt using this card will decline cleanly with CardFrozen."
          : "Card is ACTIVE again within its configured spending limits.",
      });
    } catch (err) {
      setBanner({
        tone: "declined",
        title: freeze ? `Failed to freeze ${label}` : `Failed to unfreeze ${label}`,
        detail: err instanceof Error ? err.message : "Unable to update card state.",
      });
    }
  };

  const handleRevoke = async (cardId: string, label: string) => {
    try {
      await revokeCard(cardId);
      setBanner({
        tone: "declined",
        title: `${label} permanently revoked`,
        detail: "Signer authorization removed. Remaining Treasury funds are untouched.",
      });
    } catch (err) {
      setBanner({
        tone: "declined",
        title: `Failed to revoke ${label}`,
        detail: err instanceof Error ? err.message : "Unable to revoke card.",
      });
    }
  };

  const handleTestAgentX402 = async (
    cardId: string,
    scenario: "valid" | "over-cap" | "unlisted"
  ): Promise<SettleChargeResult | null> => {
    const targetHandle = merchant?.handle ?? "";
    if ((scenario === "valid" || scenario === "over-cap") && !targetHandle) {
      setBanner({
        tone: "declined",
        title: "Register a verified merchant @handle first",
        detail:
          "Claim a @handle under Merchant -> Overview to run live HTTP 402 payments against your store.",
      });
      return null;
    }

    const config =
      scenario === "valid"
        ? {
            merchantHandle: targetHandle,
            amountBaseUnits: "500000", // 0.50
            description: `HTTP 402 · Live API payment to @${targetHandle}`,
          }
        : scenario === "over-cap"
          ? {
              merchantHandle: targetHandle,
              amountBaseUnits: "3000000", // 3.00 -> hits MaxPerTx or DailyLimit
              description: "HTTP 402 · Bulk Historical Dump",
            }
          : {
              merchantHandle: "unknown-api",
              amountBaseUnits: "500000",
              description: "HTTP 402 · Unverified Endpoint",
            };

    try {
      const res = await simulateAgentX402({ cardId, ...config });
      if (res.ok) {
        setBanner({
          tone: "settled",
          title: `HTTP 402 settled (@${res.entry.merchantHandle ?? config.merchantHandle})`,
          detail: `Agent Card approved and settled cleanly. Inspect full trace in Money Flow.`,
        });
      } else {
        setBanner({
          tone: "declined",
          title: `DECLINED · ${res.errorCode}`,
          detail: res.reasonHuman,
        });
      }
      return res;
    } catch (err) {
      setBanner({
        tone: "declined",
        title: "HTTP 402 Signing / Execution Failed",
        detail:
          err instanceof Error
            ? err.message
            : "Unable to sign or execute HTTP 402 call.",
      });
      return null;
    }
  };

  return {
    gridRef,
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    filteredCards,
    counts,
    filter,
    setFilter,
    transferMode,
    setTransferMode,
    issueModalOpen,
    setIssueModalOpen,
    ephemeralAgentKey,
    clearEphemeralAgentKey,
    banner,
    clearBanner: () => setBanner(null),
    signIn,
    handleDeposit,
    handleWithdraw,
    handleIssueCard,
    handleToggleFreeze,
    handleRevoke,
    handleTestAgentX402,
  };
}
