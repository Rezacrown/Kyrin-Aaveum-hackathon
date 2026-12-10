import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { apiKeys, merchants } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import { mapApiKeyRow } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid("Invalid API key ID.");

export async function DELETE(
  req: Request,
  context: { params: Promise<{ keyId: string }> },
) {
  try {
    const { config, db } = await ensureServerReady();
    const url = new URL(req.url);
    const claimedOwner =
      url.searchParams.get("owner") ?? req.headers.get("x-kyrin-owner");
    const auth = await requirePrivyOwner(req, claimedOwner, config);

    const { keyId } = await context.params;
    const validKeyId = uuidSchema.parse(keyId);

    const [row] = await db
      .select({
        key: apiKeys,
        ownerAddress: merchants.ownerAddress,
      })
      .from(apiKeys)
      .innerJoin(
        merchants,
        and(
          eq(merchants.chainId, apiKeys.chainId),
          eq(merchants.handleHash, apiKeys.merchantHandleHash),
        ),
      )
      .where(
        and(eq(apiKeys.id, validKeyId), eq(apiKeys.chainId, config.chainId)),
      );

    if (!row) {
      throw new GatewayHttpError(404, "API key not found.");
    }

    if (
      !auth.ownerAddresses.some(
        (addr) => addr.toLowerCase() === row.ownerAddress.toLowerCase(),
      )
    ) {
      throw new GatewayHttpError(
        403,
        "Authenticated Privy wallet does not own this API key.",
      );
    }

    const [updated] = await db
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(eq(apiKeys.id, validKeyId))
      .returning();

    return NextResponse.json({
      record: mapApiKeyRow(updated),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
