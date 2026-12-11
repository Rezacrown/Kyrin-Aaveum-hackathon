import { NextResponse } from "next/server";
import { requirePrivyOwner } from "@/server/auth";
import { ensureServerReady, errorToResponse } from "@/server/config";
import { getTransactionsPage, maybeSyncChainEvents } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const url = new URL(req.url);
    const claimedOwner =
      url.searchParams.get("owner") ?? req.headers.get("x-kyrin-owner");
    const auth = await requirePrivyOwner(req, claimedOwner, config);

    const forceSync = url.searchParams.get("sync") === "1";
    await maybeSyncChainEvents({ db, config, publicClient, forceSync });

    const limitParam = Number(url.searchParams.get("limit") ?? "50");
    const limit =
      Number.isInteger(limitParam) && limitParam > 0 ? limitParam : 50;

    const result = await getTransactionsPage({
      db,
      chainId: config.chainId,
      ownerAddress: auth.primaryOwner,
      direction: url.searchParams.get("direction"),
      cardType: url.searchParams.get("cardType"),
      cardId: url.searchParams.get("cardId"),
      q: url.searchParams.get("q"),
      cursor: url.searchParams.get("cursor"),
      limit,
    });

    return NextResponse.json(result);
  } catch (err) {
    return errorToResponse(err);
  }
}
