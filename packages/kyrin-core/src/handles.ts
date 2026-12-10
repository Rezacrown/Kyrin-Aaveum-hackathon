import { keccak256, toBytes, type Hex } from "viem";

const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

export class InvalidHandleError extends Error {
  readonly code = "InvalidHandle";

  constructor(raw: string) {
    super(
      `Invalid merchant handle "${raw}": must be 3–32 ASCII letters/numbers/hyphens, optional single leading "@", and cannot start or end with "-".`,
    );
    this.name = "InvalidHandleError";
  }
}

/**
 * Normalizes a raw merchant handle byte-for-byte identically to MerchantRegistry.sol:
 * strips at most one leading "@", lowercases ASCII, and validates ^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$.
 */
export function normalizeHandle(raw: string): string {
  const withoutAt = raw.startsWith("@") ? raw.slice(1) : raw;
  const lower = withoutAt.toLowerCase();
  if (!HANDLE_REGEX.test(lower)) {
    throw new InvalidHandleError(raw);
  }
  return lower;
}

export function isValidHandle(raw: string): boolean {
  const withoutAt = raw.startsWith("@") ? raw.slice(1) : raw;
  return HANDLE_REGEX.test(withoutAt.toLowerCase());
}

export function computeHandleHash(raw: string): Hex {
  const normalized = normalizeHandle(raw);
  return keccak256(toBytes(normalized));
}
