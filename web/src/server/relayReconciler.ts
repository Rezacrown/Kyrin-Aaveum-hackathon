import "server-only";

import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  getAddress,
  parseEventLogs,
  zeroAddress,
  type Address,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import {
  DEFAULT_FEE_BPS,
  cardVaultAbi,
  computeHandleHash,
  getExplorerTxUrl,
  merchantRegistryAbi,
  normalizeHandle,
  quotePlatformFee,
  type ChargeQuoteJson,
} from "@kyrin/core";
import {
  charges,
  ledgerEvents,
  merchants,
  relayTxs,
  virtualCards,
  webhookDeliveries,
  type ChargeRow,
  type KyrinDb,
  type LedgerEventRow,
  type MerchantRow,
  type RelayTxActionDb,
  type RelayTxRow,
  type VirtualCardRow,
} from "@kyrin/core/db";
import type { CardType, WebhookDelivery } from "@/types/kyrin";
import { GatewayHttpError, type KyrinServerConfig } from "./config";
import { dispatchChargeSettledWebhook } from "./webhooks";

export type DbLike = Pick<
  KyrinDb,
  "select" | "insert" | "update" | "delete"
>;

export async function recordPendingRelayTx(params: {
  db: KyrinDb;
  chainId: number;
  txHash: Hex;
  ownerAddress: Address;
  action: RelayTxActionDb;
  targetId?: string | null;
  metadataJson?: Record<string, unknown>;
}): Promise<RelayTxRow> {
  const txHashLower = params.txHash.toLowerCase();
  const [row] = await params.db
    .insert(relayTxs)
    .values({
      chainId: params.chainId,
      txHash: txHashLower,
      ownerAddress: getAddress(params.ownerAddress),
      action: params.action,
      targetId: params.targetId ?? null,
      metadataJson: params.metadataJson ?? null,
      status: "PENDING",
      updatedAt: new Date(),
    })
    .onConflictDoNothing({
      target: [relayTxs.chainId, relayTxs.txHash],
    })
    .returning();

  if (row) return row;

  const [existing] = await params.db
    .select()
    .from(relayTxs)
    .where(
      and(
        eq(relayTxs.chainId, params.chainId),
        eq(relayTxs.txHash, txHashLower),
      ),
    );
  return existing;
}

export async function commitDepositFromReceipt(params: {
  db: DbLike;
  chainId: number;
  owner: Address;
  token: Address;
  amount: bigint;
  txHash: Hex;
  receipt: TransactionReceipt;
}): Promise<LedgerEventRow> {
  const parsedLogs = parseEventLogs({
    abi: cardVaultAbi,
    logs: params.receipt.logs,
    strict: false,
  });
  const depositLog = parsedLogs.find((l) => l.eventName === "TreasuryDeposited");
  const actualAmount = (depositLog?.args.amount ?? params.amount).toString();
  const txHashLower = params.txHash.toLowerCase();
  const blockNumber = Number(params.receipt.blockNumber);
  const owner = getAddress(depositLog?.args.owner ?? params.owner);
  const token = getAddress(depositLog?.args.token ?? params.token);

  const [row] = await params.db
    .insert(ledgerEvents)
    .values({
      chainId: params.chainId,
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
      target: [ledgerEvents.chainId, ledgerEvents.txHash, ledgerEvents.kind],
      targetWhere: sql`tx_hash IS NOT NULL`,
      set: {
        blockNumber,
      },
    })
    .returning();

  if (row) return row;

  const [existing] = await params.db
    .select()
    .from(ledgerEvents)
    .where(
      and(
        eq(ledgerEvents.chainId, params.chainId),
        eq(ledgerEvents.txHash, txHashLower),
        eq(ledgerEvents.kind, "TREASURY_DEPOSIT"),
      ),
    );
  return existing;
}

export async function commitWithdrawFromReceipt(params: {
  db: DbLike;
  chainId: number;
  owner: Address;
  token: Address;
  amount: bigint;
  txHash: Hex;
  receipt: TransactionReceipt;
}): Promise<LedgerEventRow> {
  const parsedLogs = parseEventLogs({
    abi: cardVaultAbi,
    logs: params.receipt.logs,
    strict: false,
  });
  const withdrawLog = parsedLogs.find(
    (l) => l.eventName === "TreasuryWithdrawn",
  );
  const actualAmount = (withdrawLog?.args.amount ?? params.amount).toString();
  const txHashLower = params.txHash.toLowerCase();
  const blockNumber = Number(params.receipt.blockNumber);
  const owner = getAddress(withdrawLog?.args.owner ?? params.owner);
  const token = getAddress(withdrawLog?.args.token ?? params.token);

  const [row] = await params.db
    .insert(ledgerEvents)
    .values({
      chainId: params.chainId,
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
      target: [ledgerEvents.chainId, ledgerEvents.txHash, ledgerEvents.kind],
      targetWhere: sql`tx_hash IS NOT NULL`,
      set: {
        blockNumber,
      },
    })
    .returning();

  if (row) return row;

  const [existing] = await params.db
    .select()
    .from(ledgerEvents)
    .where(
      and(
        eq(ledgerEvents.chainId, params.chainId),
        eq(ledgerEvents.txHash, txHashLower),
        eq(ledgerEvents.kind, "TREASURY_WITHDRAW"),
      ),
    );
  return existing;
}

