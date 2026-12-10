import { NextResponse } from "next/server";
import { requirePrivyOwner } from "@/server/auth";
import { ensureServerReady, errorToResponse } from "@/server/config";
import {
  getOverviewAnalyticsData,
  maybeSyncChainEvents,
  parseRangeDaysParam,
} from "@/server/queries";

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

    const rangeDays = parseRangeDaysParam(url.searchParams.get("range"));
    const chainIdRaw = url.searchParams.get("chainId");
    const chainIdFilter =
      chainIdRaw && /^\d+$/.test(chainIdRaw) ? Number(chainIdRaw) : null;
    const tokenFilter = url.searchParams.get("token");

    const analytics = await getOverviewAnalyticsData({
      db,
      config,
      publicClient,
      ownerAddress: auth.primaryOwner,
      rangeDays,
      chainIdFilter,
      tokenFilter,
    });

    return NextResponse.json(analytics);
  } catch (err) {
    return errorToResponse(err);
  }
}
