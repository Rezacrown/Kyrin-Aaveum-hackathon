import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import {
  BaseError,
  createWalletClient,
  getAddress,
  http,
  parseEventLogs,
  zeroAddress,
  type Abi,
  type Address,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
  type WalletClient,
} from "viem";
import {
  privateKeyToAccount,
  type PrivateKeyAccount,
} from "viem/accounts";
import { isAnvilAccount } from "@aevum-kit/aevum";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  cardVaultAbi,
  decodeKyrinError,
  getChainById,
  getExplorerTxUrl,
  merchantRegistryAbi,
  quotePlatformFee,
  type CardSpendIntentJson,
  type ChargeQuoteJson,
} from "@kyrin/core";
import {
  charges,
  ledgerEvents,
  merchants,
  virtualCards,
  webhookDeliveries,
  type ChargeRow,
  type KyrinDb,
  type MerchantRow,
  type VirtualCardRow,
} from "@kyrin/core/db";
import type {
  CardType,
  Charge,
  GuardrailErrorCode,
  MoneyFlowEntry,
  TreasurySummary,
  VirtualCard,
  WebhookDelivery,
} from "@/types/kyrin";
import { GatewayHttpError, type KyrinServerConfig } from "./config";
import {
  getTreasurySummary,
  mapChargeRow,
  mapLedgerEventRow,
  mapVirtualCardRow,
  mapWebhookRow,
} from "./queries";
import { dispatchChargeSettledWebhook } from "./webhooks";

interface CachedRelayerEntry {
  account: PrivateKeyAccount;
  walletClient: WalletClient;
}

declare global {
  // eslint-disable-next-line no-var
  var __kyrinRelayerCache: Map<string, CachedRelayerEntry> | undefined;
  // eslint-disable-next-line no-var
  var __kyrinRateHits: Map<string, number[]> | undefined;
  // eslint-disable-next-line no-var
  var __kyrinDailyTxState: { day: string; count: number } | undefined;
}

export function extractClientIp(req: Request): string {
  const trusted = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (trusted) {
    return req.headers.get(trusted)?.split(",")[0]?.trim() || "unknown";
  }
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    return xff.split(",").at(-1)?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function hitSlidingWindow(bucket: string, limit: number): boolean {
  if (!globalThis.__kyrinRateHits) {
    globalThis.__kyrinRateHits = new Map();
  }
  const hits = globalThis.__kyrinRateHits;
  const now = Date.now();
  const recent = (hits.get(bucket) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(bucket, recent);

  if (hits.size > 10_000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= 60_000)) {
        hits.delete(k);
      }
    }
  }
  return recent.length > limit;
}

export function enforceRelayerRateLimits(
  clientIp: string,
  walletAddress: string,
  config: KyrinServerConfig,
): void {
  const isLocal = config.chainId === LOCAL_HARDHAT_CHAIN_ID;
  const perIpLimit = Number(
    process.env.RELAYER_PER_IP_PER_MINUTE ?? (isLocal ? 240 : 60),
  );
  const perWalletLimit = Number(
    process.env.RELAYER_PER_WALLET_PER_MINUTE ?? (isLocal ? 120 : 30),
  );

  if (hitSlidingWindow(`ip:${clientIp}`, perIpLimit)) {
    throw new GatewayHttpError(429, "Too many relayer requests from this IP. Wait a minute.");
  }
  if (hitSlidingWindow(`wallet:${walletAddress.toLowerCase()}`, perWalletLimit)) {
    throw new GatewayHttpError(
      429,
      "Too many relayer requests for this wallet. Wait a minute.",
    );
  }
}

function getDailyTxState() {
  const today = new Date().toISOString().slice(0, 10);
  if (
    !globalThis.__kyrinDailyTxState ||
    globalThis.__kyrinDailyTxState.day !== today
  ) {
    globalThis.__kyrinDailyTxState = { day: today, count: 0 };
  }
  return globalThis.__kyrinDailyTxState;
}

export function assertDailyRelayerLimit(config: KyrinServerConfig): void {
  const state = getDailyTxState();
  if (state.count >= config.relayerDailyTxLimit) {
    throw new GatewayHttpError(
      503,
      "Kyrin Relayer reached its daily transaction cap.",
    );
  }
}

function recordRelayerTxSent(): void {
  const state = getDailyTxState();
  state.count += 1;
}

declare global {
  // eslint-disable-next-line no-var
  var __kyrinRelayerQueue: Map<string, Promise<unknown>> | undefined;
}

