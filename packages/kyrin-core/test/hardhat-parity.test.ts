import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import test from "node:test";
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
import { privateKeyToAccount } from "viem/accounts";
import {
  LOCAL_HARDHAT_CHAIN_ID,
  buildCardSpendIntentTypedData,
  buildChargeQuoteTypedData,
  buildDepositWithAuthorizationTypedData,
  buildEip2612PermitTypedData,
  buildIssueCardTypedData,
  buildRegisterMerchantTypedData,
  buildRevokeCardTypedData,
  buildSetCardFrozenTypedData,
  buildSetCardMerchantAllowlistTypedData,
  buildUpdateMerchantTypedData,
  buildWithdrawTreasuryTypedData,
  cardVaultAbi,
  computeDepositAuthorizationNonce,
  computeHandleHash,
  decodeKyrinError,
  ecdsaVerifierAbi,
  localHardhat,
  merchantRegistryAbi,
  mockUsd8Abi,
  normalizeHandle,
  predictCardId,
  quotePlatformFee,
  splitSignature,
} from "../src/index";
import {
  apiKeys,
  charges,
  closeDb,
  createDb,
  indexerCursors,
  ledgerEvents,
  merchants,
  runMigrationsAndSeedAssets,
  syncChainEvents,
  virtualCards,
} from "../src/db/index";
import { and, eq } from "drizzle-orm";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

const TEST_DB_URL =
  process.env.DATABASE_URL ?? "postgresql://kyrin:kyrin@localhost:54329/kyrin";

// Standard Hardhat deterministic test keys (never used outside local test node)
const HARDHAT_PK_0: Hex =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const HARDHAT_PK_1: Hex =
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";
const HARDHAT_PK_2: Hex =
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a";
const HARDHAT_PK_3: Hex =
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6";

function loadBytecode(relPath: string): Hex {
  const full = path.join(REPO_ROOT, "contracts/artifacts/src", relPath);
  const json = JSON.parse(readFileSync(full, "utf8")) as { bytecode: Hex };
  return json.bytecode;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Failed to bind ephemeral port")));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForRpc(rpcUrl: string, timeoutMs = 20_000) {
  const client = createPublicClient({
    chain: { ...localHardhat, rpcUrls: { default: { http: [rpcUrl] } } },
    transport: http(rpcUrl),
    cacheTime: 0,
  });
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await client.getBlockNumber();
      return client;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`Timed out waiting for Hardhat RPC at ${rpcUrl}`);
}

