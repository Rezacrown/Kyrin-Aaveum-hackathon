"use client";

import { useEffect, useMemo, useState } from "react";
import { kyrinService } from "@/services/client/kyrinService";
import { useKyrinStore } from "@/store/useKyrinStore";
import type { Charge, GuardrailErrorCode } from "@/types/kyrin";
import { deriveCardStatus } from "@/utils/currency";

export interface DeclinedFeedback {
  errorCode: GuardrailErrorCode;
  reasonHuman: string;
}

export function useHostedCheckout(chargeId: string) {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const hydrate = useKyrinStore((s) => s.hydrate);
  const session = useKyrinStore((s) => s.session);
  const treasury = useKyrinStore((s) => s.treasury);
  const cards = useKyrinStore((s) => s.cards);
  const storeCharges = useKyrinStore((s) => s.charges);
  const pendingAction = useKyrinStore((s) => s.pendingAction);

  const signIn = useKyrinStore((s) => s.signIn);
  const settleChargeAction = useKyrinStore((s) => s.settleCharge);

  const [fetchedCharge, setFetchedCharge] = useState<Charge | null>(null);
  const [fetching, setFetching] = useState(true);
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [declined, setDeclined] = useState<DeclinedFeedback | null>(null);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    let active = true;
    setFetching(true);
    setDeclined(null);

    void kyrinService
      .getCharge(chargeId)
      .then((res) => {
        if (active) {
          setFetchedCharge(res);
          setFetching(false);
        }
      })
      .catch(() => {
        if (active) setFetching(false);
      });

    return () => {
      active = false;
    };
  }, [chargeId]);

  const charge = useMemo(
    () =>
      storeCharges.find((c) => c.chargeId === chargeId) ?? fetchedCharge,
    [storeCharges, chargeId, fetchedCharge]
  );

  // List all Human Cards (including FROZEN so reviewers can test live CardFrozen rejection!)
  const humanCards = useMemo(
    () =>
      cards
        .filter((c) => c.cardType === "HUMAN")
        .map((c) => ({ ...c, derivedStatus: deriveCardStatus(c) })),
    [cards]
  );

  useEffect(() => {
    if (humanCards.length === 0) return;
    if (!humanCards.some((c) => c.id === selectedCardId)) {
      const preferred =
        humanCards.find((c) => c.derivedStatus === "ACTIVE") ?? humanCards[0];
      setSelectedCardId(preferred.id);
    }
  }, [humanCards, selectedCardId]);

  const selectedCard = useMemo(
    () => humanCards.find((c) => c.id === selectedCardId) ?? null,
    [humanCards, selectedCardId]
  );

  const handleSelectCard = (cardId: string) => {
    setSelectedCardId(cardId);
    setDeclined(null);
  };

  const handlePay = async () => {
    if (!charge || !selectedCard) return;
    setDeclined(null);

    const res = await settleChargeAction({
      chargeId: charge.chargeId,
      cardId: selectedCard.id,
      maxFeeBaseUnits: charge.platformFeeBaseUnits,
    });

    if (res.ok) {
      setFetchedCharge(res.charge);
    } else {
      setDeclined({
        errorCode: res.errorCode,
        reasonHuman: res.reasonHuman,
      });
    }
  };

  return {
    hydrated,
    fetching,
    session,
    treasury,
    charge,
    humanCards,
    selectedCard,
    declined,
    paying: pendingAction === "settleCharge",
    signingIn: pendingAction === "signin",
    signIn,
    handleSelectCard,
    handlePay,
  };
}