async function runSerializedForRelayer<T>(
  queueKey: string,
  fn: () => Promise<T>,
): Promise<T> {
  if (!globalThis.__kyrinRelayerQueue) {
    globalThis.__kyrinRelayerQueue = new Map();
  }
  const queues = globalThis.__kyrinRelayerQueue;
  const prev = queues.get(queueKey) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  queues.set(queueKey, next);
  try {
    return await next;
  } finally {
    if (queues.get(queueKey) === next) {
      queues.delete(queueKey);
    }
  }
}

/**
 * Lazily instantiates and caches the Relayer PrivateKeyAccount and WalletClient.
 * Uses fresh on-chain `latest` nonces inside a per-relayer mutex queue so a dropped
 * or timed-out testnet tx can NEVER permanently poison future nonces.
 * Strictly refuses public Hardhat/Anvil default keys whenever chainId !== 31337.
 */
export function getRelayerSigner(config: KyrinServerConfig): CachedRelayerEntry {
  if (!config.relayerPrivateKey) {
    throw new GatewayHttpError(
      503,
      "Kyrin Relayer is not configured yet — populate RELAYER_PRIVATE_KEY.",
    );
  }

  const cacheKey = `${config.chainId}:${config.rpcUrl}:${config.relayerPrivateKey}`;
  if (!globalThis.__kyrinRelayerCache) {
    globalThis.__kyrinRelayerCache = new Map();
  }

  let entry = globalThis.__kyrinRelayerCache.get(cacheKey);
  if (!entry) {
    const account = privateKeyToAccount(config.relayerPrivateKey);
    const baseChain = getChainById(config.chainId);
    const chain = {
      ...baseChain,
      id: config.chainId,
      rpcUrls: { default: { http: [config.rpcUrl] } },
    };
    const walletClient = createWalletClient({
      account,
      chain,
      transport: http(config.rpcUrl, {
        timeout: 25_000,
        retryCount: 3,
        retryDelay: 500,
      }),
    });
    entry = { account, walletClient };
    globalThis.__kyrinRelayerCache.set(cacheKey, entry);
  }

  if (
    isAnvilAccount(entry.account.address) &&
    config.chainId !== LOCAL_HARDHAT_CHAIN_ID
  ) {
    throw new GatewayHttpError(
      503,
      `Security block: public Hardhat/Anvil relayer key (${entry.account.address}) is strictly forbidden on chain ${config.chainId}.`,
    );
  }

  return entry;
}

export async function simulateAndSubmitRelayerTx<
  const TAbi extends Abi | readonly unknown[],