test("live Hardhat Shanghai EVM parity for EIP-712/3009/2612 builders, nonces, fee math, error decoding, and Hybrid Indexer", async () => {
  const port = await getFreePort();
  const rpcUrl = `http://127.0.0.1:${port}`;

  const nodeProc = spawn(
    "pnpm",
    ["--filter", "contracts", "exec", "hardhat", "node", "--port", String(port), "--hostname", "127.0.0.1"],
    {
      cwd: REPO_ROOT,
      stdio: "ignore",
      detached: true,
    },
  );

  const db = createDb(TEST_DB_URL);

  try {
    const publicClient = await waitForRpc(rpcUrl);
    const chain = {
      ...localHardhat,
      rpcUrls: { default: { http: [rpcUrl] } },
    };

    const relayer = privateKeyToAccount(HARDHAT_PK_0);
    const owner = privateKeyToAccount(HARDHAT_PK_1);
    const merchantOwner = privateKeyToAccount(HARDHAT_PK_2);
    const agentSigner = privateKeyToAccount(HARDHAT_PK_3);

    const makeWallet = (account: ReturnType<typeof privateKeyToAccount>) =>
      createWalletClient({ account, chain, transport: http(rpcUrl) });

    const relayerWallet = makeWallet(relayer);
    const ownerWallet = makeWallet(owner);
    const merchantWallet = makeWallet(merchantOwner);
    const agentWallet = makeWallet(agentSigner);

    async function deploy(
      abi: Abi,
      bytecode: Hex,
      args: readonly unknown[],
    ): Promise<Address> {
      const hash = await relayerWallet.deployContract({
        abi,
        bytecode,
        args: [...args],
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      assert.ok(receipt.contractAddress);
      return getAddress(receipt.contractAddress);
    }

    const mockUsd8Addr = await deploy(
      mockUsd8Abi,
      loadBytecode("mocks/MockUSD8.sol/MockUSD8.json"),
      [],
    );
    const verifierAddr = await deploy(
      ecdsaVerifierAbi,
      loadBytecode("ECDSAVerifier.sol/ECDSAVerifier.json"),
      [],
    );
    const registryAddr = await deploy(
      merchantRegistryAbi,
      loadBytecode("MerchantRegistry.sol/MerchantRegistry.json"),
      [verifierAddr, relayer.address],
    );
    const vaultAddr = await deploy(
      cardVaultAbi,
      loadBytecode("CardVault.sol/CardVault.json"),
      [
        mockUsd8Addr,
        relayer.address,
        registryAddr,
        verifierAddr,
        zeroAddress,
        relayer.address,
      ],
    );

    const deployBlock = await publicClient.getBlockNumber();

    // 1. Handle normalization parity
    const [contractNorm, contractHash] = await publicClient.readContract({
      address: registryAddr,
      abi: merchantRegistryAbi,
      functionName: "normalizeHandle",
      args: ["@Acme-Live-01"],
    });
    assert.equal(normalizeHandle("@Acme-Live-01"), contractNorm);
    assert.equal(computeHandleHash("@Acme-Live-01"), contractHash);

    // 2. Register & Update Merchant via gasless *WithSig using @kyrin/core builders
    const block = await publicClient.getBlock();
    const deadline = block.timestamp + 3600n;
    const regNonce = await publicClient.readContract({
      address: registryAddr,
      abi: merchantRegistryAbi,
      functionName: "nonces",
      args: [merchantOwner.address],
    });

    const regTyped = buildRegisterMerchantTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      merchantRegistry: registryAddr,
      owner: merchantOwner.address,
      handle: "@Acme-Live-01",
      payoutAddress: merchantOwner.address,
      quoteSigner: merchantOwner.address,
      preferredToken: mockUsd8Addr,
      nonce: regNonce,
      deadline,
    });
    const regSig = await merchantWallet.signTypedData(regTyped);
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: registryAddr,
        abi: merchantRegistryAbi,
        functionName: "registerMerchantWithSig",
        args: [
          merchantOwner.address,
          "@Acme-Live-01",
          merchantOwner.address,
          merchantOwner.address,
          mockUsd8Addr,
          deadline,
          regSig,
        ],
      }),
    });

    const updTyped = buildUpdateMerchantTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      merchantRegistry: registryAddr,
      owner: merchantOwner.address,
      handleHash: contractHash,
      payoutAddress: merchantOwner.address,
      quoteSigner: merchantOwner.address,
      preferredToken: mockUsd8Addr,
      active: true,
      nonce: 1n,
      deadline,
    });
    const updSig = await merchantWallet.signTypedData(updTyped);
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: registryAddr,
        abi: merchantRegistryAbi,
        functionName: "updateMerchantWithSig",
        args: [
          merchantOwner.address,
          contractHash,
          merchantOwner.address,
          merchantOwner.address,
          mockUsd8Addr,
          true,
          deadline,
          updSig,
        ],
      }),
    });

    // 3. Mint MockUSD8 + EIP-3009 depositWithAuthorization + EIP-2612 depositWithPermit
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: mockUsd8Addr,
        abi: mockUsd8Abi,
        functionName: "mint",
        args: [owner.address, 200_000_000n],
      }),
    });

    const salt = keccak256(toBytes("eip3009-parity-salt"));
    const depositAmount1 = 50_000_000n;
    const expectedAuthNonce = computeDepositAuthorizationNonce(
      vaultAddr,
      owner.address,
      mockUsd8Addr,
      depositAmount1,
      salt,
    );
    const onChainAuthNonce = await publicClient.readContract({
      address: vaultAddr,
      abi: cardVaultAbi,
      functionName: "depositAuthorizationNonce",
      args: [owner.address, mockUsd8Addr, depositAmount1, salt],
    });
    assert.equal(expectedAuthNonce, onChainAuthNonce);

    const authTyped = buildDepositWithAuthorizationTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      token: mockUsd8Addr,
      cardVault: vaultAddr,
      owner: owner.address,
      amount: depositAmount1,
      validBefore: deadline,
      salt,
    });
    const authSig = splitSignature(await ownerWallet.signTypedData(authTyped));
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "depositWithAuthorization",
        args: [
          mockUsd8Addr,
          owner.address,
          depositAmount1,
          0n,
          deadline,
          salt,
          authSig.v,
          authSig.r,
          authSig.s,
        ],
      }),
    });

    const permitNonce = await publicClient.readContract({
      address: mockUsd8Addr,
      abi: mockUsd8Abi,
      functionName: "nonces",
      args: [owner.address],
    });
    const depositAmount2 = 30_000_000n;
    const permitTyped = buildEip2612PermitTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      token: mockUsd8Addr,
      owner: owner.address,
      spender: vaultAddr,
      value: depositAmount2,
      nonce: permitNonce,
      deadline,
    });
    const permitSig = splitSignature(await ownerWallet.signTypedData(permitTyped));
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "depositWithPermit",
        args: [
          mockUsd8Addr,
          owner.address,
          depositAmount2,
          deadline,
          permitSig.v,
          permitSig.r,
          permitSig.s,
        ],
      }),
    });

    assert.equal(
      await publicClient.readContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "treasuryBalance",
        args: [owner.address, mockUsd8Addr],
      }),
      80_000_000n,
    );

    // 4. IssueCard + Allowlist + Freeze + Unfreeze + Settle + Decode Revert + Revoke + Withdraw
    const expectedCardId = predictCardId(
      LOCAL_HARDHAT_CHAIN_ID,
      vaultAddr,
      owner.address,
      0n,
    );
    const onChainPredictedCardId = await publicClient.readContract({
      address: vaultAddr,
      abi: cardVaultAbi,
      functionName: "predictCardId",
      args: [owner.address, 0n],
    });
    assert.equal(expectedCardId, onChainPredictedCardId);

    const issueTyped = buildIssueCardTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      owner: owner.address,
      signer: agentSigner.address,
      token: mockUsd8Addr,
      cardType: "AGENT",
      maxPerTx: 15_000_000n,
      dailyLimit: 20_000_000n,
      totalLimit: 50_000_000n,
      expiresAt: 0n,
      allowlistEnabled: true,
      initialAllowlist: [],
      nonce: 0n,
      deadline,
    });
    const issueSig = await ownerWallet.signTypedData(issueTyped);
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "issueCardWithSig",
        args: [
          owner.address,
          {
            signer: agentSigner.address,
            token: mockUsd8Addr,
            cardType: 1,
            maxPerTx: 15_000_000n,
            dailyLimit: 20_000_000n,
            totalLimit: 50_000_000n,
            expiresAt: 0n,
            allowlistEnabled: true,
            initialAllowlist: [],
          },
          deadline,
          issueSig,
        ],
      }),
    });

    // Add merchant to allowlist via setCardMerchantAllowlistWithSig
    const allowTyped = buildSetCardMerchantAllowlistTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      owner: owner.address,
      cardId: expectedCardId,
      handles: [contractHash],
      allowed: true,
      nonce: 1n,
      deadline,
    });
    const allowSig = await ownerWallet.signTypedData(allowTyped);
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "setCardMerchantAllowlistWithSig",
        args: [owner.address, expectedCardId, [contractHash], true, deadline, allowSig],
      }),
    });

    // Freeze, confirm real simulated revert decodes to CardFrozen, then unfreeze
    const freezeTyped = buildSetCardFrozenTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      owner: owner.address,
      cardId: expectedCardId,
      frozen: true,
      nonce: 2n,
      deadline,
    });
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "setCardFrozenWithSig",
        args: [
          owner.address,
          expectedCardId,
          true,
          deadline,
          await ownerWallet.signTypedData(freezeTyped),
        ],
      }),
    });

    const chargeId = keccak256(toBytes("hardhat-parity-charge-1"));
    const chargeAmt = 10_000_000n;
    const expectedFee = quotePlatformFee(chargeAmt, 50);
    assert.equal(
      expectedFee,
      await publicClient.readContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "quoteFee",
        args: [chargeAmt],
      }),
    );

    const quoteTyped = buildChargeQuoteTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      chargeId,
      merchantHandleHash: contractHash,
      token: mockUsd8Addr,
      payoutAddress: merchantOwner.address,
      amount: chargeAmt,
      expiresAt: deadline,
    });
    const merchantSig = await merchantWallet.signTypedData(quoteTyped);

    const intentTyped = buildCardSpendIntentTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      cardId: expectedCardId,
      chargeId,
      amount: chargeAmt,
      maxFee: expectedFee,
      deadline,
      nonce: 0n,
    });
    const cardSig = await agentWallet.signTypedData(intentTyped);

    try {
      await publicClient.simulateContract({
        account: relayer,
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "settleCharge",
        args: [quoteTyped.message, merchantSig, intentTyped.message, cardSig],
      });
      assert.fail("Expected frozen card simulation to revert");
    } catch (err) {
      const decoded = decodeKyrinError(err);
      assert.equal(decoded.errorCode, "CardFrozen");
    }

    // Unfreeze & settle cleanly
    const unfreezeTyped = buildSetCardFrozenTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      owner: owner.address,
      cardId: expectedCardId,
      frozen: false,
      nonce: 3n,
      deadline,
    });
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "setCardFrozenWithSig",
        args: [
          owner.address,
          expectedCardId,
          false,
          deadline,
          await ownerWallet.signTypedData(unfreezeTyped),
        ],
      }),
    });

    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "settleCharge",
        args: [quoteTyped.message, merchantSig, intentTyped.message, cardSig],
      }),
    });

    // Replay reverts with ChargeAlreadySettled & decodes cleanly
    try {
      await publicClient.simulateContract({
        account: relayer,
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "settleCharge",
        args: [quoteTyped.message, merchantSig, intentTyped.message, cardSig],
      });
      assert.fail("Expected replay simulation to revert");
    } catch (err) {
      const decoded = decodeKyrinError(err);
      assert.equal(decoded.errorCode, "ChargeAlreadySettled");
    }

    // Revoke & Withdraw via *WithSig
    const revokeTyped = buildRevokeCardTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      owner: owner.address,
      cardId: expectedCardId,
      nonce: 4n,
      deadline,
    });
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "revokeCardWithSig",
        args: [
          owner.address,
          expectedCardId,
          deadline,
          await ownerWallet.signTypedData(revokeTyped),
        ],
      }),
    });

    const withdrawTyped = buildWithdrawTreasuryTypedData({
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVault: vaultAddr,
      owner: owner.address,
      token: mockUsd8Addr,
      to: owner.address,
      amount: 10_000_000n,
      nonce: 5n,
      deadline,
    });
    await publicClient.waitForTransactionReceipt({
      hash: await relayerWallet.writeContract({
        address: vaultAddr,
        abi: cardVaultAbi,
        functionName: "withdrawTreasuryWithSig",
        args: [
          owner.address,
          mockUsd8Addr,
          owner.address,
          10_000_000n,
          deadline,
          await ownerWallet.signTypedData(withdrawTyped),
        ],
      }),
    });

    // 5. Reconcile all real Hardhat events into PostgreSQL 16 via syncChainEvents!
    await runMigrationsAndSeedAssets(db, LOCAL_HARDHAT_CHAIN_ID, mockUsd8Addr);
    await db.delete(ledgerEvents).where(eq(ledgerEvents.chainId, LOCAL_HARDHAT_CHAIN_ID));
    await db.delete(charges).where(eq(charges.chainId, LOCAL_HARDHAT_CHAIN_ID));
    await db.delete(apiKeys).where(eq(apiKeys.chainId, LOCAL_HARDHAT_CHAIN_ID));
    await db.delete(virtualCards).where(eq(virtualCards.chainId, LOCAL_HARDHAT_CHAIN_ID));
    await db.delete(merchants).where(eq(merchants.chainId, LOCAL_HARDHAT_CHAIN_ID));
    await db.delete(indexerCursors).where(eq(indexerCursors.chainId, LOCAL_HARDHAT_CHAIN_ID));

    const synced = await syncChainEvents({
      db,
      publicClient,
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      cardVaultAddress: vaultAddr,
      merchantRegistryAddress: registryAddr,
      deployBlock,
      explorerApiUrl: null,
    });
    assert.ok(
      synced.processedLogs >= 7,
      `Expected >= 7 logs, got ${JSON.stringify(synced, (_, v) => (typeof v === "bigint" ? v.toString() : v))}`,
    );

    const [syncedCard] = await db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, LOCAL_HARDHAT_CHAIN_ID),
          eq(virtualCards.cardId, expectedCardId.toLowerCase()),
        ),
      );
    assert.equal(syncedCard.revoked, true);
    assert.equal(syncedCard.totalSpentBaseUnits, "10050000");
    assert.equal(syncedCard.spendNonce, 1);
    assert.deepEqual(syncedCard.allowlistHandles, ["acme-live-01"]);

    const events = await db
      .select()
      .from(ledgerEvents)
      .where(eq(ledgerEvents.chainId, LOCAL_HARDHAT_CHAIN_ID));
    assert.equal(
      events.filter((e) => e.kind === "TREASURY_DEPOSIT").length,
      2,
    );
    assert.equal(
      events.filter((e) => e.kind === "TREASURY_WITHDRAW").length,
      1,
    );
    assert.equal(
      events.filter((e) => e.kind === "CHARGE_SETTLED").length,
      1,
    );
  } finally {
    if (nodeProc.pid) {
      try {
        process.kill(-nodeProc.pid, "SIGKILL");
      } catch {
        // ignore if already exited
      }
    }
    await db.$pool.end();
    await closeDb();
  }
});
