import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAddress, isHex, type Hex } from "viem";
import { merchants } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import { GatewayHttpError, ensureServerReady, errorToResponse } from "@/server/config";
import { mapMerchantRow } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/relay/status?txHash=0x..&owner=0x..&handleHash=0x.. (handleHash optional)
 * Returns { status: "PENDING" | "SUCCESS" | "REVERTED", merchant? }.
 * For merchant registrations (handleHash given) it activates the pending row on success
 * and removes it on revert.
 */
export async function GET(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const url = new URL(req.url);
    const txHash = url.searchParams.get("txHash") ?? "";
    const ownerParam = url.searchParams.get("owner") ?? "";
    const handleHashParam = url.searchParams.get("handleHash");
    if (!isHex(txHash) || txHash.length !== 66) {
      throw new GatewayHttpError(400, "Invalid txHash.");
    }
    const auth = await requirePrivyOwner(req, ownerParam, config);
    const owner = getAddress(auth.primaryOwner);

    const receipt = await publicClient
      .getTransactionReceipt({ hash: txHash as Hex })
      .catch(() => null);

    if (!receipt) {
      return NextResponse.json({ status: "PENDING", txHash });
    }

    const handleHash = handleHashParam?.toLowerCase() as Hex | undefined;
    const where = handleHash
      ? and(
          eq(merchants.chainId, config.chainId),
          eq(merchants.handleHash, handleHash),
          eq(merchants.ownerAddress, owner),
        )
      : undefined;

    if (receipt.status !== "success") {
      if (where) {
        await db.delete(merchants).where(and(where, eq(merchants.active, false)));
      }
      return NextResponse.json({
        status: "REVERTED",
        txHash,
        reason: "On-chain transaction reverted (the signature may have expired). Please try again.",
      });
    }

    let merchant = null;
    if (where) {
      const [row] = await db
        .update(merchants)
        .set({ active: true, updatedAt: new Date() })
        .where(where)
        .returning();
      merchant = row ? mapMerchantRow(row) : null;
    }
    return NextResponse.json({ status: "SUCCESS", txHash, merchant });
  } catch (err) {
    return errorToResponse(err);
  }
}
