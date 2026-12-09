import type { Metadata } from "next";
import { MerchantConsole } from "@/modules/merchant";

export const metadata: Metadata = {
  title: "Merchant Console",
  description:
    "Register your verified @handle, create unified Charges for humans and AI agents, and monitor webhooks.",
};

export default function MerchantPage() {
  return <MerchantConsole />;
}
