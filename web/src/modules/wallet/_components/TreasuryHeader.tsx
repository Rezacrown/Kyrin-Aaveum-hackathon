import { KyrinTreasuryIcon } from "@/components/icons/KyrinIcons";
import { KyrinPlusIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import type { SessionUser, TreasurySummary } from "@/types/kyrin";
import { formatTusd8, shortenHex } from "@/utils/currency";

interface TreasuryHeaderProps {
  treasury: TreasurySummary;
  session: SessionUser;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenIssueCard: () => void;
}

export function TreasuryHeader({
  treasury,
  session,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenIssueCard,
}: TreasuryHeaderProps) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-[#EFE9D2] bg-gradient-to-b from-[#FFFCEB]/80 via-white to-white p-6 sm:p-9">
      <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2.5">
            <KyrinTreasuryIcon size={20} />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#4F5666]">
              Non-Custodial Shared Treasury · CardVault
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-[40px] font-normal leading-none tracking-[-0.04em] tabular-nums text-[#111318] sm:text-[52px]">
              {formatTusd8(treasury.vaultBalanceBaseUnits)}
            </h1>
            <span className="font-mono text-[16px] font-medium text-[#878E9E]">
              {treasury.tokenSymbol}
            </span>
          </div>

          <p className="mt-3 max-w-[540px] text-[14.5px] leading-[1.6] text-[#4F5666]">
            Pooled directly under{" "}
            <code className="font-mono text-[12.5px] text-[#111318]">
              {shortenHex(session.ownerAddress)}
            </code>
            . Virtual Cards enforce spending caps on this balance; call{" "}
            <code className="font-mono text-[12.5px] text-[#111318]">
              withdrawTreasury()
            </code>{" "}
            on-chain any time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="button" variant="charcoal" onClick={onOpenDeposit}>
            Deposit tUSD8
          </Button>
          <Button type="button" variant="outline" onClick={onOpenWithdraw}>
            Withdraw
          </Button>
          <Button
            type="button"
            variant="cream"
            onClick={onOpenIssueCard}
            className="gap-1.5"
          >
            <KyrinPlusIcon size={15} />
            <span>Issue Virtual Card</span>
          </Button>
        </div>
      </div>

      {/* Hairline Treasury Specs */}
      <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-[#EAECEE] pt-5 sm:grid-cols-4">
        <div>
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
            Wallet Balance (EIP-3009)
          </dt>
          <dd className="mt-1 font-mono text-[14px] font-medium tabular-nums text-[#111318]">
            {formatTusd8(treasury.externalWalletBalanceBaseUnits)} tUSD8
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
            Network Gas Balance
          </dt>
          <dd className="mt-1 font-mono text-[14px] font-medium text-[#15803D]">
            {session.gasBalanceTqd} tQDAY (Sponsored)
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
            Platform Fee Rate
          </dt>
          <dd className="mt-1 font-mono text-[14px] font-medium tabular-nums text-[#111318]">
            {(treasury.feeBps / 100).toFixed(2)}% (Max {treasury.maxFeeBps / 100}%)
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
            Settlement Token
          </dt>
          <dd className="mt-1 font-mono text-[14px] text-[#4F5666]">
            {shortenHex(treasury.tokenAddress)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
