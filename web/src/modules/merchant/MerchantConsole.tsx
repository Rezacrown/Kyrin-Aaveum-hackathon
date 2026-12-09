"use client";

import { useMemo } from "react";
import Link from "next/link";
import { KyrinCodeIcon } from "@/components/icons/KyrinIcons";
import {
  KyrinArrowRightIcon,
  KyrinLinkIcon,
  KyrinPlusIcon,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { HelpTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useKyrinStore } from "@/store/useKyrinStore";
import { buildOverviewAnalytics } from "@/utils/analytics";
import { formatTusd8 } from "@/utils/currency";
import { CreateChargeModal } from "./_components/CreateChargeModal";
import { MerchantOnboardingCard } from "./_components/MerchantOnboardingCard";
import { MerchantRevenueChart } from "./_components/MerchantRevenueChart";
import { useMerchantConsole } from "./_hooks/useMerchantConsole";

export function MerchantConsole() {
  const moneyFlow = useKyrinStore((s) => s.moneyFlow);
  const cards = useKyrinStore((s) => s.cards);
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
    createChargeOpen,
    setCreateChargeOpen,
    banner,
    clearBanner,
    signIn,
    handleRegisterMerchant,
    handleCreateCharge,
  } = useMerchantConsole();

  const analytics = useMemo(
    () =>
      buildOverviewAnalytics(
        moneyFlow,
        stats.merchantCharges,
        cards,
        treasury.vaultBalanceBaseUnits,
        14
      ),
    [moneyFlow, stats.merchantCharges, cards, treasury.vaultBalanceBaseUnits]
  );

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-44 w-full" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Editorial illustration of Kyrin merchant checkout terminal"
        title="Sign in to open Merchant Overview"
        description="Register a verified @handle in MerchantRegistry, track net settlement revenue, and issue unified Hosted Checkout + HTTP 402 charges."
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

      {/* Verified @handle CoP Profile / Onboarding */}
      <MerchantOnboardingCard
        merchant={merchant}
        defaultPayoutAddress={session.ownerAddress}
        busy={pendingAction === "registerMerchant"}
        onRegister={handleRegisterMerchant}
        onOpenCreateCharge={() => setCreateChargeOpen(true)}
      />

      {merchant && (
        <>
          {/* Unified Hairline KPI + Chart.js Merchant Revenue Panel */}
          <section className="overflow-hidden rounded-[22px] border border-[#EAECEE] bg-white">
            <div className="border-b border-[#EAECEE] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13px] font-medium text-[#4F5666]">
                      Net Merchant Revenue (14D)
                    </p>
                    <HelpTooltip
                      title="100% Net Subtotal Settlement"
                      content="You keep 100% of every listed Charge subtotal. Kyrin's 0.50% platform fee is added on top and paid by the spender."
                    />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="font-display text-[34px] font-medium leading-none tracking-[-0.04em] tabular-nums text-[#111318]">
                      {formatTusd8(stats.totalNetBaseUnits)}
                    </span>
                    <span className="font-mono text-[14px] text-[#6B7280]">
                      tUSD8
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateChargeOpen(true)}
                >
                  <KyrinPlusIcon size={14} />
                  <span>New Payment Link</span>
                </Button>
              </div>

              <div className="mt-5">
                <MerchantRevenueChart
                  labels={analytics.labels}
                  values={analytics.merchantDailyRevenue}
                />
              </div>
            </div>

            <dl className="grid grid-cols-1 divide-y divide-[#EAECEE] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-5 sm:px-6">
                <dt className="text-[12.5px] text-[#6B7280]">
                  Human Checkout Revenue
                </dt>
                <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
                  {formatTusd8(stats.humanNetBaseUnits)}{" "}
                  <span className="font-mono text-[12px] font-normal text-[#878E9E]">
                    tUSD8
                  </span>
                </dd>
              </div>
              <div className="p-5 sm:px-6">
                <dt className="text-[12.5px] text-[#6B7280]">
                  Agent HTTP 402 Revenue
                </dt>
                <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
                  {formatTusd8(stats.agentNetBaseUnits)}{" "}
                  <span className="font-mono text-[12px] font-normal text-[#878E9E]">
                    tUSD8
                  </span>
                </dd>
              </div>
              <div className="p-5 sm:px-6">
                <dt className="text-[12.5px] text-[#6B7280]">
                  Open Payment Links
                </dt>
                <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
                  {stats.openCount}
                </dd>
              </div>
            </dl>
          </section>

          {/* Clean Sub-Page Shortcuts */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Link
              href="/merchant/analytics"
              className="group flex items-center justify-between rounded-2xl border border-[#EAECEE] bg-white p-5 transition-colors hover:border-[#E6DBA8] hover:bg-[#FFFCEB]/40"
            >
              <div>
                <p className="text-[15px] font-medium text-[#111318]">
                  Income Analytics
                </p>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  Filter revenue by timeframe, token &amp; network
                </p>
              </div>
              <KyrinArrowRightIcon
                size={16}
                className="shrink-0 text-[#878E9E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111318]"
              />
            </Link>

            <Link
              href="/merchant/charges"
              className="group flex items-center justify-between rounded-2xl border border-[#EAECEE] bg-white p-5 transition-colors hover:border-[#E6DBA8] hover:bg-[#FFFCEB]/40"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EFE7C8] bg-[#FFFCEB] text-[#111318]">
                  <KyrinLinkIcon size={17} />
                </div>
                <div>
                  <p className="text-[15px] font-medium text-[#111318]">
                    Payment Links
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                    {stats.merchantCharges.length} links &amp; x402 quotes
                  </p>
                </div>
              </div>
              <KyrinArrowRightIcon
                size={16}
                className="shrink-0 text-[#878E9E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111318]"
              />
            </Link>

            <Link
              href="/merchant/developers"
              className="group flex items-center justify-between rounded-2xl border border-[#EAECEE] bg-white p-5 transition-colors hover:border-[#E6DBA8] hover:bg-[#FFFCEB]/40"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAECEE] bg-[#FAFAFA] text-[#111318]">
                  <KyrinCodeIcon size={17} />
                </div>
                <div>
                  <p className="text-[15px] font-medium text-[#111318]">
                    Developers
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                    {apiKeys.filter((k) => !k.revokedAt).length} API keys · {webhooks.length} webhooks
                  </p>
                </div>
              </div>
              <KyrinArrowRightIcon
                size={16}
                className="shrink-0 text-[#878E9E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111318]"
              />
            </Link>
          </div>

          <CreateChargeModal
            open={createChargeOpen}
            feeBps={treasury.feeBps}
            busy={pendingAction === "createCharge"}
            onClose={() => setCreateChargeOpen(false)}
            onSubmit={handleCreateCharge}
          />
        </>
      )}
    </div>
  );
}
