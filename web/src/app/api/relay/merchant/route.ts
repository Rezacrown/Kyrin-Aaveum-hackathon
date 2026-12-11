import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  computeHandleHash,
  getExplorerTxUrl,
  merchantRegistryAbi,
  normalizeHandle,
  relayMerchantSchema,
} from "@kyrin/core";
import { merchants, unsealManagedQuoteKey } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
  requireMasterKey,
} from "@/server/config";
import { mapMerchantRow } from "@/server/queries";
import {
  enforceRelayerRateLimits,
  extractClientIp,
  simulateAndSubmitRelayerTx,
} from "@/server/relayer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function verifySealedQuoteSigner(params: {
  sealedQuoteKey: string;
  masterKey: string;
  chainId: number;
  ownerAddress: string;
  handleHash: string;
  expectedQuoteSigner: string;
}): void {
  const aad = `${params.chainId}:${getAddress(params.ownerAddress)}:${params.handleHash.toLowerCase()}`;
  let plaintextHex: string;
  try {
    plaintextHex = unsealManagedQuoteKey(
      params.sealedQuoteKey,
      params.masterKey,
      aad,
    );
  } catch {
    throw new GatewayHttpError(
      400,
      "Invalid or tampered sealedQuoteKey for this merchant handle.",
    );
  }

  const derived = privateKeyToAccount(plaintextHex as Hex).address;
  if (
    derived.toLowerCase() !== getAddress(params.expectedQuoteSigner).toLowerCase()
  ) {
    throw new GatewayHttpError(
      400,
      "sealedQuoteKey does not match quoteSigner address.",
    );
  }
}