export async function commitIssueCardFromReceipt(params: {
  db: DbLike;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  owner: Address;
  receipt: TransactionReceipt;
  predictedCardId?: string | null;
  label?: string;
  allowlistHandles?: string[];
  initialAllowlistHashes?: Hex[];
}): Promise<VirtualCardRow> {
  const parsedLogs = parseEventLogs({
    abi: cardVaultAbi,
    logs: params.receipt.logs,
    strict: false,
  });
  const issuedLog = parsedLogs.find((l) => l.eventName === "CardIssued");
  const rawCardId =
    issuedLog?.args.cardId ??
    (params.predictedCardId as Hex | undefined);

  if (!rawCardId) {
    throw new GatewayHttpError(
      500,
      "CardIssued event missing from transaction receipt.",
    );
  }

  const cardId = rawCardId.toLowerCase() as Hex;
  const onChainCard = await params.publicClient.readContract({
    address: params.config.cardVaultAddress,
    abi: cardVaultAbi,
    functionName: "getCard",
    args: [cardId],
  });

  if (onChainCard.owner === zeroAddress) {
    throw new GatewayHttpError(404, "Issued virtual card not found on-chain.");
  }

  const cardType: CardType = Number(onChainCard.cardType) === 0 ? "HUMAN" : "AGENT";
  const hashes = params.initialAllowlistHashes ?? [];
  let handles = params.allowlistHandles ?? [];
  if (handles.length === 0 && hashes.length > 0) {
    const merchantRows = await params.db
      .select({
        handleHash: merchants.handleHash,
        handle: merchants.handle,
      })
      .from(merchants)
      .where(
        and(
          eq(merchants.chainId, params.config.chainId),
          inArray(merchants.handleHash, hashes),
        ),
      );
    const byHash = new Map(
      merchantRows.map((m) => [m.handleHash.toLowerCase(), m.handle]),
    );
    handles = hashes
      .map((h) => byHash.get(h.toLowerCase()))
      .filter((h): h is string => Boolean(h));
  }

  const createdAtDate = issuedLog?.args.createdAt
    ? new Date(Number(issuedLog.args.createdAt) * 1000)
    : new Date();
  const expiresAtDate =
    onChainCard.expiresAt > 0n
      ? new Date(Number(onChainCard.expiresAt) * 1000)
      : null;
  const resolvedLabel =
    params.label?.trim() ||
    `${cardType === "HUMAN" ? "Human" : "Agent"} Card ${cardId.slice(-4).toUpperCase()}`;

  const [cardRow] = await params.db
    .insert(virtualCards)
    .values({
      chainId: params.config.chainId,
      cardId,
      ownerAddress: getAddress(onChainCard.owner),
      signerAddress: getAddress(onChainCard.signer),
      tokenAddress: getAddress(onChainCard.token),
      cardType,
      label: resolvedLabel,
      last4: cardId.slice(-4).toUpperCase(),
      maxPerTxBaseUnits: onChainCard.maxPerTx.toString(),
      dailyLimitBaseUnits: onChainCard.dailyLimit.toString(),
      totalLimitBaseUnits: onChainCard.totalLimit.toString(),
      spentTodayBaseUnits: onChainCard.spentToday.toString(),
      lastSpendDay: Number(onChainCard.lastSpendDay),
      totalSpentBaseUnits: onChainCard.totalSpent.toString(),
      spendNonce: Number(onChainCard.spendNonce),
      allowlistEnabled: onChainCard.allowlistEnabled,
      allowlistHandles: handles,
      allowlistHashes: hashes,
      frozen: onChainCard.frozen,
      revoked: onChainCard.revoked,
      expiresAt: expiresAtDate,
      createdAt: createdAtDate,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [virtualCards.chainId, virtualCards.cardId],
      set: {
        ...(params.label?.trim() ? { label: resolvedLabel } : {}),
        ...(handles.length > 0 ? { allowlistHandles: handles } : {}),
        ...(hashes.length > 0 ? { allowlistHashes: hashes } : {}),
        spentTodayBaseUnits: onChainCard.spentToday.toString(),
        lastSpendDay: Number(onChainCard.lastSpendDay),
        totalSpentBaseUnits: onChainCard.totalSpent.toString(),
        spendNonce: Number(onChainCard.spendNonce),
        allowlistEnabled: onChainCard.allowlistEnabled,
        frozen: onChainCard.frozen,
        revoked: onChainCard.revoked,
        updatedAt: new Date(),
      },
    })
    .returning();

  return cardRow;
}

