import type { Metadata } from "next";
import { MoneyFlowTracker } from "@/modules/activity";

export const metadata: Metadata = {
  title: "Transactions",
  description:
    "Inspect live IN, OUT, and BLOCKED money flow across your Treasury, virtual cards, and on-chain settlements.",
};

export default function TransactionsPage() {
  return <MoneyFlowTracker />;
}
