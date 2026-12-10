/**
 * Automated Self-Contained Local E2E Suite (Tier 1 — 11 Scenarios).
 *
 * Spawns / connects to:
 *  - Local Hardhat Shanghai EVM node (127.0.0.1:8545)
 *  - PostgreSQL 16 (postgresql://kyrin:kyrin@localhost:54329/kyrin)
 *  - Local Node HTTP Webhook Receiver (127.0.0.1:<free-port>/webhook)
 *  - Real Next.js server (`next dev` on dedicated port 3105 with Tier 1 env)
 *
 * Usage:
 *   pnpm e2e:local
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  getAddress,
  http,
  keccak256,
  toBytes,
  zeroAddress,
  type Abi,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  X402_HEADERS,
  buildCardSpendIntentTypedData,
  buildDepositWithAuthorizationTypedData,
  buildEip2612PermitTypedData,
  buildIssueCardTypedData,
  buildRegisterMerchantTypedData,
  buildRevokeCardTypedData,
  buildSetCardFrozenTypedData,
  buildWithdrawTreasuryTypedData,
  cardVaultAbi,
  computeHandleHash,
  ecdsaVerifierAbi,
  localHardhat,
  merchantRegistryAbi,
  mockUsd8Abi,
  quotePlatformFee,
} from "@kyrin/core";
import { closeDb, createDb, runMigrationsAndSeedAssets } from "@kyrin/core/db";
import { runAgentX402Request } from "../examples/src/agent-x402";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const TEST_DB_URL =
  process.env.DATABASE_URL?.trim() ||
  "postgresql://kyrin:kyrin@localhost:54329/kyrin";

const HARDHAT_RPC_PORT = 8545;
const HARDHAT_RPC_URL = `http://127.0.0.1:${HARDHAT_RPC_PORT}`;
const MASTER_KEY = "kyrin-local-e2e-master-key-32bytes-min";

// Hardhat Account #0 (funded with ETH on local node ONLY — acts as Relayer + Deployer)
const HARDHAT_PK_0: Hex =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

interface ReceivedWebhook {
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  parsed: Record<string, unknown>;
  signatureValid: boolean;
}

function loadArtifactBytecode(relPath: string): Hex {
  const full = path.join(REPO_ROOT, "contracts/artifacts/src", relPath);
  const parsed = JSON.parse(readFileSync(full, "utf8")) as { bytecode: Hex };
  return parsed.bytecode;
}

function createLocalAuthToken(ownerAddress: Address, masterKey: string): string {
  const checksum = getAddress(ownerAddress);
  const sig = createHmac("sha256", masterKey)
    .update(`kyrin_local_test:${checksum}`)
    .digest("hex");
  return `kyrin_local_test:${checksum}:${sig}`;
}

async function getFreePort(preferredPort?: number): Promise<number> {
  const tryListen = (port: number) =>
    new Promise<number>((resolve, reject) => {
      const srv = createNetServer();
      srv.unref();
      srv.on("error", reject);
      srv.listen(port, "127.0.0.1", () => {
        const addr = srv.address();
        if (!addr || typeof addr === "string") {
          srv.close(() => reject(new Error("Failed to resolve bound port.")));
          return;
        }
        const bound = addr.port;
        srv.close((err) => (err ? reject(err) : resolve(bound)));
      });
    });

  if (preferredPort) {
    try {
      return await tryListen(preferredPort);
    } catch {
      // fall back to ephemeral port
    }
  }
  return tryListen(0);
}

async function isRpcReady(rpcUrl: string): Promise<boolean> {
  try {
    const client = createPublicClient({
      chain: { ...localHardhat, rpcUrls: { default: { http: [rpcUrl] } } },
      transport: http(rpcUrl, { timeout: 1500 }),
      cacheTime: 0,
    });
    const chainId = await client.getChainId();
    return chainId === LOCAL_HARDHAT_CHAIN_ID;
  } catch {
    return false;
  }
}

async function waitForRpc(rpcUrl: string, timeoutMs = 25_000) {
  const client = createPublicClient({
    chain: { ...localHardhat, rpcUrls: { default: { http: [rpcUrl] } } },
    transport: http(rpcUrl, { timeout: 10_000 }),
    cacheTime: 0,
  });
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const chainId = await client.getChainId();
      if (chainId === LOCAL_HARDHAT_CHAIN_ID) return client;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Hardhat RPC at ${rpcUrl}`);
}

async function waitForHttp(url: string, timeoutMs = 45_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for Next.js HTTP server at ${url}`);
}

function killProcessGroup(proc: ChildProcess | null): void {
  if (!proc || proc.pid === undefined) return;
  try {
    process.kill(-proc.pid, "SIGTERM");
  } catch {
    try {
      proc.kill("SIGKILL");
    } catch {
      // ignore
    }
  }
}

async function apiFetch<T = unknown>(
  baseUrl: string,
  route: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<{ status: number; json: T; headers: Headers }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    ...(opts.headers ?? {}),
  };
  const res = await fetch(`${baseUrl}${route}`, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = (await res.json()) as T;
  return { status: res.status, json, headers: res.headers };
}

async function main() {
  let hardhatProc: ChildProcess | null = null;
  let nextProc: ChildProcess | null = null;
  let webhookServer: ReturnType<typeof createHttpServer> | null = null;

  const db = createDb(TEST_DB_URL);

  try {
    console.log("=== Kyrin Local Automated E2E (11 Scenarios) ===");

    // Clean any leftover Chain 31337 rows before test run
    await runMigrationsAndSeedAssets(db, LOCAL_HARDHAT_CHAIN_ID);
    await db.$pool.query(
      `DELETE FROM webhook_deliveries WHERE charge_id IN (SELECT charge_id FROM charges WHERE chain_id = $1)`,
      [LOCAL_HARDHAT_CHAIN_ID],
    );
    await db.$pool.query(`DELETE FROM ledger_events WHERE chain_id = $1`, [
      LOCAL_HARDHAT_CHAIN_ID,
    ]);
    await db.$pool.query(`DELETE FROM charges WHERE chain_id = $1`, [
      LOCAL_HARDHAT_CHAIN_ID,
    ]);
    await db.$pool.query(`DELETE FROM api_keys WHERE chain_id = $1`, [
      LOCAL_HARDHAT_CHAIN_ID,
    ]);
    await db.$pool.query(`DELETE FROM virtual_cards WHERE chain_id = $1`, [
      LOCAL_HARDHAT_CHAIN_ID,
    ]);
    await db.$pool.query(`DELETE FROM merchants WHERE chain_id = $1`, [
      LOCAL_HARDHAT_CHAIN_ID,
    ]);
    await db.$pool.query(`DELETE FROM indexer_cursors WHERE chain_id = $1`, [
      LOCAL_HARDHAT_CHAIN_ID,
    ]);

    // Ensure Hardhat node on 8545 (spawn only if not already listening)
    const alreadyListening = await isRpcReady(HARDHAT_RPC_URL);
    if (!alreadyListening) {
      hardhatProc = spawn(
        "pnpm",
        [
          "--filter",
          "contracts",
          "exec",
          "hardhat",
          "node",
          "--port",
          String(HARDHAT_RPC_PORT),
          "--hostname",
          "127.0.0.1",
        ],
        {
          cwd: REPO_ROOT,
          stdio: "ignore",
          detached: true,
        },
      );
    }

    const publicClient = await waitForRpc(HARDHAT_RPC_URL);
    const chain = {
      ...localHardhat,
      rpcUrls: { default: { http: [HARDHAT_RPC_URL] } },
    };

    const relayer = privateKeyToAccount(HARDHAT_PK_0);
    const relayerWallet = createWalletClient({
      account: relayer,
      chain,
      transport: http(HARDHAT_RPC_URL),
    });

    // Fresh zero-ETH EOAs for User, Merchants, and AI Agent
    const userPk = generatePrivateKey();
    const user = privateKeyToAccount(userPk);
    const userWallet = createWalletClient({
      account: user,
      chain,
      transport: http(HARDHAT_RPC_URL),
    });

    const acmeOwner = privateKeyToAccount(generatePrivateKey());
    const acmeWallet = createWalletClient({
      account: acmeOwner,
      chain,
      transport: http(HARDHAT_RPC_URL),
    });

    const datafeedOwner = privateKeyToAccount(generatePrivateKey());
    const datafeedWallet = createWalletClient({
      account: datafeedOwner,
      chain,
      transport: http(HARDHAT_RPC_URL),
    });

    const agentPk = generatePrivateKey();
    const agent = privateKeyToAccount(agentPk);

    // Local HTTP Webhook Receiver asserting real HMAC-SHA256 signatures
    const webhookSecretsByHandle = new Map<string, string>();
    const receivedWebhooks: ReceivedWebhook[] = [];
    const webhookPort = await getFreePort();
    const webhookUrl = `http://127.0.0.1:${webhookPort}/webhook`;

    webhookServer = createHttpServer((req, res) => {
      if (req.method !== "POST" || req.url !== "/webhook") {
        res.statusCode = 404;
        res.end("not found");
        return;
      }
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        const rawBody = Buffer.concat(chunks).toString("utf8");
        const parsed = JSON.parse(rawBody) as Record<string, unknown>;
        const handle = String(parsed.merchantHandle ?? "");
        const secret = webhookSecretsByHandle.get(handle) ?? "";
        const expectedSig = `sha256=${createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;
        const providedSig = String(req.headers["x-kyrin-signature"] ?? "");
        const signatureValid = Boolean(secret) && providedSig === expectedSig;

        receivedWebhooks.push({
          headers: req.headers,
          rawBody,
          parsed,
          signatureValid,
        });

        if (!signatureValid) {
          res.statusCode = 401;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: false, error: "Invalid HMAC signature" }));
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true }));
      });
    });

    await new Promise<void>((resolve) => {
      webhookServer!.listen(webhookPort, "127.0.0.1", () => resolve());
    });

    // -------------------------------------------------------------------------
    // SCENARIO 1: Deploy contracts to local Hardhat node & apply migrations
    // -------------------------------------------------------------------------
    async function deployContract(
      abi: Abi,
      bytecode: Hex,
      args: readonly unknown[],
    ): Promise<{ address: Address; blockNumber: bigint }> {
      const hash = await relayerWallet.deployContract({
        abi,
        bytecode,
        args: [...args],
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      assert.ok(receipt.contractAddress, "Deployed contract address required");
      return {
        address: getAddress(receipt.contractAddress),
        blockNumber: receipt.blockNumber,
      };
    }

    const mockUsd8 = await deployContract(
      mockUsd8Abi,
      loadArtifactBytecode("mocks/MockUSD8.sol/MockUSD8.json"),
      [],
    );
    const verifier = await deployContract(
      ecdsaVerifierAbi,
      loadArtifactBytecode("ECDSAVerifier.sol/ECDSAVerifier.json"),
      [],
    );
    const registry = await deployContract(
      merchantRegistryAbi,
      loadArtifactBytecode("MerchantRegistry.sol/MerchantRegistry.json"),
      [verifier.address, relayer.address],
    );
    const vault = await deployContract(
      cardVaultAbi,
      loadArtifactBytecode("CardVault.sol/CardVault.json"),
      [
        mockUsd8.address,
        relayer.address,
        registry.address,
        verifier.address,
        zeroAddress,
        relayer.address,
      ],
    );

    const deployBlock = mockUsd8.blockNumber;
    await runMigrationsAndSeedAssets(db, LOCAL_HARDHAT_CHAIN_ID, mockUsd8.address);

    // Spawn real Next.js server with Tier 1 env vars on dedicated port 3105 (or free port)
    const webPort = await getFreePort(3105);
    const webUrl = `http://127.0.0.1:${webPort}`;

    nextProc = spawn(
      "pnpm",
      ["--filter", "web", "exec", "next", "dev", "--port", String(webPort), "--hostname", "127.0.0.1"],
      {
        cwd: REPO_ROOT,
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
        env: {
          ...process.env,
          NODE_ENV: "development",
          CHAIN_ID: "31337",
          NEXT_PUBLIC_CHAIN_ID: "31337",
          RPC_URL: HARDHAT_RPC_URL,
          NEXT_PUBLIC_RPC_URL: HARDHAT_RPC_URL,
          DEPLOY_BLOCK: deployBlock.toString(),
          TUSD8_ADDRESS: mockUsd8.address,
          NEXT_PUBLIC_TUSD8_ADDRESS: mockUsd8.address,
          ECDSA_VERIFIER_ADDRESS: verifier.address,
          MERCHANT_REGISTRY_ADDRESS: registry.address,
          NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS: registry.address,
          CARD_VAULT_ADDRESS: vault.address,
          NEXT_PUBLIC_CARD_VAULT_ADDRESS: vault.address,
          RELAYER_PRIVATE_KEY: HARDHAT_PK_0,
          RELAYER_DAILY_TX_LIMIT: "500",
          KYRIN_MASTER_KEY: MASTER_KEY,
          DATABASE_URL: TEST_DB_URL,
          KYRIN_LOCAL_TEST_AUTH: "1",
          NEXT_PUBLIC_APP_URL: webUrl,
          KYRIN_MIGRATIONS_DIR: path.join(REPO_ROOT, "packages/kyrin-core/drizzle"),
        },
      },
    );

    await waitForHttp(`${webUrl}/api/config`);

    const cfgRes = await apiFetch<{
      chainId: number;
      feeBps: number;
      maxFeeBps: number;
      contracts: { cardVault: string; merchantRegistry: string; tUSD8: string };
    }>(webUrl, "/api/config");
    assert.equal(cfgRes.status, 200);
    assert.equal(cfgRes.json.chainId, 31337);
    assert.equal(cfgRes.json.feeBps, 50);
    assert.equal(cfgRes.json.maxFeeBps, 500);
    assert.equal(getAddress(cfgRes.json.contracts.cardVault), vault.address);

    // Verify Privy auth guard on protected routes
    const unauthSnap = await apiFetch(webUrl, "/api/snapshot");
    assert.equal(unauthSnap.status, 401);

    const userToken = createLocalAuthToken(user.address, MASTER_KEY);
    const acmeToken = createLocalAuthToken(acmeOwner.address, MASTER_KEY);
    const datafeedToken = createLocalAuthToken(datafeedOwner.address, MASTER_KEY);

    const mismatchSnap = await apiFetch(
      webUrl,
      `/api/snapshot?owner=${acmeOwner.address}`,
      { token: userToken },
    );
    assert.equal(mismatchSnap.status, 403);

    console.log("✓ [1/11] Deployed contracts to Hardhat, applied Drizzle migrations, and booted Next.js Gateway + Webhook server");

    // -------------------------------------------------------------------------
    // SCENARIO 2: Mint 1,000 tUSD8 to User EOA with 0 ETH on User & Agent
    // -------------------------------------------------------------------------
    const mintHash = await relayerWallet.writeContract({
      address: mockUsd8.address,
      abi: mockUsd8Abi,
      functionName: "mint",
      args: [user.address, 1_000_000_000n],
    });
    await publicClient.waitForTransactionReceipt({ hash: mintHash });

    assert.equal(await publicClient.getBalance({ address: user.address }), 0n);
    assert.equal(await publicClient.getBalance({ address: agent.address }), 0n);
    assert.equal(
      await publicClient.readContract({
        address: mockUsd8.address,
        abi: mockUsd8Abi,
        functionName: "balanceOf",
        args: [user.address],
      }),
      1_000_000_000n,
    );
    console.log("✓ [2/11] Minted 1,000 tUSD8 to User EOA (0 ETH on User EOA & Agent Key)");

    // -------------------------------------------------------------------------
    // SCENARIO 3: Gasless EIP-3009 deposit (500 tUSD8) -> DB IN + on-chain balance
    // -------------------------------------------------------------------------
    const latestBlock = await publicClient.getBlock();
    const validBefore = latestBlock.timestamp + 3600n;
    const deadline = latestBlock.timestamp + 3600n;
    const salt = keccak256(toBytes(`e2e-deposit-${Date.now()}`));

    const eip3009Typed = buildDepositWithAuthorizationTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      token: mockUsd8.address,
      cardVault: vault.address,
      owner: user.address,
      amount: 500_000_000n,
      validAfter: 0n,
      validBefore,
      salt,
    });
    const eip3009Sig = await userWallet.signTypedData(eip3009Typed);

    const dep1 = await apiFetch<{
      txHash: string;
      treasury: { vaultBalanceBaseUnits: string };
      entry: { kind: string; totalBaseUnits: string };
    }>(webUrl, "/api/relay/deposit", {
      token: userToken,
      body: {
        mode: "EIP3009",
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        token: mockUsd8.address,
        owner: user.address,
        amount: "500000000",
        validAfter: "0",
        validBefore: validBefore.toString(),
        salt,
        signature: eip3009Sig,
      },
    });
    assert.equal(dep1.status, 200);
    assert.equal(dep1.json.treasury.vaultBalanceBaseUnits, "500000000");
    assert.equal(dep1.json.entry.kind, "TREASURY_DEPOSIT");

    const ledgerRes3 = await db.$pool.query<{ direction: string; kind: string }>(
      `SELECT direction, kind FROM ledger_events WHERE chain_id = $1 AND owner_address = $2`,
      [LOCAL_HARDHAT_CHAIN_ID, user.address],
    );
    assert.equal(ledgerRes3.rows.length, 1);
    assert.equal(ledgerRes3.rows[0].direction, "IN");
    console.log("✓ [3/11] Gasless EIP-3009 deposit (500 tUSD8) verified on-chain + ledger_events IN");

    // -------------------------------------------------------------------------
    // SCENARIO 4: Gasless EIP-2612 deposit (50 tUSD8) -> balance == 550 tUSD8
    // -------------------------------------------------------------------------
    const permitNonce = await publicClient.readContract({
      address: mockUsd8.address,
      abi: mockUsd8Abi,
      functionName: "nonces",
      args: [user.address],
    });
    const permitTyped = buildEip2612PermitTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      token: mockUsd8.address,
      owner: user.address,
      spender: vault.address,
      value: 50_000_000n,
      nonce: permitNonce,
      deadline,
    });
    const permitSig = await userWallet.signTypedData(permitTyped);

    const dep2 = await apiFetch<{
      treasury: { vaultBalanceBaseUnits: string };
    }>(webUrl, "/api/relay/deposit", {
      token: userToken,
      body: {
        mode: "EIP2612",
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        token: mockUsd8.address,
        owner: user.address,
        amount: "50000000",
        deadline: deadline.toString(),
        signature: permitSig,
      },
    });
    assert.equal(dep2.status, 200);
    assert.equal(dep2.json.treasury.vaultBalanceBaseUnits, "550000000");
    assert.equal(
      await publicClient.readContract({
        address: vault.address,
        abi: cardVaultAbi,
        functionName: "treasuryBalance",
        args: [user.address, mockUsd8.address],
      }),
      550_000_000n,
    );
    console.log("✓ [4/11] Gasless EIP-2612 deposit (50 tUSD8) verified: Treasury == 550 tUSD8");

    // -------------------------------------------------------------------------
    // SCENARIO 5: Register @acmesaas & @datafeed + live webhook + kyrin_sk_ API key
    // -------------------------------------------------------------------------
    async function registerMerchantViaGateway(params: {
      handle: string;
      owner: typeof acmeOwner;
      wallet: typeof acmeWallet;
      token: string;
    }) {
      const prep = await apiFetch<{
        quoteSignerAddress: Address;
        handleHash: Hex;
        normalizedHandle: string;
        nonce: string;
        sealedQuoteKey: string;
      }>(webUrl, "/api/merchant/prepare", {
        token: params.token,
        body: {
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          ownerAddress: params.owner.address,
          handle: params.handle,
        },
      });
      assert.equal(prep.status, 200);

      const regTyped = buildRegisterMerchantTypedData({
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        merchantRegistry: registry.address,
        owner: params.owner.address,
        handle: params.handle,
        payoutAddress: params.owner.address,
        quoteSigner: prep.json.quoteSignerAddress,
        preferredToken: mockUsd8.address,
        nonce: BigInt(prep.json.nonce),
        deadline,
      });
      const regSig = await params.wallet.signTypedData(regTyped);

      const regRes = await apiFetch<{
        txHash: string;
        merchant: {
          handle: string;
          handleHash: string;
          webhookSecret: string;
          webhookUrl: string;
        };
      }>(webUrl, "/api/relay/merchant", {
        token: params.token,
        body: {
          action: "REGISTER",
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          owner: params.owner.address,
          handle: params.handle,
          payoutAddress: params.owner.address,
          quoteSigner: prep.json.quoteSignerAddress,
          preferredToken: mockUsd8.address,
          deadline: deadline.toString(),
          signature: regSig,
          sealedQuoteKey: prep.json.sealedQuoteKey,
          webhookUrl,
        },
      });
      assert.equal(regRes.status, 200);
      webhookSecretsByHandle.set(
        regRes.json.merchant.handle,
        regRes.json.merchant.webhookSecret,
      );
      return regRes.json.merchant;
    }

    const acmeMerchant = await registerMerchantViaGateway({
      handle: "@acmesaas",
      owner: acmeOwner,
      wallet: acmeWallet,
      token: acmeToken,
    });
    const datafeedMerchant = await registerMerchantViaGateway({
      handle: "@datafeed",
      owner: datafeedOwner,
      wallet: datafeedWallet,
      token: datafeedToken,
    });
    assert.equal(acmeMerchant.handle, "acmesaas");
    assert.equal(datafeedMerchant.handle, "datafeed");

    const keyRes = await apiFetch<{
      record: { id: string; keyPrefix: string };
      rawSecretOnce: string;
    }>(webUrl, "/api/merchant/keys", {
      token: acmeToken,
      body: { label: "Acme CI Key" },
    });
    assert.equal(keyRes.status, 201);
    assert.ok(keyRes.json.rawSecretOnce.startsWith("kyrin_sk_"));
    const acmeApiKey = keyRes.json.rawSecretOnce;

    console.log("✓ [5/11] Registered @acmesaas & @datafeed with live webhook & issued kyrin_sk_ API key");

    // -------------------------------------------------------------------------
    // SCENARIO 6: Issue Human Card & Agent Card via /api/relay/card
    // -------------------------------------------------------------------------
    const vaultNonce0 = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const humanIssueTyped = buildIssueCardTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vault.address,
      owner: user.address,
      signer: user.address,
      token: mockUsd8.address,
      cardType: "HUMAN",
      maxPerTx: 50_000_000n,
      dailyLimit: 200_000_000n,
      totalLimit: 500_000_000n,
      expiresAt: 0n,
      allowlistEnabled: false,
      initialAllowlist: [],
      nonce: vaultNonce0,
      deadline,
    });
    const humanIssueSig = await userWallet.signTypedData(humanIssueTyped);
    const humanCardRes = await apiFetch<{ card: { id: string; cardType: string } }>(
      webUrl,
      "/api/relay/card",
      {
        token: userToken,
        body: {
          action: "ISSUE_CARD",
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          owner: user.address,
          deadline: deadline.toString(),
          signature: humanIssueSig,
          params: {
            signer: user.address,
            token: mockUsd8.address,
            cardType: "HUMAN",
            maxPerTx: "50000000",
            dailyLimit: "200000000",
            totalLimit: "500000000",
            expiresAt: "0",
            allowlistEnabled: false,
            initialAllowlist: [],
            label: "Founder Human Card",
            allowlistHandles: [],
          },
        },
      },
    );
    assert.equal(humanCardRes.status, 200);
    const humanCardId = humanCardRes.json.card.id as Hex;

    // Issue Agent Card with maxPerTx=1.50, dailyLimit=1.80, totalLimit=10.00, allowlist=["@datafeed"]
    const datafeedHash = computeHandleHash("@datafeed").toLowerCase() as Hex;
    const vaultNonce1 = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const agentIssueTyped = buildIssueCardTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vault.address,
      owner: user.address,
      signer: agent.address,
      token: mockUsd8.address,
      cardType: "AGENT",
      maxPerTx: 1_500_000n,
      dailyLimit: 1_800_000n,
      totalLimit: 10_000_000n,
      expiresAt: 0n,
      allowlistEnabled: true,
      initialAllowlist: [datafeedHash],
      nonce: vaultNonce1,
      deadline,
    });
    const agentIssueSig = await userWallet.signTypedData(agentIssueTyped);
    const agentCardRes = await apiFetch<{
      card: { id: string; cardType: string; merchantAllowlist: string[] };
    }>(webUrl, "/api/relay/card", {
      token: userToken,
      body: {
        action: "ISSUE_CARD",
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        owner: user.address,
        deadline: deadline.toString(),
        signature: agentIssueSig,
        params: {
          signer: agent.address,
          token: mockUsd8.address,
          cardType: "AGENT",
          maxPerTx: "1500000",
          dailyLimit: "1800000",
          totalLimit: "10000000",
          expiresAt: "0",
          allowlistEnabled: true,
          initialAllowlist: [datafeedHash],
          label: "Research Agent Card",
          allowlistHandles: ["@datafeed"],
        },
      },
    });
    assert.equal(agentCardRes.status, 200);
    assert.deepEqual(agentCardRes.json.card.merchantAllowlist, ["datafeed"]);
    const agentCardId = agentCardRes.json.card.id as Hex;

    const dbCardCheck = await db.$pool.query<{ allowlist_handles: string[] }>(
      `SELECT allowlist_handles FROM virtual_cards WHERE chain_id = $1 AND card_id = $2`,
      [LOCAL_HARDHAT_CHAIN_ID, agentCardId],
    );
    assert.deepEqual(dbCardCheck.rows[0]?.allowlist_handles, ["datafeed"]);
    console.log("✓ [6/11] Issued Human Card & Agent Card with JSONB @datafeed allowlist mirror");

    // -------------------------------------------------------------------------
    // SCENARIO 7: External Merchant POST /api/v1/charges (10.00 tUSD8 -> 10.05 total)
    // -------------------------------------------------------------------------
    const chargeRes = await apiFetch<{
      charge: {
        chargeId: string;
        subtotalBaseUnits: string;
        platformFeeBaseUnits: string;
        totalBaseUnits: string;
      };
      checkoutUrl: string;
    }>(webUrl, "/api/v1/charges", {
      token: acmeApiKey,
      body: {
        amountBaseUnits: "10000000",
        description: "Acme SaaS Pro Plan",
        expiresInSeconds: 900,
      },
    });
    assert.equal(chargeRes.status, 201);
    assert.equal(chargeRes.json.charge.subtotalBaseUnits, "10000000");
    assert.equal(chargeRes.json.charge.platformFeeBaseUnits, "50000");
    assert.equal(chargeRes.json.charge.totalBaseUnits, "10050000");
    const acmeChargeId = chargeRes.json.charge.chargeId as Hex;

    const publicChargeRead = await apiFetch<{
      verification: { verifiedOnChain: boolean; handle: string };
    }>(webUrl, `/api/v1/charges/${acmeChargeId}`);
    assert.equal(publicChargeRead.status, 200);
    assert.equal(publicChargeRead.json.verification.verifiedOnChain, true);
    console.log("✓ [7/11] External merchant POST /api/v1/charges created 10.00 + 0.05 = 10.05 tUSD8 Charge");

    // -------------------------------------------------------------------------
    // SCENARIO 8: Human Checkout settlement (POST /api/relay/settle) + live HMAC webhook
    // -------------------------------------------------------------------------
    const relayerFeeBefore = await publicClient.readContract({
      address: mockUsd8.address,
      abi: mockUsd8Abi,
      functionName: "balanceOf",
      args: [relayer.address],
    });

    const humanIntentTyped = buildCardSpendIntentTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vault.address,
      cardId: humanCardId,
      chargeId: acmeChargeId,
      amount: 10_000_000n,
      maxFee: 50_000n,
      deadline,
      nonce: 0n,
    });
    const humanCardSig = await userWallet.signTypedData(humanIntentTyped);

    const settleHuman = await apiFetch<{
      ok: boolean;
      charge: { status: string };
      treasury: { vaultBalanceBaseUnits: string };
      webhook?: { httpStatus: number };
    }>(webUrl, "/api/relay/settle", {
      token: userToken,
      body: {
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        chargeId: acmeChargeId,
        intent: {
          cardId: humanCardId,
          chargeId: acmeChargeId,
          amount: "10000000",
          maxFee: "50000",
          deadline: deadline.toString(),
          nonce: "0",
        },
        cardSignature: humanCardSig,
      },
    });
    assert.equal(settleHuman.status, 200);
    assert.equal(settleHuman.json.ok, true);
    assert.equal(settleHuman.json.charge.status, "SETTLED");
    assert.equal(settleHuman.json.treasury.vaultBalanceBaseUnits, "539950000");
    assert.equal(settleHuman.json.webhook?.httpStatus, 200);

    assert.equal(
      await publicClient.readContract({
        address: mockUsd8.address,
        abi: mockUsd8Abi,
        functionName: "balanceOf",
        args: [acmeOwner.address],
      }),
      10_000_000n,
    );
    const relayerFeeAfter = await publicClient.readContract({
      address: mockUsd8.address,
      abi: mockUsd8Abi,
      functionName: "balanceOf",
      args: [relayer.address],
    });
    assert.equal(relayerFeeAfter - relayerFeeBefore, 50_000n);
    assert.equal(receivedWebhooks.length, 1);
    assert.equal(receivedWebhooks[0].signatureValid, true);
    assert.equal(receivedWebhooks[0].parsed.event, "charge.settled");
    console.log("✓ [8/11] Human Checkout settled 10.00 payout + 0.05 fee, DB SETTLED, live HMAC webhook 200");

    // -------------------------------------------------------------------------
    // SCENARIO 9: AI Agent x402 (GET /api/demo-merchant/insight) + idempotent retry
    // -------------------------------------------------------------------------
    const insightUrl = `${webUrl}/api/demo-merchant/insight`;
    const x402Result = await runAgentX402Request({
      agentPrivateKey: agentPk,
      cardId: agentCardId,
      targetUrl: insightUrl,
      maxBudgetBaseUnits: 1_000_000n,
      rpcUrl: HARDHAT_RPC_URL,
      cardVaultAddress: vault.address,
    });
    assert.equal(x402Result.status, 200);
    assert.equal(x402Result.paymentRequired?.scheme, "kyrin-card-exact");
    assert.equal(x402Result.paymentResponse?.settledTotal, "502500");
    assert.equal((x402Result.body as { ok: boolean; idempotent: boolean }).ok, true);
    assert.equal((x402Result.body as { idempotent: boolean }).idempotent, false);
    assert.equal(receivedWebhooks.length, 2);
    assert.equal(receivedWebhooks[1].signatureValid, true);

    assert.equal(
      await publicClient.readContract({
        address: vault.address,
        abi: cardVaultAbi,
        functionName: "treasuryBalance",
        args: [user.address, mockUsd8.address],
      }),
      539_447_500n,
    );
    assert.equal(await publicClient.getBalance({ address: agent.address }), 0n);

    // Idempotent retry using exact same PAYMENT-SIGNATURE -> 200 with zero second charge & 0 gas
    const nonceBeforeRetry = await publicClient.getTransactionCount({
      address: relayer.address,
    });
    const retryResult = await runAgentX402Request({
      agentPrivateKey: agentPk,
      cardId: agentCardId,
      targetUrl: insightUrl,
      maxBudgetBaseUnits: 1_000_000n,
      rpcUrl: HARDHAT_RPC_URL,
      reusePaymentSignatureHeader: x402Result.paymentSignatureHeader,
    });
    assert.equal(retryResult.status, 200);
    assert.equal((retryResult.body as { idempotent: boolean }).idempotent, true);
    assert.equal(
      retryResult.paymentResponse?.txHash,
      x402Result.paymentResponse?.txHash,
    );
    assert.equal(
      await publicClient.getTransactionCount({ address: relayer.address }),
      nonceBeforeRetry,
    );
    assert.equal(
      await publicClient.readContract({
        address: vault.address,
        abi: cardVaultAbi,
        functionName: "treasuryBalance",
        args: [user.address, mockUsd8.address],
      }),
      539_447_500n,
    );
    console.log("✓ [9/11] AI Agent x402 settled 402 -> 200 + PAYMENT-RESPONSE + idempotent retry (0 extra charge/gas)");

    // -------------------------------------------------------------------------
    // SCENARIO 10: Guardrail Matrix (0 gas spent, Treasury untouched, BLOCKED logged)
    // -------------------------------------------------------------------------
    const assertZeroGasBlocked = async (
      label: string,
      expectedCode: string,
      fn: () => Promise<{ status: number; json: { errorCode?: string } }>,
    ) => {
      const nonceBefore = await publicClient.getTransactionCount({
        address: relayer.address,
      });
      const balBefore = await publicClient.readContract({
        address: vault.address,
        abi: cardVaultAbi,
        functionName: "treasuryBalance",
        args: [user.address, mockUsd8.address],
      });
      const res = await fn();
      assert.ok(
        res.status === 402 || res.status === 403,
        `${label}: expected HTTP 402/403, got ${res.status}`,
      );
      assert.equal(
        res.json.errorCode,
        expectedCode,
        `${label}: expected errorCode=${expectedCode}, got ${res.json.errorCode}`,
      );
      assert.equal(
        await publicClient.getTransactionCount({ address: relayer.address }),
        nonceBefore,
        `${label}: relayer spent gas on blocked call!`,
      );
      assert.equal(
        await publicClient.readContract({
          address: vault.address,
          abi: cardVaultAbi,
          functionName: "treasuryBalance",
          args: [user.address, mockUsd8.address],
        }),
        balBefore,
        `${label}: treasury balance changed on blocked call!`,
      );
    };

    // 10a. ChargeAlreadySettled (different card trying settled acmeChargeId)
    await assertZeroGasBlocked(
      "ChargeAlreadySettled",
      "ChargeAlreadySettled",
      async () => {
        const sig = await agent.signTypedData(
          buildCardSpendIntentTypedData({
            chainId: LOCAL_HARDHAT_CHAIN_ID,
            cardVault: vault.address,
            cardId: agentCardId,
            chargeId: acmeChargeId,
            amount: 10_000_000n,
            maxFee: 50_000n,
            deadline,
            nonce: 1n,
          }),
        );
        return apiFetch<{ errorCode?: string }>(webUrl, "/api/relay/settle", {
          token: userToken,
          body: {
            chainId: LOCAL_HARDHAT_CHAIN_ID,
            chargeId: acmeChargeId,
            intent: {
              cardId: agentCardId,
              chargeId: acmeChargeId,
              amount: "10000000",
              maxFee: "50000",
              deadline: deadline.toString(),
              nonce: "1",
            },
            cardSignature: sig,
          },
        });
      },
    );

    // 10b. MerchantNotAllowed (Agent Card allowlisted to @datafeed vs @acmesaas)
    const acmeSmall = await apiFetch<{
      charge: { chargeId: string; platformFeeBaseUnits: string };
    }>(webUrl, "/api/v1/charges", {
      token: acmeApiKey,
      body: {
        amountBaseUnits: "500000",
        description: "Acme blocked merchant test",
        expiresInSeconds: 900,
      },
    });
    assert.equal(acmeSmall.status, 201);
    const acmeSmallId = acmeSmall.json.charge.chargeId as Hex;

    await assertZeroGasBlocked(
      "MerchantNotAllowed",
      "MerchantNotAllowed",
      async () => {
        const sig = await agent.signTypedData(
          buildCardSpendIntentTypedData({
            chainId: LOCAL_HARDHAT_CHAIN_ID,
            cardVault: vault.address,
            cardId: agentCardId,
            chargeId: acmeSmallId,
            amount: 500_000n,
            maxFee: BigInt(acmeSmall.json.charge.platformFeeBaseUnits),
            deadline,
            nonce: 1n,
          }),
        );
        return apiFetch<{ errorCode?: string }>(webUrl, "/api/relay/settle", {
          token: userToken,
          body: {
            chainId: LOCAL_HARDHAT_CHAIN_ID,
            chargeId: acmeSmallId,
            intent: {
              cardId: agentCardId,
              chargeId: acmeSmallId,
              amount: "500000",
              maxFee: acmeSmall.json.charge.platformFeeBaseUnits,
              deadline: deadline.toString(),
              nonce: "1",
            },
            cardSignature: sig,
          },
        });
      },
    );

    // 10c. MaxPerTxExceeded (1.60 tUSD8 > 1.50 maxPerTx)
    await assertZeroGasBlocked("MaxPerTxExceeded", "MaxPerTxExceeded", async () => {
      const r = await runAgentX402Request({
        agentPrivateKey: agentPk,
        cardId: agentCardId,
        targetUrl: `${insightUrl}?amount=1600000`,
        maxBudgetBaseUnits: 5_000_000n,
        rpcUrl: HARDHAT_RPC_URL,
      });
      return { status: r.status, json: r.body as { errorCode?: string } };
    });

    // 10d. DailyLimitExceeded (1.40 tUSD8 <= 1.50 maxPerTx, > remaining ~1.2975 today)
    await assertZeroGasBlocked(
      "DailyLimitExceeded",
      "DailyLimitExceeded",
      async () => {
        const r = await runAgentX402Request({
          agentPrivateKey: agentPk,
          cardId: agentCardId,
          targetUrl: `${insightUrl}?amount=1400000`,
          maxBudgetBaseUnits: 5_000_000n,
          rpcUrl: HARDHAT_RPC_URL,
        });
        return { status: r.status, json: r.body as { errorCode?: string } };
      },
    );

    // 10e. Freeze -> CardFrozen -> Unfreeze -> Success
    const freezeNonce = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const freezeSig = await userWallet.signTypedData(
      buildSetCardFrozenTypedData({
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        cardVault: vault.address,
        owner: user.address,
        cardId: agentCardId,
        frozen: true,
        nonce: freezeNonce,
        deadline,
      }),
    );
    const freezeRes = await apiFetch<{ card: { frozen: boolean } }>(
      webUrl,
      "/api/relay/card",
      {
        token: userToken,
        body: {
          action: "SET_FROZEN",
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          owner: user.address,
          cardId: agentCardId,
          frozen: true,
          deadline: deadline.toString(),
          signature: freezeSig,
        },
      },
    );
    assert.equal(freezeRes.status, 200);
    assert.equal(freezeRes.json.card.frozen, true);

    await assertZeroGasBlocked("CardFrozen", "CardFrozen", async () => {
      const r = await runAgentX402Request({
        agentPrivateKey: agentPk,
        cardId: agentCardId,
        targetUrl: insightUrl,
        maxBudgetBaseUnits: 1_000_000n,
        rpcUrl: HARDHAT_RPC_URL,
      });
      return { status: r.status, json: r.body as { errorCode?: string } };
    });

    const unfreezeNonce = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const unfreezeSig = await userWallet.signTypedData(
      buildSetCardFrozenTypedData({
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        cardVault: vault.address,
        owner: user.address,
        cardId: agentCardId,
        frozen: false,
        nonce: unfreezeNonce,
        deadline,
      }),
    );
    const unfreezeRes = await apiFetch<{ card: { frozen: boolean } }>(
      webUrl,
      "/api/relay/card",
      {
        token: userToken,
        body: {
          action: "SET_FROZEN",
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          owner: user.address,
          cardId: agentCardId,
          frozen: false,
          deadline: deadline.toString(),
          signature: unfreezeSig,
        },
      },
    );
    assert.equal(unfreezeRes.status, 200);
    assert.equal(unfreezeRes.json.card.frozen, false);

    const postUnfreeze = await runAgentX402Request({
      agentPrivateKey: agentPk,
      cardId: agentCardId,
      targetUrl: insightUrl,
      maxBudgetBaseUnits: 1_000_000n,
      rpcUrl: HARDHAT_RPC_URL,
    });
    assert.equal(postUnfreeze.status, 200);
    assert.equal((postUnfreeze.body as { ok: boolean }).ok, true);

    // 10f. Revoke -> CardRevoked
    const revokeAgentNonce = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const revokeAgentSig = await userWallet.signTypedData(
      buildRevokeCardTypedData({
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        cardVault: vault.address,
        owner: user.address,
        cardId: agentCardId,
        nonce: revokeAgentNonce,
        deadline,
      }),
    );
    const revokeAgentRes = await apiFetch<{ card: { revoked: boolean } }>(
      webUrl,
      "/api/relay/card",
      {
        token: userToken,
        body: {
          action: "REVOKE_CARD",
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          owner: user.address,
          cardId: agentCardId,
          deadline: deadline.toString(),
          signature: revokeAgentSig,
        },
      },
    );
    assert.equal(revokeAgentRes.status, 200);
    assert.equal(revokeAgentRes.json.card.revoked, true);

    await assertZeroGasBlocked("CardRevoked", "CardRevoked", async () => {
      const r = await runAgentX402Request({
        agentPrivateKey: agentPk,
        cardId: agentCardId,
        targetUrl: insightUrl,
        maxBudgetBaseUnits: 1_000_000n,
        rpcUrl: HARDHAT_RPC_URL,
      });
      return { status: r.status, json: r.body as { errorCode?: string } };
    });

    console.log("✓ [10/11] Guardrail Matrix verified (0 gas, Treasury intact, all BLOCKED rows logged)");

    // -------------------------------------------------------------------------
    // SCENARIO 11: Withdraw Treasury while cards revoked + direct deposit + ?sync=1 + analytics
    // -------------------------------------------------------------------------
    // Also revoke Human Card so ALL user cards are revoked before withdrawal
    const revokeHumanNonce = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const revokeHumanSig = await userWallet.signTypedData(
      buildRevokeCardTypedData({
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        cardVault: vault.address,
        owner: user.address,
        cardId: humanCardId,
        nonce: revokeHumanNonce,
        deadline,
      }),
    );
    const revokeHumanRes = await apiFetch<{ card: { revoked: boolean } }>(
      webUrl,
      "/api/relay/card",
      {
        token: userToken,
        body: {
          action: "REVOKE_CARD",
          chainId: LOCAL_HARDHAT_CHAIN_ID,
          owner: user.address,
          cardId: humanCardId,
          deadline: deadline.toString(),
          signature: revokeHumanSig,
        },
      },
    );
    assert.equal(revokeHumanRes.status, 200);
    assert.equal(revokeHumanRes.json.card.revoked, true);

    const withdrawNonce = await publicClient.readContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const withdrawAmount = 25_000_000n;
    const withdrawSig = await userWallet.signTypedData(
      buildWithdrawTreasuryTypedData({
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        cardVault: vault.address,
        owner: user.address,
        token: mockUsd8.address,
        to: user.address,
        amount: withdrawAmount,
        nonce: withdrawNonce,
        deadline,
      }),
    );
    const withdrawRes = await apiFetch<{
      entry: { kind: string; totalBaseUnits: string };
      treasury: { vaultBalanceBaseUnits: string };
    }>(webUrl, "/api/relay/card", {
      token: userToken,
      body: {
        action: "WITHDRAW_TREASURY",
        chainId: LOCAL_HARDHAT_CHAIN_ID,
        owner: user.address,
        token: mockUsd8.address,
        to: user.address,
        amount: withdrawAmount.toString(),
        deadline: deadline.toString(),
        signature: withdrawSig,
      },
    });
    assert.equal(withdrawRes.status, 200);
    assert.equal(withdrawRes.json.entry.kind, "TREASURY_WITHDRAW");
    const balanceAfterWithdraw = BigInt(
      withdrawRes.json.treasury.vaultBalanceBaseUnits,
    );

    // Direct on-chain CardVault.deposit bypassing API -> Hybrid Indexer (?sync=1) reconciles it
    const fundGasTx = await relayerWallet.sendTransaction({
      to: user.address,
      value: 50_000_000_000_000_000n,
    });
    await publicClient.waitForTransactionReceipt({ hash: fundGasTx });

    const directAmount = 15_000_000n;
    const approveTx = await userWallet.writeContract({
      address: mockUsd8.address,
      abi: mockUsd8Abi,
      functionName: "approve",
      args: [vault.address, directAmount],
    });
    await publicClient.waitForTransactionReceipt({ hash: approveTx });

    const directDepositTx = await userWallet.writeContract({
      address: vault.address,
      abi: cardVaultAbi,
      functionName: "deposit",
      args: [mockUsd8.address, directAmount],
    });
    await publicClient.waitForTransactionReceipt({ hash: directDepositTx });

    const syncedSnap = await apiFetch<{
      treasury: { vaultBalanceBaseUnits: string };
      moneyFlow: Array<{ kind: string; txHash?: string }>;
    }>(webUrl, "/api/snapshot?sync=1", { token: userToken });
    assert.equal(syncedSnap.status, 200);
    assert.equal(
      BigInt(syncedSnap.json.treasury.vaultBalanceBaseUnits),
      balanceAfterWithdraw + directAmount,
    );
    assert.ok(
      syncedSnap.json.moneyFlow.some(
        (m) =>
          m.kind === "TREASURY_DEPOSIT" &&
          m.txHash?.toLowerCase() === directDepositTx.toLowerCase(),
      ),
      "Hybrid Indexer must reconcile direct on-chain CardVault.deposit",
    );

    // Verify paginated cards, BLOCKED transactions, overview analytics, and merchant analytics
    const [cardsRes, blockedTxRes, overviewRes, merchantAnalyticsRes] =
      await Promise.all([
        apiFetch<{ cards: unknown[]; total: number }>(
          webUrl,
          "/api/cards?limit=8",
          { token: userToken },
        ),
        apiFetch<{
          entries: Array<{ status: string; errorCode?: string }>;
          summary: { declinedCount: number };
        }>(webUrl, "/api/transactions?direction=BLOCKED", { token: userToken }),
        apiFetch<{
          labels: string[];
          totalSettledCount: number;
          totalDeclinedCount: number;
        }>(webUrl, "/api/overview/analytics?range=7d", { token: userToken }),
        apiFetch<{
          labels: string[];
          netIncomeBaseUnits: string;
          settledCount: number;
        }>(webUrl, "/api/merchant/analytics?range=7d", { token: acmeToken }),
      ]);

    assert.equal(cardsRes.status, 200);
    assert.equal(cardsRes.json.cards.length, 2);
    assert.equal(blockedTxRes.status, 200);
    assert.ok(blockedTxRes.json.entries.length >= 6);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.json.labels.length, 7);
    assert.ok(overviewRes.json.totalSettledCount >= 3);
    assert.ok(overviewRes.json.totalDeclinedCount >= 6);
    assert.equal(merchantAnalyticsRes.status, 200);
    assert.equal(merchantAnalyticsRes.json.labels.length, 7);
    assert.equal(merchantAnalyticsRes.json.netIncomeBaseUnits, "10000000");
    assert.equal(merchantAnalyticsRes.json.settledCount, 1);

    // Exercise /api/balance, /api/cards/[cardId], /api/merchant/profile, and /api/merchant/keys/[keyId] revocation
    const [balRes, cardDetailRes, merchantProfRes, keysListRes] =
      await Promise.all([
        apiFetch<{ vaultBalanceBaseUnits: string }>(webUrl, "/api/balance", {
          token: userToken,
        }),
        apiFetch<{ card: { id: string; revoked: boolean }; transactions: unknown[] }>(
          webUrl,
          `/api/cards/${agentCardId}`,
          { token: userToken },
        ),
        apiFetch<{ merchant: { handle: string } }>(
          webUrl,
          "/api/merchant/profile",
          { token: acmeToken },
        ),
        apiFetch<{ apiKeys: Array<{ id: string }> }>(
          webUrl,
          "/api/merchant/keys",
          { token: acmeToken },
        ),
      ]);
    assert.equal(balRes.status, 200);
    assert.equal(
      BigInt(balRes.json.vaultBalanceBaseUnits),
      balanceAfterWithdraw + directAmount,
    );
    assert.equal(cardDetailRes.status, 200);
    assert.equal(cardDetailRes.json.card.revoked, true);
    assert.ok(cardDetailRes.json.transactions.length >= 1);
    assert.equal(merchantProfRes.status, 200);
    assert.equal(merchantProfRes.json.merchant.handle, "acmesaas");
    assert.equal(keysListRes.status, 200);
    assert.equal(keysListRes.json.apiKeys.length, 1);

    const patchProf = await apiFetch<{ merchant: { webhookUrl: string } }>(
      webUrl,
      "/api/merchant/profile",
      {
        method: "PATCH",
        token: acmeToken,
        body: { webhookUrl: `${webhookUrl}?v=2` },
      },
    );
    assert.equal(patchProf.status, 200);
    assert.equal(patchProf.json.merchant.webhookUrl, `${webhookUrl}?v=2`);

    const revokeKeyRes = await apiFetch<{ record: { revokedAt: string | null } }>(
      webUrl,
      `/api/merchant/keys/${keyRes.json.record.id}`,
      { method: "DELETE", token: acmeToken },
    );
    assert.equal(revokeKeyRes.status, 200);
    assert.ok(revokeKeyRes.json.record.revokedAt !== null);

    const revokedChargeAttempt = await apiFetch(webUrl, "/api/v1/charges", {
      token: acmeApiKey,
      body: { amountBaseUnits: "500000", description: "Should fail 401" },
    });
    assert.equal(revokedChargeAttempt.status, 401);

    // Sanity check unused randomBytes / quotePlatformFee import usage cleanly
    assert.ok(quotePlatformFee(10_000_000n, 50) === 50_000n);
    assert.equal(randomBytes(4).length, 4);

    console.log("✓ [11/11] Withdraw while cards revoked + direct deposit ?sync=1 reconciliation + analytics & key revocation verified");
    console.log("\nALL 11 LOCAL E2E SCENARIOS PASSED!");
  } finally {
    if (webhookServer) {
      await new Promise<void>((resolve) => webhookServer!.close(() => resolve()));
    }
    killProcessGroup(nextProc);
    killProcessGroup(hardhatProc);
    await db.$pool.end().catch(() => undefined);
    await closeDb().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error("[e2e-local] FAILED:", err);
  process.exit(1);
});
