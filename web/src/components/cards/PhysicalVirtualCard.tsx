"use client";

import * as React from "react";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { cn } from "@/lib/cn";
import type { CardStatus, VirtualCard } from "@/types/kyrin";
import { deriveCardStatus, formatTusd8, shortenHex } from "@/utils/currency";

function CardEmvChip({
  tone,
  idSuffix,
}: {
  tone: "cream" | "charcoal";
  idSuffix: string;
}) {
  const gradId = `emv-${tone}-${idSuffix}`;
  const stroke =
    tone === "charcoal" ? "rgba(255,255,255,0.28)" : "rgba(24,27,34,0.28)";

  return (
    <svg
      width="38"
      height="29"
      viewBox="0 0 42 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        {tone === "cream" ? (
          <linearGradient
            id={gradId}
            x1="0"
            y1="0"
            x2="42"
            y2="32"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFCEB" />
            <stop offset="52%" stopColor="#FFF3B7" />
            <stop offset="100%" stopColor="#E6D89A" />
          </linearGradient>
        ) : (
          <linearGradient
            id={gradId}
            x1="0"
            y1="0"
            x2="42"
            y2="32"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#3D4350" />
            <stop offset="55%" stopColor="#232730" />
            <stop offset="100%" stopColor="#16181F" />
          </linearGradient>
        )}
      </defs>
      <rect
        x="0.75"
        y="0.75"
        width="40.5"
        height="30.5"
        rx="6"
        fill={`url(#${gradId})`}
        stroke={stroke}
        strokeWidth="1.2"
      />
      <path
        d="M14 1V31M28 1V31M1 11H14M28 11H41M1 21H14M28 21H41"
        stroke={stroke}
        strokeWidth="1"
      />
      <rect
        x="14"
        y="10.5"
        width="14"
        height="11"
        rx="2"
        stroke={stroke}
        strokeWidth="1"
      />
    </svg>
  );
}

const STATUS_DOT: Record<CardStatus, { dot: string; label: string }> = {
  ACTIVE: { dot: "bg-[#22C55E]", label: "Active" },
  FROZEN: { dot: "bg-[#94A3B8]", label: "Frozen" },
  REVOKED: { dot: "bg-[#EF4444]", label: "Revoked" },
  EXPIRED: { dot: "bg-[#A1A1AA]", label: "Expired" },
};

export interface PhysicalVirtualCardProps {
  card: VirtualCard;
  status?: CardStatus;
  flipped?: boolean;
  interactive?: boolean;
  size?: "md" | "lg";
  className?: string;
}

/**
 * Standalone physical-proportion interactive Virtual Card (BluBCA-inspired).
 * Matches the landing page's metallic obsidian & champagne-cream finish with ZERO outer box clutter.
 */
