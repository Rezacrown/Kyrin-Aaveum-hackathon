import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import { kyrinSchema } from "./schema";

export type KyrinDbSchema = typeof kyrinSchema;
export type KyrinDb = NodePgDatabase<KyrinDbSchema> & {
  $client: Pool;
  $pool: Pool;
};

declare global {
  // eslint-disable-next-line no-var
  var __kyrinDbCache:
    | { url: string; pool: Pool; db: KyrinDb }
    | undefined;
}

export function createDb(
  databaseUrl?: string,
  poolConfig?: Omit<PoolConfig, "connectionString">,
): KyrinDb {
  const url = (databaseUrl ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Provide a PostgreSQL connection string before opening the database.",
    );
  }
  const pool = new Pool({
    connectionString: url,
    max: poolConfig?.max ?? 10,
    idleTimeoutMillis: poolConfig?.idleTimeoutMillis ?? 30_000,
    ...poolConfig,
  });
  const base = drizzle(pool, { schema: kyrinSchema });
  return Object.assign(base, { $pool: pool });
}

/**
 * Lazy singleton DB getter. Never opens a connection or throws on module import when DATABASE_URL is unset.
 */
export function getDb(databaseUrl?: string): KyrinDb {
  const url = (databaseUrl ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Cannot initialize Kyrin PostgreSQL singleton.",
    );
  }
  if (globalThis.__kyrinDbCache && globalThis.__kyrinDbCache.url === url) {
    return globalThis.__kyrinDbCache.db;
  }
  if (globalThis.__kyrinDbCache) {
    void globalThis.__kyrinDbCache.pool.end().catch(() => undefined);
  }
  const db = createDb(url);
  globalThis.__kyrinDbCache = { url, pool: db.$pool, db };
  return db;
}

export async function closeDb(): Promise<void> {
  const cached = globalThis.__kyrinDbCache;
  globalThis.__kyrinDbCache = undefined;
  if (cached) {
    await cached.pool.end();
  }
}