export async function commitCardRowFromOnChain(params: {
  db: DbLike;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  cardId: Hex;
  allowlistDiff?: {
    handles: string[];
    handleNames?: string[];
    allowed: boolean;
  };
}): Promise<VirtualCardRow> {
  const cardIdLower = params.cardId.toLowerCase() as Hex;
  const [onChain, existingRows] = await Promise.all([
    params.publicClient.readContract({
      address: params.config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "getCard",
      args: [cardIdLower],
    }),
    params.db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, params.config.chainId),
          eq(virtualCards.cardId, cardIdLower),
        ),
      ),
  ]);

  if (onChain.owner === zeroAddress) {
    throw new GatewayHttpError(404, "Virtual card not found on-chain.");
  }

  const existing = existingRows[0];
  const cardType: CardType = Number(onChain.cardType) === 0 ? "HUMAN" : "AGENT";

  let nextHashes = existing?.allowlistHashes ?? [];
  let nextHandles = existing?.allowlistHandles ?? [];

  if (params.allowlistDiff) {
    const hashSet = new Set(nextHashes.map((h) => h.toLowerCase()));
    const normalizedDiff = params.allowlistDiff.handles.map((h) =>
      h.toLowerCase(),
    );
    for (const h of normalizedDiff) {
      if (params.allowlistDiff.allowed) hashSet.add(h);
      else hashSet.delete(h);
    }
    nextHashes = [...hashSet];

    const nameByHash = new Map<string, string>();
    for (const existingName of nextHandles) {
      try {
        nameByHash.set(
          computeHandleHash(existingName).toLowerCase(),
          normalizeHandle(existingName),
        );
      } catch {
        // ignore invalid existing handle
      }
    }
    for (const suppliedName of params.allowlistDiff.handleNames ?? []) {
      try {
        const norm = normalizeHandle(suppliedName);
        nameByHash.set(computeHandleHash(norm).toLowerCase(), norm);
      } catch {
        // ignore invalid supplied handle
      }
    }

    if (nextHashes.length > 0) {
      const merchantRows = await params.db
        .select({
          handleHash: merchants.handleHash,
          handle: merchants.handle,
        })
        .from(merchants)
        .where(
          and(
            eq(merchants.chainId, params.config.chainId),
            inArray(merchants.handleHash, nextHashes),
          ),
        );
      for (const m of merchantRows) {
        nameByHash.set(m.handleHash.toLowerCase(), m.handle);
      }
    }

    nextHandles = nextHashes
      .map((h) => nameByHash.get(h))
      .filter((h): h is string => Boolean(h));
  }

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
        existing?.label ??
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
      allowlistHandles: nextHandles,
      allowlistHashes: nextHashes,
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
        ...(params.allowlistDiff
          ? {
              allowlistHashes: nextHashes,
              allowlistHandles: nextHandles,
            }
          : {}),
        updatedAt: new Date(),
      },
    })
    .returning();

  return row;
}

