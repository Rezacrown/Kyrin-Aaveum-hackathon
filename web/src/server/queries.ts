import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";
import { getAddress, type Address, type PublicClient } from "viem";
import { cardVaultAbi, tusd8Abi } from "@kyrin/core";
import {
  apiKeys,
  charges,
  ledgerEvents,
  merchants,
  supportedAssets,
  syncChainEvents,
  virtualCards,
  webhookDeliveries,
  type ApiKeyRow,
  type ChargeRow,
  type KyrinDb,
  type LedgerEventRow,
  type MerchantRow,
  type VirtualCardRow,
  type WebhookDeliveryRow,
} from "@kyrin/core/db";
import type {
  ApiKeyRecord,
  CardStatus,
  Charge,
  GuardrailErrorCode,
  KyrinAppSnapshot,
  MerchantProfile,
  MoneyFlowEntry,
  TreasurySummary,
  VirtualCard,
  WebhookDelivery,
} from "@/types/kyrin";
import type { AuthenticatedPrivyOwner } from "./auth";
import { GatewayHttpError, type KyrinServerConfig } from "./config";

const SYNC_COOLDOWN_MS = 10_000;

interface SyncState {
  lastSyncAt: number;
  inFlight: Promise<void> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __kyrinSyncStateMap: Map<string, SyncState> | undefined;
}

function getSyncState(key: string): SyncState {
  if (!globalThis.__kyrinSyncStateMap) {
    globalThis.__kyrinSyncStateMap = new Map();
  }
  let state = globalThis.__kyrinSyncStateMap.get(key);
  if (!state) {
    state = { lastSyncAt: 0, inFlight: null };
    globalThis.__kyrinSyncStateMap.set(key, state);
  }
  return state;
}

/**
 * Reconciles direct on-chain transactions into PostgreSQL.
 * - `forceSync = true` (via `?sync=1`): awaits synchronization before reading.
 * - `forceSync = false`: runs non-blocking background sync when 10s cooldown elapses.
 */
export async function maybeSyncChainEvents(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  forceSync?: boolean;
}): Promise<void> {
  const { db, config, publicClient, forceSync = false } = params;
  const key = `${config.chainId}:${config.cardVaultAddress.toLowerCase()}`;
  const state = getSyncState(key);

  const runSync = async () => {
    try {
      await syncChainEvents({
        db,
        publicClient,
        chainId: config.chainId,
        cardVaultAddress: config.cardVaultAddress,
        merchantRegistryAddress: config.merchantRegistryAddress,
        deployBlock: config.deployBlock,
        explorerApiUrl: config.explorerApiUrl,
      });
      state.lastSyncAt = Date.now();
    } catch (err) {
      console.warn("[kyrin-indexer] background sync warning:", err);
    } finally {
      state.inFlight = null;
    }
  };

  if (forceSync) {
    if (state.inFlight) {
      await state.inFlight;
    }
    const p = runSync();
    state.inFlight = p;
    await p;
    return;
  }

  const now = Date.now();
  if (state.inFlight || now - state.lastSyncAt < SYNC_COOLDOWN_MS) {
    return;
  }

  state.lastSyncAt = now;
  state.inFlight = runSync();
}

export function deriveEffectiveCardStatus(
  card: Pick<VirtualCard, "revoked" | "frozen" | "expiresAt">,
  nowMs: number = Date.now(),
): CardStatus {
  if (card.revoked) return "REVOKED";
  if (card.frozen) return "FROZEN";
  if (card.expiresAt !== null && Date.parse(card.expiresAt) <= nowMs) {
    return "EXPIRED";
  }
  return "ACTIVE";
}

