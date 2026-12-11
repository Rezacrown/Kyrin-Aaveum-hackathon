import type { Metadata } from "next";
import { MerchantAnalyticsWorkspace } from "@/modules/merchant";

export const metadata: Metadata = {
  title: "Merchant Analytics",
  description:
    "Track live settled tUSD8 revenue, checkout split between humans and AI agents, and conversion volume.",
};

export default function MerchantAnalyticsPage() {
  return <MerchantAnalyticsWorkspace />;
}
