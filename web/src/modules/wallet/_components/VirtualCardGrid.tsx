import Link from "next/link";
import { KyrinFreezeIcon, KyrinRevokeIcon } from "@/components/icons/KyrinUiIcons";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/cn";
import type { CardStatus, VirtualCard } from "@/types/kyrin";
import { formatTusd8, shortenHex } from "@/utils/currency";

export type CardWithStatus = VirtualCard & { derivedStatus: CardStatus };

interface VirtualCardGridProps {
  cards: CardWithStatus[];
  pendingAction: string | null;
  onToggleFreeze: (cardId: string, freeze: boolean, label: string) => void;
  onRevoke: (cardId: string, label: string) => void;
  onTestAgentX402: (
    cardId: string,
    scenario: "valid" | "over-cap" | "unlisted"
  ) => void;
}

function ratioPercent(spent: string, limit: string): number {
  const s = BigInt(spent || "0");
  const l = BigInt(limit || "0");
  if (l <= 0n) return 0;
  return Number((s * 100n) / l > 100n ? 100n : (s * 100n) / l);
}

export function VirtualCardGrid({
  cards,
  pendingAction,
  onToggleFreeze,
  onRevoke,
  onTestAgentX402,
}: VirtualCardGridProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {cards.map((card) => {
        const isAgent = card.cardType === "AGENT";
        const isRevoked = card.derivedStatus === "REVOKED";
        const isFrozen = card.derivedStatus === "FROZEN";
        const dailyPct = ratioPercent(card.spentTodayBaseUnits, card.dailyLimitBaseUnits);
        const totalPct = ratioPercent(card.totalSpentBaseUnits, card.totalLimitBaseUnits);
        const x402Busy = pendingAction === `x402:${card.id}`;

        return (
          <article
            key={card.id}
            data-wallet-card
            className="flex flex-col justify-between rounded-[24px] border border-[#E8EBEF] bg-white p-5 sm:p-6"
          >
            {/* Card Face */}
            <div>
              <div
                className={cn(
                  "relative overflow-hidden rounded-[20px] border p-5",
                  isAgent
                    ? "border-[#EAE0B8] bg-[#FFFCEB] bg-[linear-gradient(135deg,#FFFCEB_0%,#FFF7D1_48%,#FFF3B7_100%)] text-[#181B22]"
                    : "border-white/15 bg-[#181B22] bg-[linear-gradient(135deg,#252A35_0%,#151820_58%,#202530_100%)] text-white",
                  isRevoked && "opacity-75"
                )}
              >
                <div
                  aria-hidden="true"
                  className="kyrin-card-grain pointer-events-none absolute inset-0"
                />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <p
                      className={cn(
                        "font-mono text-[10px] uppercase tracking-[0.18em]",
                        isAgent ? "text-[#5F5841]" : "text-white/65"
                      )}
                    >
                      {isAgent ? "Agent Card · HTTP 402" : "Human Card · Checkout"}
                    </p>
                    <h3 className="mt-1 font-display text-[20px] font-medium tracking-[-0.025em]">
                      {card.label}
                    </h3>
                  </div>
                  <KyrinLogoMark size={26} inverted={!isAgent} />
                </div>

                <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={cn(
                      "font-mono text-[12px]",
                      isAgent ? "text-[#4F4833]" : "text-white/85"
                    )}
                  >
                    Signer {shortenHex(card.signerAddress)} · •••• {card.last4}
                  </span>
                  <StatusPill status={card.derivedStatus} />
                </div>
              </div>

              {/* Caps & Spend Progress */}
              <div className="mt-5 grid grid-cols-3 gap-3 border-b border-[#EAECEE] pb-4 text-[12px]">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Max / tx
                  </p>
                  <p className="mt-1 font-mono font-medium tabular-nums text-[#111318]">
                    {card.maxPerTxBaseUnits === "0"
                      ? "Unlimited"
                      : `${formatTusd8(card.maxPerTxBaseUnits)} tUSD8`}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Daily Limit
                  </p>
                  <p className="mt-1 font-mono font-medium tabular-nums text-[#111318]">
                    {formatTusd8(card.spentTodayBaseUnits)} /{" "}
                    {card.dailyLimitBaseUnits === "0"
                      ? "∞"
                      : formatTusd8(card.dailyLimitBaseUnits)}
                  </p>
                  {card.dailyLimitBaseUnits !== "0" && (
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          dailyPct >= 90 ? "bg-[#B91C1C]" : "bg-[#181B22]"
                        )}
                        style={{ width: `${dailyPct}%` }}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Lifetime Cap
                  </p>
                  <p className="mt-1 font-mono font-medium tabular-nums text-[#111318]">
                    {formatTusd8(card.totalSpentBaseUnits)} /{" "}
                    {card.totalLimitBaseUnits === "0"
                      ? "∞"
                      : formatTusd8(card.totalLimitBaseUnits)}
                  </p>
                  {card.totalLimitBaseUnits !== "0" && (
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
                      <div
                        className="h-full rounded-full bg-[#4F5666] transition-all"
                        style={{ width: `${totalPct}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {card.allowlistEnabled && (
                <p className="mt-3 font-mono text-[11px] text-[#4F5666]">
                  Allowlist:{" "}
                  {card.merchantAllowlist.map((h) => `@${h}`).join(", ")}
                </p>
              )}
            </div>

            {/* Action Bar */}
            <div className="mt-5 space-y-3">
              {isAgent && (
                <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/65 p-3">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#5F5841]">
                    Test HTTP 402 Guardrail
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={x402Busy}
                      onClick={() => onTestAgentX402(card.id, "valid")}
                      className="cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-3 py-1 font-mono text-[11px] text-[#111318] transition-colors hover:border-[#181B22] disabled:opacity-50"
                    >
                      0.50 @datafeed
                    </button>
                    <button
                      type="button"
                      disabled={x402Busy}
                      onClick={() => onTestAgentX402(card.id, "over-cap")}
                      className="cursor-pointer rounded-full border border-[#FECACA] bg-white px-3 py-1 font-mono text-[11px] text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50"
                    >
                      3.00 Over-cap
                    </button>
                    <button
                      type="button"
                      disabled={x402Busy}
                      onClick={() => onTestAgentX402(card.id, "unlisted")}
                      className="cursor-pointer rounded-full border border-[#FECACA] bg-white px-3 py-1 font-mono text-[11px] text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50"
                    >
                      @unknown-api
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  {!isRevoked && (
                    <button
                      type="button"
                      disabled={pendingAction === `freeze:${card.id}`}
                      onClick={() => onToggleFreeze(card.id, !isFrozen, card.label)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#111318] transition-colors hover:bg-[#FFFCEB] disabled:opacity-50"
                    >
                      <KyrinFreezeIcon size={14} />
                      <span>{isFrozen ? "Unfreeze" : "Freeze"}</span>
                    </button>
                  )}

                  {!isRevoked && (
                    <button
                      type="button"
                      disabled={pendingAction === `revoke:${card.id}`}
                      onClick={() => onRevoke(card.id, card.label)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#FECACA] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50"
                    >
                      <KyrinRevokeIcon size={14} />
                      <span>Revoke</span>
                    </button>
                  )}
                </div>

                <Link
                  href={`/activity?cardId=${encodeURIComponent(card.id)}`}
                  className="font-mono text-[11.5px] text-[#4F5666] underline decoration-[#D5DBE3] underline-offset-4 transition-colors hover:text-[#111318]"
                >
                  View flow →
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
