import { defineChain, type Address, type Chain } from "viem";

export const AEVUM_CHAIN_ID = 44005;
export const LOCAL_HARDHAT_CHAIN_ID = 31337;
export const QDAY_MAINNET_CHAIN_ID = 44002;

export const MAX_LOG_RANGE = 1000n;

export const AEVUM_RPC_URL = "https://rpc-test.qday.info";
export const AEVUM_EXPLORER_URL = "https://explorer-test.qday.info";
export const AEVUM_EXPLORER_API_URL = "https://explorer-test.qday.info/api";
export const AEVUM_TUSD8_ADDRESS: Address =
  "0x456569838f1d43009A91ebA4263147Afd7233483";

/** Deterministic Hardhat account #0 nonce-0 deploy address for MockUSD8 in local E2E. */
export const LOCAL_DEFAULT_MOCK_USD8_ADDRESS: Address =
  "0x5FbDB2315678afecb367f032d93F642f64180aa3";

export const aevumTestnet = defineChain({
  id: AEVUM_CHAIN_ID,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: {
    default: { http: [AEVUM_RPC_URL] },
  },
  blockExplorers: {
    default: {
      name: "Aevum Explorer",
      url: AEVUM_EXPLORER_URL,
      apiUrl: AEVUM_EXPLORER_API_URL,
    },
  },
  contracts: {
    multicall3: {
      address: "0xcA11bde05977b3631167028862bE2a173976CA11",
    },
  },
  testnet: true,
});

export const localHardhat = defineChain({
  id: LOCAL_HARDHAT_CHAIN_ID,
  name: "Local Hardhat",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: ["http://127.0.0.1:8545"] },
  },
  testnet: true,
});

/** Placeholder network definition for QDay Mainnet (Q1 2027). */
export const qdayMainnet = defineChain({
  id: QDAY_MAINNET_CHAIN_ID,
  name: "QDay Mainnet",
  nativeCurrency: { name: "QDAY", symbol: "QDAY", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc.qday.info"] },
  },
  blockExplorers: {
    default: {
      name: "QDay Explorer",
      url: "https://explorer.qday.info",
      apiUrl: "https://explorer.qday.info/api",
    },
  },
  testnet: false,
});

export interface KyrinChainMeta {
  chainId: number;
  chain: Chain;
  explorerUrl: string | null;
  explorerApiUrl: string | null;
  defaultTokenAddress: Address | null;
  status: "LIVE" | "COMING_SOON";
}

export const CHAIN_CATALOG: Record<number, KyrinChainMeta> = {
  [AEVUM_CHAIN_ID]: {
    chainId: AEVUM_CHAIN_ID,
    chain: aevumTestnet,
    explorerUrl: AEVUM_EXPLORER_URL,
    explorerApiUrl: AEVUM_EXPLORER_API_URL,
    defaultTokenAddress: AEVUM_TUSD8_ADDRESS,
    status: "LIVE",
  },
  [LOCAL_HARDHAT_CHAIN_ID]: {
    chainId: LOCAL_HARDHAT_CHAIN_ID,
    chain: localHardhat,
    explorerUrl: null,
    explorerApiUrl: null,
    defaultTokenAddress: LOCAL_DEFAULT_MOCK_USD8_ADDRESS,
    status: "LIVE",
  },
  [QDAY_MAINNET_CHAIN_ID]: {
    chainId: QDAY_MAINNET_CHAIN_ID,
    chain: qdayMainnet,
    explorerUrl: "https://explorer.qday.info",
    explorerApiUrl: "https://explorer.qday.info/api",
    defaultTokenAddress: null,
    status: "COMING_SOON",
  },
};

export function getChainMeta(chainId: number): KyrinChainMeta | undefined {
  return CHAIN_CATALOG[chainId];
}

export function getChainById(chainId: number): Chain {
  return CHAIN_CATALOG[chainId]?.chain ?? aevumTestnet;
}

export function getExplorerApiUrl(chainId: number): string | null {
  return CHAIN_CATALOG[chainId]?.explorerApiUrl ?? null;
}

export function getExplorerTxUrl(chainId: number, txHash: string): string | null {
  const base = CHAIN_CATALOG[chainId]?.explorerUrl;
  return base ? `${base}/tx/${txHash}` : null;
}

export function getExplorerAddressUrl(
  chainId: number,
  address: string,
): string | null {
  const base = CHAIN_CATALOG[chainId]?.explorerUrl;
  return base ? `${base}/address/${address}` : null;
}

export type AssetStatus = "LIVE" | "COMING_SOON";

export interface SupportedAssetSeed {
  chainId: number;
  tokenAddress: Address;
  symbol: string;
  name: string;
  networkName: string;
  decimals: number;
  supportsEip3009: boolean;
  supportsEip2612: boolean;
  status: AssetStatus;
}

export const DEFAULT_ASSET_CATALOG: readonly SupportedAssetSeed[] = [
  {
    chainId: AEVUM_CHAIN_ID,
    tokenAddress: AEVUM_TUSD8_ADDRESS,
    symbol: "tUSD8",
    name: "QDay Testnet USD8",
    networkName: "QDay Aevum Testnet",
    decimals: 6,
    supportsEip3009: true,
    supportsEip2612: true,
    status: "LIVE",
  },
  {
    chainId: LOCAL_HARDHAT_CHAIN_ID,
    tokenAddress: LOCAL_DEFAULT_MOCK_USD8_ADDRESS,
    symbol: "tUSD8",
    name: "MockUSD8",
    networkName: "Local Hardhat",
    decimals: 6,
    supportsEip3009: true,
    supportsEip2612: true,
    status: "LIVE",
  },
  {
    chainId: QDAY_MAINNET_CHAIN_ID,
    tokenAddress: "0x0000000000000000000000000000000000044002",
    symbol: "USD8",
    name: "QDay USD8",
    networkName: "QDay Mainnet",
    decimals: 6,
    supportsEip3009: true,
    supportsEip2612: true,
    status: "COMING_SOON",
  },
  {
    chainId: 8453,
    tokenAddress: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    symbol: "USDC",
    name: "USD Coin",
    networkName: "Base",
    decimals: 6,
    supportsEip3009: true,
    supportsEip2612: true,
    status: "COMING_SOON",
  },
  {
    chainId: 1,
    tokenAddress: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    symbol: "USDC",
    name: "USD Coin",
    networkName: "Ethereum",
    decimals: 6,
    supportsEip3009: true,
    supportsEip2612: true,
    status: "COMING_SOON",
  },
  {
    chainId: 42161,
    tokenAddress: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    symbol: "USDT",
    name: "Tether USD",
    networkName: "Arbitrum One",
    decimals: 6,
    supportsEip3009: false,
    supportsEip2612: false,
    status: "COMING_SOON",
  },
  {
    chainId: 1,
    tokenAddress: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    symbol: "USDT",
    name: "Tether USD",
    networkName: "Ethereum",
    decimals: 6,
    supportsEip3009: false,
    supportsEip2612: false,
    status: "COMING_SOON",
  },
  {
    chainId: 1,
    tokenAddress: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    symbol: "DAI",
    name: "Dai Stablecoin",
    networkName: "Ethereum",
    decimals: 18,
    supportsEip3009: false,
    supportsEip2612: true,
    status: "COMING_SOON",
  },
];
