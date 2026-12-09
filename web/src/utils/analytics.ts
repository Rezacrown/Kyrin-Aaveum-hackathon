import type { Charge, MoneyFlowEntry, VirtualCard } from "../types/kyrin";
import { deriveCardStatus } from "./currency";
import type { SettlementNetworkId, SettlementTokenSymbol } from "./tokens";

export type ChartRangeDays = 7 | 14 | 30;
export type AnalyticsTokenFilter = "ALL" | SettlementTokenSymbol;
export type AnalyticsNetworkFilter = "ALL" | SettlementNetworkId;

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  spendTusd8: number;
  humanSpendTusd8: number;
  agentSpendTusd8: number;
  treasuryNetDeltaTusd8: number;
  settledCount: number;
  declinedCount: number;
}

export interface OverviewAnalytics {
  labels: string[];
  humanSeries: number[];
  agentSeries: number[];
  cumulativeBalanceSeries: number[];
  merchantDailyRevenue: number[];
  totalSettledVolumeBaseUnits: string;
  humanSettledVolumeBaseUnits: string;
  agentSettledVolumeBaseUnits: string;
  totalSettledCount: number;
  totalDeclinedCount: number;
  guardrailPassRate: number;
  activeCardsCount: number;
  activeHumanCardsCount: number;
  activeAgentCardsCount: number;
}

export interface MerchantAnalyticsResult {
  labels: string[];
  dailyNetIncome: number[];
  dailyHumanIncome: number[];
  dailyAgentIncome: number[];
  netIncomeBaseUnits: string;
  grossVolumeBaseUnits: string;
  humanIncomeBaseUnits: string;
  agentIncomeBaseUnits: string;
  platformFeesPaidByPayersBaseUnits: string;
  settledCount: number;
  openCount: number;
  expiredCount: number;
  completionRate: number;
  averageOrderBaseUnits: string;
  filteredCharges: Charge[];
  isMainnetPreviewFilter: boolean;
}

function toTusd8Number(baseUnits: string | bigint | undefined): number {
  if (!baseUnits) return 0;
  const val = typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits);
  return Number(val) / 1_000_000;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function buildOverviewAnalytics(
  moneyFlow: MoneyFlowEntry[],
  charges: Charge[],
  cards: VirtualCard[],
  currentVaultBaseUnits: string,
  days: ChartRangeDays = 14,
  nowMs: number = Date.now()
): OverviewAnalytics {
  const buckets = new Map<string, DailySeriesPoint>();
  const orderedKeys: string[] = [];

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 86_400_000);
    const key = dayKey(d);
    orderedKeys.push(key);
    buckets.set(key, {
      dateKey: key,
      label: formatShortDate(d),
      spendTusd8: 0,
      humanSpendTusd8: 0,
      agentSpendTusd8: 0,
      treasuryNetDeltaTusd8: 0,
      settledCount: 0,
      declinedCount: 0,
    });
  }

  let totalSettled = 0n;
  let humanSettled = 0n;
  let agentSettled = 0n;
  let totalSettledCount = 0;
  let totalDeclinedCount = 0;

  for (const entry of moneyFlow) {
    const d = new Date(entry.timestamp);
    const bucket = buckets.get(dayKey(d));
    const totalBig = BigInt(entry.totalBaseUnits || "0");
    const totalNum = toTusd8Number(totalBig);

    if (entry.kind === "CHARGE_SETTLED") {
      totalSettled += totalBig;
      totalSettledCount += 1;
      if (entry.cardType === "AGENT") agentSettled += totalBig;
      else humanSettled += totalBig;

      if (bucket) {
        bucket.spendTusd8 += totalNum;
        if (entry.cardType === "AGENT") bucket.agentSpendTusd8 += totalNum;
        else bucket.humanSpendTusd8 += totalNum;
        bucket.treasuryNetDeltaTusd8 -= totalNum;
        bucket.settledCount += 1;
      }
    } else if (entry.kind === "CHARGE_DECLINED") {
      totalDeclinedCount += 1;
      if (bucket) bucket.declinedCount += 1;
    } else if (entry.kind === "TREASURY_DEPOSIT") {
      if (bucket) bucket.treasuryNetDeltaTusd8 += totalNum;
    } else if (entry.kind === "TREASURY_WITHDRAW") {
      if (bucket) bucket.treasuryNetDeltaTusd8 -= totalNum;
    }
  }

  const currentBalance = toTusd8Number(currentVaultBaseUnits);
  const cumulativeBalanceSeries = new Array<number>(orderedKeys.length).fill(0);
  let running = currentBalance;
  for (let i = orderedKeys.length - 1; i >= 0; i -= 1) {
    cumulativeBalanceSeries[i] = Math.max(0, Number(running.toFixed(2)));
    const delta = buckets.get(orderedKeys[i])?.treasuryNetDeltaTusd8 ?? 0;
    running -= delta;
  }

  const merchantDailyMap = new Map<string, number>();
  for (const ch of charges) {
    if (ch.status !== "SETTLED" || !ch.settledAt) continue;
    const key = dayKey(new Date(ch.settledAt));
    if (!buckets.has(key)) continue;
    merchantDailyMap.set(
      key,
      (merchantDailyMap.get(key) ?? 0) + toTusd8Number(ch.subtotalBaseUnits)
    );
  }

  const labels = orderedKeys.map((k) => buckets.get(k)!.label);
  const humanSeries = orderedKeys.map((k) =>
    Number(buckets.get(k)!.humanSpendTusd8.toFixed(3))
  );
  const agentSeries = orderedKeys.map((k) =>
    Number(buckets.get(k)!.agentSpendTusd8.toFixed(3))
  );
  const merchantDailyRevenue = orderedKeys.map((k) =>
    Number((merchantDailyMap.get(k) ?? 0).toFixed(3))
  );

  const attempts = totalSettledCount + totalDeclinedCount;
  const guardrailPassRate =
    attempts > 0 ? Math.round((totalSettledCount / attempts) * 100) : 100;

  let activeCardsCount = 0;
  let activeHumanCardsCount = 0;
  let activeAgentCardsCount = 0;

  for (const card of cards) {
    if (deriveCardStatus(card, nowMs) === "ACTIVE") {
      activeCardsCount += 1;
      if (card.cardType === "AGENT") activeAgentCardsCount += 1;
      else activeHumanCardsCount += 1;
    }
  }

  return {
    labels,
    humanSeries,
    agentSeries,
    cumulativeBalanceSeries,
    merchantDailyRevenue,
    totalSettledVolumeBaseUnits: totalSettled.toString(),
    humanSettledVolumeBaseUnits: humanSettled.toString(),
    agentSettledVolumeBaseUnits: agentSettled.toString(),
    totalSettledCount,
    totalDeclinedCount,
    guardrailPassRate,
    activeCardsCount,
    activeHumanCardsCount,
    activeAgentCardsCount,
  };
}

