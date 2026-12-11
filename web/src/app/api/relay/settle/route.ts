import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { zeroAddress, type Hex } from "viem";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  cardVaultAbi,
  getExplorerTxUrl,
  relaySettleSchema,
} from "@kyrin/core";
import { virtualCards } from "@kyrin/core/db";
import { requirePrivyOwner } from "@/server/auth";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
} from "@/server/config";
import {
  executeChargeSettlement,
  extractClientIp,
} from "@/server/relayer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUDGET_OR_BALANCE_ERRORS = new Set([
  "MaxPerTxExceeded",
  "DailyLimitExceeded",
  "TotalLimitExceeded",
  "InsufficientTreasuryBalance",
  "FeeExceedsMax",
]);

export async function POST(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new GatewayHttpError(400, "Invalid JSON body.");
    }

    const parsed = relaySettleSchema.parse(rawBody);
    if (parsed.chainId !== config.chainId) {
      throw new GatewayHttpError(
        400,
        `chainId ${parsed.chainId} does not match active Gateway chain ${config.chainId}.`,
      );
    }

    const auth = await requirePrivyOwner(req, undefined, config);

    // Ensure the authenticated Privy user owns or is the designated signer of the card when the card exists
    const cardIdLower = parsed.intent.cardId.toLowerCase() as Hex;
    const [cardRow] = await db
      .select({
        ownerAddress: virtualCards.ownerAddress,
        signerAddress: virtualCards.signerAddress,
      })
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, config.chainId),
          eq(virtualCards.cardId, cardIdLower),
        ),
      );

    let cardOwner = cardRow?.ownerAddress;
    let cardSigner = cardRow?.signerAddress;
    if (!cardRow) {
      try {
        const onChainCard = await publicClient.readContract({
          address: config.cardVaultAddress,
          abi: cardVaultAbi,
          functionName: "getCard",
          args: [cardIdLower],
        });
        if (onChainCard.owner !== zeroAddress) {
          cardOwner = onChainCard.owner;
          cardSigner = onChainCard.signer;
        }
      } catch {
        // let executeChargeSettlement handle CardNotFound
      }
    }

    if (cardOwner) {
      const authorized = auth.ownerAddresses.some(
        (addr) =>
          addr.toLowerCase() === cardOwner!.toLowerCase() ||
          (cardSigner ? addr.toLowerCase() === cardSigner.toLowerCase() : false),
      );
      if (!authorized) {
        throw new GatewayHttpError(
          403,
          "Authenticated Privy wallet is neither owner nor signer of this virtual card.",
        );
      }
    }

    const asyncMode = config.chainId !== LOCAL_HARDHAT_CHAIN_ID;
    const result = await executeChargeSettlement({
      db,
      config,
      publicClient,
      chargeId: parsed.chargeId,
      intent: parsed.intent,
      cardSignature: parsed.cardSignature as Hex,
      quote: parsed.quote,
      merchantSignature: parsed.merchantSignature as Hex | undefined,
      clientIp: extractClientIp(req),
      asyncMode,
    });

    if (result.ok && result.pending) {
      return NextResponse.json({
        ok: true,
        status: "PENDING",
        idempotent: result.idempotent,
        txHash: result.txHash,
        explorerUrl: getExplorerTxUrl(config.chainId, result.txHash),
        chargeId: parsed.chargeId.toLowerCase(),
        cardId: cardIdLower,
      });
    }

    if (result.ok) {
      return NextResponse.json({
        ok: true,
        status: "CONFIRMED",
        idempotent: result.idempotent,
        txHash: result.txHash,
        explorerUrl: getExplorerTxUrl(config.chainId, result.txHash),
        charge: result.charge,
        card: result.card,
        treasury: result.treasury,
        entry: result.entry,
        ...(result.webhook ? { webhook: result.webhook } : {}),
      });
    }

    const status = BUDGET_OR_BALANCE_ERRORS.has(result.errorCode) ? 402 : 403;
    return NextResponse.json(
      {
        ok: false,
        errorCode: result.errorCode,
        reasonHuman: result.reasonHuman,
        declinedEntry: result.declinedEntry,
        code: result.errorCode,
        message: result.reasonHuman,
        declinedId: result.declinedEntry.id,
      },
      { status },
    );
  } catch (err) {
    return errorToResponse(err);
  }
}
