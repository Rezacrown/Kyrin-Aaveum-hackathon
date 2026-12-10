"use client";

import { useMemo } from "react";
import { Bar, Line } from "react-chartjs-2";
import type { ChartData, ChartOptions } from "chart.js";
import { ensureChartJsRegistered, KYRIN_CHART_COLORS } from "@/lib/chartSetup";

ensureChartJsRegistered();

export function TreasuryBalanceChart({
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
          label: "Treasury Balance (tUSD8)",
          data: values,
          borderColor: KYRIN_CHART_COLORS.charcoal,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: KYRIN_CHART_COLORS.charcoal,
          pointHoverBorderColor: "#FFFFFF",
          pointHoverBorderWidth: 2,
          tension: 0.32,
          fill: true,
          backgroundColor: (ctx) => {
            const chart = ctx.chart;
            const { ctx: c, chartArea } = chart;
            if (!chartArea) return "rgba(255, 243, 183, 0.3)";
            const grad = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            grad.addColorStop(0, "rgba(255, 243, 183, 0.55)");
            grad.addColorStop(0.65, "rgba(255, 252, 235, 0.25)");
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
            label: (ctx) => `${Number(ctx.parsed.y ?? 0).toFixed(2)} tUSD8`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: KYRIN_CHART_COLORS.tickInk,
            font: { size: 11 },
            maxTicksLimit: 6,
          },
        },
        y: {
          grid: {
            color: KYRIN_CHART_COLORS.gridLine,
          },
          border: { display: false, dash: [4, 4] },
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
    <div className="h-[205px] w-full">
      <Line data={data} options={options} />
    </div>
  );
}

export function SpendChannelChart({
  labels,
  humanSeries,
  agentSeries,
}: {
  labels: string[];
  humanSeries: number[];
  agentSeries: number[];
}) {
  const data = useMemo<ChartData<"bar">>(
    () => ({
      labels,
      datasets: [
        {
          label: "Human Checkout",
          data: humanSeries,
          backgroundColor: KYRIN_CHART_COLORS.charcoal,
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 14,
        },
        {
          label: "Agent x402",
          data: agentSeries,
          backgroundColor: "#E4CC76",
          borderColor: "#CBB054",
          borderWidth: 1,
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 14,
        },
      ],
    }),
    [labels, humanSeries, agentSeries]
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
          ticks: {
            color: KYRIN_CHART_COLORS.tickInk,
            font: { size: 11 },
            maxTicksLimit: 5,
          },
        },
        y: {
          stacked: true,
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
    <div className="h-[205px] w-full">
      <Bar data={data} options={options} />
    </div>
  );
}
