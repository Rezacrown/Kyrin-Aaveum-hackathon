"use client";

import Link from "next/link";
import { KyrinArrowRightIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { FlowFilterBar } from "./_components/FlowFilterBar";
import { FlowSummaryStrip } from "./_components/FlowSummaryStrip";
import { MoneyFlowTimeline } from "./_components/MoneyFlowTimeline";
import { useMoneyFlow } from "./_hooks/useMoneyFlow";

export function MoneyFlowTracker() {
  const {
    hydrated,
    loading,
    session,
    cards,
    totalEntriesCount,
    filteredEntries,
    summary,
    statusFilter,
    setStatusFilter,
    cardTypeFilter,
    setCardTypeFilter,
    selectedCardId,
    setSelectedCardId,
    searchQuery,
    setSearchQuery,
    clearFilters,
    signIn,
  } = useMoneyFlow();

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-16" />
        <SkeletonBlock className="h-28" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/ledger.png"
        illustrationAlt="Kyrin personal transaction history"
        title="Sign in to view your Personal Transactions"
        description="Track every balance deposit, outgoing Human or AI Agent card payment, and blocked spending attempt."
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
    <div className="space-y-7">
      {/* Header with crystal-clear Personal vs Merchant context */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
            Transactions
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Your personal balance deposits, withdrawals, outgoing virtual card spending, and blocked attempts.
          </p>
        </div>

        <Link
          href="/merchant/analytics"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#EAECEE] bg-[#FAFAFA] px-3.5 py-1.5 text-[12.5px] font-medium text-[#4F5666] transition-colors hover:border-[#E6DBA8] hover:bg-[#FFFCEB] hover:text-[#111318]"
        >
          <span>Looking for Merchant sales income?</span>
          <KyrinArrowRightIcon size={13} />
        </Link>
      </div>

      <FlowSummaryStrip
        settledVolumeBaseUnits={summary.settledVolumeBaseUnits}
        depositedVolumeBaseUnits={summary.depositedVolumeBaseUnits}
        declinedCount={summary.declinedCount}
        humanCount={summary.humanCount}
        agentCount={summary.agentCount}
      />

      <FlowFilterBar
        cards={cards}
        statusFilter={statusFilter}
        cardTypeFilter={cardTypeFilter}
        selectedCardId={selectedCardId}
        searchQuery={searchQuery}
        onStatusChange={setStatusFilter}
        onCardTypeChange={setCardTypeFilter}
        onCardIdChange={setSelectedCardId}
        onSearchChange={setSearchQuery}
      />

      <MoneyFlowTimeline
        entries={filteredEntries}
        hasAnyEntries={totalEntriesCount > 0}
        onClearFilters={clearFilters}
      />
    </div>
  );
}
