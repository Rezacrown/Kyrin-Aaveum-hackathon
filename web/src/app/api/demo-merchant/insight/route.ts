import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAddress, zeroAddress, type Hex, type PublicClient } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  X402_HEADERS,
  computeHandleHash,
  decodePaymentSignature,
  encodePaymentRequired,
  encodePaymentResponse,
  getExplorerTxUrl,
  merchantRegistryAbi,
  type PaymentResponsePayload,
} from "@kyrin/core";
import {
  merchants,
  sealManagedQuoteKey,
  type KyrinDb,
  type MerchantRow,
} from "@kyrin/core/db";
import { createSignedCharge } from "@/server/charges";
import {
  GatewayHttpError,
  ensureServerReady,
  errorToResponse,
  requireMasterKey,
  type KyrinServerConfig,
} from "@/server/config";
import {
  executeChargeSettlement,
  extractClientIp,
  getRelayerSigner,
  simulateAndSubmitRelayerTx,
} from "@/server/relayer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_INSIGHT_AMOUNT = 500_000n; // 0.50 tUSD8
const MAX_DEMO_INSIGHT_AMOUNT = 1_000_000_000n; // 1,000 tUSD8 safety ceiling

async function ensureDatafeedMerchant(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
}): Promise<MerchantRow> {
  const { db, config, publicClient } = params;
  const handle = "datafeed";
  const handleHash = computeHandleHash(handle).toLowerCase() as Hex;

  const [existing] = await db
    .select()
    .from(merchants)
    .where(
      and(
        eq(merchants.chainId, config.chainId),
        eq(merchants.handleHash, handleHash),
      ),
    );

  const onChain = await publicClient.readContract({
    address: config.merchantRegistryAddress,
    abi: merchantRegistryAbi,
    functionName: "getMerchant",
    args: [handleHash],
  });

  if (existing && existing.managedQuoteKeyEnc && onChain.owner !== zeroAddress) {
    return existing;
  }

  if (config.chainId !== LOCAL_HARDHAT_CHAIN_ID) {
    throw new GatewayHttpError(
      503,
      "Demo merchant @datafeed is not registered on this network yet.",
    );
  }

  // On local Hardhat 31337, auto-bootstrap @datafeed cleanly if not registered yet
  const masterKey = requireMasterKey(config);
  const { account: relayerAccount } = getRelayerSigner(config);
  const owner = getAddress(relayerAccount.address);

  const quotePrivKey = generatePrivateKey();
  const quoteAccount = privateKeyToAccount(quotePrivKey);
  const aad = `${config.chainId}:${owner}:${handleHash}`;
  const sealedQuoteKey = sealManagedQuoteKey(quotePrivKey, masterKey, aad);

  if (onChain.owner === zeroAddress) {
    await simulateAndSubmitRelayerTx({
      config,
      publicClient,
      address: config.merchantRegistryAddress,
      abi: merchantRegistryAbi,
      functionName: "registerMerchant",
      args: [handle, owner, quoteAccount.address, config.tusd8Address],
    });
  } else if (onChain.owner.toLowerCase() === owner.toLowerCase()) {
    await simulateAndSubmitRelayerTx({
      config,
      publicClient,
      address: config.merchantRegistryAddress,
      abi: merchantRegistryAbi,
      functionName: "updateMerchant",
      args: [handleHash, owner, quoteAccount.address, config.tusd8Address, true],
    });
  } else {
    throw new GatewayHttpError(
      503,
      "On-chain @datafeed owner lacks managed quote key in local database.",
    );
  }

  const webhookSecret = `whsec_kyrin_${randomBytes(16).toString("hex")}`;
  const [upserted] = await db
    .insert(merchants)
    .values({
      chainId: config.chainId,
      handleHash,
      handle,
      ownerAddress: owner,
      payoutAddress: owner,
      quoteSignerAddress: quoteAccount.address,
      managedQuoteKeyEnc: sealedQuoteKey,
      preferredToken: config.tusd8Address,
      webhookSecret,
      active: true,
    })
    .onConflictDoUpdate({
      target: [merchants.chainId, merchants.handleHash],
      set: {
        payoutAddress: owner,
        quoteSignerAddress: quoteAccount.address,
        managedQuoteKeyEnc: sealedQuoteKey,
        preferredToken: config.tusd8Address,
        active: true,
        updatedAt: new Date(),
      },
    })
    .returning();

  return upserted;
}

