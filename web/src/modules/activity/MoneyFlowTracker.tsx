"use client";

import { KyrinLedgerIcon } from "@/components/icons/KyrinIcons";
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
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-32" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/ledger.png"
        illustrationAlt="Editorial illustration of Kyrin Money Flow ledger"
        title="Sign in with Privy to view Money Flow"
        description="Inspect every Treasury deposit, card settlement, and guardrail rejection in plain language."
        action={
          <Button
            type="button"
            variant="charcoal"
            onClick={() => void signIn("email")}
          >
            Sign in with Email (Privy Mock)
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-[28px] border border-[#EFE9D2] bg-gradient-to-b from-[#FFFCEB]/80 via-white to-white p-6 sm:p-9">
        <div className="flex items-center gap-2.5">
          <KyrinLedgerIcon size={20} />
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#4F5666]">
            Unified Audit Trail · Treasury → Card → Merchant
          </span>
        </div>

        <h1 className="mt-3 font-display text-[34px] font-normal leading-[1.1] tracking-[-0.035em] text-[#111318] sm:text-[42px]">
          Money Flow Tracker
        </h1>
        <p className="mt-2.5 max-w-[560px] text-[14.5px] leading-[1.6] text-[#4F5666]">
          Every Treasury movement, settled Human or Agent HTTP 402 payment, and
          blocked guardrail attempt with plain-language explanations.
        </p>
      </section>

      <FlowSummaryStrip
        settledVolumeBaseUnits={summary.settledVolumeBaseUnits}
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
