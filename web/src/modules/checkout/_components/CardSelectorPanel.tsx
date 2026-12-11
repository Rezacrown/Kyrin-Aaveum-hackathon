"use client";

import { useState } from "react";
import Link from "next/link";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import { KyrinVirtualCardIcon } from "@/components/icons/KyrinIcons";
import {
  KyrinChevronDownIcon,
  KyrinPlusIcon,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { TxProgressBanner } from "@/components/ui/tx-progress-banner";
import type { CardStatus, TreasurySummary, VirtualCard } from "@/types/kyrin";
import { formatTusd8 } from "@/utils/currency";
import type { DeclinedFeedback } from "../_hooks/useHostedCheckout";
import { HumanCardPickerDialog } from "./HumanCardPickerDialog";

interface CardSelectorPanelProps {
  authenticated: boolean;
  signingIn: boolean;
  treasury: TreasurySummary;
  cards: (VirtualCard & { derivedStatus: CardStatus })[];
  selectedCardId: string | null;
  totalChargeBaseUnits: string;
  declined: DeclinedFeedback | null;
  paying: boolean;
  onSignIn: () => void;
  onSelectCard: (cardId: string) => void;
  onPay: () => void;
}

export function CardSelectorPanel({
  authenticated,
  signingIn,
  treasury,
  cards,
  selectedCardId,
  totalChargeBaseUnits,
  declined,
  paying,
  onSignIn,
  onSelectCard,
  onPay,
}: CardSelectorPanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  if (!authenticated) {
    return (
      <section className="flex flex-col justify-between rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#878E9E]">
            Step 1 · Privy Authentication
          </p>
          <h2 className="mt-2 font-display text-[22px] font-normal tracking-[-0.025em] text-[#111318]">
            Sign in to pay with a Human Card.
          </h2>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-[#4F5666]">
            Sign with one EIP-712 message using your embedded or external wallet.
            Zero tQDAY gas needed.
          </p>
        </div>

        <div className="mt-8">
          <Button
            type="button"
            variant="charcoal"
            size="lg"
            disabled={signingIn}
            onClick={onSignIn}
            className="w-full"
          >
            {signingIn ? "Connecting Privy..." : "Sign in with Privy"}
          </Button>
        </div>
      </section>
    );
  }

  const selectedCard = cards.find((c) => c.id === selectedCardId) ?? null;
  const dailyRem =
    selectedCard && BigInt(selectedCard.dailyLimitBaseUnits) > 0n
      ? BigInt(selectedCard.dailyLimitBaseUnits) -
        BigInt(selectedCard.spentTodayBaseUnits)
      : null;

  return (
    <section className="flex flex-col justify-between rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KyrinVirtualCardIcon size={18} />
            <h2 className="font-display text-[19px] font-medium tracking-[-0.02em] text-[#111318]">
              Payment Card
            </h2>
          </div>
          <span className="font-mono text-[11.5px] text-[#4F5666]">
            Balance: {formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8
          </span>
        </div>

        <p className="mt-1.5 text-[13.5px] text-[#4F5666]">
          Select one of your Human Cards to authorize this payment with zero gas.
        </p>

        {cards.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] p-5 text-[13.5px] text-[#4F5666]">
            No Human Cards found in your Balance.{" "}
            <Link
              href="/cards"
              className="font-medium text-[#111318] underline underline-offset-2"
            >
              Issue a Human Card →
            </Link>
          </div>
        ) : !selectedCard ? (
          /* Default Empty Single-Card Slot (opens scrollable metallic card picker dialog) */
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mt-6 flex aspect-[1.586/1] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-[22px] border border-dashed border-[#CFD5DF] bg-[#FAFAFA] px-6 text-center transition-all hover:border-[#181B22] hover:bg-[#FFFCEB]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EAECEE] bg-white text-[#111318] shadow-[0_2px_8px_rgba(17,19,24,0.05)]">
              <KyrinPlusIcon size={18} />
            </div>
            <div>
              <p className="text-[15px] font-medium text-[#111318]">
                Select a Human Card
              </p>
              <p className="mt-0.5 font-mono text-[11.5px] text-[#6B7280]">
                {cards.length} Human Cards available · Click to choose
              </p>
            </div>
          </button>
        ) : (
          /* Single Selected Real Metallic PhysicalVirtualCard */
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label="Change selected Human Card"
              className="block w-full cursor-pointer rounded-[22px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22] focus-visible:ring-offset-2"
            >
              <PhysicalVirtualCard
                card={selectedCard}
                status={selectedCard.derivedStatus}
              />
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAECEE] bg-[#FAFAFA] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11.5px] text-[#4F5666]">
                <span>
                  Max/tx:{" "}
                  <strong className="font-medium text-[#111318]">
                    {selectedCard.maxPerTxBaseUnits === "0"
                      ? "Unlimited"
                      : `${formatTusd8(selectedCard.maxPerTxBaseUnits)} tUSD8`}
                  </strong>
                </span>
                {dailyRem !== null && (
                  <span>
                    Left today:{" "}
                    <strong className="font-medium text-[#111318]">
                      {formatTusd8(dailyRem > 0n ? dailyRem : 0n)} tUSD8
                    </strong>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#111318] transition-colors hover:bg-[#FFFCEB]"
              >
                <span>Change card</span>
                <KyrinChevronDownIcon size={13} />
              </button>
            </div>
          </div>
        )}

        {declined && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2]/80 p-4 text-[#991B1B]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
                DECLINED · {declined.errorCode}
              </span>
              <span className="font-mono text-[11px]">0 tUSD8 spent</span>
            </div>
            <p className="mt-1.5 text-[13px] leading-[1.55]">
              {declined.reasonHuman}
            </p>
            <Link
              href="/transactions"
              className="mt-2 inline-block font-mono text-[11.5px] font-medium underline underline-offset-2"
            >
              View blocked attempt in Transactions →
            </Link>
          </div>
        )}
      </div>

      <div className="mt-7 space-y-2.5 border-t border-[#EAECEE] pt-5">
        <TxProgressBanner active={paying} actions={["settleCharge"]} />
        <Button
          type="button"
          variant="charcoal"
          size="lg"
          disabled={!selectedCard || paying}
          onClick={onPay}
          className="w-full"
        >
          {paying
            ? "Simulating & Settling..."
            : !selectedCard
              ? "Select a Human Card to Pay"
              : `Sign & Pay ${formatTusd8(totalChargeBaseUnits)} tUSD8 (0 tQDAY)`}
        </Button>
        <p className="text-center font-mono text-[11px] text-[#878E9E]">
          1 EIP-712 CardSpendIntent signature · fee bound by intent.maxFee
        </p>
      </div>

      <HumanCardPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        cards={cards}
        selectedCardId={selectedCardId}
        onSelect={onSelectCard}
      />
    </section>
  );
}
