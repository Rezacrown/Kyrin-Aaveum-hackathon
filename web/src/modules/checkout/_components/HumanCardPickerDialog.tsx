"use client";

import { useMemo, useState } from "react";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import {
  KyrinCheckPlainIcon,
  KyrinSearchIcon,
} from "@/components/icons/KyrinUiIcons";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import type { CardStatus, VirtualCard } from "@/types/kyrin";
import { formatTusd8 } from "@/utils/currency";

interface HumanCardPickerDialogProps {
  open: boolean;
  onClose: () => void;
  cards: (VirtualCard & { derivedStatus: CardStatus })[];
  selectedCardId: string | null;
  onSelect: (cardId: string) => void;
}

export function HumanCardPickerDialog({
  open,
  onClose,
  cards,
  selectedCardId,
  onSelect,
}: HumanCardPickerDialogProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.last4.toLowerCase().includes(q) ||
        c.derivedStatus.toLowerCase().includes(q)
    );
  }, [cards, query]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Select Human Card"
      description="Choose an active Human Card to sign this payment, or pick a frozen/low-cap card to test on-chain guardrails."
      maxWidthClass="max-w-[680px]"
    >
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <KyrinSearchIcon
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#878E9E]"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search card label, last 4, or status..."
            className="pl-9"
          />
        </div>

        {/* Bounded Scrollable Metallic Virtual Cards Viewport */}
        <div className="max-h-[400px] overflow-y-auto pr-1.5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D5DBE3] bg-[#FAFAFA] py-10 text-center text-[13px] text-[#6B7280]">
              No Human Cards match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filtered.map((card) => {
                const isSelected = card.id === selectedCardId;
                const dailyRem =
                  BigInt(card.dailyLimitBaseUnits) > 0n
                    ? BigInt(card.dailyLimitBaseUnits) -
                      BigInt(card.spentTodayBaseUnits)
                    : null;

                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      onSelect(card.id);
                      onClose();
                    }}
                    className={cn(
                      "group relative flex cursor-pointer flex-col gap-2 rounded-[24px] p-1.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22]",
                      isSelected
                        ? "bg-[#FFFCEB] ring-2 ring-[#181B22]"
                        : "hover:bg-[#FAFAFA]"
                    )}
                  >
                    <div className="relative w-full">
                      <PhysicalVirtualCard
                        card={card}
                        status={card.derivedStatus}
                        interactive={false}
                      />
                      {isSelected && (
                        <span
                          aria-label="Selected card"
                          className="absolute right-3 top-3 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-[#FFF3B7] text-[#181B22] shadow-md ring-2 ring-[#181B22]"
                        >
                          <KyrinCheckPlainIcon size={13} />
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between px-2 pb-1 font-mono text-[11px] text-[#4F5666]">
                      <span>
                        Max/tx:{" "}
                        {card.maxPerTxBaseUnits === "0"
                          ? "Unlimited"
                          : `${formatTusd8(card.maxPerTxBaseUnits, { maxFractionDigits: 2 })}`}
                      </span>
                      {dailyRem !== null && (
                        <span>
                          Left today:{" "}
                          {formatTusd8(dailyRem > 0n ? dailyRem : 0n, {
                            maxFractionDigits: 2,
                          })}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <p className="font-mono text-[11px] text-[#878E9E]">
          Showing {filtered.length} of {cards.length} Human Cards · Scroll to view all
        </p>
      </div>
    </Dialog>
  );
}
