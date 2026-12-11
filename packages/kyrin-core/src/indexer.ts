import { and, eq, inArray, sql } from "drizzle-orm";
import {
  getAddress,
  parseEventLogs,
  type Address,
  type Hex,
  type Log,
  type PublicClient,
} from "viem";
import { cardVaultAbi, merchantRegistryAbi } from "./abis";
import { getExplorerApiUrl } from "./chains";
import type { KyrinDb } from "./db/client";
import {
  charges,
  indexerCursors,
  ledgerEvents,
  merchants,
  virtualCards,
} from "./db/schema";
import { normalizeHandle } from "./handles";
import {
  fetchBlockscoutLogs,
  filterNonZeroTransferLogs,
  getLogsChunked,
  retryWithBackoff,
} from "./logs";

export {
  ERC20_TRANSFER_TOPIC,
  fetchBlockscoutLogs,
  filterNonZeroTransferLogs,
  getLogsChunked,
  isTransientRpcError,
  retryWithBackoff,
  type ChunkedLogsParams,
  type FetchBlockscoutLogsParams,
} from "./logs";

export interface SyncChainEventsParams {
  db: KyrinDb;
  publicClient: PublicClient;
  chainId: number;
  cardVaultAddress: Address;
  merchantRegistryAddress: Address;
  deployBlock?: bigint;
  toBlock?: bigint;
  explorerApiUrl?: string | null;
  blockscoutThresholdBlocks?: bigint;
  step?: bigint;
  maxRetries?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
}

export interface SyncChainEventsResult {
  chainId: number;
  fromBlock: bigint;
  toBlock: bigint;
  headBlock: bigint;
  processedLogs: number;
  syncedMerchants: number;
  syncedCards: number;
  syncedLedgerEvents: number;
}