export async function POST(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new GatewayHttpError(400, "Invalid JSON body.");
    }

    const parsed = relayMerchantSchema.parse(rawBody);
    if (parsed.chainId !== config.chainId) {
      throw new GatewayHttpError(
        400,
        `chainId ${parsed.chainId} does not match active Gateway chain ${config.chainId}.`,
      );
    }

    const auth = await requirePrivyOwner(req, parsed.owner, config);
    const owner = getAddress(auth.primaryOwner);
    enforceRelayerRateLimits(extractClientIp(req), owner, config);

    const payoutAddress = getAddress(parsed.payoutAddress);
    const quoteSigner = getAddress(parsed.quoteSigner);
    const preferredToken = getAddress(parsed.preferredToken);

    if (parsed.action === "REGISTER") {
      const handle = normalizeHandle(parsed.handle);
      const handleHash = computeHandleHash(handle).toLowerCase() as Hex;

      if (parsed.sealedQuoteKey) {
        verifySealedQuoteSigner({
          sealedQuoteKey: parsed.sealedQuoteKey,
          masterKey: requireMasterKey(config),
          chainId: config.chainId,
          ownerAddress: owner,
          handleHash,
          expectedQuoteSigner: quoteSigner,
        });
      }

      const asyncMode = config.chainId !== 31337;
      const { txHash } = await simulateAndSubmitRelayerTx({
        broadcastOnly: asyncMode,
        config,
        publicClient,
        address: config.merchantRegistryAddress,
        abi: merchantRegistryAbi,
        functionName: "registerMerchantWithSig",
        args: [
          owner,
          handle,
          payoutAddress,
          quoteSigner,
          preferredToken,
          BigInt(parsed.deadline),
          parsed.signature as Hex,
        ],
      });

      const webhookSecret = `whsec_kyrin_${randomBytes(16).toString("hex")}`;
      const webhookUrl = parsed.webhookUrl?.trim()
        ? parsed.webhookUrl.trim()
        : null;

      const [merchantRow] = await db
        .insert(merchants)
        .values({
          chainId: config.chainId,
          handleHash,
          handle,
          ownerAddress: owner,
          payoutAddress,
          quoteSignerAddress: quoteSigner,
          managedQuoteKeyEnc: parsed.sealedQuoteKey ?? null,
          preferredToken,
          webhookUrl,
          webhookSecret,
          active: !asyncMode,
        })
        .onConflictDoUpdate({
          target: [merchants.chainId, merchants.handleHash],
          set: {
            handle,
            ownerAddress: owner,
            payoutAddress,
            quoteSignerAddress: quoteSigner,
            managedQuoteKeyEnc: parsed.sealedQuoteKey ?? null,
            preferredToken,
            ...(webhookUrl !== null ? { webhookUrl } : {}),
            active: !asyncMode,
            updatedAt: new Date(),
          },
        })
        .returning();

      const txHashLower = txHash.toLowerCase();
      return NextResponse.json({
        txHash: txHashLower,
        status: asyncMode ? "PENDING" : "CONFIRMED",
        handleHash,
        explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
        merchant: mapMerchantRow(merchantRow),
      });
    }

    // UPDATE
    const handleHash = parsed.handleHash.toLowerCase() as Hex;
    if (parsed.sealedQuoteKey) {
      verifySealedQuoteSigner({
        sealedQuoteKey: parsed.sealedQuoteKey,
        masterKey: requireMasterKey(config),
        chainId: config.chainId,
        ownerAddress: owner,
        handleHash,
        expectedQuoteSigner: quoteSigner,
      });
    }

    const { txHash } = await simulateAndSubmitRelayerTx({
      config,
      publicClient,
      address: config.merchantRegistryAddress,
      abi: merchantRegistryAbi,
      functionName: "updateMerchantWithSig",
      args: [
        owner,
        handleHash,
        payoutAddress,
        quoteSigner,
        preferredToken,
        parsed.active,
        BigInt(parsed.deadline),
        parsed.signature as Hex,
      ],
    });

    const [existing] = await db
      .select()
      .from(merchants)
      .where(
        and(
          eq(merchants.chainId, config.chainId),
          eq(merchants.handleHash, handleHash),
        ),
      );

    const onChain = existing
      ? null
      : await publicClient.readContract({
          address: config.merchantRegistryAddress,
          abi: merchantRegistryAbi,
          functionName: "getMerchant",
          args: [handleHash],
        });

    const resolvedHandle = existing?.handle ?? onChain?.handle ?? "merchant";
    const resolvedWebhookSecret =
      existing?.webhookSecret ?? `whsec_kyrin_${randomBytes(16).toString("hex")}`;
    const resolvedWebhookUrl =
      parsed.webhookUrl !== undefined
        ? parsed.webhookUrl.trim() || null
        : existing?.webhookUrl ?? null;

    const [merchantRow] = await db
      .insert(merchants)
      .values({
        chainId: config.chainId,
        handleHash,
        handle: resolvedHandle,
        ownerAddress: owner,
        payoutAddress,
        quoteSignerAddress: quoteSigner,
        managedQuoteKeyEnc:
          parsed.sealedQuoteKey ?? existing?.managedQuoteKeyEnc ?? null,
        preferredToken,
        webhookUrl: resolvedWebhookUrl,
        webhookSecret: resolvedWebhookSecret,
        active: parsed.active,
      })
      .onConflictDoUpdate({
        target: [merchants.chainId, merchants.handleHash],
        set: {
          payoutAddress,
          quoteSignerAddress: quoteSigner,
          preferredToken,
          active: parsed.active,
          ...(parsed.sealedQuoteKey
            ? { managedQuoteKeyEnc: parsed.sealedQuoteKey }
            : {}),
          ...(parsed.webhookUrl !== undefined
            ? { webhookUrl: parsed.webhookUrl.trim() || null }
            : {}),
          webhookSecret: resolvedWebhookSecret,
          updatedAt: new Date(),
        },
      })
      .returning();

    const txHashLower = txHash.toLowerCase();
    return NextResponse.json({
      txHash: txHashLower,
      explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
      merchant: mapMerchantRow(merchantRow),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
