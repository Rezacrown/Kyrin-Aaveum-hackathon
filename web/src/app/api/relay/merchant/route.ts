import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  LOCAL_HARDHAT_CHAIN_ID,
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
  commitMerchantFromOnChain,
  recordPendingRelayTx,
} from "@/server/relayReconciler";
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

      const asyncMode = config.chainId !== LOCAL_HARDHAT_CHAIN_ID;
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
      if (asyncMode) {
        await recordPendingRelayTx({
          db,
          chainId: config.chainId,
          txHash: txHashLower as Hex,
          ownerAddress: owner,
          action: "REGISTER_MERCHANT",
          targetId: handleHash,
          metadataJson: {
            handleHash,
            handle,
            payoutAddress,
            quoteSigner,
            preferredToken,
            active: true,
            sealedQuoteKey: parsed.sealedQuoteKey ?? null,
            webhookUrl,
          },
        });
      }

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

    const asyncMode = config.chainId !== LOCAL_HARDHAT_CHAIN_ID;
    const { txHash } = await simulateAndSubmitRelayerTx({
      broadcastOnly: asyncMode,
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

    const txHashLower = txHash.toLowerCase();
    const explorerUrl = getExplorerTxUrl(config.chainId, txHashLower);

    if (asyncMode) {
      await recordPendingRelayTx({
        db,
        chainId: config.chainId,
        txHash: txHashLower as Hex,
        ownerAddress: owner,
        action: "UPDATE_MERCHANT",
        targetId: handleHash,
        metadataJson: {
          handleHash,
          payoutAddress,
          quoteSigner,
          preferredToken,
          active: parsed.active,
          sealedQuoteKey: parsed.sealedQuoteKey,
          webhookUrl: parsed.webhookUrl,
        },
      });
      return NextResponse.json({
        status: "PENDING",
        txHash: txHashLower,
        handleHash,
        explorerUrl,
      });
    }

    const merchantRow = await commitMerchantFromOnChain({
      db,
      config,
      publicClient,
      handleHash,
      ownerAddress: owner,
      payoutAddress,
      quoteSigner,
      preferredToken,
      active: parsed.active,
      sealedQuoteKey: parsed.sealedQuoteKey,
      webhookUrl: parsed.webhookUrl,
    });

    return NextResponse.json({
      status: "CONFIRMED",
      txHash: txHashLower,
      handleHash,
      explorerUrl,
      merchant: mapMerchantRow(merchantRow),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
