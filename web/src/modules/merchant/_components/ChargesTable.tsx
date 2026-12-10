"use client";

import { useState } from "react";
import Link from "next/link";
import { KyrinCheckIcon, KyrinCopyIcon } from "@/components/icons/KyrinUiIcons";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status-pill";
import type { Charge, VirtualCard } from "@/types/kyrin";
import { formatDateTime, formatTusd8, shortenHex } from "@/utils/currency";

interface ChargesTableProps {
  charges: Charge[];
  activeAgentCard: VirtualCard | undefined;
  pendingAction: string | null;
  onOpenCreate: () => void;
  onRunAgentDemo: (chargeId: string, maxFeeBaseUnits: string) => void;
}

export function ChargesTable({
  charges,
  activeAgentCard,
  pendingAction,
  onOpenCreate,
  onRunAgentDemo,
}: ChargesTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  };

  if (charges.length === 0) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Editorial illustration of Kyrin merchant checkout terminal"
        title="No Charges created yet"
        description="Create one Charge to generate both a human Hosted Checkout URL and an HTTP 402 quote for AI agents."
        action={
          <button
            type="button"
            onClick={onOpenCreate}
            className="cursor-pointer rounded-full bg-[#181B22] px-5 py-2.5 text-[14px] font-medium text-white hover:bg-[#2A2F3B]"
          >
            Create First Charge
          </button>
        }
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-[22px] border border-[#E8EBEF] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECEE] px-6 py-4">
        <div>
          <h2 className="font-display text-[19px] font-medium tracking-[-0.02em] text-[#111318]">
            Charges &amp; Payment Links
          </h2>
          <p className="text-[13px] text-[#4F5666]">
            Open any Charge in Hosted Checkout or test an HTTP 402 agent call directly.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#878E9E]">
          {charges.length} total
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-[#EAECEE] bg-[#FAFAFA] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
              <th className="px-6 py-3 font-medium">Charge</th>
              <th className="px-4 py-3 font-medium">Amount / Fee</th>
              <th className="px-4 py-3 font-medium">Status / Payer</th>
              <th className="px-6 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAECEE]">
            {charges.map((ch) => {
              const copyLinkKey = `link:${ch.chargeId}`;
              const copyQuoteKey = `quote:${ch.chargeId}`;
              const origin =
                typeof window !== "undefined" ? window.location.origin : "https://kyrin.pay";
              const x402Payload = JSON.stringify(
                {
                  scheme: "kyrin-card-exact",
                  chainId: 44005,
                  chargeId: ch.chargeId,
                  merchant: `@${ch.merchantHandle}`,
                  subtotal: ch.subtotalBaseUnits,
                  platformFee: ch.platformFeeBaseUnits,
                  total: ch.totalBaseUnits,
                },
                null,
                2
              );

              return (
                <tr key={ch.chargeId} className="hover:bg-[#FFFCEB]/35">
                  <td className="px-6 py-4">
                    <p className="font-medium text-[#111318]">{ch.description}</p>
                    <p
                      title={ch.chargeId}
                      className="mt-0.5 font-mono text-[11.5px] text-[#878E9E]"
                    >
                      {shortenHex(ch.chargeId, 10, 6)} · {formatDateTime(ch.createdAt)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 font-mono text-[12.5px]">
                    <p className="font-medium tabular-nums text-[#111318]">
                      {formatTusd8(ch.subtotalBaseUnits)} tUSD8
                    </p>
                    <p className="text-[11px] tabular-nums text-[#878E9E]">
                      +{formatTusd8(ch.platformFeeBaseUnits)} fee · Total{" "}
                      {formatTusd8(ch.totalBaseUnits)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <StatusPill status={ch.status} />
                      {ch.cardLabel && (
                        <span className="font-mono text-[11px] text-[#4F5666]">
                          {ch.cardType} · {ch.cardLabel}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <Link
                        href={`/pay/${encodeURIComponent(ch.chargeId)}`}
                        className="rounded-full bg-[#181B22] px-3 py-1.5 font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#2A2F3B]"
                      >
                        {ch.status === "SETTLED" ? "Receipt" : "Open Checkout"}
                      </Link>

                      {ch.status === "OPEN" && activeAgentCard && (
                        <button
                          type="button"
                          disabled={pendingAction === "settleCharge"}
                          onClick={() =>
                            onRunAgentDemo(ch.chargeId, ch.platformFeeBaseUnits)
                          }
                          className="cursor-pointer rounded-full border border-[#EAE0B8] bg-[#FFFCEB] px-3 py-1.5 font-mono text-[11px] font-medium text-[#111318] transition-colors hover:bg-[#FFF7D1] disabled:opacity-50"
                        >
                          Run Agent 402
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          void copyText(copyLinkKey, `${origin}/pay/${ch.chargeId}`)
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#4F5666] hover:text-[#111318]"
                      >
                        {copiedId === copyLinkKey ? (
                          <KyrinCheckIcon size={12} />
                        ) : (
                          <KyrinCopyIcon size={12} />
                        )}
                        <span>{copiedId === copyLinkKey ? "Link copied" : "Link"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void copyText(copyQuoteKey, x402Payload)}
                        className="cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#4F5666] hover:text-[#111318]"
                      >
                        {copiedId === copyQuoteKey ? "402 copied" : "x402 JSON"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
