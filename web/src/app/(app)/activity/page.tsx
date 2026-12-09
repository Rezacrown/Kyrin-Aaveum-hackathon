import type { Metadata } from "next";
import { MoneyFlowTracker } from "@/modules/activity";

export const metadata: Metadata = {
  title: "Money Flow Tracker",
  description:
    "Trace Treasury deposits, settled Human and Agent Card payments, and declined guardrail attempts on QDay.",
};

export default function ActivityPage() {
  return <MoneyFlowTracker />;
}
