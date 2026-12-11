CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chain_id" integer NOT NULL,
	"merchant_handle_hash" text NOT NULL,
	"label" text NOT NULL,
	"key_prefix" text NOT NULL,
	"key_hash" text NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "charges" (
	"charge_id" text PRIMARY KEY NOT NULL,
	"chain_id" integer NOT NULL,
	"merchant_handle_hash" text NOT NULL,
	"token_address" text NOT NULL,
	"token_symbol" text NOT NULL,
	"subtotal_base_units" text NOT NULL,
	"fee_base_units" text NOT NULL,
	"total_base_units" text NOT NULL,
	"fee_bps" integer NOT NULL,
	"description" text NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"quote_json" jsonb NOT NULL,
	"merchant_signature" text NOT NULL,
	"metadata_json" jsonb,
	"payer_owner_address" text,
	"card_id" text,
	"card_type" text,
	"tx_hash" text,
	"expires_at" timestamp with time zone NOT NULL,
	"settled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "indexer_cursors" (
	"chain_id" integer NOT NULL,
	"contract_address" text NOT NULL,
	"last_synced_block" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "indexer_cursors_chain_id_contract_address_pk" PRIMARY KEY("chain_id","contract_address")
);
--> statement-breakpoint
CREATE TABLE "ledger_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chain_id" integer NOT NULL,
	"owner_address" text NOT NULL,
	"token_address" text NOT NULL,
	"direction" text NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"card_id" text,
	"card_type" text,
	"merchant_handle" text,
	"charge_id" text,
	"subtotal_base_units" text,
	"fee_base_units" text,
	"total_base_units" text NOT NULL,
	"tx_hash" text,
	"block_number" bigint,
	"error_code" text,
	"reason_human" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "merchants" (
	"chain_id" integer NOT NULL,
	"handle_hash" text NOT NULL,
	"handle" text NOT NULL,
	"owner_address" text NOT NULL,
	"payout_address" text NOT NULL,
	"quote_signer_address" text NOT NULL,
	"managed_quote_key_enc" text,
	"preferred_token" text NOT NULL,
	"webhook_url" text,
	"webhook_secret" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchants_chain_id_handle_hash_pk" PRIMARY KEY("chain_id","handle_hash")
);
--> statement-breakpoint
CREATE TABLE "supported_assets" (
	"chain_id" integer NOT NULL,
	"token_address" text NOT NULL,
	"symbol" text NOT NULL,
	"name" text NOT NULL,
	"network_name" text NOT NULL,
	"decimals" integer NOT NULL,
	"supports_eip3009" boolean DEFAULT false NOT NULL,
	"supports_eip2612" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'COMING_SOON' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supported_assets_chain_id_token_address_pk" PRIMARY KEY("chain_id","token_address")
);
--> statement-breakpoint
CREATE TABLE "virtual_cards" (
	"chain_id" integer NOT NULL,
	"card_id" text NOT NULL,
	"owner_address" text NOT NULL,
	"signer_address" text NOT NULL,
	"token_address" text NOT NULL,
	"card_type" text NOT NULL,
	"label" text DEFAULT 'Virtual Card' NOT NULL,
	"last4" text NOT NULL,
	"max_per_tx_base_units" text DEFAULT '0' NOT NULL,
	"daily_limit_base_units" text DEFAULT '0' NOT NULL,
	"total_limit_base_units" text DEFAULT '0' NOT NULL,
	"spent_today_base_units" text DEFAULT '0' NOT NULL,
	"last_spend_day" bigint DEFAULT 0 NOT NULL,
	"total_spent_base_units" text DEFAULT '0' NOT NULL,
	"spend_nonce" bigint DEFAULT 0 NOT NULL,
	"allowlist_enabled" boolean DEFAULT false NOT NULL,
	"allowlist_handles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allowlist_hashes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"frozen" boolean DEFAULT false NOT NULL,
	"revoked" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "virtual_cards_chain_id_card_id_pk" PRIMARY KEY("chain_id","card_id")
);
--> statement-breakpoint
CREATE TABLE "webhook_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"charge_id" text NOT NULL,
	"event" text NOT NULL,
	"url" text NOT NULL,
	"http_status" integer,
	"signature_header" text NOT NULL,
	"attempt_count" integer DEFAULT 1 NOT NULL,
	"response_snippet" text,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_merchant_fk" FOREIGN KEY ("chain_id","merchant_handle_hash") REFERENCES "public"."merchants"("chain_id","handle_hash") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "charges" ADD CONSTRAINT "charges_merchant_fk" FOREIGN KEY ("chain_id","merchant_handle_hash") REFERENCES "public"."merchants"("chain_id","handle_hash") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_charge_id_charges_charge_id_fk" FOREIGN KEY ("charge_id") REFERENCES "public"."charges"("charge_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "api_keys_key_hash_uidx" ON "api_keys" USING btree ("key_hash");--> statement-breakpoint
CREATE INDEX "api_keys_merchant_idx" ON "api_keys" USING btree ("chain_id","merchant_handle_hash");--> statement-breakpoint
CREATE INDEX "charges_merchant_idx" ON "charges" USING btree ("chain_id","merchant_handle_hash","created_at");--> statement-breakpoint
CREATE INDEX "charges_status_idx" ON "charges" USING btree ("chain_id","status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_events_chain_tx_kind_uidx" ON "ledger_events" USING btree ("chain_id","tx_hash","kind") WHERE tx_hash IS NOT NULL;--> statement-breakpoint
CREATE INDEX "ledger_events_owner_created_idx" ON "ledger_events" USING btree ("chain_id","owner_address","created_at");--> statement-breakpoint
CREATE INDEX "ledger_events_card_created_idx" ON "ledger_events" USING btree ("chain_id","card_id","created_at");--> statement-breakpoint
CREATE INDEX "ledger_events_charge_idx" ON "ledger_events" USING btree ("charge_id");--> statement-breakpoint
CREATE UNIQUE INDEX "merchants_chain_handle_uidx" ON "merchants" USING btree ("chain_id","handle");--> statement-breakpoint
CREATE INDEX "merchants_chain_owner_idx" ON "merchants" USING btree ("chain_id","owner_address");--> statement-breakpoint
CREATE INDEX "virtual_cards_owner_idx" ON "virtual_cards" USING btree ("chain_id","owner_address","created_at");--> statement-breakpoint
CREATE INDEX "virtual_cards_signer_idx" ON "virtual_cards" USING btree ("chain_id","signer_address");--> statement-breakpoint
CREATE INDEX "webhook_deliveries_charge_idx" ON "webhook_deliveries" USING btree ("charge_id","created_at");