export type SettlementTokenSymbol = "tUSD8" | "USD8" | "USDC" | "USDT" | "DAI";

export type SettlementNetworkId =
  | "qday-aevum"
  | "qday-mainnet"
  | "ethereum"
  | "base"
  | "arbitrum";

export interface SettlementTokenOption {
  symbol: SettlementTokenSymbol;
  name: string;
  networkLabel: string;
  iconPath: string;
  decimals: number;
  status: "ACTIVE" | "MAINNET_READY";
  badge: string;
  description: string;
  contractShort?: string;
}

export interface SettlementNetworkOption {
  id: SettlementNetworkId;
  name: string;
  shortName: string;
  chainIdLabel: string;
  iconPath: string;
  status: "ACTIVE" | "MAINNET_READY";
  badge: string;
}

export const SETTLEMENT_TOKENS: SettlementTokenOption[] = [
  {
    symbol: "tUSD8",
    name: "QDay Testnet USD8",
    networkLabel: "QDay Aevum · 44005",
    iconPath: "/tokens/tusd8.svg",
    decimals: 6,
    status: "ACTIVE",
    badge: "Live",
    description: "Native EIP-3009 gasless settlement stablecoin on QDay Aevum Testnet.",
    contractShort: "0x4565...3483",
  },
  {
    symbol: "USD8",
    name: "QDay USD8",
    networkLabel: "QDay Mainnet",
    iconPath: "/tokens/usd8.svg",
    decimals: 6,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Native QDay Mainnet settlement stablecoin.",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    networkLabel: "Circle · Auto-swap",
    iconPath: "/tokens/usdc.svg",
    decimals: 6,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Accepted on Mainnet and routed via liquidity swap into merchant payout token.",
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    networkLabel: "Cross-chain bridge",
    iconPath: "/tokens/usdt.svg",
    decimals: 6,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Bridged & settled directly into merchant preferred stablecoin on Mainnet.",
  },
  {
    symbol: "DAI",
    name: "Dai Stablecoin",
    networkLabel: "Ethereum · Bridge",
    iconPath: "/tokens/dai.svg",
    decimals: 18,
    status: "MAINNET_READY",
    badge: "Mainnet",
    description: "Supported via Mainnet cross-chain settlement routing.",
  },
];

export const SETTLEMENT_NETWORKS: SettlementNetworkOption[] = [
  {
    id: "qday-aevum",
    name: "QDay Aevum Testnet",
    shortName: "QDay Aevum",
    chainIdLabel: "44005",
    iconPath: "/networks/qday.svg",
    status: "ACTIVE",
    badge: "Live",
  },
  {
    id: "qday-mainnet",
    name: "QDay Mainnet",
    shortName: "QDay Mainnet",
    chainIdLabel: "Mainnet",
    iconPath: "/networks/qday.svg",
    status: "MAINNET_READY",
    badge: "Mainnet",
  },
  {
    id: "ethereum",
    name: "Ethereum",
    shortName: "Ethereum",
    chainIdLabel: "1",
    iconPath: "/networks/ethereum.svg",
    status: "MAINNET_READY",
    badge: "Bridge",
  },
  {
    id: "base",
    name: "Base",
    shortName: "Base",
    chainIdLabel: "8453",
    iconPath: "/networks/base.svg",
    status: "MAINNET_READY",
    badge: "Bridge",
  },
  {
    id: "arbitrum",
    name: "Arbitrum One",
    shortName: "Arbitrum",
    chainIdLabel: "42161",
    iconPath: "/networks/arbitrum.svg",
    status: "MAINNET_READY",
    badge: "Bridge",
  },
];

export function getTokenIconPath(symbol: string): string {
  const match = SETTLEMENT_TOKENS.find(
    (t) => t.symbol.toLowerCase() === symbol.toLowerCase()
  );
  return match?.iconPath ?? "/tokens/tusd8.svg";
}

export function getNetworkIconPath(networkId: string): string {
  const match = SETTLEMENT_NETWORKS.find((n) => n.id === networkId);
  return match?.iconPath ?? "/networks/qday.svg";
}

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
