"use client";

import Link from "next/link";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import {
  KyrinArrowRightIcon,
  KyrinPlusIcon,
  KyrinTokenMark,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { HelpTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { CreateChargeModal } from "@/modules/merchant/_components/CreateChargeModal";
import { AgentKeyRevealModal } from "@/modules/wallet/_components/AgentKeyRevealModal";
import { IssueCardModal } from "@/modules/wallet/_components/IssueCardModal";
import type { ChartRangeDays } from "@/utils/analytics";
import { formatDateTime, formatTusd8 } from "@/utils/currency";
import { SETTLEMENT_TOKENS } from "@/utils/tokens";
import {
  SpendChannelChart,
  TreasuryBalanceChart,
} from "./_components/OverviewCharts";
import { useOverviewDashboard } from "./_hooks/useOverviewDashboard";

const RANGES: ChartRangeDays[] = [7, 14, 30];

export function OverviewDashboard() {
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    merchant,
    totalCardsCount,
    featuredCards,
    recentFlow,
    openChargesCount,
    analytics,
    rangeDays,
    setRangeDays,
    issueOpen,
    setIssueOpen,
    chargeOpen,
    setChargeOpen,
    ephemeralAgentKey,
    clearEphemeralAgentKey,
    signIn,
    handleIssueCard,
    handleCreateCharge,
  } = useOverviewDashboard();

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-[420px] w-full" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <SkeletonBlock className="h-48" />
          <SkeletonBlock className="h-48" />
          <SkeletonBlock className="h-48" />
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/treasury.png"
        illustrationAlt="Kyrin non-custodial Treasury vault illustration"
        title="Sign in to open your Kyrin workspace"
        description="Access your shared CardVault Treasury, programmable Virtual Cards, AI Agent x402 fleet, and Merchant console with zero gas tokens."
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
      {/* Header Row (Image 6 clean editorial layout) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
            Overview
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Treasury liquidity, virtual card activity, and settlement performance at a glance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {merchant && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setChargeOpen(true)}
            >
              Create Payment Link
            </Button>
          )}
          <Button
            type="button"
            variant="charcoal"
            size="sm"
            onClick={() => setIssueOpen(true)}
          >
            <KyrinPlusIcon size={14} />
            <span>Issue Virtual Card</span>
          </Button>
        </div>
      </div>

      {/* Unified Hairline Bento Analytics Card (Chart.js powered, inspired by Image 6) */}
      <section className="overflow-hidden rounded-[22px] border border-[#EAECEE] bg-white">
        <div className="grid grid-cols-1 divide-y divide-[#EAECEE] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left: Personal Balance + Line/Area Chart */}
          <div className="p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-medium text-[#4F5666]">
                    Shared Balance
                  </p>
                  <HelpTooltip
                    title="Pooled CardVault Balance"
                    content="One non-custodial tUSD8 balance shared across all your active Human and AI Agent cards. Cards enforce spending rules without splitting funds."
                  />
                </div>
                <div className="mt-1.5 flex items-baseline gap-2.5">
                  <span className="font-display text-[34px] font-medium leading-none tracking-[-0.04em] tabular-nums text-[#111318]">
                    {formatTusd8(treasury.vaultBalanceBaseUnits)}
                  </span>
                  <span className="font-mono text-[14px] text-[#6B7280]">
                    tUSD8
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#878E9E]">
                  QDay Aevum · {formatTusd8(treasury.externalWalletBalanceBaseUnits)} tUSD8 available in wallet
                </p>
              </div>

              <div className="flex flex-col items-end gap-2.5">
                {/* Active + Mainnet Token Stack */}
                <div className="flex items-center gap-1">
                  {SETTLEMENT_TOKENS.slice(0, 4).map((t) => (
                    <span
                      key={t.symbol}
                      title={`${t.symbol} · ${t.networkLabel}`}
                      className={cn(
                        "inline-flex rounded-full ring-2 ring-white",
                        t.status === "MAINNET_READY" && "opacity-45"
                      )}
                    >
                      <KyrinTokenMark symbol={t.symbol} size={22} />
                    </span>
                  ))}
                </div>

                {/* Timeframe Toggle */}
                <div className="inline-flex rounded-lg border border-[#EAECEE] bg-[#FAFAFA] p-0.5">
                  {RANGES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRangeDays(d)}
                      className={cn(
                        "cursor-pointer rounded-md px-2.5 py-1 font-mono text-[10.5px] transition-colors",
                        rangeDays === d
                          ? "bg-white font-medium text-[#111318] shadow-[0_1px_2px_rgba(17,19,24,0.06)]"
                          : "text-[#6B7280] hover:text-[#111318]"
                      )}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <TreasuryBalanceChart
                labels={analytics.labels}
                values={analytics.cumulativeBalanceSeries}
              />
            </div>
          </div>

          {/* Right: Card Spend Velocity (Human vs Agent Bar Chart) */}
          <div className="p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-medium text-[#4F5666]">
                    Card Spending (Out)
                  </p>
                  <HelpTooltip
                    title="Human vs. AI Agent Spending"
                    content="Daily outgoing payments spent from your Balance across Human Checkout cards and AI Agent HTTP 402 cards."
                  />
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-display text-[32px] font-medium leading-none tracking-[-0.04em] tabular-nums text-[#111318]">
                    {formatTusd8(analytics.totalSettledVolumeBaseUnits)}
                  </span>
                  <span className="font-mono text-[13px] text-[#6B7280]">
                    tUSD8
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] text-[#878E9E]">
                  Outgoing spend across Human &amp; x402 cards
                </p>
              </div>
              <Link
                href="/transactions"
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#4F5666] transition-colors hover:text-[#111318]"
              >
                <span>Transactions</span>
                <KyrinArrowRightIcon size={13} />
              </Link>
            </div>

            <div className="mt-5">
              <SpendChannelChart
                labels={analytics.labels}
                humanSeries={analytics.humanSeries}
                agentSeries={analytics.agentSeries}
              />
            </div>
          </div>
        </div>

        {/* Bottom 3-Column Hairline Metrics Strip */}
        <dl className="grid grid-cols-1 divide-y divide-[#EAECEE] border-t border-[#EAECEE] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5 sm:px-6">
            <dt className="text-[12.5px] text-[#6B7280]">Settled Payments</dt>
            <dd className="mt-2 font-display text-[26px] font-medium tracking-[-0.03em] tabular-nums text-[#111318]">
              {analytics.totalSettledCount}
            </dd>
            <p className="mt-1 text-[12px] text-[#878E9E]">
              {openChargesCount} open payment links active
            </p>
          </div>

          <div className="p-5 sm:px-6">
            <dt className="inline-flex items-center gap-1.5 text-[12.5px] text-[#6B7280]">
              <span>Guardrail Pass Rate</span>
              <HelpTooltip
                title="On-Chain Rule Enforcement"
                content="Percentage of payment intents approved within card caps and allowlists. Blocked intents revert cleanly without touching Treasury funds."
              />
            </dt>
            <dd className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-[26px] font-medium tracking-[-0.03em] tabular-nums text-[#111318]">
                {analytics.guardrailPassRate}%
              </span>
              <span className="font-mono text-[11px] text-[#15803D]">
                0 gas leaked
              </span>
            </dd>
            <p className="mt-1 text-[12px] text-[#878E9E]">
              {analytics.totalDeclinedCount} out-of-policy attempts blocked
            </p>
          </div>

          <div className="p-5 sm:px-6">
            <dt className="text-[12.5px] text-[#6B7280]">Active Virtual Cards</dt>
            <dd className="mt-2 font-display text-[26px] font-medium tracking-[-0.03em] tabular-nums text-[#111318]">
              {analytics.activeCardsCount}
              <span className="ml-1.5 text-[14px] font-normal text-[#878E9E]">
                / {totalCardsCount}
              </span>
            </dd>
            <p className="mt-1 text-[12px] text-[#878E9E]">
              {analytics.activeHumanCardsCount} Human · {analytics.activeAgentCardsCount} Agent x402
            </p>
          </div>
        </dl>
      </section>

      {/* Featured Standalone Virtual Cards (BluBCA style — NO outer box!) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[19px] font-medium tracking-[-0.02em] text-[#111318]">
              Active Virtual Cards
            </h2>
            <p className="text-[13px] text-[#6B7280]">
              Click any card to inspect limits, flip signer details, freeze, or test x402 rules.
            </p>
          </div>
          <Link
            href="/cards"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111318] transition-opacity hover:opacity-75"
          >
            <span>All {totalCardsCount} cards</span>
            <KyrinArrowRightIcon size={14} />
          </Link>
        </div>

        {featuredCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5DBE3] bg-[#FAFAFA] px-6 py-10 text-center">
            <p className="text-[14px] font-medium text-[#111318]">
              No virtual cards issued yet
            </p>
            <p className="mt-1 text-[13px] text-[#6B7280]">
              Create a Human Card for checkout or an Agent Card for HTTP 402 scripts.
            </p>
            <Button
              type="button"
              variant="charcoal"
              size="sm"
              className="mt-4"
              onClick={() => setIssueOpen(true)}
            >
              Issue first Virtual Card
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {featuredCards.map((card) => (
              <Link
                key={card.id}
                href={`/cards/${card.id}`}
                className="block rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22]"
              >
                <PhysicalVirtualCard card={card} />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Compact Recent Personal Transactions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-[19px] font-medium tracking-[-0.02em] text-[#111318]">
            Recent Personal Transactions
          </h2>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4F5666] hover:text-[#111318]"
          >
            <span>All transactions</span>
            <KyrinArrowRightIcon size={14} />
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#EAECEE] bg-white">
          {recentFlow.length === 0 ? (
            <div className="px-6 py-8 text-center text-[13px] text-[#6B7280]">
              No transactions or balance movements yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {recentFlow.map((entry) => {
                const isDeclined = entry.kind === "CHARGE_DECLINED";
                const isDeposit = entry.kind === "TREASURY_DEPOSIT";
                const isWithdraw = entry.kind === "TREASURY_WITHDRAW";
                return (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={entry.status} />
                        <span className="truncate text-[13.5px] font-medium text-[#111318]">
                          {isDeposit
                            ? "Deposit to Balance (In)"
                            : isWithdraw
                              ? "Withdrawal to Wallet (Out)"
                              : `Card Spend · @${entry.merchantHandle ?? "merchant"}`}
                        </span>
                        {entry.cardLabel && (
                          <span className="rounded-md bg-[#F3F4F6] px-2 py-0.5 font-mono text-[10.5px] text-[#4F5666]">
                            {entry.cardLabel}
                          </span>
                        )}
                      </div>
                      {isDeclined && entry.errorCode && (
                        <p className="mt-1 truncate text-[12px] text-[#B91C1C]">
                          {entry.errorCode} — {entry.reasonHuman}
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p
                        className={cn(
                          "font-mono text-[13.5px] font-medium tabular-nums",
                          isDeclined
                            ? "text-[#B91C1C] line-through"
                            : isDeposit
                              ? "text-[#15803D]"
                              : "text-[#111318]"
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

      <IssueCardModal
        open={issueOpen}
        busy={pendingAction === "issueCard"}
        ownerAddress={session.ownerAddress}
        onClose={() => setIssueOpen(false)}
        onSubmit={handleIssueCard}
      />

      <AgentKeyRevealModal
        secret={ephemeralAgentKey}
        onDismiss={clearEphemeralAgentKey}
      />

      {merchant && (
        <CreateChargeModal
          open={chargeOpen}
          feeBps={treasury.feeBps}
          busy={pendingAction === "createCharge"}
          onClose={() => setChargeOpen(false)}
          onSubmit={handleCreateCharge}
        />
      )}
    </div>
  );
}