export async function commitMerchantFromOnChain(params: {
  db: DbLike;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  handleHash: Hex;
  ownerAddress: Address;
  fallbackHandle?: string;
  payoutAddress?: Address;
  quoteSigner?: Address;
  preferredToken?: Address;
  active?: boolean;
  sealedQuoteKey?: string | null;
  webhookUrl?: string | null;
}): Promise<MerchantRow> {
  const handleHashLower = params.handleHash.toLowerCase() as Hex;
  const [onChain, existingRows] = await Promise.all([
    params.publicClient
      .readContract({
        address: params.config.merchantRegistryAddress,
        abi: merchantRegistryAbi,
        functionName: "getMerchant",
        args: [handleHashLower],
      })
      .catch(() => null),
    params.db
      .select()
      .from(merchants)
      .where(
        and(
          eq(merchants.chainId, params.config.chainId),
          eq(merchants.handleHash, handleHashLower),
        ),
      ),
  ]);

  const existing = existingRows[0];
  const validOnChain = onChain && onChain.owner !== zeroAddress;
  const resolvedHandle =
    (validOnChain && onChain.handle) ||
    existing?.handle ||
    params.fallbackHandle ||
    "merchant";
  const resolvedOwner = validOnChain
    ? getAddress(onChain.owner)
    : getAddress(params.ownerAddress);
  const resolvedPayout = validOnChain
    ? getAddress(onChain.payoutAddress)
    : getAddress(params.payoutAddress ?? existing?.payoutAddress ?? resolvedOwner);
  const resolvedQuoteSigner = validOnChain
    ? getAddress(onChain.quoteSigner)
    : getAddress(params.quoteSigner ?? existing?.quoteSignerAddress ?? resolvedOwner);
  const resolvedToken = validOnChain
    ? getAddress(onChain.preferredToken)
    : getAddress(
        params.preferredToken ?? existing?.preferredToken ?? params.config.tusd8Address,
      );
  const resolvedActive = validOnChain
    ? Boolean(onChain.active)
    : (params.active ?? true);
  const resolvedWebhookSecret =
    existing?.webhookSecret ?? `whsec_kyrin_${randomBytes(16).toString("hex")}`;
  const resolvedWebhookUrl =
    params.webhookUrl !== undefined
      ? params.webhookUrl?.trim() || null
      : existing?.webhookUrl ?? null;
  const resolvedSealedKey =
    params.sealedQuoteKey !== undefined
      ? params.sealedQuoteKey ?? existing?.managedQuoteKeyEnc ?? null
      : existing?.managedQuoteKeyEnc ?? null;

  const [row] = await params.db
    .insert(merchants)
    .values({
      chainId: params.config.chainId,
      handleHash: handleHashLower,
      handle: resolvedHandle,
      ownerAddress: resolvedOwner,
      payoutAddress: resolvedPayout,
      quoteSignerAddress: resolvedQuoteSigner,
      managedQuoteKeyEnc: resolvedSealedKey,
      preferredToken: resolvedToken,
      webhookUrl: resolvedWebhookUrl,
      webhookSecret: resolvedWebhookSecret,
      active: resolvedActive,
    })
    .onConflictDoUpdate({
      target: [merchants.chainId, merchants.handleHash],
      set: {
        handle: resolvedHandle,
        ownerAddress: resolvedOwner,
        payoutAddress: resolvedPayout,
        quoteSignerAddress: resolvedQuoteSigner,
        preferredToken: resolvedToken,
        active: resolvedActive,
        ...(params.sealedQuoteKey
          ? { managedQuoteKeyEnc: params.sealedQuoteKey }
          : {}),
        ...(params.webhookUrl !== undefined
          ? { webhookUrl: params.webhookUrl?.trim() || null }
          : {}),
        webhookSecret: resolvedWebhookSecret,
        updatedAt: new Date(),
      },
    })
    .returning();

  return row;
}

export interface SettlementReceiptCommitResult {
  chargeRow: ChargeRow;
  cardRow: VirtualCardRow;
  ledgerRow: LedgerEventRow;
  merchantRow: MerchantRow | null;
  actualOwner: Address;
  actualCardType: CardType;
  webhook?: WebhookDelivery;
}

