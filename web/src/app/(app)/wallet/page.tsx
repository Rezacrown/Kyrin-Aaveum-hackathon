import type { Metadata } from "next";
import { WalletWorkspace } from "@/modules/wallet";

export const metadata: Metadata = {
  title: "Wallet & Virtual Cards",
  description:
    "Manage your non-custodial Kyrin Treasury, issue scoped Human Cards and Agent Cards, and control card guardrails without gas tokens.",
};

export default function WalletPage() {
  return <WalletWorkspace />;
}
