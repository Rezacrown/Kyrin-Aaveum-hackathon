import type { Metadata } from "next";
import { MerchantChargesWorkspace } from "@/modules/merchant";

export const metadata: Metadata = {
  title: "Payment Links & Charges",
  description:
    "Create and share signed EIP-712 Charge links for Hosted Checkout and autonomous HTTP 402 agents.",
};

export default function MerchantChargesPage() {
  return <MerchantChargesWorkspace />;
}