>(params: {
  config: KyrinServerConfig;
  publicClient: PublicClient;
  address: Address;
  abi: TAbi;
  functionName: string;
  args: readonly unknown[];
  tokenSymbol?: string;
  /** Return right after broadcast (receipt is null); caller polls /api/relay/status. */
  broadcastOnly?: boolean;
}): Promise<{
  txHash: Hex;
  receipt: TransactionReceipt;
  simResult: unknown;
}> {
  const { account, walletClient } = getRelayerSigner(params.config);
  assertDailyRelayerLimit(params.config);

  const queueKey = `${params.config.chainId}:${account.address.toLowerCase()}`;

  return runSerializedForRelayer(queueKey, async () => {
    let sim: { result: unknown; request: { gas?: bigint } };
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sim = (await params.publicClient.simulateContract({
        account,
        address: params.address,
        abi: params.abi,
        functionName: params.functionName,
        args: params.args,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)) as unknown as { result: unknown; request: { gas?: bigint } };
    } catch (err) {
      if (err instanceof BaseError && /insufficient funds/i.test(err.message)) {
        throw new GatewayHttpError(
          503,
          "Gasless relayer wallet has insufficient native gas.",
          { code: "RelayerInsufficientGas" },
        );
      }
      const decoded = decodeKyrinError(err, {
        tokenSymbol: params.tokenSymbol ?? "tUSD8",
        tokenDecimals: 6,
      });
      throw new GatewayHttpError(400, decoded.reasonHuman, {
        code: decoded.errorCode,
        extra: { errorCode: decoded.errorCode },
      });
    }

    const isLocal = params.config.chainId === LOCAL_HARDHAT_CHAIN_ID;
    const latestNonce = await params.publicClient.getTransactionCount({
      address: account.address,
      blockTag: "latest",
    });
    // Queue behind txs the node already holds in its pool (the testnet can take
    // minutes to include them) instead of replacing them. If the pool lost a tx,
    // pending == latest and we naturally reuse the free nonce.
    const nonce = isLocal
      ? latestNonce
      : await params.publicClient
          .getTransactionCount({ address: account.address, blockTag: "pending" })
          .then((p) => (p > latestNonce ? p : latestNonce))
          .catch(() => latestNonce);
    const rpcGasPrice = await params.publicClient
      .getGasPrice()
      .catch(() => 1_000_000_000n);
    const estimatedGas = await params.publicClient
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .estimateContractGas({
        account,
        address: params.address,
        abi: params.abi,
        functionName: params.functionName,
        args: params.args,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .catch(() => sim.request.gas);

    const gasWithBuffer = estimatedGas
      ? (estimatedGas * 125n) / 100n
      : undefined;
    const baseGasPrice = isLocal
      ? rpcGasPrice
      : (rpcGasPrice * 13n) / 10n > 1_300_000_000n
        ? (rpcGasPrice * 13n) / 10n
        : 1_300_000_000n;

    const sendWithGasPrice = async (gasPrice: bigint): Promise<Hex> => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const hash = await walletClient.writeContract({
          account,
          chain: walletClient.chain,
          address: params.address,
          abi: params.abi,
          functionName: params.functionName,
          args: params.args,
          nonce,
          ...(gasWithBuffer ? { gas: gasWithBuffer } : {}),
          gasPrice,
          type: "legacy",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any);
        recordRelayerTxSent();
        return hash;
      } catch (err) {
        if (err instanceof BaseError && /insufficient funds/i.test(err.message)) {
          throw new GatewayHttpError(
            503,
            "Gasless relayer wallet has insufficient native gas.",
            { code: "RelayerInsufficientGas" },
          );
        }
        const decoded = decodeKyrinError(err, {
          tokenSymbol: params.tokenSymbol ?? "tUSD8",
          tokenDecimals: 6,
        });
        throw new GatewayHttpError(400, decoded.reasonHuman, {
          code: decoded.errorCode,
          extra: { errorCode: decoded.errorCode },
        });
      }
    };

    let txHash = await sendWithGasPrice(baseGasPrice);
    let receipt: TransactionReceipt;

    if (params.broadcastOnly) {
      return {
        txHash,
        // Intentionally null: broadcastOnly callers must not read the receipt.
        receipt: null as unknown as TransactionReceipt,
        simResult: sim.result,
      };
    }

    if (isLocal) {
      receipt = await params.publicClient.waitForTransactionReceipt({
        hash: txHash,
        pollingInterval: 250,
        timeout: 20_000,
      });
    } else {
      // Testnet RPC is flaky: watch every hash we broadcast for this nonce
      // (original + one gas-bumped replacement) at 1s cadence, bump once after
      // 10s, and give up only after 75s.
      const hashes: Hex[] = [txHash];
      const started = Date.now();
      let bumped = false;
      let found: TransactionReceipt | null = null;
      while (!found && Date.now() - started < 75_000) {
        await new Promise((r) => setTimeout(r, 1_000));
        const results = await Promise.all(
          hashes.map((h) =>
            params.publicClient
              .getTransactionReceipt({ hash: h })
              .catch(() => null),
          ),
        );
        found = results.find((r): r is TransactionReceipt => !!r) ?? null;
        if (found) break;
        if (!bumped && Date.now() - started > 10_000) {
          bumped = true;
          try {
            const h = await sendWithGasPrice((baseGasPrice * 16n) / 10n);
            hashes.push(h);
            txHash = h;
          } catch {
            // nonce already consumed or underpriced: keep watching existing hashes
          }
        }
      }
      if (!found) {
        throw new GatewayHttpError(
          504,
          `Transaction ${hashes[0].slice(0, 14)}... is still pending on the testnet. It may still confirm shortly; refresh before retrying.`,
          { code: "RelayerConfirmationTimeout", extra: { txHash: hashes[0] } },
        );
      }
      receipt = found;
      txHash = found.transactionHash;
    }

    if (receipt.status !== "success") {
      throw new GatewayHttpError(400, "On-chain transaction reverted.", {
        code: "TransactionReverted",
        extra: { txHash },
      });
    }

    return { txHash, receipt, simResult: sim.result };
  });
}

export interface ExecuteChargeSettlementParams {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  chargeId: string;
  intent: CardSpendIntentJson;
  cardSignature: Hex;
  quote?: ChargeQuoteJson;
  merchantSignature?: Hex;
  clientIp?: string;
}

export type ExecuteChargeSettlementResult =
  | {
      ok: true;
      idempotent: boolean;
      txHash: Hex;
      charge: Charge;
      card: VirtualCard;
      treasury: TreasurySummary;
      entry: MoneyFlowEntry;
      webhook?: WebhookDelivery;
    }
  | {
      ok: false;
      errorCode: string;
      reasonHuman: string;
      declinedEntry: MoneyFlowEntry;
    };

async function readOnChainCardSnapshot(
  publicClient: PublicClient,
  config: KyrinServerConfig,
  cardId: Hex,
) {
  try {
    const res = await publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "getCard",
      args: [cardId],
    });
    if (res && res.owner !== zeroAddress) {
      return res;
    }
  } catch {
    // ignore read failure
  }
  return null;
}

