"use client";

import Link from "next/link";
import { KyrinCloseIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { ChargesTable } from "./_components/ChargesTable";
import { CreateChargeModal } from "./_components/CreateChargeModal";
import { DeveloperSettingsPanel } from "./_components/DeveloperSettingsPanel";
import { MerchantOnboardingCard } from "./_components/MerchantOnboardingCard";
import { RevenueOverview } from "./_components/RevenueOverview";
import { useMerchantConsole } from "./_hooks/useMerchantConsole";

export function MerchantConsole() {
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    merchant,
    apiKeys,
    webhooks,
    stats,
    activeAgentCard,
    ephemeralApiKey,
    clearEphemeralApiKey,
    createChargeOpen,
    setCreateChargeOpen,
    banner,
    clearBanner,
    signIn,
    handleRegisterMerchant,
    updateWebhook,
    createApiKey,
    revokeApiKey,
    handleCreateCharge,
    handleSettleViaAgentDemo,
  } = useMerchantConsole();

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-44" />
        <SkeletonBlock className="h-28" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Editorial illustration of Kyrin merchant checkout terminal"
        title="Sign in with Privy to manage your Merchant Console"
        description="Register a verified @handle, generate API keys, and create Charges serving both humans and AI agents."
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
      <MerchantOnboardingCard
        merchant={merchant}
        defaultPayoutAddress={session.ownerAddress}
        busy={pendingAction === "registerMerchant"}
        onRegister={handleRegisterMerchant}
        onOpenCreateCharge={() => setCreateChargeOpen(true)}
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
            <p className="text-[13.5px]">
              {banner.detail}{" "}
              <Link
                href="/activity"
                className="font-medium underline underline-offset-2"
              >
                View Money Flow →
              </Link>
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={clearBanner}
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
          >
            <KyrinCloseIcon size={14} />
          </button>
        </div>
      )}

      {merchant && (
        <>
          <RevenueOverview
            totalNetBaseUnits={stats.totalNetBaseUnits}
            humanNetBaseUnits={stats.humanNetBaseUnits}
            agentNetBaseUnits={stats.agentNetBaseUnits}
            openCount={stats.openCount}
          />

          <ChargesTable
            charges={stats.merchantCharges}
            activeAgentCard={activeAgentCard}
            pendingAction={pendingAction}
            onOpenCreate={() => setCreateChargeOpen(true)}
            onRunAgentDemo={(chargeId, maxFee) =>
              void handleSettleViaAgentDemo(chargeId, maxFee)
            }
          />

          <DeveloperSettingsPanel
            merchant={merchant}
            apiKeys={apiKeys}
            webhooks={webhooks}
            ephemeralApiKey={ephemeralApiKey}
            pendingAction={pendingAction}
            onCreateApiKey={createApiKey}
            onRevokeApiKey={revokeApiKey}
            onClearEphemeralApiKey={clearEphemeralApiKey}
            onUpdateWebhook={updateWebhook}
          />
        </>
      )}

      <CreateChargeModal
        open={createChargeOpen}
        feeBps={treasury.feeBps}
        busy={pendingAction === "createCharge"}
        onClose={() => setCreateChargeOpen(false)}
        onSubmit={handleCreateCharge}
      />
    </div>
  );
}
