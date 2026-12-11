import type { Metadata } from "next";
import { VirtualCardsGallery } from "@/modules/cards";

export const metadata: Metadata = {
  title: "Virtual Cards",
  description:
    "Issue and manage Human and AI Agent virtual cards with per-tx, daily, total caps, and verified @handle allowlists.",
};

export default function CardsPage() {
  return <VirtualCardsGallery />;
}
