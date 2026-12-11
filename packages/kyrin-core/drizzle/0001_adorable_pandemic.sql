CREATE TABLE "relay_txs" (
	"chain_id" integer NOT NULL,
	"tx_hash" text NOT NULL,
	"owner_address" text NOT NULL,
	"action" text NOT NULL,
	"target_id" text,
	"metadata_json" jsonb,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "relay_txs_chain_id_tx_hash_pk" PRIMARY KEY("chain_id","tx_hash")
);
--> statement-breakpoint
CREATE INDEX "relay_txs_status_idx" ON "relay_txs" USING btree ("chain_id","status","created_at");--> statement-breakpoint
CREATE INDEX "relay_txs_owner_idx" ON "relay_txs" USING btree ("chain_id","owner_address","status");