import { NextResponse } from "next/server";
import { bytes32Schema } from "@kyrin/core";
import { requirePrivyOwner } from "@/server/auth";
import { ensureServerReady, errorToResponse } from "@/server/config";
import { getCardDetail, maybeSyncChainEvents } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ cardId: string }> },
) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const url = new URL(req.url);
    const claimedOwner =
      url.searchParams.get("owner") ?? req.headers.get("x-kyrin-owner");
    const auth = await requirePrivyOwner(req, claimedOwner, config);

    const forceSync = url.searchParams.get("sync") === "1";
    await maybeSyncChainEvents({ db, config, publicClient, forceSync });

    const { cardId } = await context.params;
    const validCardId = bytes32Schema.parse(cardId);

    const detail = await getCardDetail({
      db,
      chainId: config.chainId,
      cardId: validCardId,
      ownerAddresses: auth.ownerAddresses,
    });

    return NextResponse.json(detail);
  } catch (err) {
    return errorToResponse(err);
  }
}