export async function commitSettlementFromReceipt(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  chargeId: Hex;
  cardId: Hex;
  quote: ChargeQuoteJson;
  merchantSignature: Hex;
  txHash: Hex;
  receipt: TransactionReceipt;
  feeBps?: number;
  relayTxKeyToConfirm?: { chainId: number; txHash: string };
}): Promise<SettlementReceiptCommitResult> {
  const chargeIdLower = params.chargeId.toLowerCase() as Hex;
  const cardIdLower = params.cardId.toLowerCase() as Hex;
  const handleHashLower = params.quote.merchantHandleHash.trim().toLowerCase();
  const txHashLower = params.txHash.toLowerCase() as Hex;
  const blockNumber = Number(params.receipt.blockNumber);

  const parsedLogs = parseEventLogs({
    abi: cardVaultAbi,
    logs: params.receipt.logs,
    strict: false,
  });
  const settledLog = parsedLogs.find((l) => l.eventName === "ChargeSettled");

  const [onChainCard, onChainReceipt, merchantRows, cardRows, chargeRows, feeBpsRead] =
    await Promise.all([
      params.publicClient.readContract({
        address: params.config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "getCard",
        args: [cardIdLower],
      }),
      params.publicClient.readContract({
        address: params.config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "getSettlementReceipt",
        args: [chargeIdLower],
      }),
      params.db
        .select()
        .from(merchants)
        .where(
          and(
            eq(merchants.chainId, params.config.chainId),
            eq(merchants.handleHash, handleHashLower),
          ),
        ),
      params.db
        .select()
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, params.config.chainId),
            eq(virtualCards.cardId, cardIdLower),
          ),
        ),
      params.db
        .select()
        .from(charges)
        .where(
          and(
            eq(charges.chainId, params.config.chainId),
            eq(charges.chargeId, chargeIdLower),
          ),
        ),
      params.feeBps !== undefined
        ? Promise.resolve(params.feeBps)
        : params.publicClient
            .readContract({
              address: params.config.cardVaultAddress,
              abi: cardVaultAbi,
              functionName: "feeBps",
            })
            .then((n) => Number(n))
            .catch(() => DEFAULT_FEE_BPS),
    ]);

  let merchantRow: MerchantRow | null = merchantRows[0] ?? null;
  if (!merchantRow) {
    try {
      const onChainMerchant = await params.publicClient.readContract({
        address: params.config.merchantRegistryAddress,
        abi: merchantRegistryAbi,
        functionName: "getMerchant",
        args: [handleHashLower as Hex],
      });
      if (onChainMerchant && onChainMerchant.owner !== zeroAddress) {
        merchantRow = await commitMerchantFromOnChain({
          db: params.db,
          config: params.config,
          publicClient: params.publicClient,
          handleHash: handleHashLower as Hex,
          ownerAddress: getAddress(onChainMerchant.owner),
        });
      }
    } catch {
      // ignore if merchant cannot be resolved
    }
  }

  const cardRow = cardRows[0];
  const chargeRow = chargeRows[0];
  const actualOwner = getAddress(onChainCard.owner);
  const actualCardType: CardType =
    Number(onChainCard.cardType) === 0 ? "HUMAN" : "AGENT";
  const actualAmount =
    settledLog?.args.amount ??
    (onChainReceipt.amount > 0n ? onChainReceipt.amount : BigInt(params.quote.amount));
  const actualFee =
    settledLog?.args.fee ??
    (onChainReceipt.fee > 0n
      ? onChainReceipt.fee
      : quotePlatformFee(actualAmount, feeBpsRead));
  const actualTotal = actualAmount + actualFee;
  const settledAtDate =
    onChainReceipt.settledAt > 0n
      ? new Date(Number(onChainReceipt.settledAt) * 1000)
      : new Date();

  const { updatedChargeRow, updatedCardRow, insertedLedgerRow } =
    await params.db.transaction(async (tx) => {
      if (params.relayTxKeyToConfirm) {
        await tx
          .update(relayTxs)
          .set({ status: "CONFIRMED", updatedAt: new Date() })
          .where(
            and(
              eq(relayTxs.chainId, params.relayTxKeyToConfirm.chainId),
              eq(relayTxs.txHash, params.relayTxKeyToConfirm.txHash),
            ),
          );
      }

      let nextChargeRow: ChargeRow;
      if (chargeRow) {
        const [updated] = await tx
          .update(charges)
          .set({
            status: "SETTLED",
            payerOwnerAddress: actualOwner,
            cardId: cardIdLower,
            cardType: actualCardType,
            txHash: txHashLower,
            settledAt: settledAtDate,
          })
          .where(eq(charges.chargeId, chargeIdLower))
          .returning();
        nextChargeRow = updated;
      } else {
        const [inserted] = await tx
          .insert(charges)
          .values({
            chargeId: chargeIdLower,
            chainId: params.config.chainId,
            merchantHandleHash: handleHashLower,
            tokenAddress: getAddress(params.quote.token),
            tokenSymbol: "tUSD8",
            subtotalBaseUnits: actualAmount.toString(),
            feeBaseUnits: actualFee.toString(),
            totalBaseUnits: actualTotal.toString(),
            feeBps: feeBpsRead,
            description: "Direct ChargeQuote Settlement",
            status: "SETTLED",
            quoteJson: params.quote,
            merchantSignature: params.merchantSignature,
            payerOwnerAddress: actualOwner,
            cardId: cardIdLower,
            cardType: actualCardType,
            txHash: txHashLower,
            expiresAt: new Date(Number(params.quote.expiresAt) * 1000),
            settledAt: settledAtDate,
          })
          .onConflictDoUpdate({
            target: [charges.chargeId],
            set: {
              status: "SETTLED",
              payerOwnerAddress: actualOwner,
              cardId: cardIdLower,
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
          chainId: params.config.chainId,
          cardId: cardIdLower,
          ownerAddress: actualOwner,
          signerAddress: getAddress(onChainCard.signer),
          tokenAddress: getAddress(onChainCard.token),
          cardType: actualCardType,
          label:
            cardRow?.label ??
            `${actualCardType === "HUMAN" ? "Human" : "Agent"} Card ${cardIdLower.slice(-4).toUpperCase()}`,
          last4: cardIdLower.slice(-4).toUpperCase(),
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
          chainId: params.config.chainId,
          ownerAddress: actualOwner,
          tokenAddress: getAddress(params.quote.token),
          direction: "OUT",
          kind: "CHARGE_SETTLED",
          status: "SETTLED",
          cardId: cardIdLower,
          cardType: actualCardType,
          merchantHandle: merchantRow?.handle ?? null,
          chargeId: chargeIdLower,
          subtotalBaseUnits: actualAmount.toString(),
          feeBaseUnits: actualFee.toString(),
          totalBaseUnits: actualTotal.toString(),
          txHash: txHashLower,
          blockNumber,
        })
        .onConflictDoUpdate({
          target: [ledgerEvents.chainId, ledgerEvents.txHash, ledgerEvents.kind],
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

  let webhook: WebhookDelivery | undefined;
  if (merchantRow?.webhookUrl) {
    const existingDelivery = await params.db
      .select({ id: webhookDeliveries.id })
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.chargeId, chargeIdLower))
      .limit(1);

    if (existingDelivery.length === 0) {
      webhook = await dispatchChargeSettledWebhook(params.db, {
        chainId: params.config.chainId,
        chargeId: chargeIdLower,
        merchantHandle: merchantRow.handle,
        merchantHandleHash: merchantRow.handleHash,
        webhookUrl: merchantRow.webhookUrl,
        webhookSecret: merchantRow.webhookSecret,
        cardType: actualCardType,
        subtotalBaseUnits: actualAmount.toString(),
        feeBaseUnits: actualFee.toString(),
        totalBaseUnits: actualTotal.toString(),
        txHash: txHashLower,
        explorerUrl: getExplorerTxUrl(params.config.chainId, txHashLower),
        settledAt: settledAtDate.toISOString(),
      });
    }
  }

  return {
    chargeRow: updatedChargeRow,
    cardRow: updatedCardRow,
    ledgerRow: insertedLedgerRow,
    merchantRow,
    actualOwner,
    actualCardType,
    webhook,
  };
}

export type ReconciledRelayResult =
  | { status: "PENDING"; txHash: string }
  | { status: "REVERTED"; txHash: string; reason: string }
  | {
      status: "SUCCESS";
      txHash: string;
      action: RelayTxActionDb;
      ownerAddress: Address;
      merchantRow?: MerchantRow | null;
      cardRow?: VirtualCardRow | null;
      entryRow?: LedgerEventRow | null;
      chargeRow?: ChargeRow | null;
      webhook?: WebhookDelivery;
    };

export async function reconcileRelayTxRow(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  row: RelayTxRow;
}): Promise<ReconciledRelayResult> {
  const { db, config, publicClient, row } = params;
  const txHashLower = row.txHash.toLowerCase();
  const owner = getAddress(row.ownerAddress);
  const meta = (row.metadataJson ?? {}) as Record<string, unknown>;

  if (row.status === "REVERTED") {
    return {
      status: "REVERTED",
      txHash: txHashLower,
      reason:
        row.errorMessage ??
        "On-chain transaction reverted (the signature or nonce may have expired). Please try again.",
    };
  }

  const receipt = await publicClient
    .getTransactionReceipt({ hash: txHashLower as Hex })
    .catch(() => null);

  if (row.status === "PENDING" && !receipt) {
    return { status: "PENDING", txHash: txHashLower };
  }

  if (receipt && receipt.status !== "success") {
    const reason =
      "On-chain transaction reverted (the signature or nonce may have expired). Please try again.";
    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(relayTxs)
        .where(
          and(
            eq(relayTxs.chainId, config.chainId),
            eq(relayTxs.txHash, txHashLower),
          ),
        )
        .for("update");
      if (!locked || locked.status !== "PENDING") return;

      await tx
        .update(relayTxs)
        .set({
          status: "REVERTED",
          errorMessage: reason,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(relayTxs.chainId, config.chainId),
            eq(relayTxs.txHash, txHashLower),
          ),
        );

      if (row.action === "REGISTER_MERCHANT" && typeof meta.handleHash === "string") {
        await tx
          .delete(merchants)
          .where(
            and(
              eq(merchants.chainId, config.chainId),
              eq(merchants.handleHash, meta.handleHash.toLowerCase()),
              eq(merchants.ownerAddress, owner),
              eq(merchants.active, false),
            ),
          );
      }
    });

    return { status: "REVERTED", txHash: txHashLower, reason };
  }

  // Confirmed on-chain (or already CONFIRMED in DB)
  if (row.action === "DEPOSIT") {
    const token = getAddress((meta.token as string) || config.tusd8Address);
    const amount = BigInt((meta.amount as string) || "0");
    if (receipt) {
      const entryRow = await db.transaction(async (tx) => {
        const [locked] = await tx
          .select()
          .from(relayTxs)
          .where(
            and(
              eq(relayTxs.chainId, config.chainId),
              eq(relayTxs.txHash, txHashLower),
            ),
          )
          .for("update");
        if (locked && locked.status === "PENDING") {
          await tx
            .update(relayTxs)
            .set({ status: "CONFIRMED", updatedAt: new Date() })
            .where(
              and(
                eq(relayTxs.chainId, config.chainId),
                eq(relayTxs.txHash, txHashLower),
              ),
            );
        }
        return commitDepositFromReceipt({
          db: tx,
          chainId: config.chainId,
          owner,
          token,
          amount,
          txHash: txHashLower as Hex,
          receipt,
        });
      });
      return {
        status: "SUCCESS",
        txHash: txHashLower,
        action: row.action,
        ownerAddress: owner,
        entryRow,
      };
    }

    const [entryRow] = await db
      .select()
      .from(ledgerEvents)
      .where(
        and(
          eq(ledgerEvents.chainId, config.chainId),
          eq(ledgerEvents.txHash, txHashLower),
          eq(ledgerEvents.kind, "TREASURY_DEPOSIT"),
        ),
      );
    return {
      status: "SUCCESS",
      txHash: txHashLower,
      action: row.action,
      ownerAddress: owner,
      entryRow: entryRow ?? null,
    };
  }

  if (row.action === "WITHDRAW_TREASURY") {
    const token = getAddress((meta.token as string) || config.tusd8Address);
    const amount = BigInt((meta.amount as string) || "0");
    if (receipt) {
      const entryRow = await db.transaction(async (tx) => {
        const [locked] = await tx
          .select()
          .from(relayTxs)
          .where(
            and(
              eq(relayTxs.chainId, config.chainId),
              eq(relayTxs.txHash, txHashLower),
            ),
          )
          .for("update");
        if (locked && locked.status === "PENDING") {
          await tx
            .update(relayTxs)
            .set({ status: "CONFIRMED", updatedAt: new Date() })
            .where(
              and(
                eq(relayTxs.chainId, config.chainId),
                eq(relayTxs.txHash, txHashLower),
              ),
            );
        }
        return commitWithdrawFromReceipt({
          db: tx,
          chainId: config.chainId,
          owner,
          token,
          amount,
          txHash: txHashLower as Hex,
          receipt,
        });
      });
      return {
        status: "SUCCESS",
        txHash: txHashLower,
        action: row.action,
        ownerAddress: owner,
        entryRow,
      };
    }

    const [entryRow] = await db
      .select()
      .from(ledgerEvents)
      .where(
        and(
          eq(ledgerEvents.chainId, config.chainId),
          eq(ledgerEvents.txHash, txHashLower),
          eq(ledgerEvents.kind, "TREASURY_WITHDRAW"),
        ),
      );
    return {
      status: "SUCCESS",
      txHash: txHashLower,
      action: row.action,
      ownerAddress: owner,
      entryRow: entryRow ?? null,
    };
  }

  if (row.action === "ISSUE_CARD") {
    if (receipt) {
      const cardRow = await commitIssueCardFromReceipt({
        db,
        config,
        publicClient,
        owner,
        receipt,
        predictedCardId:
          (meta.predictedCardId as string | undefined) ?? row.targetId,
        label: typeof meta.label === "string" ? meta.label : undefined,
        allowlistHandles: Array.isArray(meta.allowlistHandles)
          ? (meta.allowlistHandles as string[])
          : undefined,
        initialAllowlistHashes: Array.isArray(meta.initialAllowlistHashes)
          ? (meta.initialAllowlistHashes as Hex[])
          : undefined,
      });
      await db
        .update(relayTxs)
        .set({
          status: "CONFIRMED",
          targetId: cardRow.cardId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(relayTxs.chainId, config.chainId),
            eq(relayTxs.txHash, txHashLower),
          ),
        );
      return {
        status: "SUCCESS",
        txHash: txHashLower,
        action: row.action,
        ownerAddress: owner,
        cardRow,
      };
    }

    const fallbackId =
      (meta.predictedCardId as string | undefined) ?? row.targetId;
    const [cardRow] = fallbackId
      ? await db
          .select()
          .from(virtualCards)
          .where(
            and(
              eq(virtualCards.chainId, config.chainId),
              eq(virtualCards.cardId, fallbackId.toLowerCase()),
            ),
          )
      : [];
    return {
      status: "SUCCESS",
      txHash: txHashLower,
      action: row.action,
      ownerAddress: owner,
      cardRow: cardRow ?? null,
    };
  }

  if (
    row.action === "SET_FROZEN" ||
    row.action === "REVOKE_CARD" ||
    row.action === "SET_ALLOWLIST"
  ) {
    const cardId = ((meta.cardId as string | undefined) ?? row.targetId ?? "")
      .toLowerCase() as Hex;

    if (!cardId) {
      throw new GatewayHttpError(500, "Missing cardId on pending relay tx.");
    }

    let shouldApplyAllowlist = false;
    if (row.status === "PENDING") {
      await db.transaction(async (tx) => {
        const [locked] = await tx
          .select()
          .from(relayTxs)
          .where(
            and(
              eq(relayTxs.chainId, config.chainId),
              eq(relayTxs.txHash, txHashLower),
            ),
          )
          .for("update");
        if (locked && locked.status === "PENDING") {
          shouldApplyAllowlist = row.action === "SET_ALLOWLIST";
          await tx
            .update(relayTxs)
            .set({ status: "CONFIRMED", updatedAt: new Date() })
            .where(
              and(
                eq(relayTxs.chainId, config.chainId),
                eq(relayTxs.txHash, txHashLower),
              ),
            );
        }
      });
    }

    const cardRow = await commitCardRowFromOnChain({
      db,
      config,
      publicClient,
      cardId,
      allowlistDiff:
        shouldApplyAllowlist && Array.isArray(meta.handles)
          ? {
              handles: meta.handles as string[],
              handleNames: Array.isArray(meta.handleNames)
                ? (meta.handleNames as string[])
                : undefined,
              allowed: Boolean(meta.allowed),
            }
          : undefined,
    });

    return {
      status: "SUCCESS",
      txHash: txHashLower,
      action: row.action,
      ownerAddress: owner,
      cardRow,
    };
  }

  if (
    row.action === "REGISTER_MERCHANT" ||
    row.action === "UPDATE_MERCHANT"
  ) {
    const handleHash = (
      (meta.handleHash as string | undefined) ??
      row.targetId ??
      ""
    ).toLowerCase() as Hex;

    const merchantRow = await commitMerchantFromOnChain({
      db,
      config,
      publicClient,
      handleHash,
      ownerAddress: owner,
      fallbackHandle:
        typeof meta.handle === "string" ? meta.handle : undefined,
      payoutAddress:
        typeof meta.payoutAddress === "string"
          ? getAddress(meta.payoutAddress)
          : undefined,
      quoteSigner:
        typeof meta.quoteSigner === "string"
          ? getAddress(meta.quoteSigner)
          : undefined,
      preferredToken:
        typeof meta.preferredToken === "string"
          ? getAddress(meta.preferredToken)
          : undefined,
      active: typeof meta.active === "boolean" ? meta.active : true,
      sealedQuoteKey:
        typeof meta.sealedQuoteKey === "string" ? meta.sealedQuoteKey : undefined,
      webhookUrl:
        typeof meta.webhookUrl === "string" ? meta.webhookUrl : undefined,
    });

    if (row.status === "PENDING") {
      await db
        .update(relayTxs)
        .set({ status: "CONFIRMED", updatedAt: new Date() })
        .where(
          and(
            eq(relayTxs.chainId, config.chainId),
            eq(relayTxs.txHash, txHashLower),
          ),
        );
    }

    return {
      status: "SUCCESS",
      txHash: txHashLower,
      action: row.action,
      ownerAddress: owner,
      merchantRow,
    };
  }

  // SETTLE_CHARGE
  const chargeId = (
    (meta.chargeId as string | undefined) ??
    row.targetId ??
    ""
  ).toLowerCase() as Hex;
  const cardId = (meta.cardId as string).toLowerCase() as Hex;
  const quote = meta.quote as ChargeQuoteJson | undefined;
  const merchantSignature = meta.merchantSignature as Hex | undefined;

  if (receipt && quote && merchantSignature) {
    const committed = await commitSettlementFromReceipt({
      db,
      config,
      publicClient,
      chargeId,
      cardId,
      quote,
      merchantSignature,
      txHash: txHashLower as Hex,
      receipt,
      relayTxKeyToConfirm: {
        chainId: config.chainId,
        txHash: txHashLower,
      },
    });
    return {
      status: "SUCCESS",
      txHash: txHashLower,
      action: row.action,
      ownerAddress: committed.actualOwner,
      chargeRow: committed.chargeRow,
      cardRow: committed.cardRow,
      entryRow: committed.ledgerRow,
      merchantRow: committed.merchantRow,
      webhook: committed.webhook,
    };
  }

  const [[chargeRow], [cardRow], [entryRow]] = await Promise.all([
    db
      .select()
      .from(charges)
      .where(
        and(eq(charges.chainId, config.chainId), eq(charges.chargeId, chargeId)),
      ),
    db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, config.chainId),
          eq(virtualCards.cardId, cardId),
        ),
      ),
    db
      .select()
      .from(ledgerEvents)
      .where(
        and(
          eq(ledgerEvents.chainId, config.chainId),
          eq(ledgerEvents.txHash, txHashLower),
          eq(ledgerEvents.kind, "CHARGE_SETTLED"),
        ),
      ),
  ]);

  const merchantRow = chargeRow
    ? (
        await db
          .select()
          .from(merchants)
          .where(
            and(
              eq(merchants.chainId, config.chainId),
              eq(merchants.handleHash, chargeRow.merchantHandleHash),
            ),
          )
      )[0] ?? null
    : null;

  return {
    status: "SUCCESS",
    txHash: txHashLower,
    action: row.action,
    ownerAddress: owner,
    chargeRow: chargeRow ?? null,
    cardRow: cardRow ?? null,
    entryRow: entryRow ?? null,
    merchantRow,
  };
}

export async function reconcilePendingRelayTxs(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
}): Promise<void> {
  const pendingRows = await params.db
    .select()
    .from(relayTxs)
    .where(
      and(
        eq(relayTxs.chainId, params.config.chainId),
        eq(relayTxs.status, "PENDING"),
      ),
    )
    .orderBy(asc(relayTxs.createdAt))
    .limit(50);

  for (const row of pendingRows) {
    try {
      await reconcileRelayTxRow({
        db: params.db,
        config: params.config,
        publicClient: params.publicClient,
        row,
      });
    } catch (err) {
      console.warn(
        `[kyrin-reconciler] failed reconciling pending tx ${row.txHash}:`,
        err,
      );
    }
  }
}
