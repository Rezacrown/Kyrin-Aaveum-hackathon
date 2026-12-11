import {
  getAddress,
  keccak256,
  toBytes,
  type AbiEvent,
  type Address,
  type Hex,
  type Log,
  type PublicClient,
} from "viem";
import { MAX_LOG_RANGE } from "./chains";

export const ERC20_TRANSFER_TOPIC: Hex = keccak256(
  toBytes("Transfer(address,address,uint256)"),
);

export interface ChunkedLogsParams {
  address: Address;
  event?: AbiEvent;
  events?: readonly AbiEvent[];
  args?: Record<string, unknown>;
  fromBlock: bigint;
  toBlock?: bigint;
  /** Blocks per request. QDay Aevum rejects > 1,000. */
  step?: bigint;
  maxRetries?: number;
  retryDelayMs?: number;
  onProgress?: (done: bigint, total: bigint) => void;
}

const TRANSIENT_ERROR_RE =
  /econnreset|etimedout|econnrefused|epipe|socket hang up|fetch failed|network|timeout|429|502|503|504|connection reset|rate limit|temporarily unavailable/i;

export function isTransientRpcError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return typeof err === "string" && TRANSIENT_ERROR_RE.test(err);
  }
  const e = err as {
    name?: string;
    code?: string;
    message?: string;
    shortMessage?: string;
    details?: string;
    cause?: unknown;
  };
  const text = [e.name, e.code, e.message, e.shortMessage, e.details]
    .filter(Boolean)
    .join(" ");
  if (TRANSIENT_ERROR_RE.test(text)) return true;
  if (e.cause) return isTransientRpcError(e.cause);
  return false;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 250,
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxRetries || !isTransientRpcError(err)) {
        throw err;
      }
      const delayMs = baseDelayMs * 2 ** attempt;
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

/**
 * Slices eth_getLogs across arbitrary block ranges into <= 1,000-block chunks
 * with exponential backoff retries on HTTPS resets.
 */
export async function getLogsChunked(
  client: PublicClient,
  params: ChunkedLogsParams,
): Promise<Log[]> {
  const step = params.step ?? MAX_LOG_RANGE;
  if (step < 1n || step > MAX_LOG_RANGE) {
    throw new RangeError(`step must be between 1 and ${MAX_LOG_RANGE}`);
  }
  const maxRetries = params.maxRetries ?? 3;
  const retryDelayMs = params.retryDelayMs ?? 250;

  const end =
    params.toBlock ??
    (await retryWithBackoff(
      () => client.getBlockNumber(),
      maxRetries,
      retryDelayMs,
    ));

  if (end < params.fromBlock) {
    return [];
  }

  const total = end - params.fromBlock + 1n;
  const out: Log[] = [];
  const address = getAddress(params.address);

  for (let start = params.fromBlock; start <= end; start += step) {
    const stop = start + step - 1n > end ? end : start + step - 1n;
    const logs = await retryWithBackoff(
      () =>
        client.getLogs({
          address,
          ...(params.event ? { event: params.event } : {}),
          ...(params.events ? { events: params.events } : {}),
          ...(params.args ? { args: params.args } : {}),
          fromBlock: start,
          toBlock: stop,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any),
      maxRetries,
      retryDelayMs,
    );
    out.push(...(logs as Log[]));
    params.onProgress?.(stop - params.fromBlock + 1n, total);
  }

  return out;
}

export interface FetchBlockscoutLogsParams {
  explorerApiUrl: string;
  address: Address;
  fromBlock: bigint;
  toBlock: bigint;
  topic0?: Hex;
  pageSize?: number;
  maxPages?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
}

interface BlockscoutRawLog {
  address?: string;
  topics?: Array<string | null>;
  data?: string;
  blockNumber?: string;
  blockHash?: string;
  timeStamp?: string;
  logIndex?: string;
  transactionHash?: string;
  transactionIndex?: string;
}

function parseHexOrDecimalBigInt(val: string | undefined): bigint | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed === "0x") return 0n;
  return BigInt(trimmed);
}

function parseHexOrDecimalNumber(val: string | undefined): number | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed === "0x") return 0;
  return trimmed.startsWith("0x")
    ? Number.parseInt(trimmed, 16)
    : Number.parseInt(trimmed, 10);
}

