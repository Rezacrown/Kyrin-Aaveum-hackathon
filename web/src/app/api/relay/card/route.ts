import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getAddress, zeroAddress, type Hex } from "viem";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  cardVaultAbi,
  computeHandleHash,
  getExplorerTxUrl,
  relayCardSchema,
} from "@kyrin/core";
import { merchants } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import {
  getTreasurySummary,
  mapLedgerEventRow,
  mapVirtualCardRow,
} from "@/server/queries";
import {
  commitCardRowFromOnChain,
  commitIssueCardFromReceipt,
  commitWithdrawFromReceipt,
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

    const parsed = relayCardSchema.parse(rawBody);
    if (parsed.chainId !== config.chainId) {
      throw new GatewayHttpError(
        400,
        `chainId ${parsed.chainId} does not match active Gateway chain ${config.chainId}.`,
      );
    }

    const auth = await requirePrivyOwner(req, parsed.owner, config);
    const owner = getAddress(auth.primaryOwner);
    enforceRelayerRateLimits(extractClientIp(req), owner, config);

    const asyncMode = config.chainId !== LOCAL_HARDHAT_CHAIN_ID;

    if (parsed.action === "ISSUE_CARD") {
      const { params } = parsed;
      const signer = getAddress(params.signer);
      const token = getAddress(params.token);

      const initialAllowlistHashes: Hex[] =
        params.initialAllowlist.length > 0
          ? params.initialAllowlist.map((h) => h.toLowerCase() as Hex)
          : params.allowlistHandles.map((h) =>
              computeHandleHash(h).toLowerCase() as Hex,
            );

      let allowlistHandles: string[] = params.allowlistHandles;
      if (allowlistHandles.length === 0 && initialAllowlistHashes.length > 0) {
        const merchantRows = await db
          .select({
            handleHash: merchants.handleHash,
            handle: merchants.handle,
          })
          .from(merchants)
          .where(
            and(
              eq(merchants.chainId, config.chainId),
              inArray(merchants.handleHash, initialAllowlistHashes),
            ),
          );
        const byHash = new Map(
          merchantRows.map((m) => [m.handleHash.toLowerCase(), m.handle]),
        );
        allowlistHandles = initialAllowlistHashes
          .map((h) => byHash.get(h))
          .filter((h): h is string => Boolean(h));
      }

      const cardTypeNum = params.cardType === "HUMAN" ? 0 : 1;

      const { txHash, receipt, simResult } = await simulateAndSubmitRelayerTx({
        broadcastOnly: asyncMode,
        config,
        publicClient,
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "issueCardWithSig",
        args: [
          owner,
          {
            signer,
            token,
            cardType: cardTypeNum,
            maxPerTx: BigInt(params.maxPerTx),
            dailyLimit: BigInt(params.dailyLimit),
            totalLimit: BigInt(params.totalLimit),
            expiresAt: BigInt(params.expiresAt),
            allowlistEnabled: params.allowlistEnabled,
            initialAllowlist: initialAllowlistHashes,
          },
          BigInt(parsed.deadline),
          parsed.signature as Hex,
        ],
      });

      const txHashLower = txHash.toLowerCase();
      const explorerUrl = getExplorerTxUrl(config.chainId, txHashLower);
      const predictedCardId =
        typeof simResult === "string"
          ? (simResult.toLowerCase() as Hex)
          : null;

      if (asyncMode) {
        await recordPendingRelayTx({
          db,
          chainId: config.chainId,
          txHash: txHashLower as Hex,
          ownerAddress: owner,
          action: "ISSUE_CARD",
          targetId: predictedCardId,
          metadataJson: {
            predictedCardId,
            signer,
            token,
            cardType: params.cardType,
            label: params.label,
            allowlistHandles,
            initialAllowlistHashes,
          },
        });

        return NextResponse.json({
          status: "PENDING",
          txHash: txHashLower,
          explorerUrl,
          cardId: predictedCardId,
        });
      }

      const cardRow = await commitIssueCardFromReceipt({
        db,
        config,
        publicClient,
        owner,
        receipt,
        predictedCardId,
        label: params.label,
        allowlistHandles,
        initialAllowlistHashes,
      });

      return NextResponse.json({
        status: "CONFIRMED",
        txHash: txHashLower,
        explorerUrl,
        card: mapVirtualCardRow(cardRow),
      });
    }

    if (parsed.action === "SET_FROZEN") {
      const cardId = parsed.cardId.toLowerCase() as Hex;

      const { txHash } = await simulateAndSubmitRelayerTx({
        broadcastOnly: asyncMode,
        config,
        publicClient,
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "setCardFrozenWithSig",
        args: [
          owner,
          cardId,
          parsed.frozen,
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
          action: "SET_FROZEN",
          targetId: cardId,
          metadataJson: { cardId, frozen: parsed.frozen },
        });
        return NextResponse.json({
          status: "PENDING",
          txHash: txHashLower,
          explorerUrl,
          cardId,
        });
      }

      const cardRow = await commitCardRowFromOnChain({
        db,
        config,
        publicClient,
        cardId,
      });

      return NextResponse.json({
        status: "CONFIRMED",
        txHash: txHashLower,
        explorerUrl,
        card: mapVirtualCardRow(cardRow),
      });
    }

    if (parsed.action === "REVOKE_CARD") {
      const cardId = parsed.cardId.toLowerCase() as Hex;

      const { txHash } = await simulateAndSubmitRelayerTx({
        broadcastOnly: asyncMode,
        config,
        publicClient,
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "revokeCardWithSig",
        args: [owner, cardId, BigInt(parsed.deadline), parsed.signature as Hex],
      });

      const txHashLower = txHash.toLowerCase();
      const explorerUrl = getExplorerTxUrl(config.chainId, txHashLower);

      if (asyncMode) {
        await recordPendingRelayTx({
          db,
          chainId: config.chainId,
          txHash: txHashLower as Hex,
          ownerAddress: owner,
          action: "REVOKE_CARD",
          targetId: cardId,
          metadataJson: { cardId },
        });
        return NextResponse.json({
          status: "PENDING",
          txHash: txHashLower,
          explorerUrl,
          cardId,
        });
      }

      const cardRow = await commitCardRowFromOnChain({
        db,
        config,
        publicClient,
        cardId,
      });

      return NextResponse.json({
        status: "CONFIRMED",
        txHash: txHashLower,
        explorerUrl,
        card: mapVirtualCardRow(cardRow),
      });
    }

    if (parsed.action === "SET_ALLOWLIST") {
      const cardId = parsed.cardId.toLowerCase() as Hex;
      const normalizedHashes = parsed.handles.map((h) => h.toLowerCase() as Hex);

      const { txHash } = await simulateAndSubmitRelayerTx({
        broadcastOnly: asyncMode,
        config,
        publicClient,
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "setCardMerchantAllowlistWithSig",
        args: [
          owner,
          cardId,
          normalizedHashes,
          parsed.allowed,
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
          action: "SET_ALLOWLIST",
          targetId: cardId,
          metadataJson: {
            cardId,
            handles: normalizedHashes,
            handleNames: parsed.handleNames ?? [],
            allowed: parsed.allowed,
          },
        });
        return NextResponse.json({
          status: "PENDING",
          txHash: txHashLower,
          explorerUrl,
          cardId,
        });
      }

      const cardRow = await commitCardRowFromOnChain({
        db,
        config,
        publicClient,
        cardId,
        allowlistDiff: {
          handles: normalizedHashes,
          handleNames: parsed.handleNames,
          allowed: parsed.allowed,
        },
      });

      return NextResponse.json({
        status: "CONFIRMED",
        txHash: txHashLower,
        explorerUrl,
        card: mapVirtualCardRow(cardRow),
      });
    }

    // WITHDRAW_TREASURY
    const token = getAddress(parsed.token);
    const to = getAddress(parsed.to);
    if (to === zeroAddress) {
      throw new GatewayHttpError(400, "Zero address withdrawal is not allowed.");
    }
    const amount = BigInt(parsed.amount);

    const { txHash, receipt } = await simulateAndSubmitRelayerTx({
      broadcastOnly: asyncMode,
      config,
      publicClient,
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "withdrawTreasuryWithSig",
      args: [
        owner,
        token,
        to,
        amount,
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
        action: "WITHDRAW_TREASURY",
        targetId: token,
        metadataJson: {
          token,
          to,
          amount: amount.toString(),
        },
      });
      return NextResponse.json({
        status: "PENDING",
        txHash: txHashLower,
        explorerUrl,
      });
    }

    const entryRow = await commitWithdrawFromReceipt({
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
