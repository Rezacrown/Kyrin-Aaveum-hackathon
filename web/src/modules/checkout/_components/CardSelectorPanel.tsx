import Link from "next/link";
import { KyrinVirtualCardIcon } from "@/components/icons/KyrinIcons";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/cn";
import type { CardStatus, TreasurySummary, VirtualCard } from "@/types/kyrin";
import { formatTusd8 } from "@/utils/currency";
import type { DeclinedFeedback } from "../_hooks/useHostedCheckout";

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

  return (
    <section className="flex flex-col justify-between rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KyrinVirtualCardIcon size={18} />
            <h2 className="font-display text-[19px] font-medium tracking-[-0.02em] text-[#111318]">
              Select Human Card
            </h2>
          </div>
          <span className="font-mono text-[11.5px] text-[#4F5666]">
            Treasury: {formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8
          </span>
        </div>

        <p className="mt-1.5 text-[13.5px] text-[#4F5666]">
          Select an active card, or choose a FROZEN / low-cap card to verify
          CardVault&apos;s on-chain decline guardrails.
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
        ) : (
          <div role="radiogroup" aria-label="Choose Human Card" className="mt-5 space-y-2.5">
            {cards.map((card) => {
              const selected = card.id === selectedCardId;
              const dailyRem =
                BigInt(card.dailyLimitBaseUnits) > 0n
                  ? BigInt(card.dailyLimitBaseUnits) -
                    BigInt(card.spentTodayBaseUnits)
                  : null;
              return (
                <button
                  key={card.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectCard(card.id)}
                  className={cn(
                    "flex w-full cursor-pointer flex-col gap-2 rounded-2xl border p-4 text-left transition-all",
                    selected
                      ? "border-[#181B22] bg-[#FFFCEB]/65"
                      : "border-[#E8EBEF] bg-white hover:border-[#D5DBE3]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#111318]">
                      {card.label}{" "}
                      <span className="font-mono text-[12px] text-[#878E9E]">
                        •••• {card.last4}
                      </span>
                    </span>
                    <StatusPill status={card.derivedStatus} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px] text-[#4F5666]">
                    <span>
                      Max / tx:{" "}
                      {card.maxPerTxBaseUnits === "0"
                        ? "Unlimited"
                        : `${formatTusd8(card.maxPerTxBaseUnits)} tUSD8`}
                    </span>
                    {dailyRem !== null && (
                      <span>
                        Remaining today: {formatTusd8(dailyRem > 0n ? dailyRem : 0n)} tUSD8
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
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
        <Button
          type="button"
          variant="charcoal"
          size="lg"
          disabled={!selectedCardId || paying}
          onClick={onPay}
          className="w-full"
        >
          {paying
            ? "Simulating & Settling..."
            : `Sign & Pay ${formatTusd8(totalChargeBaseUnits)} tUSD8 (0 tQDAY)`}
        </Button>
        <p className="text-center font-mono text-[11px] text-[#878E9E]">
          1 EIP-712 CardSpendIntent signature · fee bound by intent.maxFee
        </p>
      </div>
    </section>
  );
}
