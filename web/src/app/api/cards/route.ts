import { NextResponse } from "next/server";
import { requirePrivyOwner } from "@/server/auth";
import { ensureServerReady, errorToResponse } from "@/server/config";
import { getCardsPage, maybeSyncChainEvents } from "@/server/queries";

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

    const limitParam = Number(url.searchParams.get("limit") ?? "8");
    const limit =
      Number.isInteger(limitParam) && limitParam > 0 ? limitParam : 8;

    const result = await getCardsPage({
      db,
      chainId: config.chainId,
      ownerAddress: auth.primaryOwner,
      type: url.searchParams.get("type"),
      status: url.searchParams.get("status"),
      q: url.searchParams.get("q"),
      cursor: url.searchParams.get("cursor"),
      limit,
    });

    return NextResponse.json(result);
  } catch (err) {
    return errorToResponse(err);
  }
}
