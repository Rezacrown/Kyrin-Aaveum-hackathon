import { NextResponse } from "next/server";
import { requirePrivyOwner } from "@/server/auth";
import { ensureServerReady, errorToResponse } from "@/server/config";
import { getSnapshotForOwner, maybeSyncChainEvents } from "@/server/queries";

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

    const snapshot = await getSnapshotForOwner({
      db,
      config,
      publicClient,
      auth,
    });
    return NextResponse.json(snapshot);
  } catch (err) {
    return errorToResponse(err);
  }
}
