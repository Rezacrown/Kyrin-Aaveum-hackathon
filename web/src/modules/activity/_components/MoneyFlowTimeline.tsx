import {
  KyrinArrowRightIcon,
  KyrinExternalIcon,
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

export function MoneyFlowTimeline({
  entries,
  hasAnyEntries,
  onClearFilters,
}: MoneyFlowTimelineProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        illustration="/brand/illustrations/ledger.png"
        illustrationAlt="Editorial illustration of Kyrin Money Flow ledger"
        title={
          hasAnyEntries
            ? "No matching Money Flow entries"
            : "No Money Flow activity recorded yet"
        }
        description={
          hasAnyEntries
            ? "Adjust your status, card, or search filters to view other Treasury deposits, settled payments, and declined attempts."
            : "Deposit tUSD8 into your Treasury or pay a Checkout / HTTP 402 Charge to trace cashflow end-to-end."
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
    <div className="divide-y divide-[#EAECEE] overflow-hidden rounded-[22px] border border-[#E8EBEF] bg-white">
      {entries.map((entry) => {
        const isDeclined = entry.kind === "CHARGE_DECLINED";
        const isTreasury =
          entry.kind === "TREASURY_DEPOSIT" ||
          entry.kind === "TREASURY_WITHDRAW";

        return (
          <article
            key={entry.id}
            className={cn(
              "flex flex-col justify-between gap-4 p-5 transition-colors sm:flex-row sm:items-center sm:p-6",
              isDeclined ? "bg-[#FEF2F2]/45" : "hover:bg-[#FFFCEB]/25"
            )}
          >
            {/* Left: End-to-End Treasury -> Card -> Merchant Route */}
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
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

              {isTreasury ? (
                <div className="flex flex-wrap items-center gap-2 text-[14.5px] font-medium text-[#111318]">
                  <span>
                    {entry.kind === "TREASURY_DEPOSIT"
                      ? "Connected Wallet"
                      : "CardVault Treasury"}
                  </span>
                  <KyrinArrowRightIcon size={14} className="text-[#878E9E]" />
                  <span>
                    {entry.kind === "TREASURY_DEPOSIT"
                      ? "CardVault Treasury"
                      : "Owner Address"}
                  </span>
                  <span className="font-mono text-[11.5px] font-normal text-[#878E9E]">
                    ({entry.kind === "TREASURY_DEPOSIT" ? "EIP-3009" : "EIP-712"} · 0 tQDAY)
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-[14.5px]">
                  <span className="text-[#4F5666]">Treasury</span>
                  <KyrinArrowRightIcon size={14} className="text-[#878E9E]" />
                  <span
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-mono text-[11.5px]",
                      entry.cardType === "AGENT"
                        ? "border-[#EAE0B8] bg-[#FFFCEB] text-[#181B22]"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111318]"
                    )}
                  >
                    {entry.cardLabel ?? "Card"} · {entry.cardType ?? "HUMAN"}
                  </span>
                  <KyrinArrowRightIcon size={14} className="text-[#878E9E]" />
                  <span className="font-mono font-medium text-[#111318]">
                    @{entry.merchantHandle ?? "merchant"}
                  </span>
                </div>
              )}

              {entry.reasonHuman && (
                <p className="text-[13px] leading-[1.55] text-[#991B1B]">
                  {entry.reasonHuman}
                </p>
              )}

              {entry.chargeId && (
                <p className="font-mono text-[11px] text-[#878E9E]">
                  Charge {entry.chargeId}
                  {entry.subtotalBaseUnits && entry.platformFeeBaseUnits
                    ? ` · Subtotal ${formatTusd8(entry.subtotalBaseUnits)} + Fee ${formatTusd8(entry.platformFeeBaseUnits)}`
                    : ""}
                </p>
              )}
            </div>

            {/* Right: Tabular Amount & Tx Link */}
            <div className="flex shrink-0 flex-row items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
              <p
                className={cn(
                  "font-mono text-[17px] font-medium tabular-nums",
                  isDeclined
                    ? "text-[#B91C1C]"
                    : entry.kind === "TREASURY_DEPOSIT"
                      ? "text-[#15803D]"
                      : "text-[#111318]"
                )}
              >
                {isDeclined
                  ? `0.00 tUSD8`
                  : entry.kind === "TREASURY_DEPOSIT"
                    ? `+${formatTusd8(entry.totalBaseUnits)} tUSD8`
                    : `-${formatTusd8(entry.totalBaseUnits)} tUSD8`}
              </p>

              {entry.txHash ? (
                <a
                  href={`https://explorer-test.qday.info/tx/${entry.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11.5px] text-[#4F5666] hover:text-[#111318]"
                >
                  <span>{shortenHex(entry.txHash, 8, 5)}</span>
                  <KyrinExternalIcon size={11} />
                </a>
              ) : (
                <span className="font-mono text-[11px] text-[#878E9E]">
                  Simulated revert · 0 gas
                </span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
