import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { ChargeQuoteJson } from "../schemas";

export type AssetStatusDb = "LIVE" | "COMING_SOON";
export type CardTypeDb = "HUMAN" | "AGENT";
export type ChargeStatusDb = "OPEN" | "SETTLED" | "EXPIRED";
export type LedgerDirectionDb = "IN" | "OUT" | "BLOCKED";
export type LedgerKindDb =
  | "TREASURY_DEPOSIT"
  | "TREASURY_WITHDRAW"
  | "CHARGE_SETTLED"
  | "CHARGE_DECLINED";
export type LedgerStatusDb = "SETTLED" | "DECLINED";
export type RelayTxActionDb =
  | "DEPOSIT"
  | "WITHDRAW_TREASURY"
  | "ISSUE_CARD"
  | "SET_FROZEN"
  | "REVOKE_CARD"
  | "SET_ALLOWLIST"
  | "REGISTER_MERCHANT"
  | "UPDATE_MERCHANT"
  | "SETTLE_CHARGE";
export type RelayTxStatusDb = "PENDING" | "CONFIRMED" | "REVERTED";

export const supportedAssets = pgTable(
  "supported_assets",
  {
    chainId: integer("chain_id").notNull(),
    tokenAddress: text("token_address").notNull(),
    symbol: text("symbol").notNull(),
    name: text("name").notNull(),
    networkName: text("network_name").notNull(),
    decimals: integer("decimals").notNull(),
    supportsEip3009: boolean("supports_eip3009").notNull().default(false),
    supportsEip2612: boolean("supports_eip2612").notNull().default(false),
    status: text("status").$type<AssetStatusDb>().notNull().default("COMING_SOON"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.chainId, t.tokenAddress] })],
);

export const merchants = pgTable(
  "merchants",
  {
    chainId: integer("chain_id").notNull(),
    handleHash: text("handle_hash").notNull(),
    handle: text("handle").notNull(),
    ownerAddress: text("owner_address").notNull(),
    payoutAddress: text("payout_address").notNull(),
    quoteSignerAddress: text("quote_signer_address").notNull(),
    managedQuoteKeyEnc: text("managed_quote_key_enc"),
    preferredToken: text("preferred_token").notNull(),
    webhookUrl: text("webhook_url"),
    webhookSecret: text("webhook_secret"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.chainId, t.handleHash] }),
    uniqueIndex("merchants_chain_handle_uidx").on(t.chainId, t.handle),
    index("merchants_chain_owner_idx").on(t.chainId, t.ownerAddress),
  ],
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chainId: integer("chain_id").notNull(),
    merchantHandleHash: text("merchant_handle_hash").notNull(),
    label: text("label").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.chainId, t.merchantHandleHash],
      foreignColumns: [merchants.chainId, merchants.handleHash],
      name: "api_keys_merchant_fk",
    }).onDelete("cascade"),
    uniqueIndex("api_keys_key_hash_uidx").on(t.keyHash),
    index("api_keys_merchant_idx").on(t.chainId, t.merchantHandleHash),
  ],
);

export const virtualCards = pgTable(
  "virtual_cards",
  {
    chainId: integer("chain_id").notNull(),
    cardId: text("card_id").notNull(),
    ownerAddress: text("owner_address").notNull(),
    signerAddress: text("signer_address").notNull(),
    tokenAddress: text("token_address").notNull(),
    cardType: text("card_type").$type<CardTypeDb>().notNull(),
    label: text("label").notNull().default("Virtual Card"),
    last4: text("last4").notNull(),
    maxPerTxBaseUnits: text("max_per_tx_base_units").notNull().default("0"),
    dailyLimitBaseUnits: text("daily_limit_base_units").notNull().default("0"),
    totalLimitBaseUnits: text("total_limit_base_units").notNull().default("0"),
    spentTodayBaseUnits: text("spent_today_base_units").notNull().default("0"),
    lastSpendDay: bigint("last_spend_day", { mode: "number" }).notNull().default(0),
    totalSpentBaseUnits: text("total_spent_base_units").notNull().default("0"),
    spendNonce: bigint("spend_nonce", { mode: "number" }).notNull().default(0),
    allowlistEnabled: boolean("allowlist_enabled").notNull().default(false),
    allowlistHandles: jsonb("allowlist_handles").$type<string[]>().notNull().default([]),
    allowlistHashes: jsonb("allowlist_hashes").$type<string[]>().notNull().default([]),
    frozen: boolean("frozen").notNull().default(false),
    revoked: boolean("revoked").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.chainId, t.cardId] }),
    index("virtual_cards_owner_idx").on(t.chainId, t.ownerAddress, t.createdAt),
    index("virtual_cards_signer_idx").on(t.chainId, t.signerAddress),
  ],
);

