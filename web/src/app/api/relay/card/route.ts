import { NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getAddress, parseEventLogs, zeroAddress, type Hex } from "viem";
import {
  cardVaultAbi,
  computeHandleHash,
  getExplorerTxUrl,
  normalizeHandle,
  relayCardSchema,
} from "@kyrin/core";
import { ledgerEvents, merchants, virtualCards } from "@kyrin/core/db";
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
  enforceRelayerRateLimits,
  extractClientIp,
  simulateAndSubmitRelayerTx,
  syncCardFromOnChain,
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

      const parsedLogs = parseEventLogs({
        abi: cardVaultAbi,
        logs: receipt.logs,
        strict: false,
      });
      const issuedLog = parsedLogs.find((l) => l.eventName === "CardIssued");
      const rawCardId =
        issuedLog?.args.cardId ?? (simResult as Hex | undefined);
      if (!rawCardId) {
        throw new GatewayHttpError(
          500,
          "CardIssued event missing from transaction receipt.",
        );
      }

      const cardId = rawCardId.toLowerCase() as Hex;
      const onChainCard = await publicClient.readContract({
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "getCard",
        args: [cardId],
      });

      const createdAtDate = issuedLog?.args.createdAt
        ? new Date(Number(issuedLog.args.createdAt) * 1000)
        : new Date();
      const expiresAtDate =
        onChainCard.expiresAt > 0n
          ? new Date(Number(onChainCard.expiresAt) * 1000)
          : null;

      const [cardRow] = await db
        .insert(virtualCards)
        .values({
          chainId: config.chainId,
          cardId,
          ownerAddress: owner,
          signerAddress: signer,
          tokenAddress: token,
          cardType: params.cardType,
          label: params.label,
          last4: cardId.slice(-4).toUpperCase(),
          maxPerTxBaseUnits: onChainCard.maxPerTx.toString(),
          dailyLimitBaseUnits: onChainCard.dailyLimit.toString(),
          totalLimitBaseUnits: onChainCard.totalLimit.toString(),
          spentTodayBaseUnits: onChainCard.spentToday.toString(),
          lastSpendDay: Number(onChainCard.lastSpendDay),
          totalSpentBaseUnits: onChainCard.totalSpent.toString(),
          spendNonce: Number(onChainCard.spendNonce),
          allowlistEnabled: onChainCard.allowlistEnabled,
          allowlistHandles,
          allowlistHashes: initialAllowlistHashes,
          frozen: onChainCard.frozen,
          revoked: onChainCard.revoked,
          expiresAt: expiresAtDate,
          createdAt: createdAtDate,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [virtualCards.chainId, virtualCards.cardId],
          set: {
            label: params.label,
            allowlistHandles,
            allowlistHashes: initialAllowlistHashes,
            updatedAt: new Date(),
          },
        })
        .returning();

      const txHashLower = txHash.toLowerCase();
      return NextResponse.json({
        txHash: txHashLower,
        explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
        card: mapVirtualCardRow(cardRow),
      });
    }

    if (parsed.action === "SET_FROZEN") {
      const cardId = parsed.cardId.toLowerCase() as Hex;
      const [existing] = await db
        .select()
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, config.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );

      const { txHash } = await simulateAndSubmitRelayerTx({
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

      const card = await syncCardFromOnChain({
        db,
        config,
        publicClient,
        cardId,
        existing,
      });

      const txHashLower = txHash.toLowerCase();
      return NextResponse.json({
        txHash: txHashLower,
        explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
        card,
      });
    }

    if (parsed.action === "REVOKE_CARD") {
      const cardId = parsed.cardId.toLowerCase() as Hex;
      const [existing] = await db
        .select()
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, config.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );

      const { txHash } = await simulateAndSubmitRelayerTx({
        config,
        publicClient,
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "revokeCardWithSig",
        args: [owner, cardId, BigInt(parsed.deadline), parsed.signature as Hex],
      });

      const card = await syncCardFromOnChain({
        db,
        config,
        publicClient,
        cardId,
        existing,
      });

      const txHashLower = txHash.toLowerCase();
      return NextResponse.json({
        txHash: txHashLower,
        explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
        card,
      });
    }

    if (parsed.action === "SET_ALLOWLIST") {
      const cardId = parsed.cardId.toLowerCase() as Hex;
      const normalizedHashes = parsed.handles.map((h) => h.toLowerCase() as Hex);

      const { txHash } = await simulateAndSubmitRelayerTx({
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

      const [existing] = await db
        .select()
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, config.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );

      const syncedCard = await syncCardFromOnChain({
        db,
        config,
        publicClient,
        cardId,
        existing,
      });

      const hashSet = new Set(existing?.allowlistHashes ?? []);
      for (const h of normalizedHashes) {
        if (parsed.allowed) hashSet.add(h);
        else hashSet.delete(h);
      }
      const nextHashes = [...hashSet];

      const nameByHash = new Map<string, string>();
      for (const existingName of existing?.allowlistHandles ?? []) {
        try {
          nameByHash.set(
            computeHandleHash(existingName).toLowerCase(),
            normalizeHandle(existingName),
          );
        } catch {
          // ignore
        }
      }
      for (const suppliedName of parsed.handleNames ?? []) {
        const norm = normalizeHandle(suppliedName);
        nameByHash.set(computeHandleHash(norm).toLowerCase(), norm);
      }

      if (nextHashes.length > 0) {
        const merchantRows = await db
          .select({
            handleHash: merchants.handleHash,
            handle: merchants.handle,
          })
          .from(merchants)
          .where(
            and(
              eq(merchants.chainId, config.chainId),
              inArray(merchants.handleHash, nextHashes),
            ),
          );
        for (const m of merchantRows) {
          nameByHash.set(m.handleHash.toLowerCase(), m.handle);
        }
      }

      const nextHandles = nextHashes
        .map((h) => nameByHash.get(h))
        .filter((h): h is string => Boolean(h));

      const [updatedRow] = await db
        .update(virtualCards)
        .set({
          allowlistHashes: nextHashes,
          allowlistHandles: nextHandles,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(virtualCards.chainId, config.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        )
        .returning();

      const txHashLower = txHash.toLowerCase();
      return NextResponse.json({
        txHash: txHashLower,
        explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
        card: updatedRow ? mapVirtualCardRow(updatedRow) : syncedCard,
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

    const parsedLogs = parseEventLogs({
      abi: cardVaultAbi,
      logs: receipt.logs,
      strict: false,
    });
    const withdrawLog = parsedLogs.find(
      (l) => l.eventName === "TreasuryWithdrawn",
    );
    const actualAmount = (withdrawLog?.args.amount ?? amount).toString();
    const txHashLower = txHash.toLowerCase();
    const blockNumber = Number(receipt.blockNumber);

    const [insertedRow] = await db
      .insert(ledgerEvents)
      .values({
        chainId: config.chainId,
        ownerAddress: owner,
        tokenAddress: token,
        direction: "OUT",
        kind: "TREASURY_WITHDRAW",
        status: "SETTLED",
        subtotalBaseUnits: actualAmount,
        feeBaseUnits: "0",
        totalBaseUnits: actualAmount,
        txHash: txHashLower,
        blockNumber,
      })
      .onConflictDoUpdate({
        target: [
          ledgerEvents.chainId,
          ledgerEvents.txHash,
          ledgerEvents.kind,
        ],
        targetWhere: sql`tx_hash IS NOT NULL`,
        set: {
          blockNumber,
        },
      })
      .returning();

    const treasury = await getTreasurySummary({
      config,
      publicClient,
      ownerAddress: owner,
    });

    return NextResponse.json({
      txHash: txHashLower,
      explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
      treasury,
      entry: mapLedgerEventRow(insertedRow),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