export async function executeChargeSettlement(
  params: ExecuteChargeSettlementParams,
): Promise<ExecuteChargeSettlementResult> {
  const { db, config, publicClient } = params;
  const chargeId = params.chargeId.trim().toLowerCase() as Hex;
  const cardId = params.intent.cardId.trim().toLowerCase() as Hex;

  if (params.intent.chargeId.trim().toLowerCase() !== chargeId) {
    throw new GatewayHttpError(
      400,
      "CardSpendIntent chargeId does not match request chargeId.",
    );
  }

  const [chargeRow] = await db
    .select()
    .from(charges)
    .where(
      and(eq(charges.chargeId, chargeId), eq(charges.chainId, config.chainId)),
    );

  if (!chargeRow && (!params.quote || !params.merchantSignature)) {
    throw new GatewayHttpError(404, "Charge not found.");
  }

  const quote: ChargeQuoteJson = chargeRow
    ? chargeRow.quoteJson
    : params.quote!;
  const merchantSig: Hex = (
    chargeRow ? chargeRow.merchantSignature : params.merchantSignature!
  ) as Hex;

  if (quote.chargeId.trim().toLowerCase() !== chargeId) {
    throw new GatewayHttpError(
      400,
      "ChargeQuote chargeId does not match request chargeId.",
    );
  }

  const handleHashLower = quote.merchantHandleHash.trim().toLowerCase();
  let [merchantRow] = await db
    .select()
    .from(merchants)
    .where(
      and(
        eq(merchants.chainId, config.chainId),
        eq(merchants.handleHash, handleHashLower),
      ),
    );

  if (!merchantRow) {
    try {
      const onChainMerchant = await publicClient.readContract({
        address: config.merchantRegistryAddress,
        abi: merchantRegistryAbi,
        functionName: "getMerchant",
        args: [handleHashLower as Hex],
      });
      if (onChainMerchant && onChainMerchant.owner !== zeroAddress) {
        const [insertedMerchant] = await db
          .insert(merchants)
          .values({
            chainId: config.chainId,
            handleHash: handleHashLower,
            handle: onChainMerchant.handle,
            ownerAddress: getAddress(onChainMerchant.owner),
            payoutAddress: getAddress(onChainMerchant.payoutAddress),
            quoteSignerAddress: getAddress(onChainMerchant.quoteSigner),
            preferredToken: getAddress(onChainMerchant.preferredToken),
            active: onChainMerchant.active,
          })
          .onConflictDoUpdate({
            target: [merchants.chainId, merchants.handleHash],
            set: {
              payoutAddress: getAddress(onChainMerchant.payoutAddress),
              quoteSignerAddress: getAddress(onChainMerchant.quoteSigner),
              preferredToken: getAddress(onChainMerchant.preferredToken),
              active: onChainMerchant.active,
              updatedAt: new Date(),
            },
          })
          .returning();
        merchantRow = insertedMerchant;
      }
    } catch {
      // ignore if merchant cannot be resolved; simulateContract will reject with MerchantNotVerified
    }
  }

  let [cardRow] = await db
    .select()
    .from(virtualCards)
    .where(
      and(
        eq(virtualCards.chainId, config.chainId),
        eq(virtualCards.cardId, cardId),
      ),
    );

  const onChainCardPre = cardRow
    ? null
    : await readOnChainCardSnapshot(publicClient, config, cardId);

  const cardOwnerAddress: Address = cardRow
    ? getAddress(cardRow.ownerAddress)
    : onChainCardPre
      ? getAddress(onChainCardPre.owner)
      : zeroAddress;

  const cardType: CardType | null = cardRow
    ? cardRow.cardType
    : onChainCardPre
      ? Number(onChainCardPre.cardType) === 0
        ? "HUMAN"
        : "AGENT"
      : null;

  const buildIdempotentResponse = async (
    settledChargeRow: ChargeRow,
    settledTxHash: Hex,
  ): Promise<ExecuteChargeSettlementResult> => {
    const [updatedCardRow] = await db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, config.chainId),
          eq(virtualCards.cardId, cardId),
        ),
      );

    const onChainCard = updatedCardRow
      ? null
      : await readOnChainCardSnapshot(publicClient, config, cardId);

    const cardObj: VirtualCard = updatedCardRow
      ? mapVirtualCardRow(updatedCardRow)
      : {
          id: cardId,
          label: `Card ${cardId.slice(-4).toUpperCase()}`,
          cardType: cardType ?? "AGENT",
          signerAddress: onChainCard
            ? getAddress(onChainCard.signer)
            : zeroAddress,
          last4: cardId.slice(-4).toUpperCase(),
          maxPerTxBaseUnits: onChainCard
            ? onChainCard.maxPerTx.toString()
            : "0",
          dailyLimitBaseUnits: onChainCard
            ? onChainCard.dailyLimit.toString()
            : "0",
          totalLimitBaseUnits: onChainCard
            ? onChainCard.totalLimit.toString()
            : "0",
          spentTodayBaseUnits: onChainCard
            ? onChainCard.spentToday.toString()
            : "0",
          totalSpentBaseUnits: onChainCard
            ? onChainCard.totalSpent.toString()
            : "0",
          expiresAt:
            onChainCard && onChainCard.expiresAt > 0n
              ? new Date(Number(onChainCard.expiresAt) * 1000).toISOString()
              : null,
          allowlistEnabled: onChainCard?.allowlistEnabled ?? false,
          merchantAllowlist: [],
          frozen: onChainCard?.frozen ?? false,
          revoked: onChainCard?.revoked ?? false,
          spendNonce: onChainCard ? Number(onChainCard.spendNonce) : 0,
          createdAt: settledChargeRow.createdAt.toISOString(),
        };

    const [entryRow] = await db
      .select()
      .from(ledgerEvents)
      .where(
        and(
          eq(ledgerEvents.chainId, config.chainId),
          eq(ledgerEvents.chargeId, chargeId),
          eq(ledgerEvents.kind, "CHARGE_SETTLED"),
        ),
      )
      .orderBy(desc(ledgerEvents.createdAt))
      .limit(1);

    const [webhookRow] = await db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.chargeId, chargeId))
      .orderBy(desc(webhookDeliveries.createdAt))
      .limit(1);

    const treasuryOwner =
      cardOwnerAddress !== zeroAddress
        ? cardOwnerAddress
        : getAddress(settledChargeRow.payerOwnerAddress ?? zeroAddress);

    const treasury = await getTreasurySummary({
      config,
      publicClient,
      ownerAddress: treasuryOwner,
    });

    const entry: MoneyFlowEntry = entryRow
      ? mapLedgerEventRow(entryRow, cardObj.label)
      : {
          id: chargeId,
          kind: "CHARGE_SETTLED",
          status: "SETTLED",
          timestamp: (
            settledChargeRow.settledAt ?? settledChargeRow.createdAt
          ).toISOString(),
          cardId,
          cardLabel: cardObj.label,
          cardType: cardObj.cardType,
          merchantHandle: merchantRow?.handle,
          chargeId,
          subtotalBaseUnits: settledChargeRow.subtotalBaseUnits,
          platformFeeBaseUnits: settledChargeRow.feeBaseUnits,
          totalBaseUnits: settledChargeRow.totalBaseUnits,
          txHash: settledTxHash,
        };

    const chargeObj = mapChargeRow(settledChargeRow, {
      merchantHandle: merchantRow?.handle ?? "merchant",
      merchantPayoutAddress:
        merchantRow?.payoutAddress ?? getAddress(quote.payoutAddress),
      cardLabel: cardObj.label,
    });

    return {
      ok: true,
      idempotent: true,
      txHash: settledTxHash,
      charge: chargeObj,
      card: cardObj,
      treasury,
      entry,
      webhook: webhookRow ? mapWebhookRow(webhookRow) : undefined,
    };
  };

  // 1. DB Idempotency fast-path: if already settled by the same card, return cached receipt without gas or RPC write.
  if (
    chargeRow &&
    chargeRow.status === "SETTLED" &&
    chargeRow.txHash &&
    chargeRow.cardId?.toLowerCase() === cardId
  ) {
    return buildIdempotentResponse(chargeRow, chargeRow.txHash as Hex);
  }

  enforceRelayerRateLimits(
    params.clientIp ?? "internal",
    cardOwnerAddress !== zeroAddress ? cardOwnerAddress : cardId,
    config,
  );

  const { account, walletClient } = getRelayerSigner(config);

  const quoteTuple = {
    chargeId: quote.chargeId as Hex,
    merchantHandleHash: quote.merchantHandleHash as Hex,
    token: getAddress(quote.token),
    payoutAddress: getAddress(quote.payoutAddress),
    amount: BigInt(quote.amount),
    expiresAt: BigInt(quote.expiresAt),
  };

  const intentTuple = {
    cardId: params.intent.cardId as Hex,
    chargeId: params.intent.chargeId as Hex,
    amount: BigInt(params.intent.amount),
    maxFee: BigInt(params.intent.maxFee),
    deadline: BigInt(params.intent.deadline),
    nonce: BigInt(params.intent.nonce),
  };

  const recordDecline = async (
    errorCode: string,
    reasonHuman: string,
  ): Promise<ExecuteChargeSettlementResult> => {
    const subtotalStr = quote.amount;
    const feeStr =
      chargeRow?.feeBaseUnits ??
      quotePlatformFee(BigInt(quote.amount), 50).toString();
    const totalStr =
      chargeRow?.totalBaseUnits ??
      (BigInt(subtotalStr) + BigInt(feeStr)).toString();

    const [declinedRow] = await db
      .insert(ledgerEvents)
      .values({
        chainId: config.chainId,
        ownerAddress: cardOwnerAddress,
        tokenAddress: getAddress(quote.token),
        direction: "BLOCKED",
        kind: "CHARGE_DECLINED",
        status: "DECLINED",
        cardId,
        cardType,
        merchantHandle: merchantRow?.handle ?? null,
        chargeId,
        subtotalBaseUnits: subtotalStr,
        feeBaseUnits: feeStr,
        totalBaseUnits: totalStr,
        txHash: null,
        blockNumber: null,
        errorCode,
        reasonHuman,
      })
      .returning();

    return {
      ok: false,
      errorCode,
      reasonHuman,
      declinedEntry: mapLedgerEventRow(declinedRow, cardRow?.label ?? null),
    };
  };

  // 2. Deterministic eth_call simulation BEFORE broadcasting (0 gas spent on blocked guardrails!)
  let simGas: bigint | undefined;
  try {
    const sim = await publicClient.simulateContract({
      account,
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "settleCharge",
      args: [quoteTuple, merchantSig, intentTuple, params.cardSignature],
    });
    simGas = sim.request.gas;
  } catch (err) {
    if (err instanceof BaseError && /insufficient funds/i.test(err.message)) {
      throw new GatewayHttpError(
        503,
        "Gasless relayer wallet has insufficient native gas.",
        { code: "RelayerInsufficientGas" },
      );
    }

    const decoded = decodeKyrinError(err, {
      tokenSymbol: "tUSD8",
      tokenDecimals: 6,
    });

    // Check on-chain SettlementReceipt if ChargeAlreadySettled occurred (handles race / DB-lag idempotent retries!)
    if (decoded.errorCode === "ChargeAlreadySettled") {
      try {
        const receiptOnChain = await publicClient.readContract({
          address: config.cardVaultAddress,
          abi: cardVaultAbi,
          functionName: "getSettlementReceipt",
          args: [chargeId],
        });
        if (
          receiptOnChain.settledAt > 0n &&
          receiptOnChain.cardId.toLowerCase() === cardId &&
          chargeRow &&
          chargeRow.txHash
        ) {
          return buildIdempotentResponse(chargeRow, chargeRow.txHash as Hex);
        }
      } catch {
        // fall through to decline log
      }
    }

    return recordDecline(decoded.errorCode, decoded.reasonHuman);
  }

  // 3. Simulation succeeded: broadcast through the hardened relayer path
  // (serialized queue, fresh nonce, gas bump, multi-hash confirmation).
  void simGas;
  let txHash: Hex;
  let receipt: TransactionReceipt;
  try {
    const submitted = await simulateAndSubmitRelayerTx({
      config,
      publicClient,
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "settleCharge",
      args: [quoteTuple, merchantSig, intentTuple, params.cardSignature],
    });
    txHash = submitted.txHash;
    receipt = submitted.receipt;
  } catch (err) {
    if (
      err instanceof GatewayHttpError &&
      err.status === 400 &&
      err.code &&
      err.code !== "TransactionReverted"
    ) {
      return recordDecline(err.code, err.message);
    }
    if (err instanceof GatewayHttpError && err.code === "TransactionReverted") {
      return recordDecline(
        "TransactionReverted",
        "Settlement transaction reverted on-chain.",
      );
    }
    throw err;
  }

  const txHashLower = txHash.toLowerCase() as Hex;
  const blockNumber = Number(receipt.blockNumber);

  // Parse ChargeSettled event for exact settled amount & fee
  const parsedLogs = parseEventLogs({
    abi: cardVaultAbi,
    logs: receipt.logs,
    strict: false,
  });
  const settledLog = parsedLogs.find((l) => l.eventName === "ChargeSettled");

  const [onChainCard, onChainReceipt] = await Promise.all([
    publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "getCard",
      args: [cardId],
    }),
    publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "getSettlementReceipt",
      args: [chargeId],
    }),
  ]);

  const actualOwner = getAddress(onChainCard.owner);
  const actualCardType: CardType =
    Number(onChainCard.cardType) === 0 ? "HUMAN" : "AGENT";
  const actualAmount = settledLog?.args.amount ?? onChainReceipt.amount;
  const actualFee = settledLog?.args.fee ?? onChainReceipt.fee;
  const actualTotal = actualAmount + actualFee;
  const settledAtDate =
    onChainReceipt.settledAt > 0n
      ? new Date(Number(onChainReceipt.settledAt) * 1000)
      : new Date();

  const treasury = await getTreasurySummary({
    config,
    publicClient,
    ownerAddress: actualOwner,
  });

  // 4. Atomic PostgreSQL write-through
  const { updatedChargeRow, updatedCardRow, insertedLedgerRow } =
    await db.transaction(async (tx) => {
      let nextChargeRow: ChargeRow;
      if (chargeRow) {
        const [updated] = await tx
          .update(charges)
          .set({
            status: "SETTLED",
            payerOwnerAddress: actualOwner,
            cardId,
            cardType: actualCardType,
            txHash: txHashLower,
            settledAt: settledAtDate,
          })
          .where(eq(charges.chargeId, chargeId))
          .returning();
        nextChargeRow = updated;
      } else {
        const [inserted] = await tx
          .insert(charges)
          .values({
            chargeId,
            chainId: config.chainId,
            merchantHandleHash: handleHashLower,
            tokenAddress: getAddress(quote.token),
            tokenSymbol: "tUSD8",
            subtotalBaseUnits: actualAmount.toString(),
            feeBaseUnits: actualFee.toString(),
            totalBaseUnits: actualTotal.toString(),
            feeBps: treasury.feeBps,
            description: "Direct ChargeQuote Settlement",
            status: "SETTLED",
            quoteJson: quote,
            merchantSignature: merchantSig,
            payerOwnerAddress: actualOwner,
            cardId,
            cardType: actualCardType,
            txHash: txHashLower,
            expiresAt: new Date(Number(quote.expiresAt) * 1000),
            settledAt: settledAtDate,
          })
          .onConflictDoUpdate({
            target: [charges.chargeId],
            set: {
              status: "SETTLED",
              payerOwnerAddress: actualOwner,
              cardId,
              cardType: actualCardType,
              txHash: txHashLower,
              settledAt: settledAtDate,
            },
          })
          .returning();
        nextChargeRow = inserted;
      }

      const [nextCardRow] = await tx
        .insert(virtualCards)
        .values({
          chainId: config.chainId,
          cardId,
          ownerAddress: actualOwner,
          signerAddress: getAddress(onChainCard.signer),
          tokenAddress: getAddress(onChainCard.token),
          cardType: actualCardType,
          label:
            cardRow?.label ??
            `${actualCardType === "HUMAN" ? "Human" : "Agent"} Card ${cardId.slice(-4).toUpperCase()}`,
          last4: cardId.slice(-4).toUpperCase(),
          maxPerTxBaseUnits: onChainCard.maxPerTx.toString(),
          dailyLimitBaseUnits: onChainCard.dailyLimit.toString(),
          totalLimitBaseUnits: onChainCard.totalLimit.toString(),
          spentTodayBaseUnits: onChainCard.spentToday.toString(),
          lastSpendDay: Number(onChainCard.lastSpendDay),
          totalSpentBaseUnits: onChainCard.totalSpent.toString(),
          spendNonce: Number(onChainCard.spendNonce),
          allowlistEnabled: onChainCard.allowlistEnabled,
          allowlistHandles: cardRow?.allowlistHandles ?? [],
          allowlistHashes: cardRow?.allowlistHashes ?? [],
          frozen: onChainCard.frozen,
          revoked: onChainCard.revoked,
          expiresAt:
            onChainCard.expiresAt > 0n
              ? new Date(Number(onChainCard.expiresAt) * 1000)
              : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [virtualCards.chainId, virtualCards.cardId],
          set: {
            spentTodayBaseUnits: onChainCard.spentToday.toString(),
            lastSpendDay: Number(onChainCard.lastSpendDay),
            totalSpentBaseUnits: onChainCard.totalSpent.toString(),
            spendNonce: Number(onChainCard.spendNonce),
            frozen: onChainCard.frozen,
            revoked: onChainCard.revoked,
            allowlistEnabled: onChainCard.allowlistEnabled,
            updatedAt: new Date(),
          },
        })
        .returning();

      const [nextLedgerRow] = await tx
        .insert(ledgerEvents)
        .values({
          chainId: config.chainId,
          ownerAddress: actualOwner,
          tokenAddress: getAddress(quote.token),
          direction: "OUT",
          kind: "CHARGE_SETTLED",
          status: "SETTLED",
          cardId,
          cardType: actualCardType,
          merchantHandle: merchantRow?.handle ?? null,
          chargeId,
          subtotalBaseUnits: actualAmount.toString(),
          feeBaseUnits: actualFee.toString(),
          totalBaseUnits: actualTotal.toString(),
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

      return {
        updatedChargeRow: nextChargeRow,
        updatedCardRow: nextCardRow,
        insertedLedgerRow: nextLedgerRow,
      };
    });

  // 5. Dispatch merchant webhook if configured
  const explorerUrl = getExplorerTxUrl(config.chainId, txHashLower);
  const webhook = merchantRow?.webhookUrl
    ? await dispatchChargeSettledWebhook(db, {
        chainId: config.chainId,
        chargeId,
        merchantHandle: merchantRow.handle,
        merchantHandleHash: merchantRow.handleHash,
        webhookUrl: merchantRow.webhookUrl,
        webhookSecret: merchantRow.webhookSecret,
        cardType: actualCardType,
        subtotalBaseUnits: actualAmount.toString(),
        feeBaseUnits: actualFee.toString(),
        totalBaseUnits: actualTotal.toString(),
        txHash: txHashLower,
        explorerUrl,
        settledAt: settledAtDate.toISOString(),
      })
    : undefined;

  const mappedCard = mapVirtualCardRow(updatedCardRow);
  const mappedCharge = mapChargeRow(updatedChargeRow, {
    merchantHandle: merchantRow?.handle ?? "merchant",
    merchantPayoutAddress:
      merchantRow?.payoutAddress ?? getAddress(quote.payoutAddress),
    cardLabel: mappedCard.label,
  });
  const mappedEntry = mapLedgerEventRow(insertedLedgerRow, mappedCard.label);

  return {
    ok: true,
    idempotent: false,
    txHash: txHashLower,
    charge: mappedCharge,
    card: mappedCard,
    treasury,
    entry: mappedEntry,
    webhook,
  };
}

export async function syncCardFromOnChain(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  cardId: Hex;
  existing?: VirtualCardRow;
}): Promise<VirtualCard> {
  const onChain = await params.publicClient.readContract({
    address: params.config.cardVaultAddress,
    abi: cardVaultAbi,
    functionName: "getCard",
    args: [params.cardId],
  });

  if (onChain.owner === zeroAddress) {
    throw new GatewayHttpError(404, "Virtual card not found on-chain.");
  }

  const cardIdLower = params.cardId.toLowerCase();
  const cardType: CardType = Number(onChain.cardType) === 0 ? "HUMAN" : "AGENT";

  const [row] = await params.db
    .insert(virtualCards)
    .values({
      chainId: params.config.chainId,
      cardId: cardIdLower,
      ownerAddress: getAddress(onChain.owner),
      signerAddress: getAddress(onChain.signer),
      tokenAddress: getAddress(onChain.token),
      cardType,
      label:
        params.existing?.label ??
        `${cardType === "HUMAN" ? "Human" : "Agent"} Card ${cardIdLower.slice(-4).toUpperCase()}`,
      last4: cardIdLower.slice(-4).toUpperCase(),
      maxPerTxBaseUnits: onChain.maxPerTx.toString(),
      dailyLimitBaseUnits: onChain.dailyLimit.toString(),
      totalLimitBaseUnits: onChain.totalLimit.toString(),
      spentTodayBaseUnits: onChain.spentToday.toString(),
      lastSpendDay: Number(onChain.lastSpendDay),
      totalSpentBaseUnits: onChain.totalSpent.toString(),
      spendNonce: Number(onChain.spendNonce),
      allowlistEnabled: onChain.allowlistEnabled,
      allowlistHandles: params.existing?.allowlistHandles ?? [],
      allowlistHashes: params.existing?.allowlistHashes ?? [],
      frozen: onChain.frozen,
      revoked: onChain.revoked,
      expiresAt:
        onChain.expiresAt > 0n
          ? new Date(Number(onChain.expiresAt) * 1000)
          : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [virtualCards.chainId, virtualCards.cardId],
      set: {
        spentTodayBaseUnits: onChain.spentToday.toString(),
        lastSpendDay: Number(onChain.lastSpendDay),
        totalSpentBaseUnits: onChain.totalSpent.toString(),
        spendNonce: Number(onChain.spendNonce),
        frozen: onChain.frozen,
        revoked: onChain.revoked,
        allowlistEnabled: onChain.allowlistEnabled,
        updatedAt: new Date(),
      },
    })
    .returning();

  return mapVirtualCardRow(row);
}

export type { MerchantRow, GuardrailErrorCode };
