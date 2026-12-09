import type { Charge, MoneyFlowEntry, VirtualCard } from "../types/kyrin";
import { deriveCardStatus } from "./currency";

export type ChartRangeDays = 7 | 14 | 30;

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

/**
 * Pure deterministic calculation building Chart.js time-series & KPIs from store snapshot.
 */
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

  // Reconstruct historical balance curve walking backwards from live Treasury balance
  const currentBalance = toTusd8Number(currentVaultBaseUnits);
  const cumulativeBalanceSeries = new Array<number>(orderedKeys.length).fill(0);
  let running = currentBalance;
  for (let i = orderedKeys.length - 1; i >= 0; i -= 1) {
    cumulativeBalanceSeries[i] = Math.max(0, Number(running.toFixed(2)));
    const delta = buckets.get(orderedKeys[i])?.treasuryNetDeltaTusd8 ?? 0;
    running -= delta;
  }

  // Merchant settled revenue per day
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
    Number((buckets.get(k)!.humanSpendTusd8).toFixed(3))
  );
  const agentSeries = orderedKeys.map((k) =>
    Number((buckets.get(k)!.agentSpendTusd8).toFixed(3))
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
