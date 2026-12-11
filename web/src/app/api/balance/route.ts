import { NextResponse } from "next/server";
import { requirePrivyOwner } from "@/server/auth";
import { ensureServerReady, errorToResponse } from "@/server/config";
import {
  getSupportedAssetsList,
  getTreasurySummary,
  maybeSyncChainEvents,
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

    const [treasury, assets] = await Promise.all([
      getTreasurySummary({ config, publicClient, ownerAddress: auth.primaryOwner }),
      getSupportedAssetsList(db),
    ]);

    return NextResponse.json({
      ...treasury,
      treasury,
      supportedAssets: assets.map((a) => ({
        chainId: a.chainId,
        tokenAddress: a.tokenAddress,
        symbol: a.symbol,
        name: a.name,
        networkName: a.networkName,
        decimals: a.decimals,
        supportsEip3009: a.supportsEip3009,
        supportsEip2612: a.supportsEip2612,
        status: a.status,
      })),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
