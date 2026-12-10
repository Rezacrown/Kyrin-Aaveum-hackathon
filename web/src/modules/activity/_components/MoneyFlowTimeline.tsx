import Link from "next/link";
import {
  KyrinExternalIcon,
  KyrinTokenMark,
} from "@/components/icons/KyrinUiIcons";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/cn";
import type { MoneyFlowEntry } from "@/types/kyrin";
import { formatDateTime, formatTusd8, shortenHex } from "@/utils/currency";

interface MoneyFlowTimelineProps {
  entries: MoneyFlowEntry[];
  hasAnyEntries: boolean;
  onClearFilters: () => void;
}

function getDirectionMeta(entry: MoneyFlowEntry): {
  tag: string;
  tagClass: string;
  headline: string;
  subline: string;
} {
  if (entry.kind === "TREASURY_DEPOSIT") {
    return {
      tag: "DEPOSIT · IN",
      tagClass: "border-[#D5E7DA] bg-[#F7FCF8] text-[#15803D]",
      headline: "Added to Personal Balance",
      subline: "From your connected wallet via gasless EIP-3009",
    };
  }
  if (entry.kind === "TREASURY_WITHDRAW") {
    return {
      tag: "WITHDRAW · OUT",
      tagClass: "border-[#E5E7EB] bg-[#F9FAFB] text-[#4F5666]",
      headline: "Withdrew to External Wallet",
      subline: "Direct non-custodial withdrawal from CardVault",
    };
  }
  if (entry.kind === "CHARGE_DECLINED") {
    return {
      tag: "BLOCKED · 0 MOVED",
      tagClass: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
      headline: `Blocked payment to @${entry.merchantHandle ?? "merchant"}`,
      subline: `Card: ${entry.cardLabel ?? "Virtual Card"} (${entry.cardType ?? "HUMAN"})`,
    };
  }
  return {
    tag: entry.cardType === "AGENT" ? "AGENT SPEND · OUT" : "CARD SPEND · OUT",
    tagClass:
      entry.cardType === "AGENT"
        ? "border-[#EAE0B8] bg-[#FFFCEB] text-[#181B22]"
        : "border-[#E5E7EB] bg-[#F3F4F6] text-[#111318]",
    headline: `Paid @${entry.merchantHandle ?? "merchant"}`,
    subline: `Spent from Balance using ${entry.cardLabel ?? "Virtual Card"}`,
  };
}

export function MoneyFlowTimeline({
  entries,
  hasAnyEntries,
  onClearFilters,
}: MoneyFlowTimelineProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        illustration="/brand/illustrations/ledger.png"
        illustrationAlt="Kyrin personal transaction history"
        title={
          hasAnyEntries
            ? "No matching transactions"
            : "No personal transactions yet"
        }
        description={
          hasAnyEntries
            ? "Adjust your direction, card, or search filters to inspect other activity."
            : "Deposit tUSD8 to your Balance or pay a Checkout / HTTP 402 link with a Virtual Card to see activity here."
        }
        action={
          hasAnyEntries ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-5 py-2 text-[13.5px] font-medium text-[#111318] hover:bg-[#FFFCEB]"
            >
              Reset filters
            </button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="divide-y divide-[#F0F2F5] overflow-hidden rounded-2xl border border-[#EAECEE] bg-white">
      {entries.map((entry) => {
        const isDeclined = entry.kind === "CHARGE_DECLINED";
        const isDeposit = entry.kind === "TREASURY_DEPOSIT";
        const meta = getDirectionMeta(entry);

        return (
          <article
            key={entry.id}
            className={cn(
              "flex flex-col justify-between gap-4 p-5 transition-colors sm:flex-row sm:items-center",
              isDeclined ? "bg-[#FEF2F2]/40" : "hover:bg-[#FAFAFA]"
            )}
          >
            {/* Left: Clear Direction Badge + Who/Where */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em]",
                    meta.tagClass
                  )}
                >
                  {meta.tag}
                </span>
                <StatusPill status={entry.status} />
                {entry.errorCode && (
                  <span className="font-mono text-[11px] font-medium text-[#B91C1C]">
                    {entry.errorCode}
                  </span>
                )}
                <span className="font-mono text-[11px] text-[#878E9E]">
                  {formatDateTime(entry.timestamp)}
                </span>
              </div>

              <p className="text-[14.5px] font-medium text-[#111318]">
                {meta.headline}
              </p>

              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#6B7280]">
                <span>{meta.subline}</span>
                {entry.cardId && (
                  <Link
                    href={`/cards/${entry.cardId}`}
                    className="font-mono text-[11px] text-[#111318] underline decoration-[#D5DBE3] underline-offset-2 hover:decoration-[#111318]"
                  >
                    View card
                  </Link>
                )}
              </div>

              {entry.reasonHuman && (
                <p className="text-[12.5px] leading-[1.5] text-[#991B1B]">
                  {entry.reasonHuman}
                </p>
              )}

              {entry.subtotalBaseUnits && entry.platformFeeBaseUnits && (
                <p className="font-mono text-[11px] text-[#878E9E]">
                  Subtotal {formatTusd8(entry.subtotalBaseUnits)} + Platform fee{" "}
                  {formatTusd8(entry.platformFeeBaseUnits)} tUSD8
                </p>
              )}
            </div>

            {/* Right: Signed Amount + Token Icon + Explorer Link */}
            <div className="flex shrink-0 flex-row items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
              <div className="flex items-center gap-2">
                <KyrinTokenMark symbol="tUSD8" size={18} />
                <p
                  className={cn(
                    "font-mono text-[16px] font-medium tabular-nums",
                    isDeclined
                      ? "text-[#B91C1C]"
                      : isDeposit
                        ? "text-[#15803D]"
                        : "text-[#111318]"
                  )}
                >
                  {isDeclined
                    ? "0.00 tUSD8"
                    : isDeposit
                      ? `+${formatTusd8(entry.totalBaseUnits)} tUSD8`
                      : `-${formatTusd8(entry.totalBaseUnits)} tUSD8`}
                </p>
              </div>

              {entry.txHash ? (
                <a
                  href={`https://explorer-test.qday.info/tx/${entry.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6B7280] hover:text-[#111318]"
                >
                  <span>{shortenHex(entry.txHash, 8, 5)}</span>
                  <KyrinExternalIcon size={11} />
                </a>
              ) : (
                <span className="font-mono text-[11px] text-[#878E9E]">
                  Blocked pre-settlement · 0 gas
                </span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
