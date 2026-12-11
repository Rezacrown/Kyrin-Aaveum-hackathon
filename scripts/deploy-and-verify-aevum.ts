/**
 * Tier 2 Deployment & Blockscout Verification Script for QDay Aevum Testnet (Chain 44005).
 *
 * Usage:
 *   pnpm deploy:aevum
 *
 * Required env vars (in `.env` or environment):
 *   DEPLOYER_PRIVATE_KEY=0x...
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, formatEther, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { AEVUM_CHAIN_ID, AEVUM_EXPLORER_URL, AEVUM_RPC_URL, aevumTestnet } from "@kyrin/core";
import { closeDb, createDb, runMigrationsAndSeedAssets } from "@kyrin/core/db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

interface DeploymentManifest {
  network: string;
  chainId: number;
  deployedAt: string;
  deployBlock: number;
  deployer: Address;
  initialOwner: Address;
  feeRecipient: Address;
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

function runCommand(
  cmd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const proc = spawn(cmd, args, {
      cwd: REPO_ROOT,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    proc.stdout.on("data", (d: Buffer) => {
      const s = d.toString();
      process.stdout.write(s);
      output += s;
    });
    proc.stderr.on("data", (d: Buffer) => {
      const s = d.toString();
      process.stderr.write(s);
      output += s;
    });
    proc.on("close", (code) => resolve({ code: code ?? 1, output }));
  });
}

async function verifyContract(
  label: string,
  address: Address,
  constructorArgs: string[],
  env: NodeJS.ProcessEnv,
): Promise<boolean> {
  console.log(`\nVerifying ${label} (${address}) on Aevum Blockscout...`);
  const { code, output } = await runCommand(
    "pnpm",
    [
      "--filter",
      "contracts",
      "exec",
      "hardhat",
      "verify",
      "--network",
      "aevum",
      address,
      ...constructorArgs,
    ],
    env,
  );
  if (code === 0 || /already verified/i.test(output)) {
    console.log(`✓ ${label} verified: ${AEVUM_EXPLORER_URL}/address/${address}?tab=contract`);
    return true;
  }
  console.warn(`⚠ Verification warning for ${label} (exit ${code})`);
  return false;
}

async function main() {
  const rawKey = process.env.DEPLOYER_PRIVATE_KEY?.trim();
  if (!rawKey) {
    throw new Error(
      "Missing DEPLOYER_PRIVATE_KEY in environment or .env. Set a funded Aevum 44005 deployer key before running `pnpm deploy:aevum`.",
    );
  }
  const deployerKey = (rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`) as Hex;
  const deployer = privateKeyToAccount(deployerKey);

  const rpcUrl =
    process.env.AEVUM_RPC_URL?.trim() ||
    process.env.RPC_URL?.trim() ||
    AEVUM_RPC_URL;

  const publicClient = createPublicClient({
    chain: { ...aevumTestnet, rpcUrls: { default: { http: [rpcUrl] } } },
    transport: http(rpcUrl, { timeout: 20_000 }),
  });

  const [chainId, nativeBal] = await Promise.all([
    publicClient.getChainId(),
    publicClient.getBalance({ address: deployer.address }),
  ]);

  if (chainId !== AEVUM_CHAIN_ID) {
    throw new Error(`Expected Aevum chainId ${AEVUM_CHAIN_ID}, got ${chainId}.`);
  }
  if (nativeBal === 0n) {
    throw new Error(
      `Deployer ${deployer.address} has 0 tQDAY on Aevum Testnet. Fund it before deploying.`,
    );
  }

  console.log(`Deploying Kyrin contracts to QDay Aevum (${AEVUM_CHAIN_ID})...`);
  console.log(`  Deployer : ${deployer.address} (${formatEther(nativeBal)} tQDAY)`);
  console.log(`  RPC      : ${rpcUrl}`);

  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    DEPLOYER_PRIVATE_KEY: deployerKey,
    AEVUM_RPC_URL: rpcUrl,
  };

  const deployResult = await runCommand(
    "pnpm",
    ["--filter", "contracts", "run", "deploy:aevum"],
    childEnv,
  );
  if (deployResult.code !== 0) {
    throw new Error(`Deployment failed with exit code ${deployResult.code}`);
  }

  const manifestPath = path.join(REPO_ROOT, "contracts/deployments/aevum.json");
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as DeploymentManifest;

  await verifyContract("ECDSAVerifier", manifest.contracts.ECDSAVerifier, [], childEnv);
  await verifyContract(
    "MerchantRegistry",
    manifest.contracts.MerchantRegistry,
    [manifest.contracts.ECDSAVerifier, manifest.initialOwner],
    childEnv,
  );
  await verifyContract(
    "CardVault",
    manifest.contracts.CardVault,
    [
      manifest.contracts.tUSD8,
      manifest.feeRecipient,
      manifest.contracts.MerchantRegistry,
      manifest.contracts.ECDSAVerifier,
      manifest.contracts.settlementRouter,
      manifest.initialOwner,
    ],
    childEnv,
  );

  if (process.env.DATABASE_URL?.trim()) {
    const db = createDb(process.env.DATABASE_URL.trim());
    try {
      await runMigrationsAndSeedAssets(
        db,
        AEVUM_CHAIN_ID,
        manifest.contracts.tUSD8,
      );
      console.log("\n✓ PostgreSQL Drizzle migrations & supported_assets seeded for Chain 44005.");
    } finally {
      await db.$pool.end().catch(() => undefined);
      await closeDb().catch(() => undefined);
    }
  }

  console.log("\n=== Populate `.env` / Coolify with these values ===");
  console.log(`CHAIN_ID=44005`);
  console.log(`NEXT_PUBLIC_CHAIN_ID=44005`);
  console.log(`DEPLOY_BLOCK=${manifest.deployBlock}`);
  console.log(`TUSD8_ADDRESS=${manifest.contracts.tUSD8}`);
  console.log(`NEXT_PUBLIC_TUSD8_ADDRESS=${manifest.contracts.tUSD8}`);
  console.log(`ECDSA_VERIFIER_ADDRESS=${manifest.contracts.ECDSAVerifier}`);
  console.log(`MERCHANT_REGISTRY_ADDRESS=${manifest.contracts.MerchantRegistry}`);
  console.log(
    `NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS=${manifest.contracts.MerchantRegistry}`,
  );
  console.log(`CARD_VAULT_ADDRESS=${manifest.contracts.CardVault}`);
  console.log(`NEXT_PUBLIC_CARD_VAULT_ADDRESS=${manifest.contracts.CardVault}`);
}

main().catch((err) => {
  console.error("[deploy:aevum] FAILED:", err);
  process.exit(1);
});
