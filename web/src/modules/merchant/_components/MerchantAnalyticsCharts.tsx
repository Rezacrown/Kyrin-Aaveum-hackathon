"use client";

import { useMemo } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import type { ChartData, ChartOptions } from "chart.js";
import { ensureChartJsRegistered, KYRIN_CHART_COLORS } from "@/lib/chartSetup";

ensureChartJsRegistered();

export function MerchantIncomeLineChart({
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
          label: "Net Income (tUSD8)",
          data: values,
          borderColor: KYRIN_CHART_COLORS.charcoal,
          borderWidth: 2,
          pointRadius: 2.5,
          pointBackgroundColor: "#FFFFFF",
          pointBorderColor: KYRIN_CHART_COLORS.charcoal,
          pointBorderWidth: 1.8,
          pointHoverRadius: 5,
          tension: 0.32,
          fill: true,
          backgroundColor: (ctx) => {
            const { ctx: c, chartArea } = ctx.chart;
            if (!chartArea) return "rgba(255, 243, 183, 0.35)";
            const grad = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            grad.addColorStop(0, "rgba(255, 243, 183, 0.58)");
            grad.addColorStop(0.7, "rgba(255, 252, 235, 0.2)");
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
            label: (ctx) => `+${Number(ctx.parsed.y ?? 0).toFixed(2)} tUSD8 net`,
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
          beginAtZero: true,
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
    <div className="h-[225px] w-full">
      <Line data={data} options={options} />
    </div>
  );
}

export function MerchantChannelBarChart({
  labels,
  humanValues,
  agentValues,
}: {
  labels: string[];
  humanValues: number[];
  agentValues: number[];
}) {
  const data = useMemo<ChartData<"bar">>(
    () => ({
      labels,
      datasets: [
        {
          label: "Human Checkout",
          data: humanValues,
          backgroundColor: KYRIN_CHART_COLORS.charcoal,
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 14,
        },
        {
          label: "AI Agent (x402)",
          data: agentValues,
          backgroundColor: "#E4CC76",
          borderColor: "#CBB054",
          borderWidth: 1,
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 14,
        },
      ],
    }),
    [labels, humanValues, agentValues]
  );

  const options = useMemo<ChartOptions<"bar">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: true,
          position: "bottom",
          align: "start",
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: "circle",
            color: "#4F5666",
            font: { size: 11 },
            padding: 14,
          },
        },
        tooltip: {
          backgroundColor: KYRIN_CHART_COLORS.tooltipBg,
          titleColor: KYRIN_CHART_COLORS.tooltipMuted,
          bodyColor: KYRIN_CHART_COLORS.tooltipText,
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) =>
              ` ${ctx.dataset.label}: ${Number(ctx.parsed.y ?? 0).toFixed(2)} tUSD8`,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: { color: KYRIN_CHART_COLORS.tickInk, font: { size: 11 }, maxTicksLimit: 5 },
        },
        y: {
          stacked: true,
          beginAtZero: true,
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
    <div className="h-[225px] w-full">
      <Bar data={data} options={options} />
    </div>
  );
}

export function MerchantMixDoughnut({
  humanTusd8,
  agentTusd8,
}: {
  humanTusd8: number;
  agentTusd8: number;
}) {
  const isEmpty = humanTusd8 <= 0 && agentTusd8 <= 0;

  const data = useMemo<ChartData<"doughnut">>(
    () => ({
      labels: isEmpty ? ["No settled volume"] : ["Human Checkout", "AI Agent (x402)"],
      datasets: [
        {
          data: isEmpty ? [1] : [humanTusd8, agentTusd8],
          backgroundColor: isEmpty
            ? ["#EAECEE"]
            : [KYRIN_CHART_COLORS.charcoal, "#E8D17C"],
          borderColor: "#FFFFFF",
          borderWidth: 3,
          hoverOffset: 4,
        },
      ],
    }),
    [humanTusd8, agentTusd8, isEmpty]
  );

  const options = useMemo<ChartOptions<"doughnut">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: !isEmpty,
          backgroundColor: KYRIN_CHART_COLORS.tooltipBg,
          bodyColor: KYRIN_CHART_COLORS.tooltipText,
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${Number(ctx.parsed ?? 0).toFixed(2)} tUSD8`,
          },
        },
      },
    }),
    [isEmpty]
  );

  return (
    <div className="h-[168px] w-[168px] shrink-0">
      <Doughnut data={data} options={options} />
    </div>
  );
}
