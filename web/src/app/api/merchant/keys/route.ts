import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createApiKeySchema } from "@kyrin/core";
import { apiKeys, sha256Hex } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import { getMerchantProfileBundle, mapApiKeyRow } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { config, db } = await ensureServerReady();
    const url = new URL(req.url);
    const claimedOwner =
      url.searchParams.get("owner") ?? req.headers.get("x-kyrin-owner");
    const auth = await requirePrivyOwner(req, claimedOwner, config);

    const bundle = await getMerchantProfileBundle({
      db,
      chainId: config.chainId,
      ownerAddress: auth.primaryOwner,
    });

    return NextResponse.json({
      apiKeys: bundle.apiKeys,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}

export async function POST(req: Request) {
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

    const parsed = createApiKeySchema.parse(rawBody);
    const bundle = await getMerchantProfileBundle({
      db,
      chainId: config.chainId,
      ownerAddress: auth.primaryOwner,
    });

    if (!bundle.merchantRow) {
      throw new GatewayHttpError(
        404,
        "Register a verified merchant @handle before creating API keys.",
      );
    }

    const rawSecretOnce = `kyrin_sk_${randomBytes(32).toString("hex")}`;
    const keyPrefix = rawSecretOnce.slice(0, 17);
    const keyHash = sha256Hex(rawSecretOnce);

    const [inserted] = await db
      .insert(apiKeys)
      .values({
        chainId: config.chainId,
        merchantHandleHash: bundle.merchantRow.handleHash,
        label: parsed.label,
        keyPrefix,
        keyHash,
      })
      .returning();

    return NextResponse.json(
      {
        record: mapApiKeyRow(inserted),
        rawSecretOnce,
      },
      { status: 201 },
    );
  } catch (err) {
    return errorToResponse(err);
  }
}
