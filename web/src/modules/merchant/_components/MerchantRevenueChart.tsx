"use client";

import { useMemo } from "react";
import { Line } from "react-chartjs-2";
import type { ChartData, ChartOptions } from "chart.js";
import { ensureChartJsRegistered, KYRIN_CHART_COLORS } from "@/lib/chartSetup";

ensureChartJsRegistered();

export function MerchantRevenueChart({
  labels,
  values,
}: {
  labels: string[];
  values: number[];
}) {
  const data = useMemo<ChartData<"line">>(
    () => ({
      labels,
      datasets: [
        {
          label: "Net Merchant Revenue (tUSD8)",
          data: values,
          borderColor: KYRIN_CHART_COLORS.charcoal,
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: "#FFFFFF",
          pointBorderColor: KYRIN_CHART_COLORS.charcoal,
          pointBorderWidth: 1.8,
          pointHoverRadius: 5,
          tension: 0.3,
          fill: true,
          backgroundColor: (ctx) => {
            const { ctx: c, chartArea } = ctx.chart;
            if (!chartArea) return "rgba(255, 243, 183, 0.3)";
            const grad = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            grad.addColorStop(0, "rgba(255, 243, 183, 0.55)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
            return grad;
          },
        },
      ],
    }),
    [labels, values]
  );

  const options = useMemo<ChartOptions<"line">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: KYRIN_CHART_COLORS.tooltipBg,
          titleColor: KYRIN_CHART_COLORS.tooltipMuted,
          bodyColor: KYRIN_CHART_COLORS.tooltipText,
          padding: 10,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            label: (ctx) => `${Number(ctx.parsed.y ?? 0).toFixed(2)} tUSD8 net`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: KYRIN_CHART_COLORS.tickInk, font: { size: 11 }, maxTicksLimit: 7 },
        },
        y: {
          grid: { color: KYRIN_CHART_COLORS.gridLine },
          border: { display: false },
          ticks: {
            color: KYRIN_CHART_COLORS.tickInk,
            font: { size: 11 },
            maxTicksLimit: 4,
            callback: (v) => `$${v}`,
          },
        },
      },
    }),
    []
  );

  return (
    <div className="h-[220px] w-full">
      <Line data={data} options={options} />
    </div>
  );
}