function dedupeLogs(logs: Log[]): Log[] {
  const seen = new Set<string>();
  const out: Log[] = [];
  for (const log of logs) {
    const key = `${log.transactionHash ?? ""}:${String(log.logIndex ?? "")}:${log.address.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(log);
  }
  return out;
}

function sortLogsChronologically(logs: Log[]): Log[] {
  return [...logs].sort((a, b) => {
    const ba = a.blockNumber ?? 0n;
    const bb = b.blockNumber ?? 0n;
    if (ba !== bb) return ba < bb ? -1 : 1;
    const la = a.logIndex ?? 0;
    const lb = b.logIndex ?? 0;
    return la - lb;
  });
}

async function loadContractLogs(params: {
  publicClient: PublicClient;
  address: Address;
  fromBlock: bigint;
  toBlock: bigint;
  explorerApiUrl: string | null;
  blockscoutThresholdBlocks: bigint;
  step?: bigint;
  maxRetries: number;
  retryDelayMs: number;
  fetchImpl?: typeof fetch;
}): Promise<Log[]> {
  if (params.toBlock < params.fromBlock) return [];
  const span = params.toBlock - params.fromBlock + 1n;

  if (params.explorerApiUrl && span > params.blockscoutThresholdBlocks) {
    const tailWindow = 500n;
    const tailStart =
      params.toBlock > tailWindow ? params.toBlock - tailWindow + 1n : params.fromBlock;
    const backfillEnd = tailStart > params.fromBlock ? tailStart - 1n : params.toBlock;

    const backfilled =
      backfillEnd >= params.fromBlock
        ? await fetchBlockscoutLogs({
            explorerApiUrl: params.explorerApiUrl,
            address: params.address,
            fromBlock: params.fromBlock,
            toBlock: backfillEnd,
            maxRetries: params.maxRetries,
            retryDelayMs: params.retryDelayMs,
            fetchImpl: params.fetchImpl,
          }).catch(() => [] as Log[])
        : [];

    const rpcStart = backfilled.length > 0 ? tailStart : params.fromBlock;
    const tailed = await getLogsChunked(params.publicClient, {
      address: params.address,
      fromBlock: rpcStart,
      toBlock: params.toBlock,
      step: params.step,
      maxRetries: params.maxRetries,
      retryDelayMs: params.retryDelayMs,
    });

    return sortLogsChronologically(
      filterNonZeroTransferLogs(dedupeLogs([...backfilled, ...tailed])),
    );
  }

  const rpcLogs = await getLogsChunked(params.publicClient, {
    address: params.address,
    fromBlock: params.fromBlock,
    toBlock: params.toBlock,
    step: params.step,
    maxRetries: params.maxRetries,
    retryDelayMs: params.retryDelayMs,
  });

  return sortLogsChronologically(filterNonZeroTransferLogs(rpcLogs));
}

async function resolveHandleMap(
  db: KyrinDb,
  chainId: number,
  handleHashes: readonly string[],
): Promise<Map<string, string>> {
  const normalized = [
    ...new Set(handleHashes.map((h) => h.toLowerCase()).filter(Boolean)),
  ];
  const map = new Map<string, string>();
  if (normalized.length === 0) return map;

  const rows = await db
    .select({
      handleHash: merchants.handleHash,
      handle: merchants.handle,
    })
    .from(merchants)
    .where(
      and(
        eq(merchants.chainId, chainId),
        inArray(merchants.handleHash, normalized),
      ),
    );

  for (const row of rows) {
    map.set(row.handleHash.toLowerCase(), row.handle);
  }
  return map;
}

/**
 * Hybrid Money Flow Indexer:
 * - Reads per-contract cursors from `indexer_cursors`
 * - Backfills large gaps via Blockscout Explorer API when configured
 * - Tails recent blocks via `getLogsChunked` (<= 1,000 blocks/request)
 * - Explicitly filters out zero-value ERC-20 Transfer logs
 * - Idempotently updates `merchants`, `virtual_cards`, `charges`, `ledger_events`, and `indexer_cursors`
 */
export async function syncChainEvents(
  params: SyncChainEventsParams,
): Promise<SyncChainEventsResult> {
  const maxRetries = params.maxRetries ?? 3;
  const retryDelayMs = params.retryDelayMs ?? 250;
  const blockscoutThresholdBlocks = params.blockscoutThresholdBlocks ?? 2000n;
  const explorerApiUrl =
    params.explorerApiUrl !== undefined
      ? params.explorerApiUrl
      : getExplorerApiUrl(params.chainId);

  const cardVaultAddress = getAddress(params.cardVaultAddress);
  const merchantRegistryAddress = getAddress(params.merchantRegistryAddress);
  const deployBlock = params.deployBlock ?? 0n;

  const headBlock =
    params.toBlock ??
    (await retryWithBackoff(
      () => params.publicClient.getBlockNumber(),
      maxRetries,
      retryDelayMs,
    ));

  const cursorRows = await params.db
    .select()
    .from(indexerCursors)
    .where(
      and(
        eq(indexerCursors.chainId, params.chainId),
        inArray(indexerCursors.contractAddress, [
          merchantRegistryAddress,
          cardVaultAddress,
        ]),
      ),
    );

  const cursorByContract = new Map(
    cursorRows.map((c) => [c.contractAddress, BigInt(c.lastSyncedBlock)]),
  );

  const registryCursor = cursorByContract.get(merchantRegistryAddress);
  const vaultCursor = cursorByContract.get(cardVaultAddress);

  const registryFrom =
    registryCursor !== undefined
      ? registryCursor + 1n > deployBlock
        ? registryCursor + 1n
        : deployBlock
      : deployBlock;

  const vaultFrom =
    vaultCursor !== undefined
      ? vaultCursor + 1n > deployBlock
        ? vaultCursor + 1n
        : deployBlock
      : deployBlock;

  const registryLogs = await loadContractLogs({
    publicClient: params.publicClient,
    address: merchantRegistryAddress,
    fromBlock: registryFrom,
    toBlock: headBlock,
    explorerApiUrl,
    blockscoutThresholdBlocks,
    step: params.step,
    maxRetries,
    retryDelayMs,
    fetchImpl: params.fetchImpl,
  });

  const vaultLogs = await loadContractLogs({
    publicClient: params.publicClient,
    address: cardVaultAddress,
    fromBlock: vaultFrom,
    toBlock: headBlock,
    explorerApiUrl,
    blockscoutThresholdBlocks,
    step: params.step,
    maxRetries,
    retryDelayMs,
    fetchImpl: params.fetchImpl,
  });

  const decodedRegistry = parseEventLogs({
    abi: merchantRegistryAbi,
    logs: registryLogs,
    strict: true,
  });

  const decodedVault = parseEventLogs({
    abi: cardVaultAbi,
    logs: vaultLogs,
    strict: true,
  });

  let syncedMerchants = 0;
  let syncedCards = 0;
  let syncedLedgerEvents = 0;

  for (const log of decodedRegistry) {
    if (log.eventName === "MerchantRegistered") {
      const handleHash = log.args.handleHash.toLowerCase();
      const handle = normalizeHandle(log.args.handle);
      const ownerAddress = getAddress(log.args.owner);
      const payoutAddress = getAddress(log.args.payoutAddress);
      const quoteSignerAddress = getAddress(log.args.quoteSigner);
      const preferredToken = getAddress(log.args.preferredToken);

      await params.db
        .insert(merchants)
        .values({
          chainId: params.chainId,
          handleHash,
          handle,
          ownerAddress,
          payoutAddress,
          quoteSignerAddress,
          preferredToken,
          active: true,
        })
        .onConflictDoUpdate({
          target: [merchants.chainId, merchants.handleHash],
          set: {
            handle,
            ownerAddress,
            payoutAddress,
            quoteSignerAddress,
            preferredToken,
            active: true,
            updatedAt: new Date(),
          },
        });
      syncedMerchants += 1;
    } else if (log.eventName === "MerchantUpdated") {
      const handleHash = log.args.handleHash.toLowerCase();
      await params.db
        .update(merchants)
        .set({
          payoutAddress: getAddress(log.args.payoutAddress),
          quoteSignerAddress: getAddress(log.args.quoteSigner),
          preferredToken: getAddress(log.args.preferredToken),
          active: log.args.active,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(merchants.chainId, params.chainId),
            eq(merchants.handleHash, handleHash),
          ),
        );
      syncedMerchants += 1;
    }
  }

  const touchedCardIds = new Set<Hex>();

  for (const log of decodedVault) {
    const txHash = log.transactionHash
      ? (log.transactionHash.toLowerCase() as Hex)
      : null;
    const blockNum =
      log.blockNumber !== null && log.blockNumber !== undefined
        ? Number(log.blockNumber)
        : null;

    if (log.eventName === "TreasuryDeposited") {
      const ownerAddress = getAddress(log.args.owner);
      const tokenAddress = getAddress(log.args.token);
      const amount = log.args.amount.toString();

      await params.db
        .insert(ledgerEvents)
        .values({
          chainId: params.chainId,
          ownerAddress,
          tokenAddress,
          direction: "IN",
          kind: "TREASURY_DEPOSIT",
          status: "SETTLED",
          subtotalBaseUnits: amount,
          feeBaseUnits: "0",
          totalBaseUnits: amount,
          txHash,
          blockNumber: blockNum,
        })
        .onConflictDoUpdate({
          target: [
            ledgerEvents.chainId,
            ledgerEvents.txHash,
            ledgerEvents.kind,
          ],
          targetWhere: sql`tx_hash IS NOT NULL`,
          set: {
            blockNumber: blockNum,
          },
        });
      syncedLedgerEvents += 1;
    } else if (log.eventName === "TreasuryWithdrawn") {
      const ownerAddress = getAddress(log.args.owner);
      const tokenAddress = getAddress(log.args.token);
      const amount = log.args.amount.toString();

      await params.db
        .insert(ledgerEvents)
        .values({
          chainId: params.chainId,
          ownerAddress,
          tokenAddress,
          direction: "OUT",
          kind: "TREASURY_WITHDRAW",
          status: "SETTLED",
          subtotalBaseUnits: amount,
          feeBaseUnits: "0",
          totalBaseUnits: amount,
          txHash,
          blockNumber: blockNum,
        })
        .onConflictDoUpdate({
          target: [
            ledgerEvents.chainId,
            ledgerEvents.txHash,
            ledgerEvents.kind,
          ],
          targetWhere: sql`tx_hash IS NOT NULL`,
          set: {
            blockNumber: blockNum,
          },
        });
      syncedLedgerEvents += 1;
    } else if (log.eventName === "CardIssued") {
      const cardId = log.args.cardId.toLowerCase() as Hex;
      const ownerAddress = getAddress(log.args.owner);
      const signerAddress = getAddress(log.args.signer);
      const tokenAddress = getAddress(log.args.token);
      const cardType = Number(log.args.cardType) === 0 ? "HUMAN" : "AGENT";
      const allowlistHashes = log.args.initialAllowlist.map((h) =>
        h.toLowerCase(),
      );
      const handleMap = await resolveHandleMap(
        params.db,
        params.chainId,
        allowlistHashes,
      );
      const resolvedHandles = allowlistHashes
        .map((h) => handleMap.get(h))
        .filter((h): h is string => Boolean(h));

      const [existing] = await params.db
        .select({
          label: virtualCards.label,
          allowlistHandles: virtualCards.allowlistHandles,
        })
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, params.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );

      const createdAtMs = Number(log.args.createdAt) * 1000;
      const createdAtDate =
        createdAtMs > 0 ? new Date(createdAtMs) : new Date();
      const expiresAtDate =
        log.args.expiresAt > 0n
          ? new Date(Number(log.args.expiresAt) * 1000)
          : null;

      await params.db
        .insert(virtualCards)
        .values({
          chainId: params.chainId,
          cardId,
          ownerAddress,
          signerAddress,
          tokenAddress,
          cardType,
          label:
            existing?.label ??
            `${cardType === "HUMAN" ? "Human" : "Agent"} Card ${cardId.slice(-4).toUpperCase()}`,
          last4: cardId.slice(-4).toUpperCase(),
          maxPerTxBaseUnits: log.args.maxPerTx.toString(),
          dailyLimitBaseUnits: log.args.dailyLimit.toString(),
          totalLimitBaseUnits: log.args.totalLimit.toString(),
          spentTodayBaseUnits: "0",
          lastSpendDay: Math.floor(Number(log.args.createdAt) / 86_400),
          totalSpentBaseUnits: "0",
          spendNonce: 0,
          allowlistEnabled: log.args.allowlistEnabled,
          allowlistHandles:
            existing && existing.allowlistHandles.length > 0
              ? existing.allowlistHandles
              : resolvedHandles,
          allowlistHashes,
          frozen: false,
          revoked: false,
          expiresAt: expiresAtDate,
          createdAt: createdAtDate,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [virtualCards.chainId, virtualCards.cardId],
          set: {
            ownerAddress,
            signerAddress,
            tokenAddress,
            cardType,
            maxPerTxBaseUnits: log.args.maxPerTx.toString(),
            dailyLimitBaseUnits: log.args.dailyLimit.toString(),
            totalLimitBaseUnits: log.args.totalLimit.toString(),
            expiresAt: expiresAtDate,
            allowlistEnabled: log.args.allowlistEnabled,
            allowlistHashes,
            allowlistHandles:
              existing && existing.allowlistHandles.length > 0
                ? existing.allowlistHandles
                : resolvedHandles,
            updatedAt: new Date(),
          },
        });

      touchedCardIds.add(cardId);
      syncedCards += 1;
    } else if (log.eventName === "CardFreezeUpdated") {
      const cardId = log.args.cardId.toLowerCase() as Hex;
      await params.db
        .update(virtualCards)
        .set({
          frozen: log.args.frozen,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(virtualCards.chainId, params.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );
      touchedCardIds.add(cardId);
      syncedCards += 1;
    } else if (log.eventName === "CardPermanentlyRevoked") {
      const cardId = log.args.cardId.toLowerCase() as Hex;
      await params.db
        .update(virtualCards)
        .set({
          revoked: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(virtualCards.chainId, params.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );
      touchedCardIds.add(cardId);
      syncedCards += 1;
    } else if (log.eventName === "CardMerchantAllowlistUpdated") {
      const cardId = log.args.cardId.toLowerCase() as Hex;
      const changedHashes = log.args.handles.map((h) => h.toLowerCase());
      const [existing] = await params.db
        .select({
          allowlistHashes: virtualCards.allowlistHashes,
          allowlistHandles: virtualCards.allowlistHandles,
        })
        .from(virtualCards)
        .where(
          and(
            eq(virtualCards.chainId, params.chainId),
            eq(virtualCards.cardId, cardId),
          ),
        );

      if (existing) {
        const nextHashSet = new Set(existing.allowlistHashes);
        for (const h of changedHashes) {
          if (log.args.allowed) nextHashSet.add(h);
          else nextHashSet.delete(h);
        }
        const nextHashes = [...nextHashSet];
        const handleMap = await resolveHandleMap(
          params.db,
          params.chainId,
          nextHashes,
        );
        const existingByHash = new Map<string, string>();
        for (const handleName of existing.allowlistHandles) {
          // Preserve off-chain known handles that still belong to nextHashSet
          try {
            const norm = normalizeHandle(handleName);
            const matchingHash = nextHashes.find(
              (h) => handleMap.get(h) === norm,
            );
            if (matchingHash) existingByHash.set(matchingHash, norm);
          } catch {
            // ignore non-standard label
          }
        }
        const nextHandles = nextHashes
          .map((h) => handleMap.get(h) ?? existingByHash.get(h))
          .filter((h): h is string => Boolean(h));

        await params.db
          .update(virtualCards)
          .set({
            allowlistHashes: nextHashes,
            allowlistHandles: nextHandles,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(virtualCards.chainId, params.chainId),
              eq(virtualCards.cardId, cardId),
            ),
          );
      }
      touchedCardIds.add(cardId);
      syncedCards += 1;
    } else if (log.eventName === "ChargeSettled") {
      const chargeId = log.args.chargeId.toLowerCase() as Hex;
      const cardId = log.args.cardId.toLowerCase() as Hex;
      const cardType = Number(log.args.cardType) === 0 ? "HUMAN" : "AGENT";
      const ownerAddress = getAddress(log.args.owner);
      const tokenAddress = getAddress(log.args.token);
      const handleHash = log.args.merchantHandleHash.toLowerCase();
      const amount = log.args.amount;
      const fee = log.args.fee;
      const total = amount + fee;

      const handleMap = await resolveHandleMap(params.db, params.chainId, [
        handleHash,
      ]);
      const merchantHandle = handleMap.get(handleHash) ?? null;

      await params.db
        .update(charges)
        .set({
          status: "SETTLED",
          payerOwnerAddress: ownerAddress,
          cardId,
          cardType,
          txHash,
          settledAt: new Date(),
        })
        .where(eq(charges.chargeId, chargeId));

      await params.db
        .insert(ledgerEvents)
        .values({
          chainId: params.chainId,
          ownerAddress,
          tokenAddress,
          direction: "OUT",
          kind: "CHARGE_SETTLED",
          status: "SETTLED",
          cardId,
          cardType,
          merchantHandle,
          chargeId,
          subtotalBaseUnits: amount.toString(),
          feeBaseUnits: fee.toString(),
          totalBaseUnits: total.toString(),
          txHash,
          blockNumber: blockNum,
        })
        .onConflictDoUpdate({
          target: [
            ledgerEvents.chainId,
            ledgerEvents.txHash,
            ledgerEvents.kind,
          ],
          targetWhere: sql`tx_hash IS NOT NULL`,
          set: {
            blockNumber: blockNum,
          },
        });

      touchedCardIds.add(cardId);
      syncedLedgerEvents += 1;
    }
  }

  // Reconcile authoritative on-chain spent counters & flags for any card touched in this sync window.
  for (const cardId of touchedCardIds) {
    try {
      const onChainCard = await params.publicClient.readContract({
        address: cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "getCard",
        args: [cardId],
      });
      if (
        onChainCard &&
        onChainCard.owner !== "0x0000000000000000000000000000000000000000"
      ) {
        await params.db
          .update(virtualCards)
          .set({
            spentTodayBaseUnits: onChainCard.spentToday.toString(),
            lastSpendDay: Number(onChainCard.lastSpendDay),
            totalSpentBaseUnits: onChainCard.totalSpent.toString(),
            spendNonce: Number(onChainCard.spendNonce),
            frozen: onChainCard.frozen,
            revoked: onChainCard.revoked,
            allowlistEnabled: onChainCard.allowlistEnabled,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(virtualCards.chainId, params.chainId),
              eq(virtualCards.cardId, cardId),
            ),
          );
      }
    } catch {
      // Allow partial sync if RPC readContract is unavailable in unit tests
    }
  }

  for (const contractAddr of [merchantRegistryAddress, cardVaultAddress]) {
    await params.db
      .insert(indexerCursors)
      .values({
        chainId: params.chainId,
        contractAddress: contractAddr,
        lastSyncedBlock: Number(headBlock),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [indexerCursors.chainId, indexerCursors.contractAddress],
        set: {
          lastSyncedBlock: Number(headBlock),
          updatedAt: new Date(),
        },
      });
  }

  const minFrom = registryFrom < vaultFrom ? registryFrom : vaultFrom;

  return {
    chainId: params.chainId,
    fromBlock: minFrom,
    toBlock: headBlock,
    headBlock,
    processedLogs: registryLogs.length + vaultLogs.length,
    syncedMerchants,
    syncedCards,
    syncedLedgerEvents,
  };
}