export function mapVirtualCardRow(row: VirtualCardRow): VirtualCard {
  const todayUtc = Math.floor(Date.now() / 86_400_000);
  const effectiveSpentToday =
    todayUtc > row.lastSpendDay ? "0" : row.spentTodayBaseUnits;

  return {
    id: row.cardId,
    label: row.label,
    cardType: row.cardType,
    signerAddress: row.signerAddress,
    last4: row.last4,
    maxPerTxBaseUnits: row.maxPerTxBaseUnits,
    dailyLimitBaseUnits: row.dailyLimitBaseUnits,
    totalLimitBaseUnits: row.totalLimitBaseUnits,
    spentTodayBaseUnits: effectiveSpentToday,
    totalSpentBaseUnits: row.totalSpentBaseUnits,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    allowlistEnabled: row.allowlistEnabled,
    merchantAllowlist: row.allowlistHandles ?? [],
    frozen: row.frozen,
    revoked: row.revoked,
    spendNonce: row.spendNonce,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapMerchantRow(row: MerchantRow): MerchantProfile {
  return {
    handle: row.handle,
    handleHash: row.handleHash,
    payoutAddress: row.payoutAddress,
    quoteSigner: row.quoteSignerAddress,
    preferredToken: row.preferredToken,
    active: row.active,
    webhookUrl: row.webhookUrl ?? "",
    webhookSecret: row.webhookSecret ?? "",
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapApiKeyRow(row: ApiKeyRow): ApiKeyRecord {
  return {
    id: row.id,
    label: row.label,
    keyPrefix: row.keyPrefix,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapChargeRow(
  row: ChargeRow,
  meta: {
    merchantHandle: string;
    merchantPayoutAddress: string;
    cardLabel?: string | null;
  },
): Charge {
  const nowMs = Date.now();
  const effectiveStatus =
    row.status === "OPEN" && row.expiresAt.getTime() <= nowMs
      ? "EXPIRED"
      : row.status;

  return {
    chargeId: row.chargeId,
    merchantHandle: meta.merchantHandle,
    merchantPayoutAddress: meta.merchantPayoutAddress,
    description: row.description,
    subtotalBaseUnits: row.subtotalBaseUnits,
    platformFeeBaseUnits: row.feeBaseUnits,
    feeBps: row.feeBps,
    totalBaseUnits: row.totalBaseUnits,
    status: effectiveStatus,
    expiresAt: row.expiresAt.toISOString(),
    settledAt: row.settledAt ? row.settledAt.toISOString() : null,
    txHash: row.txHash ?? null,
    cardId: row.cardId ?? null,
    cardType: row.cardType ?? null,
    cardLabel: meta.cardLabel ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapWebhookRow(row: WebhookDeliveryRow): WebhookDelivery {
  return {
    id: row.id,
    chargeId: row.chargeId,
    event: "charge.settled",
    url: row.url,
    httpStatus: row.httpStatus ?? 0,
    signatureHeader: row.signatureHeader,
    deliveredAt: (row.deliveredAt ?? row.createdAt).toISOString(),
  };
}

export function mapLedgerEventRow(
  row: LedgerEventRow,
  cardLabel?: string | null,
): MoneyFlowEntry {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    timestamp: row.createdAt.toISOString(),
    ...(row.cardId ? { cardId: row.cardId } : {}),
    ...(cardLabel ? { cardLabel } : {}),
    ...(row.cardType ? { cardType: row.cardType } : {}),
    ...(row.merchantHandle ? { merchantHandle: row.merchantHandle } : {}),
    ...(row.chargeId ? { chargeId: row.chargeId } : {}),
    ...(row.subtotalBaseUnits !== null
      ? { subtotalBaseUnits: row.subtotalBaseUnits }
      : {}),
    ...(row.feeBaseUnits !== null
      ? { platformFeeBaseUnits: row.feeBaseUnits }
      : {}),
    totalBaseUnits: row.totalBaseUnits,
    ...(row.txHash ? { txHash: row.txHash } : {}),
    ...(row.errorCode
      ? { errorCode: row.errorCode as GuardrailErrorCode }
      : {}),
    ...(row.reasonHuman ? { reasonHuman: row.reasonHuman } : {}),
  };
}

export async function getTreasurySummary(params: {
  config: KyrinServerConfig;
  publicClient: PublicClient;
  ownerAddress: Address;
}): Promise<TreasurySummary> {
  const owner = getAddress(params.ownerAddress);
  const { config, publicClient } = params;

  const [vaultBalance, walletBalance, feeBps, maxFeeBps] = await Promise.all([
    publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "treasuryBalance",
      args: [owner, config.tusd8Address],
    }),
    publicClient.readContract({
      address: config.tusd8Address,
      abi: tusd8Abi,
      functionName: "balanceOf",
      args: [owner],
    }),
    publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "feeBps",
    }),
    publicClient.readContract({
      address: config.cardVaultAddress,
      abi: cardVaultAbi,
      functionName: "MAX_FEE_BPS",
    }),
  ]);

  return {
    vaultBalanceBaseUnits: vaultBalance.toString(),
    externalWalletBalanceBaseUnits: walletBalance.toString(),
    feeBps: Number(feeBps),
    maxFeeBps: Number(maxFeeBps),
    tokenSymbol: "tUSD8",
    tokenAddress: config.tusd8Address,
    chainId: config.chainId,
  };
}

export async function getSupportedAssetsList(db: KyrinDb) {
  const rows = await db.select().from(supportedAssets);
  return rows.sort((a, b) => {
    if (a.status !== b.status) return a.status === "LIVE" ? -1 : 1;
    return a.chainId - b.chainId;
  });
}

async function resolveCardLabels(
  db: KyrinDb,
  chainId: number,
  cardIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = [
    ...new Set(
      cardIds
        .filter((id): id is string => Boolean(id))
        .map((id) => id.toLowerCase()),
    ),
  ];
  const map = new Map<string, string>();
  if (ids.length === 0) return map;

  const rows = await db
    .select({ cardId: virtualCards.cardId, label: virtualCards.label })
    .from(virtualCards)
    .where(
      and(
        eq(virtualCards.chainId, chainId),
        inArray(virtualCards.cardId, ids),
      ),
    );
  for (const r of rows) {
    map.set(r.cardId.toLowerCase(), r.label);
  }
  return map;
}

export async function getCardsPage(params: {
  db: KyrinDb;
  chainId: number;
  ownerAddress: Address;
  type?: string | null;
  status?: string | null;
  q?: string | null;
  cursor?: string | null;
  limit?: number;
}): Promise<{
  cards: VirtualCard[];
  nextCursor: string | null;
  total: number;
}> {
  const owner = getAddress(params.ownerAddress);
  const limit = Math.max(1, Math.min(100, params.limit ?? 8));

  const rows = await params.db
    .select()
    .from(virtualCards)
    .where(
      and(
        eq(virtualCards.chainId, params.chainId),
        eq(virtualCards.ownerAddress, owner),
      ),
    )
    .orderBy(desc(virtualCards.createdAt), desc(virtualCards.cardId));

  const typeFilter = params.type?.toUpperCase();
  const statusFilter = params.status?.toUpperCase();
  const q = params.q?.trim().toLowerCase() ?? "";
  const nowMs = Date.now();

  const filtered = rows
    .map(mapVirtualCardRow)
    .filter((card) => {
      if (
        typeFilter &&
        typeFilter !== "ALL" &&
        card.cardType !== typeFilter
      ) {
        return false;
      }
      if (statusFilter && statusFilter !== "ALL") {
        if (deriveEffectiveCardStatus(card, nowMs) !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const hay = [
          card.label,
          card.last4,
          card.id,
          card.signerAddress,
          ...card.merchantAllowlist,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  let startIndex = 0;
  if (params.cursor) {
    const idx = filtered.findIndex(
      (c) => `${Date.parse(c.createdAt)}:${c.id}` === params.cursor,
    );
    if (idx >= 0) startIndex = idx + 1;
  }

  const slice = filtered.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < filtered.length;
  const last = slice.at(-1);
  const nextCursor =
    hasMore && last ? `${Date.parse(last.createdAt)}:${last.id}` : null;

  return {
    cards: slice,
    nextCursor,
    total: filtered.length,
  };
}

export async function getCardDetail(params: {
  db: KyrinDb;
  chainId: number;
  cardId: string;
  ownerAddresses?: readonly Address[];
}): Promise<{
  card: VirtualCard;
  transactions: MoneyFlowEntry[];
}> {
  const normalizedCardId = params.cardId.trim().toLowerCase();
  const [row] = await params.db
    .select()
    .from(virtualCards)
    .where(
      and(
        eq(virtualCards.chainId, params.chainId),
        eq(virtualCards.cardId, normalizedCardId),
      ),
    );

  if (!row) {
    throw new GatewayHttpError(404, "Virtual card not found.");
  }

  if (
    params.ownerAddresses &&
    !params.ownerAddresses.some(
      (addr) => addr.toLowerCase() === row.ownerAddress.toLowerCase(),
    )
  ) {
    throw new GatewayHttpError(
      403,
      "Authenticated Privy wallet does not own this virtual card.",
    );
  }

  const card = mapVirtualCardRow(row);

  const eventRows = await params.db
    .select()
    .from(ledgerEvents)
    .where(
      and(
        eq(ledgerEvents.chainId, params.chainId),
        eq(ledgerEvents.cardId, normalizedCardId),
      ),
    )
    .orderBy(desc(ledgerEvents.createdAt))
    .limit(50);

  return {
    card,
    transactions: eventRows.map((ev) => mapLedgerEventRow(ev, card.label)),
  };
}

export async function getTransactionsPage(params: {
  db: KyrinDb;
  chainId: number;
  ownerAddress: Address;
  direction?: string | null;
  cardType?: string | null;
  cardId?: string | null;
  q?: string | null;
  cursor?: string | null;
  limit?: number;
}): Promise<{
  entries: MoneyFlowEntry[];
  nextCursor: string | null;
  total: number;
  summary: {
    settledVolumeBaseUnits: string;
    depositedVolumeBaseUnits: string;
    declinedCount: number;
    humanCount: number;
    agentCount: number;
  };
}> {
  const owner = getAddress(params.ownerAddress);
  const limit = Math.max(1, Math.min(200, params.limit ?? 50));

  const rows = await params.db
    .select()
    .from(ledgerEvents)
    .where(
      and(
        eq(ledgerEvents.chainId, params.chainId),
        eq(ledgerEvents.ownerAddress, owner),
      ),
    )
    .orderBy(desc(ledgerEvents.createdAt), desc(ledgerEvents.id));

  const labelMap = await resolveCardLabels(
    params.db,
    params.chainId,
    rows.map((r) => r.cardId),
  );

  let settledVolume = 0n;
  let depositedVolume = 0n;
  let declinedCount = 0;
  let humanCount = 0;
  let agentCount = 0;

  for (const r of rows) {
    if (r.kind === "CHARGE_SETTLED") {
      settledVolume += BigInt(r.totalBaseUnits);
      if (r.cardType === "AGENT") agentCount += 1;
      else if (r.cardType === "HUMAN") humanCount += 1;
    } else if (r.kind === "TREASURY_DEPOSIT") {
      depositedVolume += BigInt(r.totalBaseUnits);
    } else if (r.kind === "CHARGE_DECLINED") {
      declinedCount += 1;
    }
  }

  const directionFilter = params.direction?.toUpperCase();
  const cardTypeFilter = params.cardType?.toUpperCase();
  const cardIdFilter = params.cardId?.trim().toLowerCase();
  const q = params.q?.trim().toLowerCase() ?? "";

  const mapped = rows.map((r) =>
    mapLedgerEventRow(
      r,
      r.cardId ? (labelMap.get(r.cardId.toLowerCase()) ?? null) : null,
    ),
  );

  const filtered = mapped.filter((entry, idx) => {
    const rawRow = rows[idx];
    if (
      directionFilter &&
      directionFilter !== "ALL" &&
      rawRow.direction !== directionFilter
    ) {
      return false;
    }
    if (
      cardTypeFilter &&
      cardTypeFilter !== "ALL" &&
      entry.cardType !== cardTypeFilter
    ) {
      return false;
    }
    if (cardIdFilter && entry.cardId?.toLowerCase() !== cardIdFilter) {
      return false;
    }
    if (q) {
      const hay = [
        entry.merchantHandle ?? "",
        entry.cardLabel ?? "",
        entry.chargeId ?? "",
        entry.errorCode ?? "",
        entry.reasonHuman ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  let startIndex = 0;
  if (params.cursor) {
    const idx = filtered.findIndex(
      (e) => `${Date.parse(e.timestamp)}:${e.id}` === params.cursor,
    );
    if (idx >= 0) startIndex = idx + 1;
  }

  const slice = filtered.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < filtered.length;
  const last = slice.at(-1);
  const nextCursor =
    hasMore && last ? `${Date.parse(last.timestamp)}:${last.id}` : null;

  return {
    entries: slice,
    nextCursor,
    total: filtered.length,
    summary: {
      settledVolumeBaseUnits: settledVolume.toString(),
      depositedVolumeBaseUnits: depositedVolume.toString(),
      declinedCount,
      humanCount,
      agentCount,
    },
  };
}

export async function getMerchantProfileBundle(params: {
  db: KyrinDb;
  chainId: number;
  ownerAddress: Address;
}): Promise<{
  merchantRow: MerchantRow | null;
  merchant: MerchantProfile | null;
  apiKeys: ApiKeyRecord[];
  charges: Charge[];
  webhooks: WebhookDelivery[];
}> {
  const owner = getAddress(params.ownerAddress);

  const [merchantRow] = await params.db
    .select()
    .from(merchants)
    .where(
      and(
        eq(merchants.chainId, params.chainId),
        eq(merchants.ownerAddress, owner),
        eq(merchants.active, true),
      ),
    )
    .orderBy(desc(merchants.createdAt))
    .limit(1);

  if (!merchantRow) {
    return {
      merchantRow: null,
      merchant: null,
      apiKeys: [],
      charges: [],
      webhooks: [],
    };
  }

  const [keyRows, chargeRows] = await Promise.all([
    params.db
      .select()
      .from(apiKeys)
      .where(
        and(
          eq(apiKeys.chainId, params.chainId),
          eq(apiKeys.merchantHandleHash, merchantRow.handleHash),
        ),
      )
      .orderBy(desc(apiKeys.createdAt)),
    params.db
      .select()
      .from(charges)
      .where(
        and(
          eq(charges.chainId, params.chainId),
          eq(charges.merchantHandleHash, merchantRow.handleHash),
        ),
      )
      .orderBy(desc(charges.createdAt))
      .limit(200),
  ]);

  const cardLabels = await resolveCardLabels(
    params.db,
    params.chainId,
    chargeRows.map((c) => c.cardId),
  );

  const mappedCharges = chargeRows.map((ch) =>
    mapChargeRow(ch, {
      merchantHandle: merchantRow.handle,
      merchantPayoutAddress: merchantRow.payoutAddress,
      cardLabel: ch.cardId
        ? (cardLabels.get(ch.cardId.toLowerCase()) ?? null)
        : null,
    }),
  );

  const chargeIds = chargeRows.map((c) => c.chargeId);
  const webhookRows =
    chargeIds.length > 0
      ? await params.db
          .select()
          .from(webhookDeliveries)
          .where(inArray(webhookDeliveries.chargeId, chargeIds))
          .orderBy(desc(webhookDeliveries.createdAt))
          .limit(100)
      : [];

  return {
    merchantRow,
    merchant: mapMerchantRow(merchantRow),
    apiKeys: keyRows.map(mapApiKeyRow),
    charges: mappedCharges,
    webhooks: webhookRows.map(mapWebhookRow),
  };
}

export async function getSnapshotForOwner(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  auth: AuthenticatedPrivyOwner;
}): Promise<KyrinAppSnapshot> {
  const { db, config, publicClient, auth } = params;
  const owner = auth.primaryOwner;

  const [treasury, cardRows, merchantBundle, txPage] = await Promise.all([
    getTreasurySummary({ config, publicClient, ownerAddress: owner }),
    db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, config.chainId),
          eq(virtualCards.ownerAddress, owner),
        ),
      )
      .orderBy(desc(virtualCards.createdAt), desc(virtualCards.cardId)),
    getMerchantProfileBundle({
      db,
      chainId: config.chainId,
      ownerAddress: owner,
    }),
    getTransactionsPage({
      db,
      chainId: config.chainId,
      ownerAddress: owner,
      limit: 200,
    }),
  ]);

  return {
    session: {
      authenticated: true,
      authMethod: auth.authMethod,
      identifier: auth.identifier,
      ownerAddress: owner,
      gasBalanceTqd: "0",
    },
    treasury,
    cards: cardRows.map(mapVirtualCardRow),
    merchant: merchantBundle.merchant,
    apiKeys: merchantBundle.apiKeys,
    charges: merchantBundle.charges,
    webhooks: merchantBundle.webhooks,
    moneyFlow: txPage.entries,
  };
}

function dayKeyUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatShortDateUtc(d: Date): string {
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function toTusd8Number(baseUnits: string | bigint | undefined): number {
  if (!baseUnits) return 0;
  const val = typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits);
  return Number(val) / 1_000_000;
}

export function parseRangeDaysParam(raw: string | null): 7 | 14 | 30 {
  if (raw === "7d" || raw === "7") return 7;
  if (raw === "30d" || raw === "30") return 30;
  return 14;
}

export async function getOverviewAnalyticsData(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  publicClient: PublicClient;
  ownerAddress: Address;
  rangeDays: 7 | 14 | 30;
  chainIdFilter?: number | null;
  tokenFilter?: string | null;
}) {
  const {
    db,
    config,
    publicClient,
    ownerAddress,
    rangeDays,
    chainIdFilter,
    tokenFilter,
  } = params;
  const owner = getAddress(ownerAddress);
  const nowMs = Date.now();

  const isTokenMismatch =
    Boolean(tokenFilter) &&
    tokenFilter !== "ALL" &&
    tokenFilter!.toUpperCase() !== "TUSD8" &&
    tokenFilter!.toLowerCase() !== config.tusd8Address.toLowerCase();

  const isChainMismatch =
    chainIdFilter !== undefined &&
    chainIdFilter !== null &&
    chainIdFilter !== config.chainId;

  const orderedKeys: string[] = [];
  const labelByKey = new Map<string, string>();
  const humanSpendMap = new Map<string, number>();
  const agentSpendMap = new Map<string, number>();
  const netDeltaMap = new Map<string, number>();
  const merchantRevMap = new Map<string, number>();

  for (let i = rangeDays - 1; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 86_400_000);
    const key = dayKeyUtc(d);
    orderedKeys.push(key);
    labelByKey.set(key, formatShortDateUtc(d));
    humanSpendMap.set(key, 0);
    agentSpendMap.set(key, 0);
    netDeltaMap.set(key, 0);
    merchantRevMap.set(key, 0);
  }

  const labels = orderedKeys.map((k) => labelByKey.get(k)!);

  if (isTokenMismatch || isChainMismatch) {
    return {
      rangeDays,
      chainId: chainIdFilter ?? config.chainId,
      labels,
      humanSeries: orderedKeys.map(() => 0),
      agentSeries: orderedKeys.map(() => 0),
      cumulativeBalanceSeries: orderedKeys.map(() => 0),
      merchantDailyRevenue: orderedKeys.map(() => 0),
      totalSettledVolumeBaseUnits: "0",
      humanSettledVolumeBaseUnits: "0",
      agentSettledVolumeBaseUnits: "0",
      totalSettledCount: 0,
      totalDeclinedCount: 0,
      guardrailPassRate: 100,
      activeCardsCount: 0,
      activeHumanCardsCount: 0,
      activeAgentCardsCount: 0,
      isMainnetPreviewFilter: true,
    };
  }

  const [treasury, cardRows, ledgerRows, merchantBundle] = await Promise.all([
    getTreasurySummary({ config, publicClient, ownerAddress: owner }),
    db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, config.chainId),
          eq(virtualCards.ownerAddress, owner),
        ),
      ),
    db
      .select()
      .from(ledgerEvents)
      .where(
        and(
          eq(ledgerEvents.chainId, config.chainId),
          eq(ledgerEvents.ownerAddress, owner),
        ),
      ),
    getMerchantProfileBundle({
      db,
      chainId: config.chainId,
      ownerAddress: owner,
    }),
  ]);

  let totalSettled = 0n;
  let humanSettled = 0n;
  let agentSettled = 0n;
  let totalSettledCount = 0;
  let totalDeclinedCount = 0;

  for (const row of ledgerRows) {
    const key = dayKeyUtc(row.createdAt);
    const totalBig = BigInt(row.totalBaseUnits || "0");
    const totalNum = toTusd8Number(totalBig);

    if (row.kind === "CHARGE_SETTLED") {
      totalSettled += totalBig;
      totalSettledCount += 1;
      if (row.cardType === "AGENT") agentSettled += totalBig;
      else humanSettled += totalBig;

      if (humanSpendMap.has(key)) {
        if (row.cardType === "AGENT") {
          agentSpendMap.set(key, (agentSpendMap.get(key) ?? 0) + totalNum);
        } else {
          humanSpendMap.set(key, (humanSpendMap.get(key) ?? 0) + totalNum);
        }
        netDeltaMap.set(key, (netDeltaMap.get(key) ?? 0) - totalNum);
      }
    } else if (row.kind === "CHARGE_DECLINED") {
      totalDeclinedCount += 1;
    } else if (row.kind === "TREASURY_DEPOSIT") {
      if (netDeltaMap.has(key)) {
        netDeltaMap.set(key, (netDeltaMap.get(key) ?? 0) + totalNum);
      }
    } else if (row.kind === "TREASURY_WITHDRAW") {
      if (netDeltaMap.has(key)) {
        netDeltaMap.set(key, (netDeltaMap.get(key) ?? 0) - totalNum);
      }
    }
  }

  for (const ch of merchantBundle.charges) {
    if (ch.status !== "SETTLED" || !ch.settledAt) continue;
    const key = dayKeyUtc(new Date(ch.settledAt));
    if (merchantRevMap.has(key)) {
      merchantRevMap.set(
        key,
        (merchantRevMap.get(key) ?? 0) + toTusd8Number(ch.subtotalBaseUnits),
      );
    }
  }

  const currentBalance = toTusd8Number(treasury.vaultBalanceBaseUnits);
  const cumulativeBalanceSeries = new Array<number>(orderedKeys.length).fill(0);
  let running = currentBalance;
  for (let i = orderedKeys.length - 1; i >= 0; i -= 1) {
    cumulativeBalanceSeries[i] = Math.max(0, Number(running.toFixed(2)));
    running -= netDeltaMap.get(orderedKeys[i]) ?? 0;
  }

  let activeCardsCount = 0;
  let activeHumanCardsCount = 0;
  let activeAgentCardsCount = 0;
  for (const row of cardRows) {
    const mapped = mapVirtualCardRow(row);
    if (deriveEffectiveCardStatus(mapped, nowMs) === "ACTIVE") {
      activeCardsCount += 1;
      if (mapped.cardType === "AGENT") activeAgentCardsCount += 1;
      else activeHumanCardsCount += 1;
    }
  }

  const attempts = totalSettledCount + totalDeclinedCount;
  const guardrailPassRate =
    attempts > 0 ? Math.round((totalSettledCount / attempts) * 100) : 100;

  return {
    rangeDays,
    chainId: config.chainId,
    labels,
    humanSeries: orderedKeys.map((k) =>
      Number((humanSpendMap.get(k) ?? 0).toFixed(3)),
    ),
    agentSeries: orderedKeys.map((k) =>
      Number((agentSpendMap.get(k) ?? 0).toFixed(3)),
    ),
    cumulativeBalanceSeries,
    merchantDailyRevenue: orderedKeys.map((k) =>
      Number((merchantRevMap.get(k) ?? 0).toFixed(3)),
    ),
    totalSettledVolumeBaseUnits: totalSettled.toString(),
    humanSettledVolumeBaseUnits: humanSettled.toString(),
    agentSettledVolumeBaseUnits: agentSettled.toString(),
    totalSettledCount,
    totalDeclinedCount,
    guardrailPassRate,
    activeCardsCount,
    activeHumanCardsCount,
    activeAgentCardsCount,
    isMainnetPreviewFilter: false,
  };
}

export async function getMerchantAnalyticsData(params: {
  db: KyrinDb;
  config: KyrinServerConfig;
  ownerAddress: Address;
  rangeDays: 7 | 14 | 30;
  chainIdFilter?: number | null;
  tokenFilter?: string | null;
}) {
  const {
    db,
    config,
    ownerAddress,
    rangeDays,
    chainIdFilter,
    tokenFilter,
  } = params;
  const nowMs = Date.now();
  const cutoffMs = nowMs - rangeDays * 86_400_000;

  const isTokenMismatch =
    Boolean(tokenFilter) &&
    tokenFilter !== "ALL" &&
    tokenFilter!.toUpperCase() !== "TUSD8" &&
    tokenFilter!.toLowerCase() !== config.tusd8Address.toLowerCase();

  const isChainMismatch =
    chainIdFilter !== undefined &&
    chainIdFilter !== null &&
    chainIdFilter !== config.chainId;

  const isMainnetPreviewFilter = isTokenMismatch || isChainMismatch;

  const orderedKeys: string[] = [];
  const labelMap = new Map<string, string>();
  const humanMap = new Map<string, number>();
  const agentMap = new Map<string, number>();

  for (let i = rangeDays - 1; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 86_400_000);
    const key = dayKeyUtc(d);
    orderedKeys.push(key);
    labelMap.set(key, formatShortDateUtc(d));
    humanMap.set(key, 0);
    agentMap.set(key, 0);
  }

  const bundle = await getMerchantProfileBundle({
    db,
    chainId: config.chainId,
    ownerAddress,
  });

  const filteredCharges = isMainnetPreviewFilter
    ? []
    : bundle.charges.filter((ch) => {
        const refTime = Date.parse(ch.settledAt ?? ch.createdAt);
        return Number.isNaN(refTime) ? true : refTime >= cutoffMs;
      });

  let netIncome = 0n;
  let grossVolume = 0n;
  let humanIncome = 0n;
  let agentIncome = 0n;
  let feesByPayers = 0n;
  let settledCount = 0;
  let openCount = 0;
  let expiredCount = 0;

  for (const ch of filteredCharges) {
    if (ch.status === "SETTLED") {
      settledCount += 1;
      const sub = BigInt(ch.subtotalBaseUnits);
      const fee = BigInt(ch.platformFeeBaseUnits);
      const tot = BigInt(ch.totalBaseUnits);
      netIncome += sub;
      grossVolume += tot;
      feesByPayers += fee;
      if (ch.cardType === "AGENT") agentIncome += sub;
      else humanIncome += sub;

      const key = dayKeyUtc(new Date(ch.settledAt ?? ch.createdAt));
      if (humanMap.has(key)) {
        const num = toTusd8Number(sub);
        if (ch.cardType === "AGENT") {
          agentMap.set(key, (agentMap.get(key) ?? 0) + num);
        } else {
          humanMap.set(key, (humanMap.get(key) ?? 0) + num);
        }
      }
    } else if (ch.status === "OPEN") {
      openCount += 1;
    } else {
      expiredCount += 1;
    }
  }

  const totalCount = settledCount + openCount + expiredCount;
  const completionRate =
    totalCount > 0 ? Math.round((settledCount / totalCount) * 100) : 0;
  const avgOrder = settledCount > 0 ? netIncome / BigInt(settledCount) : 0n;

  const labels = orderedKeys.map((k) => labelMap.get(k)!);
  const dailyHumanIncome = orderedKeys.map((k) =>
    Number((humanMap.get(k) ?? 0).toFixed(3)),
  );
  const dailyAgentIncome = orderedKeys.map((k) =>
    Number((agentMap.get(k) ?? 0).toFixed(3)),
  );
  const dailyNetIncome = orderedKeys.map((_, idx) =>
    Number((dailyHumanIncome[idx] + dailyAgentIncome[idx]).toFixed(3)),
  );

  return {
    rangeDays,
    chainId: chainIdFilter ?? config.chainId,
    merchant: bundle.merchant,
    labels,
    dailyNetIncome,
    dailyHumanIncome,
    dailyAgentIncome,
    netIncomeBaseUnits: netIncome.toString(),
    grossVolumeBaseUnits: grossVolume.toString(),
    humanIncomeBaseUnits: humanIncome.toString(),
    agentIncomeBaseUnits: agentIncome.toString(),
    platformFeesPaidByPayersBaseUnits: feesByPayers.toString(),
    settledCount,
    openCount,
    expiredCount,
    completionRate,
    averageOrderBaseUnits: avgOrder.toString(),
    filteredCharges,
    isMainnetPreviewFilter,
  };
}
