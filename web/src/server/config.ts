import "server-only";

import { NextResponse } from "next/server";
import {
  createPublicClient,
  getAddress,
  http,
  isAddress,
  isHex,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { z } from "zod";
import {
  AEVUM_CHAIN_ID,
  LOCAL_HARDHAT_CHAIN_ID,
  getChainById,
  getChainMeta,
} from "@kyrin/core";
import {
  getDb,
  runMigrationsAndSeedAssets,
  type KyrinDb,
} from "@kyrin/core/db";

export const SERVER_UNCONFIGURED_MESSAGE =
  "Kyrin Gateway env not configured yet — populate .env";

export class GatewayHttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly extra?: Record<string, unknown>;

  constructor(
    status: number,
    message: string,
    opts?: { code?: string; extra?: Record<string, unknown> },
  ) {
    super(message);
    this.name = "GatewayHttpError";
    this.status = status;
    this.code = opts?.code;
    this.extra = opts?.extra;
  }
}

export function errorToResponse(err: unknown): NextResponse {
  if (err instanceof GatewayHttpError) {
    return NextResponse.json(
      {
        error: err.message,
        ...(err.code ? { code: err.code } : {}),
        ...(err.extra ?? {}),
      },
      { status: err.status },
    );
  }

  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    const detail = first
      ? `${first.path.join(".") || "input"}: ${first.message}`
      : "Invalid request payload.";
    return NextResponse.json(
      { error: detail, code: "ValidationError", issues: err.issues },
      { status: 400 },
    );
  }

  if (err && typeof err === "object" && "code" in err) {
    const code = (err as { code?: unknown }).code;
    if (code === "InvalidHandle") {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Invalid merchant @handle.",
          code: "InvalidHandle",
        },
        { status: 400 },
      );
    }
  }

  const message =
    err instanceof Error ? err.message : "Unexpected gateway server error.";
  console.error("[kyrin-gateway] unhandled route error:", err);
  return NextResponse.json({ error: message }, { status: 500 });
}

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((v) => {
    const trimmed = v?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  });

const optionalAddress = optionalNonEmpty.refine(
  (v) => v === undefined || isAddress(v),
  "Invalid EVM address in server environment.",
);

const rawServerEnvSchema = z.object({
  CHAIN_ID: optionalNonEmpty,
  NEXT_PUBLIC_CHAIN_ID: optionalNonEmpty,
  RPC_URL: optionalNonEmpty,
  NEXT_PUBLIC_RPC_URL: optionalNonEmpty,
  EXPLORER_URL: optionalNonEmpty,
  EXPLORER_API_URL: optionalNonEmpty,
  DEPLOY_BLOCK: optionalNonEmpty,
  TUSD8_ADDRESS: optionalAddress,
  NEXT_PUBLIC_TUSD8_ADDRESS: optionalAddress,
  CARD_VAULT_ADDRESS: optionalAddress,
  NEXT_PUBLIC_CARD_VAULT_ADDRESS: optionalAddress,
  MERCHANT_REGISTRY_ADDRESS: optionalAddress,
  NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS: optionalAddress,
  ECDSA_VERIFIER_ADDRESS: optionalAddress,
  RELAYER_PRIVATE_KEY: optionalNonEmpty,
  RELAYER_DAILY_TX_LIMIT: optionalNonEmpty,
  KYRIN_MASTER_KEY: optionalNonEmpty,
  NEXT_PUBLIC_PRIVY_APP_ID: optionalNonEmpty,
  PRIVY_APP_SECRET: optionalNonEmpty,
  DATABASE_URL: optionalNonEmpty,
  KYRIN_LOCAL_TEST_AUTH: optionalNonEmpty,
  NEXT_PUBLIC_APP_URL: optionalNonEmpty,
});

export interface KyrinServerConfig {
  chainId: number;
  rpcUrl: string;
  explorerUrl: string | null;
  explorerApiUrl: string | null;
  deployBlock: bigint;
  tusd8Address: Address;
  cardVaultAddress: Address;
  merchantRegistryAddress: Address;
  ecdsaVerifierAddress: Address | null;
  relayerPrivateKey: Hex | null;
  relayerDailyTxLimit: number;
  masterKey: string | null;
  privyAppId: string | null;
  privyAppSecret: string | null;
  databaseUrl: string;
  localTestAuthEnabled: boolean;
  appUrl: string;
}

function normalizePrivateKey(raw?: string): Hex | null {
  if (!raw) return null;
  const candidate = (raw.startsWith("0x") ? raw : `0x${raw}`) as Hex;
  if (!isHex(candidate) || candidate.length !== 66) {
    throw new GatewayHttpError(
      503,
      "Invalid RELAYER_PRIVATE_KEY format — expected 32-byte hex string.",
    );
  }
  return candidate;
}

