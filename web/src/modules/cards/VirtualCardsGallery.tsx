"use client";

import Link from "next/link";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import { KyrinPlusIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { AgentKeyRevealModal } from "@/modules/wallet/_components/AgentKeyRevealModal";
import { IssueCardModal } from "@/modules/wallet/_components/IssueCardModal";
import { CardsFilterToolbar } from "./_components/CardsFilterToolbar";
import { useVirtualCardsGallery } from "./_hooks/useVirtualCardsGallery";

export function VirtualCardsGallery() {
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    totalCardsCount,
    filteredCount,
    visibleCards,
    hasMore,
    isLoadingMore,
    loadMore,
    sentinelRef,
    searchQuery,
    setSearchQuery,
    typeFilter,
    setTypeFilter,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    hasActiveFilters,
    resetFilters,
    issueModalOpen,
    setIssueModalOpen,
    ephemeralAgentKey,
    clearEphemeralAgentKey,
    signIn,
    handleIssueCard,
  } = useVirtualCardsGallery();

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-20 w-full" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="aspect-[1.586/1] w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/agent.png"
        illustrationAlt="Kyrin virtual cards illustration"
        title="Sign in to manage Virtual Cards"
        description="Issue Human Cards for checkout or Agent Cards for HTTP 402 flows directly against your shared Treasury."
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
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
            Virtual Cards
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Select any virtual card to inspect limits, freeze, revoke, or view its spending history.
          </p>
        </div>

        <Button
          type="button"
          variant="charcoal"
          size="sm"
          onClick={() => setIssueModalOpen(true)}
        >
          <KyrinPlusIcon size={14} />
          <span>Issue Virtual Card</span>
        </Button>
      </div>

      {/* Real Modern Filter Toolbar */}
      <CardsFilterToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        typeFilter={typeFilter}
        onTypeChange={setTypeFilter}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        sortBy={sortBy}
        onSortChange={setSortBy}
        hasActiveFilters={hasActiveFilters}
        onReset={resetFilters}
        showingCount={visibleCards.length}
        filteredCount={filteredCount}
      />

      {/* Standalone Physical Virtual Cards Grid — ZERO outer wrapper borders */}
      {totalCardsCount === 0 ? (
        <EmptyState
          illustration="/brand/illustrations/agent.png"
          illustrationAlt="Kyrin virtual card illustration"
          title="No Virtual Cards issued yet"
          description="Create your first Human Card for checkout or an Agent Card with browser-generated x402 signing keys."
          action={
            <Button
              type="button"
              variant="charcoal"
              onClick={() => setIssueModalOpen(true)}
            >
              Issue Virtual Card
            </Button>
          }
        />
      ) : visibleCards.length === 0 ? (
        <div className="rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-[#111318]">
            No cards match your current filters
          </p>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            Try clearing your search query or switching rail and status selectors back to all.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={resetFilters}
          >
            Reset all filters
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {visibleCards.map(({ card, status }) => (
              <Link
                key={card.id}
                href={`/cards/${card.id}`}
                aria-label={`Open ${card.label} details`}
                className="block rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22] focus-visible:ring-offset-4"
              >
                <PhysicalVirtualCard card={card} status={status} />
              </Link>
            ))}
          </div>

          {/* Scroll-triggered Lazy Load Sentinel */}
          <div
            ref={sentinelRef}
            className="flex flex-col items-center justify-center pt-4"
          >
            {hasMore ? (
              <div className="flex flex-col items-center gap-3">
                {isLoadingMore ? (
                  <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    <SkeletonBlock className="aspect-[1.586/1] w-full" />
                    <SkeletonBlock className="hidden aspect-[1.586/1] w-full sm:block" />
                    <SkeletonBlock className="hidden aspect-[1.586/1] w-full xl:block" />
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={loadMore}
                  >
                    Load more cards ({filteredCount - visibleCards.length} remaining)
                  </Button>
                )}
              </div>
            ) : (
              filteredCount > 8 && (
                <p className="font-mono text-[11px] text-[#878E9E]">
                  All {filteredCount} virtual cards loaded
                </p>
              )
            )}
          </div>
        </>
      )}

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
