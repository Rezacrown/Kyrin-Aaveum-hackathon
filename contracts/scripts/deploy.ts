import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import hre from "hardhat";
import { type Address, getAddress, zeroAddress } from "viem";

const AEVUM_CHAIN_ID = 44005;
const LOCAL_CHAIN_ID = 31337;
const AEVUM_TUSD8_ADDRESS: Address = "0x456569838f1d43009A91ebA4263147Afd7233483";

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
  config: {
    feeBps: number;
    maxFeeBps: number;
  };
}

async function main() {
  const publicClient = await hre.viem.getPublicClient();
  const [deployer] = await hre.viem.getWalletClients();
  if (!deployer) {
    throw new Error("No deployer wallet client available. Check DEPLOYER_PRIVATE_KEY or Hardhat network accounts.");
  }

  const chainId = await publicClient.getChainId();
  const isLocal = chainId === LOCAL_CHAIN_ID;
  const isAevum = chainId === AEVUM_CHAIN_ID;

  // Legacy (type 0) transactions are safest on QDay Aevum (Chain 44005).
  const txConfig = isAevum ? { gasPrice: await publicClient.getGasPrice() } : {};

  // NOTE: For mainnet deployments, set INITIAL_OWNER to a multisig address (never a single EOA).
  const initialOwner = getAddress((process.env.INITIAL_OWNER || deployer.account.address) as Address);
  const feeRecipient = getAddress((process.env.FEE_RECIPIENT || deployer.account.address) as Address);
  const settlementRouter = getAddress((process.env.SETTLEMENT_ROUTER || zeroAddress) as Address);

  let tusd8Address: Address;
  let mockTokenDeployed = false;

  if (process.env.TUSD8_ADDRESS) {
    tusd8Address = getAddress(process.env.TUSD8_ADDRESS as Address);
  } else if (isLocal) {
    const mockUsd8 = await hre.viem.deployContract("MockUSD8", [], txConfig);
    tusd8Address = getAddress(mockUsd8.address);
    mockTokenDeployed = true;

    // Seed deployer with 10,000 MockUSD8 for immediate local E2E testing.
    const mintTx = await mockUsd8.write.mint([deployer.account.address, 10_000_000_000n], txConfig);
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

  const startBlock = await publicClient.getBlockNumber();

  const verifierDeployment = await hre.viem.sendDeploymentTransaction("ECDSAVerifier", [], txConfig);
  const verifierReceipt = await publicClient.waitForTransactionReceipt({
    hash: verifierDeployment.deploymentTransaction.hash,
  });

  const registryDeployment = await hre.viem.sendDeploymentTransaction(
    "MerchantRegistry",
    [verifierDeployment.contract.address, initialOwner],
    txConfig
  );
  await publicClient.waitForTransactionReceipt({
    hash: registryDeployment.deploymentTransaction.hash,
  });

  const vaultDeployment = await hre.viem.sendDeploymentTransaction(
    "CardVault",
    [
      tusd8Address,
      feeRecipient,
      registryDeployment.contract.address,
      verifierDeployment.contract.address,
      settlementRouter,
      initialOwner,
    ],
    txConfig
  );
  await publicClient.waitForTransactionReceipt({
    hash: vaultDeployment.deploymentTransaction.hash,
  });

  const feeBps = Number(await vaultDeployment.contract.read.feeBps());
  const maxFeeBps = Number(await vaultDeployment.contract.read.MAX_FEE_BPS());
  const deployBlock = Number(verifierReceipt.blockNumber ?? startBlock);

  const manifest: DeploymentManifest = {
    network: hre.network.name,
    chainId,
    deployedAt: new Date().toISOString(),
    deployBlock,
    deployer: getAddress(deployer.account.address),
    initialOwner,
    feeRecipient,
    mockTokenDeployed,
    contracts: {
      tUSD8: tusd8Address,
      ECDSAVerifier: getAddress(verifierDeployment.contract.address),
      MerchantRegistry: getAddress(registryDeployment.contract.address),
      CardVault: getAddress(vaultDeployment.contract.address),
      settlementRouter,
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