/**
 * Fetches historical contract logs via Blockscout `api?module=logs&action=getLogs`.
 */
export async function fetchBlockscoutLogs(
  params: FetchBlockscoutLogsParams,
): Promise<Log[]> {
  if (params.toBlock < params.fromBlock) return [];
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  if (!fetchFn) {
    throw new Error("Global fetch is unavailable for Blockscout backfill.");
  }

  const base = params.explorerApiUrl.replace(/\/+$/, "");
  const address = getAddress(params.address);
  const pageSize = params.pageSize ?? 1000;
  const maxPages = params.maxPages ?? 50;
  const maxRetries = params.maxRetries ?? 3;
  const retryDelayMs = params.retryDelayMs ?? 250;

  const collected: Log[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const search = new URLSearchParams({
      module: "logs",
      action: "getLogs",
      address,
      fromBlock: params.fromBlock.toString(),
      toBlock: params.toBlock.toString(),
      page: String(page),
      offset: String(pageSize),
    });
    if (params.topic0) {
      search.set("topic0", params.topic0);
    }

    const url = `${base}?${search.toString()}`;
    const payload = await retryWithBackoff(
      async () => {
        const res = await fetchFn(url, {
          headers: { accept: "application/json" },
        });
        if (!res.ok) {
          throw new Error(`Blockscout API HTTP ${res.status}`);
        }
        return (await res.json()) as {
          status?: string;
          message?: string;
          result?: BlockscoutRawLog[] | string;
        };
      },
      maxRetries,
      retryDelayMs,
    );

    if (!Array.isArray(payload.result)) {
      if (
        payload.status === "0" &&
        typeof payload.message === "string" &&
        /no logs|no records/i.test(payload.message)
      ) {
        break;
      }
      break;
    }

    for (const row of payload.result) {
      const topics = (row.topics ?? []).filter(
        (t): t is Hex => typeof t === "string" && t.startsWith("0x"),
      );
      if (!row.transactionHash || topics.length === 0) continue;
      collected.push({
        address: row.address ? getAddress(row.address) : address,
        topics: topics as [Hex, ...Hex[]],
        data: (row.data && row.data.startsWith("0x") ? row.data : "0x") as Hex,
        blockNumber: parseHexOrDecimalBigInt(row.blockNumber),
        blockHash: (row.blockHash ??
          "0x0000000000000000000000000000000000000000000000000000000000000000") as Hex,
        transactionHash: row.transactionHash as Hex,
        transactionIndex: parseHexOrDecimalNumber(row.transactionIndex),
        logIndex: parseHexOrDecimalNumber(row.logIndex),
        removed: false,
      });
    }

    if (payload.result.length < pageSize) {
      break;
    }
  }

  return collected;
}

/**
 * Filters out zero-value ERC-20 Transfer(address,address,uint256) logs per QDay Aevum safety guidance.
 * Non-Transfer events and positive-value transfers are preserved untouched.
 */
export function filterNonZeroTransferLogs<
  T extends {
    topics?: readonly string[];
    data?: string;
    eventName?: string;
    args?: { value?: bigint | string | number };
  },
>(logs: readonly T[]): T[] {
  return logs.filter((log) => {
    const topic0 = log.topics?.[0]?.toLowerCase();
    const isTransferTopic = topic0 === ERC20_TRANSFER_TOPIC.toLowerCase();
    const isDecodedTransfer = log.eventName === "Transfer";

    if (!isTransferTopic && !isDecodedTransfer) {
      return true;
    }

    if (
      log.args &&
      typeof log.args === "object" &&
      "value" in log.args &&
      log.args.value !== undefined
    ) {
      return BigInt(log.args.value) > 0n;
    }

    // ERC-20 Transfer has 3 indexed/signature topics [topic0, from, to] and uint256 value in data.
    // ERC-721 Transfer has 4 topics and empty data; ignore filtering if topics.length > 3.
    if (isTransferTopic && (log.topics?.length ?? 0) === 3) {
      const hex = log.data?.trim();
      const val = !hex || hex === "0x" ? 0n : BigInt(hex);
      return val > 0n;
    }

    return true;
  });
}