export const charges = pgTable(
  "charges",
  {
    chargeId: text("charge_id").primaryKey(),
    chainId: integer("chain_id").notNull(),
    merchantHandleHash: text("merchant_handle_hash").notNull(),
    tokenAddress: text("token_address").notNull(),
    tokenSymbol: text("token_symbol").notNull(),
    subtotalBaseUnits: text("subtotal_base_units").notNull(),
    feeBaseUnits: text("fee_base_units").notNull(),
    totalBaseUnits: text("total_base_units").notNull(),
    feeBps: integer("fee_bps").notNull(),
    description: text("description").notNull(),
    status: text("status").$type<ChargeStatusDb>().notNull().default("OPEN"),
    quoteJson: jsonb("quote_json").$type<ChargeQuoteJson>().notNull(),
    merchantSignature: text("merchant_signature").notNull(),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    payerOwnerAddress: text("payer_owner_address"),
    cardId: text("card_id"),
    cardType: text("card_type").$type<CardTypeDb>(),
    txHash: text("tx_hash"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.chainId, t.merchantHandleHash],
      foreignColumns: [merchants.chainId, merchants.handleHash],
      name: "charges_merchant_fk",
    }).onDelete("restrict"),
    index("charges_merchant_idx").on(t.chainId, t.merchantHandleHash, t.createdAt),
    index("charges_status_idx").on(t.chainId, t.status, t.createdAt),
  ],
);

export const ledgerEvents = pgTable(
  "ledger_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chainId: integer("chain_id").notNull(),
    ownerAddress: text("owner_address").notNull(),
    tokenAddress: text("token_address").notNull(),
    direction: text("direction").$type<LedgerDirectionDb>().notNull(),
    kind: text("kind").$type<LedgerKindDb>().notNull(),
    status: text("status").$type<LedgerStatusDb>().notNull(),
    cardId: text("card_id"),
    cardType: text("card_type").$type<CardTypeDb>(),
    merchantHandle: text("merchant_handle"),
    chargeId: text("charge_id"),
    subtotalBaseUnits: text("subtotal_base_units"),
    feeBaseUnits: text("fee_base_units"),
    totalBaseUnits: text("total_base_units").notNull(),
    txHash: text("tx_hash"),
    blockNumber: bigint("block_number", { mode: "number" }),
    errorCode: text("error_code"),
    reasonHuman: text("reason_human"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("ledger_events_chain_tx_kind_uidx")
      .on(t.chainId, t.txHash, t.kind)
      .where(sql`tx_hash IS NOT NULL`),
    index("ledger_events_owner_created_idx").on(
      t.chainId,
      t.ownerAddress,
      t.createdAt,
    ),
    index("ledger_events_card_created_idx").on(
      t.chainId,
      t.cardId,
      t.createdAt,
    ),
    index("ledger_events_charge_idx").on(t.chargeId),
  ],
);

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chargeId: text("charge_id")
      .notNull()
      .references(() => charges.chargeId, { onDelete: "cascade" }),
    event: text("event").notNull(),
    url: text("url").notNull(),
    httpStatus: integer("http_status"),
    signatureHeader: text("signature_header").notNull(),
    attemptCount: integer("attempt_count").notNull().default(1),
    responseSnippet: text("response_snippet"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("webhook_deliveries_charge_idx").on(t.chargeId, t.createdAt)],
);

export const indexerCursors = pgTable(
  "indexer_cursors",
  {
    chainId: integer("chain_id").notNull(),
    contractAddress: text("contract_address").notNull(),
    lastSyncedBlock: bigint("last_synced_block", { mode: "number" })
      .notNull()
      .default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.chainId, t.contractAddress] })],
);

export const relayTxs = pgTable(
  "relay_txs",
  {
    chainId: integer("chain_id").notNull(),
    txHash: text("tx_hash").notNull(),
    ownerAddress: text("owner_address").notNull(),
    action: text("action").$type<RelayTxActionDb>().notNull(),
    targetId: text("target_id"),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    status: text("status").$type<RelayTxStatusDb>().notNull().default("PENDING"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.chainId, t.txHash] }),
    index("relay_txs_status_idx").on(t.chainId, t.status, t.createdAt),
    index("relay_txs_owner_idx").on(t.chainId, t.ownerAddress, t.status),
  ],
);

export const kyrinSchema = {
  supportedAssets,
  merchants,
  apiKeys,
  virtualCards,
  charges,
  ledgerEvents,
  webhookDeliveries,
  indexerCursors,
  relayTxs,
};

export type SupportedAssetRow = typeof supportedAssets.$inferSelect;
export type MerchantRow = typeof merchants.$inferSelect;
export type ApiKeyRow = typeof apiKeys.$inferSelect;
export type VirtualCardRow = typeof virtualCards.$inferSelect;
export type ChargeRow = typeof charges.$inferSelect;
export type LedgerEventRow = typeof ledgerEvents.$inferSelect;
export type WebhookDeliveryRow = typeof webhookDeliveries.$inferSelect;
export type IndexerCursorRow = typeof indexerCursors.$inferSelect;
export type RelayTxRow = typeof relayTxs.$inferSelect;
