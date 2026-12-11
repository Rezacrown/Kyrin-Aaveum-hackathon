import type { Metadata } from "next";
import { OverviewDashboard } from "@/modules/overview";

export const metadata: Metadata = {
  title: "Overview",
  description:
    "Monitor your shared tUSD8 Treasury balance, active virtual cards, and settled cashflow analytics on QDay Aevum.",
};

export default function OverviewPage() {
  return <OverviewDashboard />;
}