export function readServerConfig(): KyrinServerConfig {
  const parsed = rawServerEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new GatewayHttpError(503, SERVER_UNCONFIGURED_MESSAGE);
  }
  const env = parsed.data;

  const rawChainId = env.CHAIN_ID ?? env.NEXT_PUBLIC_CHAIN_ID ?? String(AEVUM_CHAIN_ID);
  const chainId = Number(rawChainId);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    throw new GatewayHttpError(503, SERVER_UNCONFIGURED_MESSAGE);
  }

  const databaseUrl = env.DATABASE_URL;
  const tusd8Raw = env.TUSD8_ADDRESS ?? env.NEXT_PUBLIC_TUSD8_ADDRESS;
  const cardVaultRaw = env.CARD_VAULT_ADDRESS ?? env.NEXT_PUBLIC_CARD_VAULT_ADDRESS;
  const merchantRegistryRaw =
    env.MERCHANT_REGISTRY_ADDRESS ?? env.NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS;

  if (!databaseUrl || !tusd8Raw || !cardVaultRaw || !merchantRegistryRaw) {
    throw new GatewayHttpError(503, SERVER_UNCONFIGURED_MESSAGE);
  }

  const chainMeta = getChainMeta(chainId);
  const rpcUrl =
    env.RPC_URL ??
    env.NEXT_PUBLIC_RPC_URL ??
    chainMeta?.chain.rpcUrls.default.http[0] ??
    "https://rpc-test.qday.info";

  const explorerUrl = env.EXPLORER_URL ?? chainMeta?.explorerUrl ?? null;
  const explorerApiUrl = env.EXPLORER_API_URL ?? chainMeta?.explorerApiUrl ?? null;

  const deployBlockRaw = env.DEPLOY_BLOCK ?? "0";
  const deployBlock = /^\d+$/.test(deployBlockRaw) ? BigInt(deployBlockRaw) : 0n;

  const dailyLimitRaw = Number(env.RELAYER_DAILY_TX_LIMIT ?? "500");
  const relayerDailyTxLimit =
    Number.isInteger(dailyLimitRaw) && dailyLimitRaw > 0 ? dailyLimitRaw : 500;

  const localTestAuthEnabled =
    env.KYRIN_LOCAL_TEST_AUTH === "1" &&
    chainId === LOCAL_HARDHAT_CHAIN_ID &&
    process.env.NODE_ENV !== "production";

  return {
    chainId,
    rpcUrl,
    explorerUrl,
    explorerApiUrl,
    deployBlock,
    tusd8Address: getAddress(tusd8Raw as Address),
    cardVaultAddress: getAddress(cardVaultRaw as Address),
    merchantRegistryAddress: getAddress(merchantRegistryRaw as Address),
    ecdsaVerifierAddress: env.ECDSA_VERIFIER_ADDRESS
      ? getAddress(env.ECDSA_VERIFIER_ADDRESS as Address)
      : null,
    relayerPrivateKey: normalizePrivateKey(env.RELAYER_PRIVATE_KEY),
    relayerDailyTxLimit,
    masterKey: env.KYRIN_MASTER_KEY ?? null,
    privyAppId: env.NEXT_PUBLIC_PRIVY_APP_ID ?? null,
    privyAppSecret: env.PRIVY_APP_SECRET ?? null,
    databaseUrl,
    localTestAuthEnabled,
    appUrl: (env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  };
}

export function requireMasterKey(config: KyrinServerConfig): string {
  if (!config.masterKey) {
    throw new GatewayHttpError(
      503,
      "KYRIN_MASTER_KEY is not configured — populate .env",
    );
  }
  return config.masterKey;
}

declare global {
  // eslint-disable-next-line no-var
  var __kyrinPublicClientCache:
    | Map<string, PublicClient>
    | undefined;
  // eslint-disable-next-line no-var
  var __kyrinInitState:
    | { key: string; promise: Promise<void> }
    | undefined;
}

export function getPublicClient(config: KyrinServerConfig): PublicClient {
  const cacheKey = `${config.chainId}:${config.rpcUrl}`;
  if (!globalThis.__kyrinPublicClientCache) {
    globalThis.__kyrinPublicClientCache = new Map();
  }
  const existing = globalThis.__kyrinPublicClientCache.get(cacheKey);
  if (existing) return existing;

  const baseChain = getChainById(config.chainId);
  const chain = {
    ...baseChain,
    id: config.chainId,
    rpcUrls: {
      default: { http: [config.rpcUrl] },
    },
  };

  const client = createPublicClient({
    chain,
    transport: http(config.rpcUrl, {
      timeout: 25_000,
      retryCount: 4,
      retryDelay: 500,
    }),
    cacheTime: 0,
  });

  globalThis.__kyrinPublicClientCache.set(cacheKey, client);
  return client;
}

export interface ServerReadyContext {
  config: KyrinServerConfig;
  db: KyrinDb;
  publicClient: PublicClient;
}

/**
 * Validates server env lazily per request, initializes Drizzle DB + PublicClient,
 * and runs migrations + supported_assets seeding exactly once per process (per config tuple).
 */
export async function ensureServerReady(): Promise<ServerReadyContext> {
  const config = readServerConfig();
  const db = getDb(config.databaseUrl);
  const publicClient = getPublicClient(config);

  const initKey = `${config.databaseUrl}|${config.chainId}|${config.tusd8Address}`;
  if (!globalThis.__kyrinInitState || globalThis.__kyrinInitState.key !== initKey) {
    const promise = runMigrationsAndSeedAssets(
      db,
      config.chainId,
      config.tusd8Address,
    ).catch((err) => {
      if (globalThis.__kyrinInitState?.key === initKey) {
        globalThis.__kyrinInitState = undefined;
      }
      throw err;
    });
    globalThis.__kyrinInitState = { key: initKey, promise };
  }

  await globalThis.__kyrinInitState.promise;

  return { config, db, publicClient };
}