export async function GET(req: Request) {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const paymentSigHeader =
      req.headers.get(X402_HEADERS.PAYMENT_SIGNATURE) ??
      req.headers.get("payment-signature");

    // 1. No PAYMENT-SIGNATURE header -> create OPEN @datafeed Charge and reply HTTP 402
    if (!paymentSigHeader) {
      const merchantRow = await ensureDatafeedMerchant({
        db,
        config,
        publicClient,
      });

      const url = new URL(req.url);
      const amountParam = url.searchParams.get("amount");
      let amount = DEFAULT_INSIGHT_AMOUNT;
      if (amountParam !== null && amountParam.trim() !== "") {
        if (!/^\d{1,78}$/.test(amountParam.trim())) {
          throw new GatewayHttpError(
            400,
            "Query param amount must be a positive integer base-unit string.",
          );
        }
        amount = BigInt(amountParam.trim());
        if (amount <= 0n || amount > MAX_DEMO_INSIGHT_AMOUNT) {
          throw new GatewayHttpError(
            400,
            `Demo insight amount must be between 1 and ${MAX_DEMO_INSIGHT_AMOUNT.toString()} base units.`,
          );
        }
      }

      const descriptionParam = url.searchParams.get("description")?.trim();
      const description =
        descriptionParam && descriptionParam.length >= 2
          ? descriptionParam.slice(0, 200)
          : "HTTP 402 · Telemetry Market Data Insight";

      const created = await createSignedCharge({
        db,
        config,
        publicClient,
        merchantRow,
        amountBaseUnits: amount,
        description,
        expiresInSeconds: 900,
        settleEndpoint: "/api/demo-merchant/insight",
      });

      const encodedRequired = encodePaymentRequired(created.x402);

      return NextResponse.json(
        {
          error: "Payment Required",
          scheme: created.x402.scheme,
          network: created.x402.network,
          chargeId: created.charge.chargeId,
          paymentRequired: created.x402,
        },
        {
          status: 402,
          headers: {
            [X402_HEADERS.PAYMENT_REQUIRED]: encodedRequired,
            "Cache-Control": "no-store",
          },
        },
      );
    }

    // 2. PAYMENT-SIGNATURE header present -> decode, simulate, settle, and reply 200 (or 402 declined)
    let decodedSig;
    try {
      decodedSig = decodePaymentSignature(paymentSigHeader);
    } catch (err) {
      throw new GatewayHttpError(
        400,
        err instanceof Error
          ? err.message
          : "Invalid x402 PAYMENT-SIGNATURE header.",
      );
    }

    if (
      decodedSig.network &&
      decodedSig.network !== `eip155:${config.chainId}`
    ) {
      throw new GatewayHttpError(
        400,
        `x402 network ${decodedSig.network} does not match active chain eip155:${config.chainId}.`,
      );
    }

    const result = await executeChargeSettlement({
      db,
      config,
      publicClient,
      chargeId: decodedSig.chargeId,
      intent: decodedSig.intent,
      cardSignature: decodedSig.cardSignature as Hex,
      clientIp: extractClientIp(req),
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: "DECLINED",
          direction: "BLOCKED",
          errorCode: result.errorCode,
          reasonHuman: result.reasonHuman,
          code: result.errorCode,
          message: result.reasonHuman,
          declinedId: result.declinedEntry.id,
          declinedEntry: result.declinedEntry,
        },
        {
          status: 402,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    if (result.pending) {
      return NextResponse.json(
        {
          ok: true,
          status: "PENDING",
          txHash: result.txHash,
          explorerUrl: getExplorerTxUrl(config.chainId, result.txHash),
        },
        {
          status: 202,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    const explorerUrl = getExplorerTxUrl(config.chainId, result.txHash);
    const paymentResponse: PaymentResponsePayload = {
      version: "2",
      txHash: result.txHash,
      explorerUrl,
      chargeId: result.charge.chargeId as Hex,
      settledTotal: result.charge.totalBaseUnits,
      subtotal: result.charge.subtotalBaseUnits,
      platformFee: result.charge.platformFeeBaseUnits,
      settledAt: result.charge.settledAt ?? new Date().toISOString(),
    };

    const encodedResponse = encodePaymentResponse(paymentResponse);

    return NextResponse.json(
      {
        ok: true,
        idempotent: result.idempotent,
        resource: "kyrin-telemetry-insight-v1",
        merchant: `@${result.charge.merchantHandle}`,
        data: {
          pair: "QDAY/USD",
          chainId: config.chainId,
          finality: "shanghai-evm",
          tpsEstimate: 4200,
          gaslessRelayerActive: true,
          settlementToken: "tUSD8",
          generatedAt: new Date().toISOString(),
        },
        receipt: paymentResponse,
        charge: result.charge,
        ...(result.webhook ? { webhook: result.webhook } : {}),
      },
      {
        status: 200,
        headers: {
          [X402_HEADERS.PAYMENT_RESPONSE]: encodedResponse,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (err) {
    return errorToResponse(err);
  }
}
