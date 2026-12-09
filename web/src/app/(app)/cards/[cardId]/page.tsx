import { CardDetailWorkspace } from "@/modules/cards";

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;
  return <CardDetailWorkspace cardId={cardId} />;
}
