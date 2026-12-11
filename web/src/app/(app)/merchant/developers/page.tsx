import type { Metadata } from "next";
import { MerchantDevelopersWorkspace } from "@/modules/merchant";

export const metadata: Metadata = {
  title: "Merchant Developers",
  description:
    "Manage kyrin_sk API keys and HMAC-SHA256 webhooks for programmatic Charge creation.",
};

export default function MerchantDevelopersPage() {
  return <MerchantDevelopersWorkspace />;
}
