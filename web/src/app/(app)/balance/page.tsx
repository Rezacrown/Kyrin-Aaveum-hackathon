import type { Metadata } from "next";
import { WalletWorkspace } from "@/modules/wallet";

export const metadata: Metadata = {
  title: "Balance",
  description:
    "Deposit tUSD8 via gasless EIP-3009 authorization or withdraw anytime directly from your non-custodial CardVault Treasury.",
};

export default function BalancePage() {
  return <WalletWorkspace />;
}
