import "server-only";

import { randomBytes } from "node:crypto";
import { getAddress, type Address, type Hex, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  buildChargeQuoteTypedData,
  calculateChargeBreakdown,
  cardVaultAbi,
  type ChargeQuoteJson,
  type PaymentRequiredPayload,
} from "@kyrin/core";
import {
  charges,
  unsealManagedQuoteKey,
  type KyrinDb,
  type MerchantRow,
} from "@kyrin/core/db";
import type { Charge } from "@/types/kyrin";
import {
  GatewayHttpError,
  requireMasterKey,
  type KyrinServerConfig,
} from "./config";
import { mapChargeRow } from "./queries";

export async function createSignedCharge(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  merchantRow: MerchantRow;
  amountBaseUnits: bigint;
  description: string;
  expiresInSeconds: number;
  tokenAddress?: Address;
  metadata?: Record<string, unknown>;
  settleEndpoint?: string;
}): Promise<{
  charge: Charge;
  quote: ChargeQuoteJson;
  merchantSignature: Hex;
  checkoutUrl: string;
  x402: PaymentRequiredPayload;
}> {
  const { db, config, publicClient, merchantRow } = params;

  if (!merchantRow.active) {
    throw new GatewayHttpError(
      400,
      `Merchant @${merchantRow.handle} is currently inactive.`,
    );
  }

  if (!merchantRow.managedQuoteKeyEnc) {
    throw new GatewayHttpError(
      400,
      `Merchant @${merchantRow.handle} does not have a Gateway-managed quote signing key.`,
    );
  }

  const masterKey = requireMasterKey(config);
  const aad = `${config.chainId}:${getAddress(merchantRow.ownerAddress)}:${merchantRow.handleHash.toLowerCase()}`;
  let quoteKeyHex: Hex;
  try {
    quoteKeyHex = unsealManagedQuoteKey(
      merchantRow.managedQuoteKeyEnc,
      masterKey,
      aad,
    ) as Hex;
  } catch {
    throw new GatewayHttpError(
      500,
      "Failed to unseal merchant managed quote key.",
    );
  }

  const quoteAccount = privateKeyToAccount(quoteKeyHex);
  if (
    quoteAccount.address.toLowerCase() !==
    merchantRow.quoteSignerAddress.toLowerCase()
  ) {
    throw new GatewayHttpError(
      400,
      "Merchant managed quote key does not match registered quoteSigner.",
    );
  }

  const resolvedToken = getAddress(
    params.tokenAddress ?? (merchantRow.preferredToken as Address),
  );
  if (resolvedToken !== config.tusd8Address) {
    const supported = await publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "supportedTokens",
      args: [resolvedToken],
    });
    if (!supported) {
      throw new GatewayHttpError(
        400,
        `Token ${resolvedToken} is not supported on CardVault.`,
        { code: "UnsupportedToken" },
      );
    }
  }

  const feeBpsRaw = await publicClient.readContract({
    address: config.cardVaultAddress,
    abi: cardVaultAbi,
    functionName: "feeBps",
  });
  const feeBps = Number(feeBpsRaw);
  const breakdown = calculateChargeBreakdown(params.amountBaseUnits, feeBps);

  const chargeId = `0x${randomBytes(32).toString("hex")}` as Hex;
  const expiresAtSec = BigInt(
    Math.floor(Date.now() / 1000) + params.expiresInSeconds,
  );
  const expiresAtDate = new Date(Number(expiresAtSec) * 1000);
  const payoutAddress = getAddress(merchantRow.payoutAddress);

  const typedQuote = buildChargeQuoteTypedData({
    chainId: config.chainId,
    cardVault: config.cardVaultAddress,
    chargeId,
    merchantHandleHash: merchantRow.handleHash as Hex,
    token: resolvedToken,
    payoutAddress,
    amount: params.amountBaseUnits,
    expiresAt: expiresAtSec,
  });

  const merchantSignature = await quoteAccount.signTypedData(typedQuote);

  const quoteJson: ChargeQuoteJson = {
    chargeId,
    merchantHandleHash: merchantRow.handleHash.toLowerCase(),
    token: resolvedToken,
    payoutAddress,
    amount: params.amountBaseUnits.toString(),
    expiresAt: expiresAtSec.toString(),
  };

  const [inserted] = await db
    .insert(charges)
    .values({
      chargeId,
      chainId: config.chainId,
      merchantHandleHash: merchantRow.handleHash.toLowerCase(),
      tokenAddress: resolvedToken,
      tokenSymbol: "tUSD8",
      subtotalBaseUnits: breakdown.subtotalBaseUnits,
      feeBaseUnits: breakdown.platformFeeBaseUnits,
      totalBaseUnits: breakdown.totalBaseUnits,
      feeBps,
      description: params.description.trim(),
      status: "OPEN",
      quoteJson,
      merchantSignature,
      metadataJson: params.metadata ?? null,
      expiresAt: expiresAtDate,
    })
    .returning();

  const charge = mapChargeRow(inserted, {
    merchantHandle: merchantRow.handle,
    merchantPayoutAddress: payoutAddress,
  });

  const checkoutUrl = `${config.appUrl}/pay/${chargeId}`;
  const x402: PaymentRequiredPayload = {
    version: "2",
    scheme: "kyrin-card-exact",
    network: `eip155:${config.chainId}`,
    asset: resolvedToken,
    cardVault: config.cardVaultAddress,
    chargeId,
    merchantHandle: merchantRow.handle,
    description: charge.description,
    quote: quoteJson,
    merchantSignature,
    subtotal: breakdown.subtotalBaseUnits,
    platformFee: breakdown.platformFeeBaseUnits,
    total: breakdown.totalBaseUnits,
    feeBps,
    settleEndpoint: params.settleEndpoint ?? "/api/demo-merchant/insight",
    expiresAt: expiresAtDate.toISOString(),
  };

  return {
    charge,
    quote: quoteJson,
    merchantSignature,
    checkoutUrl,
    x402,
  };
}
