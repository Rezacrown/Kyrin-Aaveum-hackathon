import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import hre from "hardhat";
import {
  type Address,
  type Chain,
  type Hex,
  createPublicClient,
  createWalletClient,
  defineChain,
  getAddress,
  http,
  zeroAddress,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

const AEVUM_CHAIN_ID = 44005;
const LOCAL_CHAIN_ID = 31337;
const AEVUM_TUSD8_ADDRESS: Address = "0x456569838f1d43009A91ebA4263147Afd7233483";

const aevumTestnet = defineChain({
  id: AEVUM_CHAIN_ID,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.AEVUM_RPC_URL || process.env.RPC_URL || "https://rpc-test.qday.info"] },
  },
  blockExplorers: {
    default: { name: "QDay Explorer", url: "https://explorer-test.qday.info" },
  },
  testnet: true,
});

interface DeploymentManifest {
  network: string;
  chainId: number;
  deployedAt: string;
  deployBlock: number;
  deployer: Address;
  initialOwner: Address;
  feeRecipient: Address;
  mockTokenDeployed: boolean;
  contracts: {
    tUSD8: Address;
    ECDSAVerifier: Address;
    MerchantRegistry: Address;
    CardVault: Address;
    settlementRouter: Address;
  };
  txHashes: {
    ECDSAVerifier: Hex;
    MerchantRegistry: Hex;
    CardVault: Hex;
  };
  config: {
    feeBps: number;
    maxFeeBps: number;
  };
}

