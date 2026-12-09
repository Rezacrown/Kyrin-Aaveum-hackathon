export type SettlementTokenSymbol = "tUSD8" | "USD8" | "USDC" | "USDT";

export interface SettlementTokenOption {
  symbol: SettlementTokenSymbol;
  name: string;
  networkLabel: string;
  decimals: number;
  status: "ACTIVE" | "MAINNET_READY";
  badge: string;
  description: string;
  contractShort?: string;
}

export const SETTLEMENT_TOKENS: SettlementTokenOption[] = [
  {
    symbol: "tUSD8",
    name: "Testnet USD8",
    networkLabel: "QDay Aevum · 44005",
    decimals: 6,
    status: "ACTIVE",
    badge: "Live",
    description: "Native EIP-3009 gasless settlement token on QDay Aevum Testnet.",
    contractShort: "0x4565...3483",
  },
  {
    symbol: "USD8",
    name: "QDay USD8",
    networkLabel: "QDay Mainnet",
    decimals: 6,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Native QDay Mainnet settlement stablecoin.",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    networkLabel: "Auto-swap to USD8",
    decimals: 6,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Routed automatically via QDay Mainnet liquidity pool at checkout.",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    networkLabel: "Cross-chain bridge",
    decimals: 6,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Bridged & settled in merchant preferred stablecoin on Mainnet.",
  },
];

/**
 * Strictly sanitizes user numeric input for crypto amounts:
 * - Blocks letters, symbols, spaces, negative signs
 * - Allows at most one decimal dot
 * - Limits fractional precision to maxDecimals (default 6 for tUSD8)
 */
export function sanitizeDecimalInput(
  raw: string,
  maxDecimals: number = 6
): string {
  const normalized = raw.replace(/,/g, ".");
  let out = "";
  let hasDot = false;
  let fracCount = 0;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (ch >= "0" && ch <= "9") {
      if (hasDot) {
        if (fracCount < maxDecimals) {
          out += ch;
          fracCount += 1;
        }
      } else {
        out += ch;
      }
    } else if (ch === "." && !hasDot && maxDecimals > 0) {
      hasDot = true;
      out += out.length === 0 ? "0." : ".";
    }
  }

  // Collapse redundant leading zeros like "005" -> "5" while preserving "0." or "0"
  if (out.length > 1 && out.startsWith("0") && out[1] !== ".") {
    out = out.replace(/^0+/, "") || "0";
  }

  return out;
}

/**
 * Formats base units to an exact plain decimal string suitable for populating an input box.
 */
export function baseUnitsToInputString(
  baseUnits: bigint | string,
  decimals: number = 6
): string {
  const val = typeof baseUnits === "bigint" ? baseUnits : BigInt(baseUnits || "0");
  if (val <= 0n) return "0";
  const factor = 10n ** BigInt(decimals);
  const whole = val / factor;
  const frac = (val % factor).toString().padStart(decimals, "0").replace(/0+$/, "");
  return frac.length > 0 ? `${whole.toString()}.${frac}` : whole.toString();
}
