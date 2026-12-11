import type { Metadata } from "next";
import { CardDetailWorkspace } from "@/modules/cards";

export const metadata: Metadata = {
  title: "Virtual Card Details",
  description:
    "Inspect live spend limits, on-chain nonce, freeze/revoke controls, and card transaction history.",
};

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;
  return <CardDetailWorkspace cardId={cardId} />;
}
