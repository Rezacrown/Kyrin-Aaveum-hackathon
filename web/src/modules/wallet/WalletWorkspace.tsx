"use client";

import Link from "next/link";
import { KyrinShieldIcon, KyrinTreasuryIcon } from "@/components/icons/KyrinIcons";
import { KyrinArrowRightIcon, KyrinPlusIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { HelpTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useKyrinStore } from "@/store/useKyrinStore";
import { formatDateTime, formatTusd8, shortenHex } from "@/utils/currency";
import { AgentKeyRevealModal } from "./_components/AgentKeyRevealModal";
import { IssueCardModal } from "./_components/IssueCardModal";
import { TreasuryAssetsPanel } from "./_components/TreasuryAssetsPanel";
import { TreasuryTransferModal } from "./_components/TreasuryTransferModal";
import { useWalletWorkspace } from "./_hooks/useWalletWorkspace";

export function WalletWorkspace() {
  const moneyFlow = useKyrinStore((s) => s.moneyFlow);
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    counts,
    transferMode,
    setTransferMode,
    issueModalOpen,
    setIssueModalOpen,
    ephemeralAgentKey,
    clearEphemeralAgentKey,
    banner,
    clearBanner,
    signIn,
    handleDeposit,
    handleWithdraw,
    handleIssueCard,
  } = useWalletWorkspace();

  const treasuryMovements = moneyFlow.filter(
    (m) => m.kind === "TREASURY_DEPOSIT" || m.kind === "TREASURY_WITHDRAW"
  );

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-56 w-full" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/treasury.png"
        illustrationAlt="Editorial illustration of Kyrin non-custodial Treasury vault"
        title="Sign in to manage your shared Treasury"
        description="Pool tUSD8 once inside CardVault, fund your Human and Agent cards without balance fragmentation, and withdraw directly on-chain anytime."
        action={
          <Button
            type="button"
            variant="charcoal"
            onClick={() => void signIn("email")}
          >
            Sign in with Privy
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
            Balance
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Your shared stablecoin pool in CardVault. Deposit once, spend across all Virtual Cards, and withdraw anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="charcoal"
            size="sm"
            onClick={() => setTransferMode("deposit")}
          >
            Deposit tUSD8
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTransferMode("withdraw")}
          >
            Withdraw
          </Button>
          <Button
            type="button"
            variant="cream"
            size="sm"
            onClick={() => setIssueModalOpen(true)}
          >
            <KyrinPlusIcon size={14} />
            <span>Issue Card</span>
          </Button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={cn(
            "flex items-start justify-between gap-4 rounded-2xl border px-4 py-3 text-[13px]",
            banner.tone === "settled"
              ? "border-[#D5E7DA] bg-[#F7FCF8] text-[#14532D]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
          )}
        >
          <div>
            <p className="font-medium">{banner.title}</p>
            <p className="mt-0.5 opacity-90">{banner.detail}</p>
          </div>
          <button
            type="button"
            onClick={clearBanner}
            className="cursor-pointer font-mono text-[11px] underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Primary Shared Treasury Summary */}
      <section className="overflow-hidden rounded-[22px] border border-[#EFE9D2] bg-[linear-gradient(180deg,#FFFCEB_0%,#FFFFFF_78%)] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#5F5841]">
              <KyrinTreasuryIcon size={17} />
              <span>Non-Custodial Shared Treasury · CardVault</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2.5">
              <p className="font-display text-[42px] font-medium leading-none tracking-[-0.04em] tabular-nums text-[#111318] sm:text-[48px]">
                {formatTusd8(treasury.vaultBalanceBaseUnits)}
              </p>
              <span className="font-mono text-[15px] text-[#4F5666]">tUSD8</span>
            </div>
            <p className="mt-2 max-w-[540px] text-[13.5px] leading-[1.55] text-[#4F5666]">
              Owned directly by{" "}
              <code className="font-mono text-[12px] text-[#111318]">
                {shortenHex(session.ownerAddress, 8, 6)}
              </code>
              . Backing <strong className="font-medium text-[#111318]">{counts.all}</strong>{" "}
              virtual cards ({counts.human} Human · {counts.agent} Agent) without locking funds per card.
            </p>
          </div>

          <Link
            href="/cards"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE0B8] bg-white px-4 py-2 text-[13px] font-medium text-[#111318] transition-colors hover:bg-[#FFFCEB]"
          >
            <span>Manage {counts.all} Virtual Cards</span>
            <KyrinArrowRightIcon size={14} />
          </Link>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[#EAECEE] pt-5 sm:grid-cols-4">
          <div>
            <dt className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
              <span>Wallet Balance</span>
              <HelpTooltip
                title="External Wallet (EIP-3009)"
                content="tUSD8 currently in your connected wallet ready for gasless EIP-3009 deposit into CardVault."
              />
            </dt>
            <dd className="mt-1 font-mono text-[14px] font-medium tabular-nums text-[#111318]">
              {formatTusd8(treasury.externalWalletBalanceBaseUnits)} tUSD8
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
              Network Gas
            </dt>
            <dd className="mt-1 font-mono text-[14px] font-medium text-[#15803D]">
              0 tQDAY (Sponsored)
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
              Platform Fee Cap
            </dt>
            <dd className="mt-1 font-mono text-[14px] font-medium tabular-nums text-[#111318]">
              {(treasury.feeBps / 100).toFixed(2)}% (Max {treasury.maxFeeBps / 100}%)
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
              Token Contract
            </dt>
            <dd className="mt-1 font-mono text-[13px] text-[#4F5666]">
              {shortenHex(treasury.tokenAddress, 6, 4)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Multi-Asset & Mainnet Scalability Table */}
      <TreasuryAssetsPanel treasury={treasury} />

      {/* Direct Escape-Hatch Guarantee */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] px-5 py-4">
        <div className="flex items-start gap-3">
          <KyrinShieldIcon size={20} className="mt-0.5" />
          <div>
            <p className="text-[13.5px] font-medium text-[#111318]">
              Direct On-Chain Escape Hatch
            </p>
            <p className="text-[12.5px] text-[#4F5666]">
              Even if Kyrin&apos;s relayer is offline, call{" "}
              <code className="font-mono text-[11.5px] text-[#111318]">
                CardVault.withdrawTreasury(amount, to)
              </code>{" "}
              directly from your owner address anytime.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setTransferMode("withdraw")}
        >
          Withdraw Funds
        </Button>
      </div>

      {/* Deposits & Withdrawals Log */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[18px] font-medium text-[#111318]">
            Deposits &amp; Withdrawals ({treasuryMovements.length})
          </h2>
          <Link
            href="/transactions"
            className="text-[13px] font-medium text-[#4F5666] hover:text-[#111318]"
          >
            All Transactions →
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#EAECEE] bg-white">
          {treasuryMovements.length === 0 ? (
            <div className="px-6 py-8 text-center text-[13px] text-[#6B7280]">
              No Treasury deposits or withdrawals recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {treasuryMovements.map((entry) => {
                const isDeposit = entry.kind === "TREASURY_DEPOSIT";
                return (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <StatusPill status={entry.status} />
                      <div>
                        <p className="text-[13.5px] font-medium text-[#111318]">
                          {isDeposit
                            ? "Deposit via EIP-3009 receiveWithAuthorization"
                            : "Direct Treasury Withdrawal"}
                        </p>
                        {entry.txHash && (
                          <p className="font-mono text-[11px] text-[#878E9E]">
                            tx {shortenHex(entry.txHash, 10, 6)} · 0 tQDAY gas
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          "font-mono text-[13.5px] font-medium tabular-nums",
                          isDeposit ? "text-[#15803D]" : "text-[#111318]"
                        )}
                      >
                        {isDeposit ? "+" : "-"}
                        {formatTusd8(entry.totalBaseUnits)} tUSD8
                      </p>
                      <p className="font-mono text-[10.5px] text-[#878E9E]">
                        {formatDateTime(entry.timestamp)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <TreasuryTransferModal
        mode={transferMode}
        treasury={treasury}
        defaultAddress={session.ownerAddress}
        busy={pendingAction === "deposit" || pendingAction === "withdraw"}
        onClose={() => setTransferMode(null)}
        onDeposit={handleDeposit}
        onWithdraw={handleWithdraw}
      />

      <IssueCardModal
        open={issueModalOpen}
        busy={pendingAction === "issueCard"}
        ownerAddress={session.ownerAddress}
        onClose={() => setIssueModalOpen(false)}
        onSubmit={handleIssueCard}
      />

      <AgentKeyRevealModal
        secret={ephemeralAgentKey}
        onDismiss={clearEphemeralAgentKey}
      />
    </div>
  );
}
