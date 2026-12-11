import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAddress, isHex, type Hex } from "viem";
import { getExplorerTxUrl } from "@kyrin/core";
import { merchants, relayTxs } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import {
  getTreasurySummary,
  mapChargeRow,
  mapLedgerEventRow,
  mapMerchantRow,
  mapVirtualCardRow,
} from "@/server/queries";
import { reconcileRelayTxRow } from "@/server/relayReconciler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/relay/status?txHash=0x..&owner=0x.. (&handleHash=0x.. optional legacy fallback)
 * Checks on-chain transaction receipt, reconciles PostgreSQL state atomically, and returns
 * `{ status: "PENDING" | "SUCCESS" | "REVERTED", txHash, explorerUrl, card?, merchant?, treasury?, entry?, charge?, webhook?, reason? }`.
 */
export async function GET(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const url = new URL(req.url);
    const txHash = url.searchParams.get("txHash") ?? "";
    const ownerParam = url.searchParams.get("owner") ?? "";
    const handleHashParam = url.searchParams.get("handleHash");

    if (!isHex(txHash) || txHash.length !== 66) {
      throw new GatewayHttpError(400, "Invalid txHash.");
    }

    const auth = await requirePrivyOwner(req, ownerParam || undefined, config);
    const owner = getAddress(auth.primaryOwner);
    const txHashLower = txHash.toLowerCase();
    const explorerUrl = getExplorerTxUrl(config.chainId, txHashLower);

    const [relayRow] = await db
      .select()
      .from(relayTxs)
      .where(
        and(
          eq(relayTxs.chainId, config.chainId),
          eq(relayTxs.txHash, txHashLower),
        ),
      );

    if (relayRow) {
      const authorized = auth.ownerAddresses.some(
        (addr) => addr.toLowerCase() === relayRow.ownerAddress.toLowerCase(),
      );
      if (!authorized && owner.toLowerCase() !== relayRow.ownerAddress.toLowerCase()) {
        throw new GatewayHttpError(
          403,
          "Authenticated Privy wallet does not own this transaction.",
        );
      }

      const reconciled = await reconcileRelayTxRow({
        db,
        config,
        publicClient,
        row: relayRow,
      });

      if (reconciled.status === "PENDING") {
        return NextResponse.json({
          status: "PENDING",
          action: relayRow.action,
          txHash: txHashLower,
          explorerUrl,
        });
      }

      if (reconciled.status === "REVERTED") {
        return NextResponse.json({
          status: "REVERTED",
          action: relayRow.action,
          txHash: txHashLower,
          explorerUrl,
          reason: reconciled.reason,
        });
      }

      const needsTreasury =
        reconciled.action === "DEPOSIT" ||
        reconciled.action === "WITHDRAW_TREASURY" ||
        reconciled.action === "SETTLE_CHARGE";

      const treasury = needsTreasury
        ? await getTreasurySummary({
            config,
            publicClient,
            ownerAddress: reconciled.ownerAddress,
          })
        : undefined;

      const card = reconciled.cardRow
        ? mapVirtualCardRow(reconciled.cardRow)
        : undefined;
      const merchant = reconciled.merchantRow
        ? mapMerchantRow(reconciled.merchantRow)
        : undefined;
      const entry = reconciled.entryRow
        ? mapLedgerEventRow(reconciled.entryRow, card?.label ?? null)
        : undefined;
      const charge = reconciled.chargeRow
        ? mapChargeRow(reconciled.chargeRow, {
            merchantHandle: merchant?.handle ?? "merchant",
            merchantPayoutAddress:
              merchant?.payoutAddress ?? reconciled.chargeRow.quoteJson.payoutAddress,
            cardLabel: card?.label ?? null,
          })
        : undefined;

      return NextResponse.json({
        status: "SUCCESS",
        action: reconciled.action,
        txHash: txHashLower,
        explorerUrl,
        ...(card ? { card } : {}),
        ...(merchant ? { merchant } : {}),
        ...(entry ? { entry } : {}),
        ...(charge ? { charge } : {}),
        ...(treasury ? { treasury } : {}),
        ...(reconciled.webhook ? { webhook: reconciled.webhook } : {}),
      });
    }

    // Legacy fallback when handleHash is supplied without a relay_txs row
    const receipt = await publicClient
      .getTransactionReceipt({ hash: txHashLower as Hex })
      .catch(() => null);

    if (!receipt) {
      return NextResponse.json({
        status: "PENDING",
        txHash: txHashLower,
        explorerUrl,
      });
    }

    const handleHash = handleHashParam?.toLowerCase() as Hex | undefined;
    const where = handleHash
      ? and(
          eq(merchants.chainId, config.chainId),
          eq(merchants.handleHash, handleHash),
          eq(merchants.ownerAddress, owner),
        )
      : undefined;

    if (receipt.status !== "success") {
      if (where) {
        await db.delete(merchants).where(and(where, eq(merchants.active, false)));
      }
      return NextResponse.json({
        status: "REVERTED",
        txHash: txHashLower,
        explorerUrl,
        reason:
          "On-chain transaction reverted (the signature may have expired). Please try again.",
      });
    }

    let merchant = null;
    if (where) {
      const [row] = await db
        .update(merchants)
        .set({ active: true, updatedAt: new Date() })
        .where(where)
        .returning();
      merchant = row ? mapMerchantRow(row) : null;
    }

    return NextResponse.json({
      status: "SUCCESS",
      txHash: txHashLower,
      explorerUrl,
      merchant,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
