import type { Metadata } from "next";
import { HostedCheckout } from "@/modules/checkout";

export const metadata: Metadata = {
  title: "Hosted Checkout",
  description:
    "Verify the merchant @handle, inspect the additive 0.50% platform fee, and settle with zero tQDAY gas.",
};

export default async function PayChargePage({
  params,
}: {
  params: Promise<{ chargeId: string }>;
}) {
  const { chargeId } = await params;
  return <HostedCheckout chargeId={decodeURIComponent(chargeId)} />;
}