/**
 * Pure deterministic analytics builder for the dedicated Merchant Analytics page
 * supporting Timeframe (7D/14D/30D), Token, and Network filters.
 */
export function buildMerchantAnalytics(
  charges: Charge[],
  days: ChartRangeDays,
  tokenFilter: AnalyticsTokenFilter,
  networkFilter: AnalyticsNetworkFilter,
  nowMs: number = Date.now()
): MerchantAnalyticsResult {
  const orderedKeys: string[] = [];
  const labelMap = new Map<string, string>();
  const humanMap = new Map<string, number>();
  const agentMap = new Map<string, number>();

  const cutoffMs = nowMs - days * 86_400_000;

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 86_400_000);
    const key = dayKey(d);
    orderedKeys.push(key);
    labelMap.set(key, formatShortDate(d));
    humanMap.set(key, 0);
    agentMap.set(key, 0);
  }

  const isMainnetPreviewFilter =
    (tokenFilter !== "ALL" && tokenFilter !== "tUSD8") ||
    (networkFilter !== "ALL" && networkFilter !== "qday-aevum");

  const filteredCharges = isMainnetPreviewFilter
    ? []
    : charges.filter((ch) => {
        const refTime = Date.parse(ch.settledAt ?? ch.createdAt);
        return Number.isNaN(refTime) ? true : refTime >= cutoffMs;
      });

  let netIncome = 0n;
  let grossVolume = 0n;
  let humanIncome = 0n;
  let agentIncome = 0n;
  let feesByPayers = 0n;
  let settledCount = 0;
  let openCount = 0;
  let expiredCount = 0;

  for (const ch of filteredCharges) {
    if (ch.status === "SETTLED") {
      settledCount += 1;
      const sub = BigInt(ch.subtotalBaseUnits);
      const fee = BigInt(ch.platformFeeBaseUnits);
      const tot = BigInt(ch.totalBaseUnits);
      netIncome += sub;
      grossVolume += tot;
      feesByPayers += fee;

      if (ch.cardType === "AGENT") agentIncome += sub;
      else humanIncome += sub;

      const key = dayKey(new Date(ch.settledAt ?? ch.createdAt));
      if (humanMap.has(key)) {
        const subNum = toTusd8Number(sub);
        if (ch.cardType === "AGENT") {
          agentMap.set(key, (agentMap.get(key) ?? 0) + subNum);
        } else {
          humanMap.set(key, (humanMap.get(key) ?? 0) + subNum);
        }
      }
    } else if (ch.status === "OPEN") {
      openCount += 1;
    } else {
      expiredCount += 1;
    }
  }

  const totalCount = settledCount + openCount + expiredCount;
  const completionRate =
    totalCount > 0 ? Math.round((settledCount / totalCount) * 100) : 0;
  const avgOrder = settledCount > 0 ? netIncome / BigInt(settledCount) : 0n;

  const labels = orderedKeys.map((k) => labelMap.get(k)!);
  const dailyHumanIncome = orderedKeys.map((k) =>
    Number((humanMap.get(k) ?? 0).toFixed(3))
  );
  const dailyAgentIncome = orderedKeys.map((k) =>
    Number((agentMap.get(k) ?? 0).toFixed(3))
  );
  const dailyNetIncome = orderedKeys.map((_, idx) =>
    Number((dailyHumanIncome[idx] + dailyAgentIncome[idx]).toFixed(3))
  );

  return {
    labels,
    dailyNetIncome,
    dailyHumanIncome,
    dailyAgentIncome,
    netIncomeBaseUnits: netIncome.toString(),
    grossVolumeBaseUnits: grossVolume.toString(),
    humanIncomeBaseUnits: humanIncome.toString(),
    agentIncomeBaseUnits: agentIncome.toString(),
    platformFeesPaidByPayersBaseUnits: feesByPayers.toString(),
    settledCount,
    openCount,
    expiredCount,
    completionRate,
    averageOrderBaseUnits: avgOrder.toString(),
    filteredCharges,
    isMainnetPreviewFilter,
  };
}
