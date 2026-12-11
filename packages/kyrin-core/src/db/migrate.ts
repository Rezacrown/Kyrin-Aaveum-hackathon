import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq, ne } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getAddress, type Address } from "viem";
import {
  AEVUM_CHAIN_ID,
  DEFAULT_ASSET_CATALOG,
  LOCAL_HARDHAT_CHAIN_ID,
} from "../chains";
import type { KyrinDb } from "./client";
import { supportedAssets } from "./schema";

export function resolveMigrationsFolder(explicitDir?: string): string {
  const candidates: string[] = [];
  if (explicitDir) candidates.push(explicitDir);
  if (process.env.KYRIN_MIGRATIONS_DIR) {
    candidates.push(process.env.KYRIN_MIGRATIONS_DIR);
  }

  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(path.resolve(here, "../../drizzle"));
  } catch {
    // ignore if bundled without file URL
  }

  candidates.push(
    path.resolve(process.cwd(), "packages/kyrin-core/drizzle"),
    path.resolve(process.cwd(), "../packages/kyrin-core/drizzle"),
    path.resolve(process.cwd(), "drizzle"),
    "/app/packages/kyrin-core/drizzle",
  );

  for (const dir of candidates) {
    if (existsSync(path.join(dir, "meta/_journal.json"))) {
      return dir;
    }
  }

  throw new Error(
    `Could not locate Drizzle migrations folder (checked: ${candidates.join(", ")}).`,
  );
}

export async function seedSupportedAssets(
  db: KyrinDb,
  chainId?: number,
  activeTokenAddress?: Address | string,
): Promise<void> {
  for (const asset of DEFAULT_ASSET_CATALOG) {
    const tokenAddress = getAddress(asset.tokenAddress);
    await db
      .insert(supportedAssets)
      .values({
        chainId: asset.chainId,
        tokenAddress,
        symbol: asset.symbol,
        name: asset.name,
        networkName: asset.networkName,
        decimals: asset.decimals,
        supportsEip3009: asset.supportsEip3009,
        supportsEip2612: asset.supportsEip2612,
        status: asset.status,
      })
      .onConflictDoUpdate({
        target: [supportedAssets.chainId, supportedAssets.tokenAddress],
        set: {
          symbol: asset.symbol,
          name: asset.name,
          networkName: asset.networkName,
          decimals: asset.decimals,
          supportsEip3009: asset.supportsEip3009,
          supportsEip2612: asset.supportsEip2612,
          status: asset.status,
        },
      });
  }

  if (chainId !== undefined && activeTokenAddress) {
    const normalizedToken = getAddress(activeTokenAddress as Address);
    const isLocal = chainId === LOCAL_HARDHAT_CHAIN_ID;
    const isAevum = chainId === AEVUM_CHAIN_ID;

    if (isLocal) {
      await db
        .delete(supportedAssets)
        .where(
          and(
            eq(supportedAssets.chainId, LOCAL_HARDHAT_CHAIN_ID),
            ne(supportedAssets.tokenAddress, normalizedToken),
          ),
        );
    }

    await db
      .insert(supportedAssets)
      .values({
        chainId,
        tokenAddress: normalizedToken,
        symbol: "tUSD8",
        name: isLocal
          ? "MockUSD8"
          : isAevum
            ? "QDay Testnet USD8"
            : "Settlement USD8",
        networkName: isLocal
          ? "Local Hardhat"
          : isAevum
            ? "QDay Aevum Testnet"
            : `Chain ${chainId}`,
        decimals: 6,
        supportsEip3009: true,
        supportsEip2612: true,
        status: "LIVE",
      })
      .onConflictDoUpdate({
        target: [supportedAssets.chainId, supportedAssets.tokenAddress],
        set: {
          status: "LIVE",
          supportsEip3009: true,
          supportsEip2612: true,
        },
      });
  }
}

const MIGRATION_ADVISORY_LOCK_ID = 4400501;

export async function runMigrationsAndSeedAssets(
  db: KyrinDb,
  chainId?: number,
  activeTokenAddress?: Address | string,
  migrationsDir?: string,
): Promise<void> {
  const migrationsFolder = resolveMigrationsFolder(migrationsDir);
  const lockClient = await db.$client.connect();
  try {
    await lockClient.query("SELECT pg_advisory_lock($1)", [
      MIGRATION_ADVISORY_LOCK_ID,
    ]);
    await migrate(db, { migrationsFolder });
    await seedSupportedAssets(db, chainId, activeTokenAddress);
  } finally {
    await lockClient
      .query("SELECT pg_advisory_unlock($1)", [MIGRATION_ADVISORY_LOCK_ID])
      .catch(() => undefined);
    lockClient.release();
  }
}
