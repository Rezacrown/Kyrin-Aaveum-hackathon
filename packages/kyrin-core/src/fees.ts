export const DEFAULT_FEE_BPS = 50;
export const MAX_FEE_BPS = 500;
export const DEFAULT_TOKEN_DECIMALS = 6;

/**
 * Mirrors CardVault.quoteFee ceiling division so micro-payments do not silently round to 0
 * unless feeBps === 0 or amount === 0n.
 */
export function quotePlatformFee(
  amount: bigint,
  feeBps: number = DEFAULT_FEE_BPS,
): bigint {
  if (amount < 0n) {
    throw new RangeError("amount cannot be negative");
  }
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10_000) {
    throw new RangeError("feeBps must be an integer between 0 and 10000");
  }
  if (feeBps === 0 || amount === 0n) return 0n;
  return (amount * BigInt(feeBps) + 9_999n) / 10_000n;
}

export interface ChargeBreakdown {
  subtotal: bigint;
  platformFee: bigint;
  total: bigint;
  subtotalBaseUnits: string;
  platformFeeBaseUnits: string;
  totalBaseUnits: string;
  feeBps: number;
  gasTqd: "0";
}

export function calculateChargeBreakdown(
  subtotal: bigint,
  feeBps: number = DEFAULT_FEE_BPS,
): ChargeBreakdown {
  const platformFee = quotePlatformFee(subtotal, feeBps);
  const total = subtotal + platformFee;
  return {
    subtotal,
    platformFee,
    total,
    subtotalBaseUnits: subtotal.toString(),
    platformFeeBaseUnits: platformFee.toString(),
    totalBaseUnits: total.toString(),
    feeBps,
    gasTqd: "0",
  };
}

/**
 * Parses a non-negative decimal string (up to `decimals` fractional digits) into exact base-unit bigint.
 */
export function parseBaseUnits(
  raw: string,
  decimals: number = DEFAULT_TOKEN_DECIMALS,
): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 30) {
    throw new RangeError("decimals must be an integer between 0 and 30");
  }
  const cleaned = raw.trim().replaceAll(",", "");
  const pattern =
    decimals === 0
      ? /^\d+$/
      : new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`);
  if (!pattern.test(cleaned)) {
    throw new Error(
      `Invalid decimal amount "${raw}" (expected non-negative number with up to ${decimals} decimals).`,
    );
  }
  const [wholePart, fracPart = ""] = cleaned.split(".");
  const factor = 10n ** BigInt(decimals);
  const paddedFrac = decimals === 0 ? "0" : fracPart.padEnd(decimals, "0");
  return BigInt(wholePart) * factor + BigInt(paddedFrac);
}

/**
 * Formats base-unit bigint/string into a comma-grouped human decimal string.
 */
export function formatBaseUnits(
  baseUnits: bigint | string,
  decimals: number = DEFAULT_TOKEN_DECIMALS,
  opts?: { minFractionDigits?: number; maxFractionDigits?: number },
): string {
  const value =
    typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits || "0");
  const isNegative = value < 0n;
  const abs = isNegative ? -value : value;

  const minDigits = opts?.minFractionDigits ?? Math.min(2, decimals);
  const maxDigits = opts?.maxFractionDigits ?? decimals;

  const factor = 10n ** BigInt(decimals);
  const whole = abs / factor;
  const fracRaw =
    decimals === 0
      ? ""
      : (abs % factor).toString().padStart(decimals, "0");

  let trimmed = fracRaw.replace(/0+$/, "");
  if (trimmed.length < minDigits) {
    trimmed = fracRaw.slice(0, minDigits);
  } else if (trimmed.length > maxDigits) {
    trimmed = trimmed.slice(0, maxDigits);
  }

  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = isNegative ? "-" : "";
  return trimmed.length > 0
    ? `${sign}${wholeFormatted}.${trimmed}`
    : `${sign}${wholeFormatted}`;
}
