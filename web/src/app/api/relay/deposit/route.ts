import { NextResponse } from "next/server";
import { getAddress, type Hex } from "viem";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  cardVaultAbi,
  getExplorerTxUrl,
  relayDepositSchema,
  splitSignature,
} from "@kyrin/core";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import { getTreasurySummary, mapLedgerEventRow } from "@/server/queries";
import {
  commitDepositFromReceipt,
  recordPendingRelayTx,
} from "@/server/relayReconciler";
import {
  enforceRelayerRateLimits,
  extractClientIp,
  simulateAndSubmitRelayerTx,
} from "@/server/relayer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new GatewayHttpError(400, "Invalid JSON body.");
    }

    const parsed = relayDepositSchema.parse(rawBody);
    if (parsed.chainId !== config.chainId) {
      throw new GatewayHttpError(
        400,
        `chainId ${parsed.chainId} does not match active Gateway chain ${config.chainId}.`,
      );
    }

    const auth = await requirePrivyOwner(req, parsed.owner, config);
    const owner = getAddress(auth.primaryOwner);
    const token = getAddress(parsed.token);

    if (token !== config.tusd8Address) {
      const supported = await publicClient.readContract({
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "supportedTokens",
        args: [token],
      });
      if (!supported) {
        throw new GatewayHttpError(
          400,
          `Token ${token} is not supported on CardVault.`,
          { code: "UnsupportedToken" },
        );
      }
    }

    enforceRelayerRateLimits(extractClientIp(req), owner, config);

    const { v, r, s } = splitSignature(parsed.signature as Hex);
    const amount = BigInt(parsed.amount);
    const asyncMode = config.chainId !== LOCAL_HARDHAT_CHAIN_ID;

    const { txHash, receipt } =
      parsed.mode === "EIP3009"
        ? await simulateAndSubmitRelayerTx({
            broadcastOnly: asyncMode,
            config,
            publicClient,
            address: config.cardVaultAddress,
            abi: cardVaultAbi,
            functionName: "depositWithAuthorization",
            args: [
              token,
              owner,
              amount,
              BigInt(parsed.validAfter),
              BigInt(parsed.validBefore),
              parsed.salt as Hex,
              v,
              r,
              s,
            ],
          })
        : await simulateAndSubmitRelayerTx({
            broadcastOnly: asyncMode,
            config,
            publicClient,
            address: config.cardVaultAddress,
            abi: cardVaultAbi,
            functionName: "depositWithPermit",
            args: [token, owner, amount, BigInt(parsed.deadline), v, r, s],
          });

    const txHashLower = txHash.toLowerCase();
    const explorerUrl = getExplorerTxUrl(config.chainId, txHashLower);

    if (asyncMode) {
      await recordPendingRelayTx({
        db,
        chainId: config.chainId,
        txHash: txHashLower as Hex,
        ownerAddress: owner,
        action: "DEPOSIT",
        targetId: token,
        metadataJson: {
          token,
          amount: amount.toString(),
          mode: parsed.mode,
        },
      });
      return NextResponse.json({
        status: "PENDING",
        txHash: txHashLower,
        explorerUrl,
      });
    }

    const entryRow = await commitDepositFromReceipt({
      db,
      chainId: config.chainId,
      owner,
      token,
      amount,
      txHash: txHashLower as Hex,
      receipt,
    });

    const treasury = await getTreasurySummary({
      config,
      publicClient,
      ownerAddress: owner,
    });

    return NextResponse.json({
      status: "CONFIRMED",
      txHash: txHashLower,
      explorerUrl,
      treasury,
      entry: mapLedgerEventRow(entryRow),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
