import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getAddress, type Address } from "viem";
import { createChargeSchema } from "@kyrin/core";
import { apiKeys, merchants, sha256Hex, type MerchantRow } from "@kyrin/core/db";
import { extractBearerToken, requirePrivyOwner } from "@/server/auth";
import { createSignedCharge } from "@/server/charges";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new GatewayHttpError(400, "Invalid JSON body.");
    }

    const parsed = createChargeSchema.parse(rawBody);
    if (parsed.chainId !== undefined && parsed.chainId !== config.chainId) {
      throw new GatewayHttpError(
        400,
        `chainId ${parsed.chainId} does not match active Gateway chain ${config.chainId}.`,
      );
    }

    const bearer = extractBearerToken(req);
    let merchantRow: MerchantRow | undefined;

    if (bearer && bearer.startsWith("kyrin_sk_")) {
      const keyHash = sha256Hex(bearer);
      const [found] = await db
        .select({ merchant: merchants })
        .from(apiKeys)
        .innerJoin(
          merchants,
          and(
            eq(merchants.chainId, apiKeys.chainId),
            eq(merchants.handleHash, apiKeys.merchantHandleHash),
          ),
        )
        .where(
          and(
            eq(apiKeys.chainId, config.chainId),
            eq(apiKeys.keyHash, keyHash),
            isNull(apiKeys.revokedAt),
          ),
        );

      if (!found) {
        throw new GatewayHttpError(401, "Invalid or revoked merchant API key.");
      }
      merchantRow = found.merchant;
    } else {
      const url = new URL(req.url);
      const claimedOwner =
        url.searchParams.get("owner") ?? req.headers.get("x-kyrin-owner");
      const auth = await requirePrivyOwner(req, claimedOwner, config);

      const [found] = await db
        .select()
        .from(merchants)
        .where(
          and(
            eq(merchants.chainId, config.chainId),
            eq(merchants.ownerAddress, getAddress(auth.primaryOwner)),
            eq(merchants.active, true),
          ),
        )
        .orderBy(desc(merchants.createdAt))
        .limit(1);

      if (!found) {
        throw new GatewayHttpError(
          404,
          "Register a verified merchant @handle before creating charges.",
        );
      }
      merchantRow = found;
    }

    const amountBaseUnits = BigInt(parsed.amountBaseUnits ?? parsed.amount!);
    const expiresInSeconds =
      parsed.expiresInSeconds ??
      (parsed.expiresInMinutes ? parsed.expiresInMinutes * 60 : 900);

    const created = await createSignedCharge({
      db,
      config,
      publicClient,
      merchantRow,
      amountBaseUnits,
      description: parsed.description,
      expiresInSeconds,
      tokenAddress: parsed.tokenAddress
        ? getAddress(parsed.tokenAddress as Address)
        : undefined,
      metadata: parsed.metadata,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return errorToResponse(err);
  }
}
