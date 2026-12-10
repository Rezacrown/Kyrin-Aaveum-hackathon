import Link from "next/link";
import { KyrinExternalIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import type { Charge } from "@/types/kyrin";
import { formatDateTime, formatTusd8, shortenHex } from "@/utils/currency";

export function SettlementReceiptCard({ charge }: { charge: Charge }) {
  const explorerUrl = charge.txHash
    ? `https://explorer-test.qday.info/tx/${charge.txHash}`
    : "https://explorer-test.qday.info";

  return (
    <section className="flex flex-col justify-between rounded-[24px] border border-[#D5E7DA] bg-[#F7FCF8]/75 p-6 sm:p-8">
      <div>
        <div className="flex items-center justify-between gap-2">
          <StatusPill status="SETTLED" />
          <span className="font-mono text-[11.5px] text-[#4F5666]">
            {charge.settledAt ? formatDateTime(charge.settledAt) : "Confirmed"}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex h-24 w-28 shrink-0 items-center justify-center">
            <img
              src="/brand/illustrations/checkout.png"
              alt="Kyrin confirmed settlement"
              width={112}
              height={96}
              className="h-24 w-28 object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[24px] font-normal tracking-[-0.03em] text-[#111318]">
              Payment settled on QDay.
            </h2>
            <p className="mt-1 text-[14px] text-[#4F5666]">
              100% of subtotal transferred to{" "}
              <strong className="font-medium text-[#111318]">
                @{charge.merchantHandle}
              </strong>{" "}
              via {charge.cardLabel ?? "Human Card"}.
            </p>
          </div>
        </div>

        <dl className="mt-6 space-y-2.5 rounded-[18px] border border-[#D5E7DA] bg-white p-4 font-mono text-[12px]">
          <div className="flex justify-between gap-3">
            <dt className="shrink-0 text-[#878E9E]">Charge ID</dt>
            <dd title={charge.chargeId} className="truncate text-[#111318]">
              {shortenHex(charge.chargeId, 10, 6)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#878E9E]">Total Debited</dt>
            <dd className="font-medium tabular-nums text-[#111318]">
              {formatTusd8(charge.totalBaseUnits)} tUSD8
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#878E9E]">Network Gas Paid</dt>
            <dd className="text-[#15803D]">0.00 tQDAY</dd>
          </div>
          {charge.txHash && (
            <div className="flex justify-between gap-3 border-t border-[#EAECEE] pt-2.5">
              <dt className="text-[#878E9E]">Transaction Hash</dt>
              <dd>
                <a
                  href={explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#111318] underline underline-offset-2"
                >
                  <span>{shortenHex(charge.txHash, 10, 6)}</span>
                  <KyrinExternalIcon size={12} />
                </a>
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-7 flex flex-wrap gap-3">
        <Button asChild variant="charcoal" className="flex-1">
          <Link href="/transactions">View Transactions</Link>
        </Button>
        <Button asChild variant="outline" className="flex-1">
          <Link href="/balance">Back to Balance</Link>
        </Button>
      </div>
    </section>
  );
}
