import type { CardStatus, VirtualCard } from "../types/kyrin";

export const TUSD8_DECIMALS = 6;
export const DEFAULT_FEE_BPS = 50;
export const MAX_FEE_BPS = 500;
export const TUSD8_ADDRESS = "0x456569838f1d43009A91ebA4263147Afd7233483";

const TEN_POW_6 = 1_000_000n;

/**
 * Parses a decimal tUSD8 string (up to 6 decimal places) into exact bigint base units.
 */
export function parseTusd8(raw: string): bigint {
  const cleaned = raw.trim().replaceAll(",", "");
  if (!/^\d+(\.\d{1,6})?$/.test(cleaned)) {
    throw new Error("Enter a valid non-negative tUSD8 amount (up to 6 decimals).");
  }
  const [wholePart, fracPart = ""] = cleaned.split(".");
  const paddedFrac = fracPart.padEnd(TUSD8_DECIMALS, "0");
  return BigInt(wholePart) * TEN_POW_6 + BigInt(paddedFrac);
}

/**
 * Formats base-unit tUSD8 (string or bigint) cleanly for editorial tabular UI display.
 */
export function formatTusd8(
  baseUnits: bigint | string,
  opts?: { minFractionDigits?: number; maxFractionDigits?: number }
): string {
  const value = typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits || "0");
  const isNegative = value < 0n;
  const abs = isNegative ? -value : value;

  const minDigits = opts?.minFractionDigits ?? 2;
  const maxDigits = opts?.maxFractionDigits ?? 4;

  const whole = abs / TEN_POW_6;
  const fracRaw = (abs % TEN_POW_6).toString().padStart(TUSD8_DECIMALS, "0");

  // Trim trailing zeros while preserving at least minDigits, up to maxDigits significant
  let trimmed = fracRaw.replace(/0+$/, "");
  if (trimmed.length < minDigits) {
    trimmed = fracRaw.slice(0, minDigits);
  } else if (trimmed.length > maxDigits) {
    trimmed = trimmed.slice(0, maxDigits);
  }

  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = isNegative ? "-" : "";
  return trimmed.length > 0 ? `${sign}${wholeFormatted}.${trimmed}` : `${sign}${wholeFormatted}`;
}

/**
 * Mirrors CardVault.quoteFee ceiling division so micro-payments never silently round to 0
 * unless feeBps === 0.
 */
export function quotePlatformFee(
  amountBaseUnits: bigint,
  feeBps: number = DEFAULT_FEE_BPS
): bigint {
  if (feeBps <= 0 || amountBaseUnits <= 0n) return 0n;
  return (amountBaseUnits * BigInt(feeBps) + 9_999n) / 10_000n;
}

export function calculateChargeBreakdown(
  subtotalBaseUnits: bigint,
  feeBps: number = DEFAULT_FEE_BPS
) {
  const platformFee = quotePlatformFee(subtotalBaseUnits, feeBps);
  const total = subtotalBaseUnits + platformFee;
  return {
    subtotalBaseUnits: subtotalBaseUnits.toString(),
    platformFeeBaseUnits: platformFee.toString(),
    totalBaseUnits: total.toString(),
    feeBps,
    gasTqd: "0" as const,
  };
}

/**
 * Precedence matches CardVault: REVOKED > FROZEN > EXPIRED > ACTIVE.
 */
export function deriveCardStatus(
  card: Pick<VirtualCard, "revoked" | "frozen" | "expiresAt">,
  nowMs: number = Date.now()
): CardStatus {
  if (card.revoked) return "REVOKED";
  if (card.frozen) return "FROZEN";
  if (card.expiresAt !== null && Date.parse(card.expiresAt) <= nowMs) {
    return "EXPIRED";
  }
  return "ACTIVE";
}

export function shortenHex(hex: string, head: number = 6, tail: number = 4): string {
  if (!hex || hex.length <= head + tail + 3) return hex;
  return `${hex.slice(0, head)}...${hex.slice(-tail)}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatCountdown(expiresAtIso: string, nowMs: number = Date.now()): string {
  const diffSec = Math.floor((Date.parse(expiresAtIso) - nowMs) / 1000);
  if (diffSec <= 0) return "Expired";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m left`;
  }
  return `${mins}m ${secs.toString().padStart(2, "0")}s left`;
}

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}