function normalizePrivateKey(raw: string): Hex {
  const trimmed = raw.trim();
  return (trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`) as Hex;
}

async function resolveClients() {
  const netCfg = hre.network.config as { url?: string; chainId?: number };
  const targetChainId = netCfg.chainId ?? LOCAL_CHAIN_ID;

  if (netCfg.url && targetChainId !== LOCAL_CHAIN_ID) {
    const rawKey = process.env.DEPLOYER_PRIVATE_KEY;
    if (!rawKey) {
      throw new Error("Missing DEPLOYER_PRIVATE_KEY environment variable for remote deployment.");
    }
    const chain: Chain =
      targetChainId === AEVUM_CHAIN_ID
        ? aevumTestnet
        : defineChain({
            id: targetChainId,
            name: hre.network.name,
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: { default: { http: [netCfg.url] } },
          });

    const account = privateKeyToAccount(normalizePrivateKey(rawKey));
    const transport = http(netCfg.url);
    const publicClient = createPublicClient({ chain, transport });
    const walletClient = createWalletClient({ account, chain, transport });
    return { publicClient, walletClient, accountAddress: account.address, chain };
  }

  const publicClient = await hre.viem.getPublicClient();
  const [walletClient] = await hre.viem.getWalletClients();
  if (!walletClient) {
    throw new Error("No deployer wallet client available. Check DEPLOYER_PRIVATE_KEY or Hardhat network accounts.");
  }
  return {
    publicClient,
    walletClient,
    accountAddress: walletClient.account.address,
    chain: walletClient.chain,
  };
}

async function deployArtifact(
  publicClient: Awaited<ReturnType<typeof resolveClients>>["publicClient"],
  walletClient: Awaited<ReturnType<typeof resolveClients>>["walletClient"],
  chain: Chain | undefined,
  contractName: string,
  args: readonly unknown[],
  txConfig: { gasPrice?: bigint },
): Promise<{ address: Address; txHash: Hex; blockNumber: number; gasUsed: bigint }> {
  const artifact = await hre.artifacts.readArtifact(contractName);
  const txHash = await walletClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode as Hex,
    args: [...args],
    account: walletClient.account,
    chain,
    ...txConfig,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== "success" || !receipt.contractAddress) {
    throw new Error(`Deployment of ${contractName} failed (tx ${txHash}, status ${receipt.status}).`);
  }
  return {
    address: getAddress(receipt.contractAddress),
    txHash,
    blockNumber: Number(receipt.blockNumber),
    gasUsed: receipt.gasUsed,
  };
}

async function main() {
  const { publicClient, walletClient, accountAddress, chain } = await resolveClients();

  const chainId = await publicClient.getChainId();
  const isLocal = chainId === LOCAL_CHAIN_ID;
  const isAevum = chainId === AEVUM_CHAIN_ID;

  // Legacy (type 0) transactions are safest on QDay Aevum (Chain 44005).
  const txConfig = isAevum ? { gasPrice: await publicClient.getGasPrice() } : {};

  // NOTE: For mainnet deployments, set INITIAL_OWNER to a multisig address (never a single EOA).
  const initialOwner = getAddress((process.env.INITIAL_OWNER || accountAddress) as Address);
  const feeRecipient = getAddress((process.env.FEE_RECIPIENT || accountAddress) as Address);
  const settlementRouter = getAddress((process.env.SETTLEMENT_ROUTER || zeroAddress) as Address);

  let tusd8Address: Address;
  let mockTokenDeployed = false;

  if (process.env.TUSD8_ADDRESS) {
    tusd8Address = getAddress(process.env.TUSD8_ADDRESS as Address);
  } else if (isLocal) {
    const mockDeploy = await deployArtifact(publicClient, walletClient, chain, "MockUSD8", [], txConfig);
    tusd8Address = mockDeploy.address;
    mockTokenDeployed = true;

    const mockArtifact = await hre.artifacts.readArtifact("MockUSD8");
    const mintTx = await walletClient.writeContract({
      address: tusd8Address,
      abi: mockArtifact.abi,
      functionName: "mint",
      args: [accountAddress, 10_000_000_000n],
      account: walletClient.account,
      chain,
      ...txConfig,
    });
    await publicClient.waitForTransactionReceipt({ hash: mintTx });
  } else if (isAevum) {
    tusd8Address = AEVUM_TUSD8_ADDRESS;
  } else {
    throw new Error(`Unsupported chainId ${chainId} without TUSD8_ADDRESS environment variable.`);
  }

  if (!mockTokenDeployed) {
    const code = await publicClient.getCode({ address: tusd8Address });
    if (!code || code === "0x") {
      throw new Error(`No contract code found at TUSD8_ADDRESS=${tusd8Address} on chain ${chainId}.`);
    }
  }

  console.log(`Deploying Kyrin contracts on ${hre.network.name} (chainId ${chainId}) from ${accountAddress}...`);

  const verifier = await deployArtifact(publicClient, walletClient, chain, "ECDSAVerifier", [], txConfig);
  console.log(`  ECDSAVerifier    deployed at ${verifier.address} (block ${verifier.blockNumber}, gas ${verifier.gasUsed})`);

  const registry = await deployArtifact(
    publicClient,
    walletClient,
    chain,
    "MerchantRegistry",
    [verifier.address, initialOwner],
    txConfig,
  );
  console.log(`  MerchantRegistry deployed at ${registry.address} (block ${registry.blockNumber}, gas ${registry.gasUsed})`);

  const vault = await deployArtifact(
    publicClient,
    walletClient,
    chain,
    "CardVault",
    [tusd8Address, feeRecipient, registry.address, verifier.address, settlementRouter, initialOwner],
    txConfig,
  );
  console.log(`  CardVault        deployed at ${vault.address} (block ${vault.blockNumber}, gas ${vault.gasUsed})`);

  const vaultArtifact = await hre.artifacts.readArtifact("CardVault");
  const feeBps = Number(
    await publicClient.readContract({
      address: vault.address,
      abi: vaultArtifact.abi,
      functionName: "feeBps",
    }),
  );
  const maxFeeBps = Number(
    await publicClient.readContract({
      address: vault.address,
      abi: vaultArtifact.abi,
      functionName: "MAX_FEE_BPS",
    }),
  );

  const manifest: DeploymentManifest = {
    network: hre.network.name,
    chainId,
    deployedAt: new Date().toISOString(),
    deployBlock: verifier.blockNumber,
    deployer: getAddress(accountAddress),
    initialOwner,
    feeRecipient,
    mockTokenDeployed,
    contracts: {
      tUSD8: tusd8Address,
      ECDSAVerifier: verifier.address,
      MerchantRegistry: registry.address,
      CardVault: vault.address,
      settlementRouter,
    },
    txHashes: {
      ECDSAVerifier: verifier.txHash,
      MerchantRegistry: registry.txHash,
      CardVault: vault.txHash,
    },
    config: {
      feeBps,
      maxFeeBps,
    },
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  mkdirSync(deploymentsDir, { recursive: true });
  const manifestPath = path.join(deploymentsDir, `${hre.network.name}.json`);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  console.log(`Kyrin deployment complete on ${hre.network.name} (chainId ${chainId})`);
  console.log(`  deployBlock      : ${manifest.deployBlock}`);
  console.log(`  tUSD8            : ${manifest.contracts.tUSD8}`);
  console.log(`  ECDSAVerifier    : ${manifest.contracts.ECDSAVerifier}`);
  console.log(`  MerchantRegistry : ${manifest.contracts.MerchantRegistry}`);
  console.log(`  CardVault        : ${manifest.contracts.CardVault}`);
  console.log(`  manifest         : ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
