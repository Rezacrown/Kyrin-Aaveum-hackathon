"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  KyrinNetworkMark,
  KyrinPlusIcon,
  KyrinTokenMark,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { HelpTooltip } from "@/components/ui/tooltip";
import {
  buildMerchantAnalytics,
  type AnalyticsNetworkFilter,
  type AnalyticsTokenFilter,
  type ChartRangeDays,
} from "@/utils/analytics";
import { formatDateTime, formatTusd8 } from "@/utils/currency";
import { SETTLEMENT_NETWORKS, SETTLEMENT_TOKENS } from "@/utils/tokens";
import { CreateChargeModal } from "./_components/CreateChargeModal";
import {
  MerchantChannelBarChart,
  MerchantIncomeLineChart,
  MerchantMixDoughnut,
} from "./_components/MerchantAnalyticsCharts";
import { useMerchantConsole } from "./_hooks/useMerchantConsole";

export function MerchantAnalyticsWorkspace() {
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    merchant,
    stats,
    createChargeOpen,
    setCreateChargeOpen,
    signIn,
    handleCreateCharge,
  } = useMerchantConsole();

  const [rangeDays, setRangeDays] = useState<ChartRangeDays>(14);
  const [tokenFilter, setTokenFilter] = useState<AnalyticsTokenFilter>("ALL");
  const [networkFilter, setNetworkFilter] = useState<AnalyticsNetworkFilter>("ALL");

  const analytics = useMemo(
    () =>
      buildMerchantAnalytics(
        stats.merchantCharges,
        rangeDays,
        tokenFilter,
        networkFilter
      ),
    [stats.merchantCharges, rangeDays, tokenFilter, networkFilter]
  );

  const settledCharges = useMemo(
    () => analytics.filteredCharges.filter((c) => c.status === "SETTLED"),
    [analytics.filteredCharges]
  );

  const activeTokens = SETTLEMENT_TOKENS.filter((t) => t.status === "ACTIVE");
  const upcomingTokens = SETTLEMENT_TOKENS.filter((t) => t.status === "MAINNET_READY");
  const activeNetworks = SETTLEMENT_NETWORKS.filter((n) => n.status === "ACTIVE");
  const upcomingNetworks = SETTLEMENT_NETWORKS.filter((n) => n.status === "MAINNET_READY");

  const humanNum = Number(BigInt(analytics.humanIncomeBaseUnits)) / 1_000_000;
  const agentNum = Number(BigInt(analytics.agentIncomeBaseUnits)) / 1_000_000;
  const totalMix = humanNum + agentNum;
  const humanPct = totalMix > 0 ? Math.round((humanNum / totalMix) * 100) : 0;
  const agentPct = totalMix > 0 ? 100 - humanPct : 0;

  const hasCustomFilters =
    rangeDays !== 14 || tokenFilter !== "ALL" || networkFilter !== "ALL";

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-16 w-full" />
        <SkeletonBlock className="h-[420px] w-full" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Kyrin merchant income analytics"
        title="Sign in to view Merchant Analytics"
        description="Track net income, channel splits between Human Checkout and AI Agents, and multi-network settlement readiness."
        action={
          <Button type="button" variant="charcoal" onClick={() => void signIn("email")}>
            Sign in with Privy
          </Button>
        }
      />
    );
  }

  if (!merchant) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Kyrin merchant onboarding"
        title="Register your merchant @handle first"
        description="Complete your verified merchant registration on Merchant Overview to track sales income and analytics."
        action={
          <Button asChild variant="charcoal" size="sm">
            <Link href="/merchant">Go to Merchant Overview</Link>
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
            Income Analytics
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Net sales revenue, payment conversion, and settlement rails for{" "}
            <span className="font-mono text-[13px] font-medium text-[#111318]">
              @{merchant.handle}
            </span>
            .
          </p>
        </div>

        <Button
          type="button"
          variant="charcoal"
          size="sm"
          onClick={() => setCreateChargeOpen(true)}
        >
          <KyrinPlusIcon size={14} />
          <span>Create Payment Link</span>
        </Button>
      </div>

      {/* Multi-Dimensional Filter Toolbar (Timeframe · Token · Network) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA]/75 p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3">
          {/* Timeframe Filter */}
          <Select
            value={String(rangeDays)}
            onValueChange={(v) => setRangeDays(Number(v) as ChartRangeDays)}
          >
            <SelectTrigger aria-label="Filter timeframe">
              <SelectValue placeholder="Timeframe" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
            </SelectContent>
          </Select>

          {/* Token Filter (Live active vs disabled Coming Soon on Mainnet) */}
          <Select
            value={tokenFilter}
            onValueChange={(v) => setTokenFilter(v as AnalyticsTokenFilter)}
          >
            <SelectTrigger aria-label="Filter settlement token">
              <SelectValue placeholder="All Tokens" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="ALL">All Live Tokens</SelectItem>
                {activeTokens.map((t) => (
                  <SelectItem key={t.symbol} value={t.symbol}>
                    <span className="inline-flex items-center gap-2">
                      <KyrinTokenMark symbol={t.symbol} size={16} />
                      <span className="font-medium">{t.symbol}</span>
                      <span className="rounded-full bg-[#EAF7EE] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#15803D]">
                        Live
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel>Coming soon on Mainnet</SelectLabel>
                {upcomingTokens.map((t) => (
                  <SelectItem
                    key={t.symbol}
                    value={t.symbol}
                    disabled
                    className="cursor-not-allowed opacity-55"
                  >
                    <span className="inline-flex items-center gap-2">
                      <KyrinTokenMark
                        symbol={t.symbol}
                        size={16}
                        className="grayscale-[55%]"
                      />
                      <span className="text-[#6B7280]">{t.symbol}</span>
                      <span className="rounded-full bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[9.5px] text-[#6B7280]">
                        Coming soon
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {/* Network Filter (Live active vs disabled Coming Soon on Mainnet) */}
          <Select
            value={networkFilter}
            onValueChange={(v) => setNetworkFilter(v as AnalyticsNetworkFilter)}
          >
            <SelectTrigger aria-label="Filter settlement network">
              <SelectValue placeholder="All Networks" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="ALL">All Live Networks</SelectItem>
                {activeNetworks.map((n) => (
                  <SelectItem key={n.id} value={n.id}>
                    <span className="inline-flex items-center gap-2">
                      <KyrinNetworkMark networkId={n.id} size={16} />
                      <span className="font-medium">{n.shortName}</span>
                      <span className="rounded-full bg-[#EAF7EE] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#15803D]">
                        Live
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel>Coming soon on Mainnet</SelectLabel>
                {upcomingNetworks.map((n) => (
                  <SelectItem
                    key={n.id}
                    value={n.id}
                    disabled
                    className="cursor-not-allowed opacity-55"
                  >
                    <span className="inline-flex items-center gap-2">
                      <KyrinNetworkMark
                        networkId={n.id}
                        size={16}
                        className="grayscale-[55%]"
                      />
                      <span className="text-[#6B7280]">{n.shortName}</span>
                      <span className="rounded-full bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[9.5px] text-[#6B7280]">
                        Coming soon
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {hasCustomFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setRangeDays(14);
              setTokenFilter("ALL");
              setNetworkFilter("ALL");
            }}
            className="shrink-0"
          >
            Reset filters
          </Button>
        )}
      </div>

      {/* Unified Hairline Bento Analytics Card */}
      <section className="overflow-hidden rounded-[22px] border border-[#EAECEE] bg-white">
        <div className="grid grid-cols-1 divide-y divide-[#EAECEE] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left: Daily Net Income Curve */}
          <div className="p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-medium text-[#4F5666]">
                    Net Merchant Income ({rangeDays}D)
                  </p>
                  <HelpTooltip
                    title="100% Net Revenue"
                    content="Exact subtotal deposited to your payout address. The 0.50% platform fee is added on top and paid by the customer."
                  />
                </div>
                <div className="mt-1.5 flex items-baseline gap-2.5">
                  <span className="font-display text-[34px] font-medium leading-none tracking-[-0.04em] tabular-nums text-[#111318]">
                    {formatTusd8(analytics.netIncomeBaseUnits)}
                  </span>
                  <span className="font-mono text-[14px] text-[#6B7280]">
                    tUSD8
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#878E9E]">
                  +{formatTusd8(analytics.platformFeesPaidByPayersBaseUnits)} tUSD8 platform fees covered by payers
                </p>
              </div>

              {/* Single live active token badge */}
              <div className="inline-flex items-center gap-2 rounded-full border border-[#EFE7C8] bg-[#FFFCEB]/80 px-3 py-1">
                <KyrinTokenMark symbol="tUSD8" size={18} />
                <span className="font-mono text-[11.5px] font-medium text-[#111318]">
                  tUSD8
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
              </div>
            </div>

            <div className="mt-5">
              <MerchantIncomeLineChart
                labels={analytics.labels}
                values={analytics.dailyNetIncome}
              />
            </div>
          </div>

          {/* Right: Daily Income Split (Human vs AI Agent) */}
          <div className="p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[13px] font-medium text-[#4F5666]">
                  Income by Payer Channel
                </p>
                <p className="mt-1 text-[12px] text-[#878E9E]">
                  Human Hosted Checkout vs. AI Agent HTTP 402
                </p>
              </div>
            </div>

            <div className="mt-6">
              <MerchantChannelBarChart
                labels={analytics.labels}
                humanValues={analytics.dailyHumanIncome}
                agentValues={analytics.dailyAgentIncome}
              />
            </div>
          </div>
        </div>

        {/* Bottom 4-Column Hairline KPI Strip */}
        <dl className="grid grid-cols-2 divide-y divide-[#EAECEE] border-t border-[#EAECEE] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <dt className="text-[12px] text-[#6B7280]">Completed Payments</dt>
            <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
              {analytics.settledCount}
            </dd>
            <p className="mt-0.5 text-[11.5px] text-[#878E9E]">
              {analytics.openCount} open · {analytics.expiredCount} expired
            </p>
          </div>

          <div className="p-5">
            <dt className="text-[12px] text-[#6B7280]">Completion Rate</dt>
            <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
              {analytics.completionRate}%
            </dd>
            <p className="mt-0.5 text-[11.5px] text-[#878E9E]">
              Paid vs created links
            </p>
          </div>

          <div className="p-5">
            <dt className="text-[12px] text-[#6B7280]">Average Order Value</dt>
            <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
              {formatTusd8(analytics.averageOrderBaseUnits)}
            </dd>
            <p className="mt-0.5 text-[11.5px] text-[#878E9E]">tUSD8 net per payment</p>
          </div>

          <div className="p-5">
            <dt className="text-[12px] text-[#6B7280]">Gross Settled Volume</dt>
            <dd className="mt-1.5 font-display text-[24px] font-medium tabular-nums text-[#111318]">
              {formatTusd8(analytics.grossVolumeBaseUnits)}
            </dd>
            <p className="mt-0.5 text-[11.5px] text-[#878E9E]">Subtotal + 0.50% fee</p>
          </div>
        </dl>
      </section>

      {/* Channel Mix Doughnut + Recent Incoming Sales Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#EAECEE] bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-[17px] font-medium text-[#111318]">
            Revenue Mix
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
            Share of net income across Human &amp; AI Agent checkout rails.
          </p>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <MerchantMixDoughnut humanTusd8={humanNum} agentTusd8={agentNum} />
            <div className="w-full space-y-3.5 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[#111318]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#181B22]" />
                  <span>Human Checkout</span>
                </span>
                <span className="font-mono font-medium tabular-nums text-[#111318]">
                  {humanPct}% · {formatTusd8(analytics.humanIncomeBaseUnits)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[#111318]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E8D17C]" />
                  <span>AI Agent (x402)</span>
                </span>
                <span className="font-mono font-medium tabular-nums text-[#111318]">
                  {agentPct}% · {formatTusd8(analytics.agentIncomeBaseUnits)}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#EAECEE] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#F0F2F5] px-6 py-4">
            <h2 className="font-display text-[17px] font-medium text-[#111318]">
              Recent Incoming Payments ({settledCharges.length})
            </h2>
            <Link
              href="/merchant/charges"
              className="text-[12.5px] font-medium text-[#4F5666] hover:text-[#111318]"
            >
              All Payment Links →
            </Link>
          </div>

          {settledCharges.length === 0 ? (
            <div className="px-6 py-12 text-center text-[13px] text-[#6B7280]">
              No settled incoming payments match the selected filters.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {settledCharges.slice(0, 6).map((ch) => (
                <li
                  key={ch.chargeId}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#FAFAFA]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={ch.status} />
                      <span className="truncate text-[13.5px] font-medium text-[#111318]">
                        {ch.description}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#878E9E]">
                      {ch.cardType === "AGENT" ? "AI Agent x402" : "Human Checkout"} ·{" "}
                      {formatDateTime(ch.settledAt ?? ch.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono text-[13.5px] font-medium tabular-nums text-[#15803D]">
                        +{formatTusd8(ch.subtotalBaseUnits)} tUSD8
                      </p>
                      <p className="font-mono text-[10px] text-[#878E9E]">
                        net income
                      </p>
                    </div>
                    <Link
                      href={`/pay/${encodeURIComponent(ch.chargeId)}`}
                      className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 font-mono text-[11px] text-[#4F5666] hover:bg-[#FFFCEB] hover:text-[#111318]"
                    >
                      Receipt
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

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
