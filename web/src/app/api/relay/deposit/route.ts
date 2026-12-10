import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getAddress, parseEventLogs, type Hex } from "viem";
import {
  cardVaultAbi,
  getExplorerTxUrl,
  relayDepositSchema,
  splitSignature,
} from "@kyrin/core";
import { ledgerEvents } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import { getTreasurySummary, mapLedgerEventRow } from "@/server/queries";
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

    const { txHash, receipt } =
      parsed.mode === "EIP3009"
        ? await simulateAndSubmitRelayerTx({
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
            config,
            publicClient,
            address: config.cardVaultAddress,
            abi: cardVaultAbi,
            functionName: "depositWithPermit",
            args: [token, owner, amount, BigInt(parsed.deadline), v, r, s],
          });

    const parsedLogs = parseEventLogs({
      abi: cardVaultAbi,
      logs: receipt.logs,
      strict: false,
    });
    const depositLog = parsedLogs.find(
      (l) => l.eventName === "TreasuryDeposited",
    );
    const actualAmount = (depositLog?.args.amount ?? amount).toString();
    const txHashLower = txHash.toLowerCase();
    const blockNumber = Number(receipt.blockNumber);

    const [insertedRow] = await db
      .insert(ledgerEvents)
      .values({
        chainId: config.chainId,
        ownerAddress: owner,
        tokenAddress: token,
        direction: "IN",
        kind: "TREASURY_DEPOSIT",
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

    // Ensure row exists cleanly if conflict returned null (drizzle returning always returns row)
    const entryRow =
      insertedRow ??
      (
        await db
          .select()
          .from(ledgerEvents)
          .where(
            and(
              eq(ledgerEvents.chainId, config.chainId),
              eq(ledgerEvents.txHash, txHashLower),
              eq(ledgerEvents.kind, "TREASURY_DEPOSIT"),
            ),
          )
      )[0];

    return NextResponse.json({
      txHash: txHashLower,
      explorerUrl: getExplorerTxUrl(config.chainId, txHashLower),
      treasury,
      entry: mapLedgerEventRow(entryRow),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
