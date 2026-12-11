import type { Metadata } from "next";
import { AgentFleetWorkspace } from "@/modules/agents";

export const metadata: Metadata = {
  title: "AI Agents (x402)",
  description:
    "Manage autonomous HTTP 402 signing keys, enforce on-chain spending guardrails, and run live x402 payments on QDay Aevum.",
};

export default function AgentsPage() {
  return <AgentFleetWorkspace />;
}
