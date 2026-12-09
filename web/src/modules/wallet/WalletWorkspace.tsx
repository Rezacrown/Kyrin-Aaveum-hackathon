"use client";

import Link from "next/link";
import { KyrinCloseIcon, KyrinPlusIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { AgentKeyRevealModal } from "./_components/AgentKeyRevealModal";
import { IssueCardModal } from "./_components/IssueCardModal";
import { TreasuryHeader } from "./_components/TreasuryHeader";
import { TreasuryTransferModal } from "./_components/TreasuryTransferModal";
import { VirtualCardGrid } from "./_components/VirtualCardGrid";
import { type CardFilter, useWalletWorkspace } from "./_hooks/useWalletWorkspace";

export function WalletWorkspace() {
  const {
    gridRef,
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    filteredCards,
    counts,
    filter,
    setFilter,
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
    handleToggleFreeze,
    handleRevoke,
    handleTestAgentX402,
  } = useWalletWorkspace();

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-56" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-72" />
          <SkeletonBlock className="h-72" />
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/treasury.png"
        illustrationAlt="Editorial illustration of Kyrin Treasury vault"
        title="Sign in with Privy to access your Treasury"
        description="Connect with email, passkey, or an external wallet. Your embedded QDay Aevum account starts ready to transact with 0 tQDAY gas."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              variant="charcoal"
              onClick={() => void signIn("email")}
            >
              Sign in with Email (Privy Mock)
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void signIn("wallet")}
            >
              Connect EVM Wallet
            </Button>
          </div>
        }
      />
    );
  }

  const filterTabs: { id: CardFilter; label: string; count: number }[] = [
    { id: "ALL", label: "All Cards", count: counts.all },
    { id: "HUMAN", label: "Human Cards", count: counts.human },
    { id: "AGENT", label: "Agent Cards", count: counts.agent },
  ];

  return (
    <div className="space-y-8">
      <TreasuryHeader
        treasury={treasury}
        session={session}
        onOpenDeposit={() => setTransferMode("deposit")}
        onOpenWithdraw={() => setTransferMode("withdraw")}
        onOpenIssueCard={() => setIssueModalOpen(true)}
      />

      {banner && (
        <div
          role="status"
          className={cn(
            "flex items-start justify-between gap-4 rounded-2xl border px-5 py-4",
            banner.tone === "declined"
              ? "border-[#FECACA] bg-[#FEF2F2]/80 text-[#991B1B]"
              : "border-[#D5E7DA] bg-[#F7FCF8] text-[#14532D]"
          )}
        >
          <div className="space-y-0.5">
            <p className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em]">
              {banner.title}
            </p>
            <p className="text-[13.5px] leading-[1.5]">
              {banner.detail}{" "}
              <Link
                href="/activity"
                className="font-medium underline underline-offset-2"
              >
                Inspect in Money Flow →
              </Link>
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={clearBanner}
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
          >
            <KyrinCloseIcon size={14} />
          </button>
        </div>
      )}

      {/* Virtual Cards Header & Filter */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAECEE] pb-4">
          <div>
            <h2 className="font-display text-[24px] font-normal tracking-[-0.03em] text-[#111318]">
              Virtual Cards
            </h2>
            <p className="mt-1 text-[14px] text-[#4F5666]">
              Scoped rules drawing from your shared Treasury. Click any Agent
              Card test button to inspect live HTTP 402 guardrails.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter virtual cards"
            className="flex items-center gap-1 rounded-full border border-[#EAECEE] bg-[#FAFAFA] p-1"
          >
            {filterTabs.map((tab) => {
              const selected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors",
                    selected
                      ? "bg-[#181B22] text-white"
                      : "text-[#4F5666] hover:text-[#111318]"
                  )}
                >
                  {tab.label}{" "}
                  <span
                    className={cn(
                      "ml-1 font-mono text-[11px]",
                      selected ? "text-white/75" : "text-[#878E9E]"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div ref={gridRef}>
          {filteredCards.length === 0 ? (
            <EmptyState
              illustration="/brand/illustrations/mascot.png"
              illustrationAlt="Editorial illustration of Kyrin goose mascot holding a virtual card"
              title="No Virtual Cards issued yet"
              description="Issue a Human Card for Verified Checkout or an Agent Card with strict per-tx and daily caps to let agents pay HTTP 402 endpoints safely."
              action={
                <Button
                  type="button"
                  variant="charcoal"
                  onClick={() => setIssueModalOpen(true)}
                  className="gap-1.5"
                >
                  <KyrinPlusIcon size={15} />
                  <span>Issue First Virtual Card</span>
                </Button>
              }
            />
          ) : (
            <VirtualCardGrid
              cards={filteredCards}
              pendingAction={pendingAction}
              onToggleFreeze={(id, freeze, label) =>
                void handleToggleFreeze(id, freeze, label)
              }
              onRevoke={(id, label) => void handleRevoke(id, label)}
              onTestAgentX402={(id, scenario) =>
                void handleTestAgentX402(id, scenario)
              }
            />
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
