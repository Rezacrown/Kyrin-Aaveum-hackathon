import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { updateWebhookSchema } from "@kyrin/core";
import { merchants } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import {
  getMerchantProfileBundle,
  mapMerchantRow,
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

    const bundle = await getMerchantProfileBundle({
      db,
      chainId: config.chainId,
      ownerAddress: auth.primaryOwner,
    });

    return NextResponse.json({
      merchant: bundle.merchant,
      apiKeys: bundle.apiKeys,
      webhooks: bundle.webhooks,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { config, db } = await ensureServerReady();
    const url = new URL(req.url);
    const claimedOwner =
      url.searchParams.get("owner") ?? req.headers.get("x-kyrin-owner");
    const auth = await requirePrivyOwner(req, claimedOwner, config);

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new GatewayHttpError(400, "Invalid JSON body.");
    }

    const parsed = updateWebhookSchema.parse(rawBody);
    const bundle = await getMerchantProfileBundle({
      db,
      chainId: config.chainId,
      ownerAddress: auth.primaryOwner,
    });

    if (!bundle.merchantRow) {
      throw new GatewayHttpError(
        404,
        "Register a verified merchant @handle first.",
      );
    }

    const [updated] = await db
      .update(merchants)
      .set({
        webhookUrl: parsed.webhookUrl ? parsed.webhookUrl : null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(merchants.chainId, config.chainId),
          eq(merchants.handleHash, bundle.merchantRow.handleHash),
        ),
      )
      .returning();

    return NextResponse.json({
      merchant: mapMerchantRow(updated),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
