"use client";

import { useEffect, useState } from "react";
import { KyrinShieldIcon } from "@/components/icons/KyrinIcons";
import { StatusPill } from "@/components/ui/status-pill";
import { HelpTooltip } from "@/components/ui/tooltip";
import type { Charge } from "@/types/kyrin";
import { formatCountdown, formatTusd8, shortenHex } from "@/utils/currency";

interface ChargeSummaryCardProps {
  charge: Charge;
}

export function ChargeSummaryCard({ charge }: ChargeSummaryCardProps) {
  const [countdown, setCountdown] = useState(() =>
    formatCountdown(charge.expiresAt)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(charge.expiresAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [charge.expiresAt]);

  return (
    <section className="flex flex-col justify-between rounded-[24px] border border-[#EFE9D2] bg-gradient-to-b from-[#FFFCEB]/70 via-white to-white p-6 sm:p-8">
      <div>
        {/* Confirmation of Payee (CoP) Verified Merchant Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECEE] pb-4">
          <div className="flex items-center gap-2">
            <KyrinShieldIcon size={18} />
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#4F5666]">
              Verified Merchant (CoP)
            </span>
            <HelpTooltip
              title="Confirmation of Payee"
              content="This @handle and payout address are verified on-chain in MerchantRegistry before settlement."
            />
          </div>
          <StatusPill status={charge.status} />
        </div>

        <div className="mt-5">
          <p className="font-mono text-[13px] font-medium text-[#111318]">
            @{charge.merchantHandle}
          </p>
          <p className="mt-0.5 font-mono text-[11.5px] text-[#878E9E]">
            Payout: {shortenHex(charge.merchantPayoutAddress)} ·{" "}
            {charge.status === "SETTLED" ? "Paid" : countdown}
          </p>
        </div>

        <h1 className="mt-5 font-display text-[26px] font-normal leading-[1.15] tracking-[-0.03em] text-[#111318] sm:text-[32px]">
          {charge.description}
        </h1>

        <p
          title={charge.chargeId}
          className="mt-2 truncate font-mono text-[11.5px] text-[#878E9E]"
        >
          ChargeQuote #{shortenHex(charge.chargeId, 10, 6)}
        </p>
      </div>

      {/* Explicit Additive Fee & Zero-Gas Breakdown */}
      <div className="mt-8 rounded-[18px] border border-[#EAECEE] bg-[#FAFAFA] p-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#878E9E]">
          Transparent Settlement Math
        </p>

        <dl className="mt-3 space-y-2.5 text-[14px]">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-[#4F5666]">Subtotal (Merchant receives 100%)</dt>
            <dd className="shrink-0 whitespace-nowrap font-mono tabular-nums text-[#111318]">
              {formatTusd8(charge.subtotalBaseUnits)} tUSD8
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="inline-flex items-center gap-1.5 text-[#4F5666]">
              <span>
                Kyrin Platform &amp; Gas Fee ({(charge.feeBps / 100).toFixed(2)}%)
              </span>
              <HelpTooltip
                title="Additive Fee + Sponsored Gas"
                content="Covers QDay gas sponsorship so you need 0 tQDAY. CardVault enforces a hard maxFee ceiling signed in your spend intent."
              />
            </dt>
            <dd className="shrink-0 whitespace-nowrap font-mono tabular-nums text-[#111318]">
              {formatTusd8(charge.platformFeeBaseUnits)} tUSD8
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-[#4F5666]">Network Gas</dt>
            <dd className="shrink-0 whitespace-nowrap font-mono font-medium text-[#15803D]">
              0.00 tQDAY
            </dd>
          </div>

          <div className="border-t border-[#EAECEE] pt-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-medium text-[#111318]">Total Charged</dt>
              <dd className="kyrin-paper-highlight-soft shrink-0 whitespace-nowrap font-mono text-[17px] tabular-nums">
                {formatTusd8(charge.totalBaseUnits)} tUSD8
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </section>
  );
}
