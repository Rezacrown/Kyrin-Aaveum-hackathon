import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAddress, zeroAddress, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  computeHandleHash,
  merchantPrepareSchema,
  merchantRegistryAbi,
  normalizeHandle,
} from "@kyrin/core";
import { merchants, sealManagedQuoteKey } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
  requireMasterKey,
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

    const parsed = merchantPrepareSchema.parse(rawBody);
    if (parsed.chainId !== undefined && parsed.chainId !== config.chainId) {
      throw new GatewayHttpError(
        400,
        `chainId ${parsed.chainId} does not match active Gateway chain ${config.chainId}.`,
      );
    }

    const auth = await requirePrivyOwner(req, parsed.ownerAddress, config);
    const owner = getAddress(auth.primaryOwner);
    const masterKey = requireMasterKey(config);

    const normalizedHandle = normalizeHandle(parsed.handle);
    const handleHash = computeHandleHash(normalizedHandle).toLowerCase() as Hex;

    const [onChainMerchant, [dbMerchant], nonce] = await Promise.all([
      publicClient.readContract({
        address: config.merchantRegistryAddress,
        abi: merchantRegistryAbi,
        functionName: "getMerchant",
        args: [handleHash],
      }),
      db
        .select()
        .from(merchants)
        .where(
          and(
            eq(merchants.chainId, config.chainId),
            eq(merchants.handleHash, handleHash),
          ),
        ),
      publicClient.readContract({
        address: config.merchantRegistryAddress,
        abi: merchantRegistryAbi,
        functionName: "nonces",
        args: [owner],
      }),
    ]);

    if (
      onChainMerchant.owner !== zeroAddress &&
      onChainMerchant.owner.toLowerCase() !== owner.toLowerCase()
    ) {
      throw new GatewayHttpError(
        409,
        `Merchant handle @${normalizedHandle} is already registered.`,
        { code: "HandleAlreadyTaken" },
      );
    }

    if (dbMerchant && dbMerchant.ownerAddress.toLowerCase() !== owner.toLowerCase()) {
      throw new GatewayHttpError(
        409,
        `Merchant handle @${normalizedHandle} is already registered.`,
        { code: "HandleAlreadyTaken" },
      );
    }

    const quotePrivateKey = generatePrivateKey();
    const quoteAccount = privateKeyToAccount(quotePrivateKey);
    const aad = `${config.chainId}:${owner}:${handleHash}`;
    const sealedQuoteKey = sealManagedQuoteKey(quotePrivateKey, masterKey, aad);

    return NextResponse.json({
      quoteSignerAddress: quoteAccount.address,
      handleHash,
      normalizedHandle,
      nonce: nonce.toString(),
      sealedQuoteKey,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
