"use client";

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";

let registered = false;

export function ensureChartJsRegistered(): void {
  if (registered) return;
  ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Filler,
    Tooltip,
    Legend
  );
  registered = true;
}

export const KYRIN_CHART_COLORS = {
  charcoal: "#181B22",
  charcoalFillTop: "rgba(24, 27, 34, 0.12)",
  charcoalFillBottom: "rgba(24, 27, 34, 0.0)",
  creamStroke: "#B89A3E",
  creamFill: "#FFF3B7",
  creamFillSoft: "rgba(255, 243, 183, 0.55)",
  settled: "#15803D",
  declined: "#B91C1C",
  gridLine: "#F0F2F5",
  tickInk: "#878E9E",
  tooltipBg: "#181B22",
  tooltipText: "#FFFFFF",
  tooltipMuted: "#D1D5DB",
} as const;
