import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAddress, type Address, type Hex } from "viem";
import {
  bytes32Schema,
  cardVaultAbi,
  getExplorerTxUrl,
  merchantRegistryAbi,
} from "@kyrin/core";
import { charges, merchants, virtualCards } from "@kyrin/core/db";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import { mapChargeRow } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ chargeId: string }> },
) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const { chargeId } = await context.params;
    const validChargeId = bytes32Schema.parse(chargeId).toLowerCase() as Hex;

    const [row] = await db
      .select({
        charge: charges,
        merchant: merchants,
      })
      .from(charges)
      .innerJoin(
        merchants,
        and(
          eq(merchants.chainId, charges.chainId),
          eq(merchants.handleHash, charges.merchantHandleHash),
        ),
      )
      .where(
        and(
          eq(charges.chargeId, validChargeId),
          eq(charges.chainId, config.chainId),
        ),
      );

    if (!row) {
      throw new GatewayHttpError(404, "Charge not found.");
    }

    let cardLabel: string | null = null;
    if (row.charge.cardId) {
      const [cardRow] = await db
        .select({ label: virtualCards.label })
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, config.chainId),
            eq(virtualCards.cardId, row.charge.cardId.toLowerCase()),
          ),
        );
      cardLabel = cardRow?.label ?? null;
    }

    const [verifiedOnChain, liveFeeBps] = await Promise.all([
      publicClient
        .readContract({
          address: config.merchantRegistryAddress,
          abi: merchantRegistryAbi,
          functionName: "verifyMerchant",
          args: [
            row.merchant.handleHash as Hex,
            getAddress(row.merchant.payoutAddress) as Address,
            getAddress(row.merchant.quoteSignerAddress) as Address,
          ],
        })
        .catch(() => false),
      publicClient
        .readContract({
          address: config.cardVaultAddress,
          abi: cardVaultAbi,
          functionName: "feeBps",
        })
        .catch(() => BigInt(row.charge.feeBps)),
    ]);

    const mappedCharge = mapChargeRow(row.charge, {
      merchantHandle: row.merchant.handle,
      merchantPayoutAddress: row.merchant.payoutAddress,
      cardLabel,
    });

    return NextResponse.json({
      charge: mappedCharge,
      quote: row.charge.quoteJson,
      merchantSignature: row.charge.merchantSignature,
      verification: {
        verifiedOnChain: Boolean(verifiedOnChain),
        handle: row.merchant.handle,
        handleHash: row.merchant.handleHash,
        payoutAddress: row.merchant.payoutAddress,
        quoteSigner: row.merchant.quoteSignerAddress,
        active: row.merchant.active,
      },
      chainId: config.chainId,
      cardVaultAddress: config.cardVaultAddress,
      tokenAddress: row.charge.tokenAddress,
      liveFeeBps: Number(liveFeeBps),
      explorerUrl: mappedCharge.txHash
        ? getExplorerTxUrl(config.chainId, mappedCharge.txHash)
        : null,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