export function PhysicalVirtualCard({
  card,
  status: statusOverride,
  flipped = false,
  interactive = true,
  size = "md",
  className,
}: PhysicalVirtualCardProps) {
  const [sheen, setSheen] = React.useState({ x: 26, y: 20 });
  const status = statusOverride ?? deriveCardStatus(card);
  const isAgent = card.cardType === "AGENT";
  const isDimmed = status === "FROZEN" || status === "REVOKED" || status === "EXPIRED";

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 100;
    const ny = ((e.clientY - rect.top) / rect.height) * 100;
    setSheen({ x: Math.round(nx), y: Math.round(ny) });
  };

  const handlePointerLeave = () => {
    setSheen({ x: 26, y: 20 });
  };

  const maxPerTxText =
    BigInt(card.maxPerTxBaseUnits) === 0n
      ? "No tx cap"
      : `${formatTusd8(card.maxPerTxBaseUnits, { maxFractionDigits: 2 })} / tx`;
  const dailyText =
    BigInt(card.dailyLimitBaseUnits) === 0n
      ? "Unlimited / day"
      : `${formatTusd8(card.dailyLimitBaseUnits, { maxFractionDigits: 2 })} / day`;

  const cardNumberDisplay = isAgent
    ? `KYRIN_AG_${card.last4}`
    : `${card.last4} •••• ${card.signerAddress.slice(-4).toUpperCase()}`;

  const surfaceClass = isAgent
    ? "border-[#E6DBA8] bg-[#FFFCEB] bg-[linear-gradient(135deg,#FFFCEB_0%,#FFF7D1_48%,#FFF3B7_100%)] text-[#181B22] shadow-[0_18px_40px_-18px_rgba(145,130,78,0.28),inset_0_1px_0_rgba(255,255,255,0.92)]"
    : "border-white/12 bg-[#181B22] bg-[linear-gradient(135deg,#262B37_0%,#151820_58%,#1E232E_100%)] text-white shadow-[0_20px_44px_-16px_rgba(17,19,24,0.34),inset_0_1px_0_rgba(255,255,255,0.18)]";

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "kyrin-perspective relative aspect-[1.586/1] w-full select-none",
        interactive && "group",
        className
      )}
    >
      <div
        className={cn(
          "kyrin-preserve-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
          interactive && !flipped && "group-hover:-translate-y-1.5",
          flipped && "[transform:rotateY(180deg)]"
        )}
      >
        {/* FRONT FACE */}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-[22px] border [backface-visibility:hidden]",
            surfaceClass,
            size === "lg" ? "p-6 sm:p-7" : "p-5"
          )}
        >
          {/* Separate grain layer (never conflicts with Tailwind bg gradient) */}
          <div
            aria-hidden="true"
            className="kyrin-card-grain pointer-events-none absolute inset-0"
          />
          {/* Specular cursor sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              background: isAgent
                ? `radial-gradient(circle at ${sheen.x}% ${sheen.y}%, rgba(255,255,255,0.68), transparent 56%)`
                : `radial-gradient(circle at ${sheen.x}% ${sheen.y}%, rgba(255,247,209,0.17), transparent 56%)`,
            }}
          />

          {/* Subtle frosted wash when frozen/revoked/expired */}
          {isDimmed && (
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 z-10",
                status === "FROZEN"
                  ? "bg-white/15 backdrop-blur-[0.6px]"
                  : "bg-[#111318]/22"
              )}
            />
          )}

          <div className="relative z-20 flex h-full flex-col justify-between">
            {/* Top row */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-nowrap items-center gap-1.5">
                  <span
                    className={cn(
                      "truncate whitespace-nowrap font-mono text-[9.5px] uppercase tracking-[0.16em]",
                      isAgent ? "text-[#6B644C]" : "text-white/55"
                    )}
                  >
                    {isAgent ? "Agent Card · x402" : "Human Card · Checkout"}
                  </span>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em]",
                      isAgent
                        ? "bg-[#181B22]/8 text-[#181B22]"
                        : "bg-white/10 text-white/90"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status].dot)}
                    />
                    {STATUS_DOT[status].label}
                  </span>
                </div>
                <p
                  className={cn(
                    "mt-1.5 truncate font-medium tracking-[-0.02em]",
                    size === "lg" ? "text-[18px] sm:text-[19px]" : "text-[15.5px]"
                  )}
                >
                  {card.label}
                </p>
              </div>
              <KyrinLogoMark size={size === "lg" ? 28 : 24} inverted={!isAgent} />
            </div>

            {/* Middle EMV chip + card identifier */}
            <div className="my-2 flex items-center justify-between gap-2">
              <CardEmvChip
                tone={isAgent ? "charcoal" : "cream"}
                idSuffix={card.id}
              />
              <span
                className={cn(
                  "font-mono font-medium tracking-[0.12em]",
                  size === "lg" ? "text-[13.5px]" : "text-[11.5px]",
                  isAgent ? "text-[#181B22]" : "text-white/90"
                )}
              >
                {cardNumberDisplay}
              </span>
            </div>

            {/* Bottom hairline rules strip */}
            <div
              className={cn(
                "flex items-end justify-between gap-2 border-t pt-2.5",
                isAgent ? "border-[#181B22]/12" : "border-white/12"
              )}
            >
              <div className="min-w-0">
                <p
                  className={cn(
                    "font-mono text-[8.5px] uppercase tracking-[0.16em]",
                    isAgent ? "text-[#6B644C]" : "text-white/50"
                  )}
                >
                  Rule Scope
                </p>
                <p
                  className={cn(
                    "mt-0.5 truncate font-mono font-medium tabular-nums",
                    size === "lg" ? "text-[12px]" : "text-[10.5px]"
                  )}
                >
                  {maxPerTxText} · {dailyText}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p
                  className={cn(
                    "font-mono text-[8.5px] uppercase tracking-[0.16em]",
                    isAgent ? "text-[#6B644C]" : "text-white/50"
                  )}
                >
                  Spent Today
                </p>
                <p
                  className={cn(
                    "mt-0.5 font-mono font-medium tabular-nums",
                    size === "lg" ? "text-[12px]" : "text-[10.5px]",
                    isAgent ? "text-[#181B22]" : "text-[#FFF3B7]"
                  )}
                >
                  {formatTusd8(card.spentTodayBaseUnits, { maxFractionDigits: 2 })} tUSD8
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* BACK FACE (for BluBCA-style interactive flip on Card Detail page) */}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-[22px] border [backface-visibility:hidden] [transform:rotateY(180deg)]",
            surfaceClass,
            size === "lg" ? "p-6 sm:p-7" : "p-5"
          )}
        >
          <div
            aria-hidden="true"
            className="kyrin-card-grain pointer-events-none absolute inset-0"
          />
          <div className="relative z-10 flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  "font-mono text-[10px] uppercase tracking-[0.16em]",
                  isAgent ? "text-[#6B644C]" : "text-white/55"
                )}
              >
                On-Chain CardVault Binding
              </span>
              <span
                className={cn(
                  "font-mono text-[10px]",
                  isAgent ? "text-[#181B22]/80" : "text-[#FFF3B7]"
                )}
              >
                QDay 44005
              </span>
            </div>

            <div className="space-y-2.5">
              <div>
                <p
                  className={cn(
                    "font-mono text-[9px] uppercase tracking-[0.14em]",
                    isAgent ? "text-[#6B644C]" : "text-white/50"
                  )}
                >
                  Authorized Signer Address
                </p>
                <p className="mt-0.5 break-all font-mono text-[11.5px]">
                  {card.signerAddress}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <p
                    className={cn(
                      "font-mono text-[9px] uppercase tracking-[0.12em]",
                      isAgent ? "text-[#6B644C]" : "text-white/50"
                    )}
                  >
                    Card ID
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px]">
                    {shortenHex(card.id, 8, 4)}
                  </p>
                </div>
                <div>
                  <p
                    className={cn(
                      "font-mono text-[9px] uppercase tracking-[0.12em]",
                      isAgent ? "text-[#6B644C]" : "text-white/50"
                    )}
                  >
                    Spend Nonce
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums">
                    #{card.spendNonce}
                  </p>
                </div>
                <div>
                  <p
                    className={cn(
                      "font-mono text-[9px] uppercase tracking-[0.12em]",
                      isAgent ? "text-[#6B644C]" : "text-white/50"
                    )}
                  >
                    Allowlist
                  </p>
                  <p className="mt-0.5 font-mono text-[11px]">
                    {card.allowlistEnabled
                      ? `${card.merchantAllowlist.length} verified`
                      : "Any verified"}
                  </p>
                </div>
              </div>
            </div>

            <div
              className={cn(
                "flex items-center justify-between border-t pt-2.5 font-mono text-[10px]",
                isAgent
                  ? "border-[#181B22]/12 text-[#6B644C]"
                  : "border-white/12 text-white/55"
              )}
            >
              <span>Zero custody · Shared Treasury</span>
              <span>0 tQDAY Gas</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
