/**
 * Tier 2 Live QDay Aevum Testnet (Chain 44005) Verification & E2E Script.
 *
 * Verifies live deployed contracts, relayer safety (refuses Anvil keys),
 * gasless EIP-3009 deposit + card issuance + settlement + guardrail 0-gas simulation +
 * Hybrid Indexer reconciliation against live Aevum RPC & Blockscout API.
 *
 * Usage:
 *   pnpm e2e:aevum
 *
 * Required env vars:
 *   CARD_VAULT_ADDRESS, MERCHANT_REGISTRY_ADDRESS, TUSD8_ADDRESS, DATABASE_URL, RELAYER_PRIVATE_KEY
 * Optional live tx test env vars:
 *   E2E_USER_PRIVATE_KEY (EOA holding >= 1 tUSD8 on Aevum 44005; needs 0 tQDAY!)
 *   DEPLOY_BLOCK
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  getAddress,
  http,
  isAddress,
  keccak256,
  toBytes,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { isAnvilAccount } from "@aevum-kit/aevum";
import {
  AEVUM_CHAIN_ID,
  AEVUM_EXPLORER_API_URL,
  AEVUM_EXPLORER_URL,
  AEVUM_RPC_URL,
  AEVUM_TUSD8_ADDRESS,
  aevumTestnet,
  buildCardSpendIntentTypedData,
  buildChargeQuoteTypedData,
  buildDepositWithAuthorizationTypedData,
  buildIssueCardTypedData,
  buildRegisterMerchantTypedData,
  buildRevokeCardTypedData,
  buildWithdrawTreasuryTypedData,
  cardVaultAbi,
  computeHandleHash,
  decodeKyrinError,
  merchantRegistryAbi,
  quotePlatformFee,
  splitSignature,
  tusd8Abi,
} from "@kyrin/core";
import {
  closeDb,
  createDb,
  runMigrationsAndSeedAssets,
  syncChainEvents,
} from "@kyrin/core/db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function resolveAevumAddress(
  envValue: string | undefined,
  manifestField: "tUSD8" | "MerchantRegistry" | "CardVault",
): Address {
  if (envValue && isAddress(envValue.trim())) {
    return getAddress(envValue.trim() as Address);
  }
  const manifestPath = path.join(REPO_ROOT, "contracts/deployments/aevum.json");
  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      contracts?: Record<string, string>;
    };
    const fromManifest = manifest.contracts?.[manifestField];
    if (fromManifest && isAddress(fromManifest)) {
      return getAddress(fromManifest as Address);
    }
  }
  if (manifestField === "tUSD8") return AEVUM_TUSD8_ADDRESS;
  throw new Error(
    `Missing ${manifestField} address. Set env var or run \`pnpm deploy:aevum\` first.`,
  );
}

async function main() {
  const rpcUrl =
    process.env.RPC_URL?.trim() ||
    process.env.AEVUM_RPC_URL?.trim() ||
    AEVUM_RPC_URL;
  const cardVaultAddr = resolveAevumAddress(
    process.env.CARD_VAULT_ADDRESS,
    "CardVault",
  );
  const registryAddr = resolveAevumAddress(
    process.env.MERCHANT_REGISTRY_ADDRESS,
    "MerchantRegistry",
  );
  const tusd8Addr = resolveAevumAddress(process.env.TUSD8_ADDRESS, "tUSD8");

  const relayerRaw = process.env.RELAYER_PRIVATE_KEY?.trim();
  if (!relayerRaw) {
    throw new Error("Missing RELAYER_PRIVATE_KEY for live Aevum 44005 E2E.");
  }
  const relayerKey = (
    relayerRaw.startsWith("0x") ? relayerRaw : `0x${relayerRaw}`
  ) as Hex;
  const relayer = privateKeyToAccount(relayerKey);
  if (isAnvilAccount(relayer.address)) {
    throw new Error(
      `Security error: refusing to run live Aevum 44005 E2E with public Anvil key ${relayer.address}.`,
    );
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL.");
  }

  const chain = {
    ...aevumTestnet,
    rpcUrls: { default: { http: [rpcUrl] } },
  };
  const publicClient = createPublicClient({
    chain,
    transport: http(rpcUrl, { timeout: 20_000 }),
    cacheTime: 0,
  });
  const relayerWallet = createWalletClient({
    account: relayer,
    chain,
    transport: http(rpcUrl, { timeout: 20_000 }),
  });

  const [chainId, headBlock, relayerGas, feeBps, tusd8Supported, tokenName, tokenVersion] =
    await Promise.all([
      publicClient.getChainId(),
      publicClient.getBlockNumber(),
      publicClient.getBalance({ address: relayer.address }),
      publicClient.readContract({
        address: cardVaultAddr,
        abi: cardVaultAbi,
        functionName: "feeBps",
      }),
      publicClient.readContract({
        address: cardVaultAddr,
        abi: cardVaultAbi,
        functionName: "supportedTokens",
        args: [tusd8Addr],
      }),
      publicClient.readContract({
        address: tusd8Addr,
        abi: tusd8Abi,
        functionName: "name",
      }),
      publicClient
        .readContract({
          address: tusd8Addr,
          abi: tusd8Abi,
          functionName: "version",
        })
        .catch(() => "2"),
    ]);

  assert.equal(chainId, AEVUM_CHAIN_ID);
  assert.equal(tusd8Supported, true);
  assert.ok(relayerGas > 0n, `Relayer ${relayer.address} needs tQDAY gas on Aevum 44005.`);

  console.log("=== Kyrin Live Aevum Testnet (Chain 44005) Verification ===");
  console.log(`  RPC              : ${rpcUrl}`);
  console.log(`  Head Block       : ${headBlock}`);
  console.log(`  CardVault        : ${cardVaultAddr}`);
  console.log(`  MerchantRegistry : ${registryAddr}`);
  console.log(`  tUSD8            : ${tusd8Addr} (${tokenName} v${tokenVersion})`);
  console.log(`  feeBps           : ${feeBps}`);
  console.log(`  Relayer          : ${relayer.address} (${formatEther(relayerGas)} tQDAY)`);

  const db = createDb(databaseUrl);
  try {
    await runMigrationsAndSeedAssets(db, AEVUM_CHAIN_ID, tusd8Addr);

    const deployBlock = process.env.DEPLOY_BLOCK?.trim()
      ? BigInt(process.env.DEPLOY_BLOCK.trim())
      : headBlock > 500n
        ? headBlock - 500n
        : 0n;

    const userRaw = process.env.E2E_USER_PRIVATE_KEY?.trim();
    if (!userRaw) {
      const synced = await syncChainEvents({
        db,
        publicClient,
        chainId: AEVUM_CHAIN_ID,
        cardVaultAddress: cardVaultAddr,
        merchantRegistryAddress: registryAddr,
        deployBlock,
        explorerApiUrl: AEVUM_EXPLORER_API_URL,
      });
      console.log(
        `\n✓ Read-only live Aevum check + Hybrid Indexer sync passed (${synced.processedLogs} logs processed).`,
      );
      console.log(
        "  Pass E2E_USER_PRIVATE_KEY=<0x... funded with >= 1 tUSD8> to execute full live tx E2E.",
      );
      return;
    }

    const userKey = (userRaw.startsWith("0x") ? userRaw : `0x${userRaw}`) as Hex;
    const user = privateKeyToAccount(userKey);
    const userWallet = createWalletClient({
      account: user,
      chain,
      transport: http(rpcUrl, { timeout: 20_000 }),
    });

    const userTusd8 = await publicClient.readContract({
      address: tusd8Addr,
      abi: tusd8Abi,
      functionName: "balanceOf",
      args: [user.address],
    });
    assert.ok(
      userTusd8 >= 1_000_000n,
      `User ${user.address} holds ${userTusd8} base units; needs >= 1,000,000 (1 tUSD8).`,
    );

    const block = await publicClient.getBlock();
    const deadline = block.timestamp + 3600n;
    const gasPrice = await publicClient.getGasPrice();

    // 1. Gasless EIP-3009 deposit (1.00 tUSD8)
    const depositAmount = 1_000_000n;
    const salt = keccak256(toBytes(`aevum-live-e2e-${Date.now()}`));
    const depTyped = buildDepositWithAuthorizationTypedData({
      chainId: AEVUM_CHAIN_ID,
      token: tusd8Addr,
      cardVault: cardVaultAddr,
      owner: user.address,
      amount: depositAmount,
      validAfter: 0n,
      validBefore: deadline,
      salt,
      tokenName,
      tokenVersion,
    });
    const depSig = splitSignature(await userWallet.signTypedData(depTyped));
    const depHash = await relayerWallet.writeContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "depositWithAuthorization",
      args: [
        tusd8Addr,
        user.address,
        depositAmount,
        0n,
        deadline,
        salt,
        depSig.v,
        depSig.r,
        depSig.s,
      ],
      gasPrice,
      type: "legacy",
    });
    await publicClient.waitForTransactionReceipt({ hash: depHash });
    console.log(`✓ Live EIP-3009 deposit (1.00 tUSD8): ${AEVUM_EXPLORER_URL}/tx/${depHash}`);

    // 2. Register ephemeral live merchant handle
    const handle = `kyrin-e2e-${Date.now().toString(36).slice(-6)}`;
    const handleHash = computeHandleHash(handle);
    const quoteSigner = privateKeyToAccount(generatePrivateKey());
    const regNonce = await publicClient.readContract({
      address: registryAddr,
      abi: merchantRegistryAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const regSig = await userWallet.signTypedData(
      buildRegisterMerchantTypedData({
        chainId: AEVUM_CHAIN_ID,
        merchantRegistry: registryAddr,
        owner: user.address,
        handle,
        payoutAddress: user.address,
        quoteSigner: quoteSigner.address,
        preferredToken: tusd8Addr,
        nonce: regNonce,
        deadline,
      }),
    );
    const regHash = await relayerWallet.writeContract({
      address: registryAddr,
      abi: merchantRegistryAbi,
      functionName: "registerMerchantWithSig",
      args: [
        user.address,
        handle,
        user.address,
        quoteSigner.address,
        tusd8Addr,
        deadline,
        regSig,
      ],
      gasPrice,
      type: "legacy",
    });
    await publicClient.waitForTransactionReceipt({ hash: regHash });
    console.log(`✓ Live Merchant @${handle}: ${AEVUM_EXPLORER_URL}/tx/${regHash}`);

    // 3. Issue Agent Card (maxPerTx = 0.50 tUSD8)
    const agent = privateKeyToAccount(generatePrivateKey());
    const vaultNonce0 = await publicClient.readContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "nonces",
      args: [user.address],
    });
    const issueSig = await userWallet.signTypedData(
      buildIssueCardTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: cardVaultAddr,
        owner: user.address,
        signer: agent.address,
        token: tusd8Addr,
        cardType: "AGENT",
        maxPerTx: 500_000n,
        dailyLimit: 900_000n,
        totalLimit: 900_000n,
        expiresAt: 0n,
        allowlistEnabled: true,
        initialAllowlist: [handleHash],
        nonce: vaultNonce0,
        deadline,
      }),
    );
    const cardSeqBefore = await publicClient.readContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "cardSeq",
      args: [user.address],
    });
    const cardId = await publicClient.readContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "predictCardId",
      args: [user.address, cardSeqBefore],
    });
    const issueHash = await relayerWallet.writeContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "issueCardWithSig",
      args: [
        user.address,
        {
          signer: agent.address,
          token: tusd8Addr,
          cardType: 1,
          maxPerTx: 500_000n,
          dailyLimit: 900_000n,
          totalLimit: 900_000n,
          expiresAt: 0n,
          allowlistEnabled: true,
          initialAllowlist: [handleHash],
        },
        deadline,
        issueSig,
      ],
      gasPrice,
      type: "legacy",
    });
    await publicClient.waitForTransactionReceipt({ hash: issueHash });
    console.log(`✓ Live Agent Card ${cardId}: ${AEVUM_EXPLORER_URL}/tx/${issueHash}`);

    // 4. Settle 0.25 tUSD8 Charge
    const chargeId = keccak256(toBytes(`aevum-charge-${Date.now()}`));
    const amount = 250_000n;
    const fee = quotePlatformFee(amount, Number(feeBps));
    const quoteTyped = buildChargeQuoteTypedData({
      chainId: AEVUM_CHAIN_ID,
      cardVault: cardVaultAddr,
      chargeId,
      merchantHandleHash: handleHash,
      token: tusd8Addr,
      payoutAddress: user.address,
      amount,
      expiresAt: deadline,
    });
    const merchantSig = await quoteSigner.signTypedData(quoteTyped);
    const intentTyped = buildCardSpendIntentTypedData({
      chainId: AEVUM_CHAIN_ID,
      cardVault: cardVaultAddr,
      cardId,
      chargeId,
      amount,
      maxFee: fee,
      deadline,
      nonce: 0n,
    });
    const cardSig = await agent.signTypedData(intentTyped);
    const settleHash = await relayerWallet.writeContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "settleCharge",
      args: [quoteTyped.message, merchantSig, intentTyped.message, cardSig],
      gasPrice,
      type: "legacy",
    });
    await publicClient.waitForTransactionReceipt({ hash: settleHash });
    console.log(`✓ Live ChargeSettled (0.25 tUSD8): ${AEVUM_EXPLORER_URL}/tx/${settleHash}`);

    // 5. Guardrail simulation (0 gas): 0.80 tUSD8 > 0.50 maxPerTx -> MaxPerTxExceeded
    const overChargeId = keccak256(toBytes(`aevum-over-${Date.now()}`));
    const overQuote = buildChargeQuoteTypedData({
      chainId: AEVUM_CHAIN_ID,
      cardVault: cardVaultAddr,
      chargeId: overChargeId,
      merchantHandleHash: handleHash,
      token: tusd8Addr,
      payoutAddress: user.address,
      amount: 800_000n,
      expiresAt: deadline,
    });
    const overIntent = buildCardSpendIntentTypedData({
      chainId: AEVUM_CHAIN_ID,
      cardVault: cardVaultAddr,
      cardId,
      chargeId: overChargeId,
      amount: 800_000n,
      maxFee: quotePlatformFee(800_000n, Number(feeBps)),
      deadline,
      nonce: 1n,
    });
    try {
      await publicClient.simulateContract({
        account: relayer,
        address: cardVaultAddr,
        abi: cardVaultAbi,
        functionName: "settleCharge",
        args: [
          overQuote.message,
          await quoteSigner.signTypedData(overQuote),
          overIntent.message,
          await agent.signTypedData(overIntent),
        ],
      });
      assert.fail("Expected MaxPerTxExceeded revert on simulation");
    } catch (err) {
      const decoded = decodeKyrinError(err);
      assert.equal(decoded.errorCode, "MaxPerTxExceeded");
      console.log(`✓ Live 0-gas Guardrail Defense: ${decoded.errorCode} (${decoded.reasonHuman})`);
    }

    // 6. Revoke card & withdraw remaining Treasury
    const revokeSig = await userWallet.signTypedData(
      buildRevokeCardTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: cardVaultAddr,
        owner: user.address,
        cardId,
        nonce: vaultNonce0 + 1n,
        deadline,
      }),
    );
    const revokeHash = await relayerWallet.writeContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "revokeCardWithSig",
      args: [user.address, cardId, deadline, revokeSig],
      gasPrice,
      type: "legacy",
    });
    await publicClient.waitForTransactionReceipt({ hash: revokeHash });

    const remainingTreasury = await publicClient.readContract({
      address: cardVaultAddr,
      abi: cardVaultAbi,
      functionName: "treasuryBalance",
      args: [user.address, tusd8Addr],
    });
    if (remainingTreasury > 0n) {
      const withdrawSig = await userWallet.signTypedData(
        buildWithdrawTreasuryTypedData({
          chainId: AEVUM_CHAIN_ID,
          cardVault: cardVaultAddr,
          owner: user.address,
          token: tusd8Addr,
          to: user.address,
          amount: remainingTreasury,
          nonce: vaultNonce0 + 2n,
          deadline,
        }),
      );
      const withdrawHash = await relayerWallet.writeContract({
        address: cardVaultAddr,
        abi: cardVaultAbi,
        functionName: "withdrawTreasuryWithSig",
        args: [
          user.address,
          tusd8Addr,
          user.address,
          remainingTreasury,
          deadline,
          withdrawSig,
        ],
        gasPrice,
        type: "legacy",
      });
      await publicClient.waitForTransactionReceipt({ hash: withdrawHash });
      console.log(`✓ Live WithdrawTreasury: ${AEVUM_EXPLORER_URL}/tx/${withdrawHash}`);
    }

    // 7. Reconcile via Hybrid Indexer
    const synced = await syncChainEvents({
      db,
      publicClient,
      chainId: AEVUM_CHAIN_ID,
      cardVaultAddress: cardVaultAddr,
      merchantRegistryAddress: registryAddr,
      deployBlock,
      explorerApiUrl: AEVUM_EXPLORER_API_URL,
    });
    assert.ok(synced.processedLogs >= 4);
    console.log(
      `✓ Live Hybrid Indexer reconciled ${synced.processedLogs} logs on Chain 44005!`,
    );
    assert.notEqual(zeroAddress, cardVaultAddr);
  } finally {
    await db.$pool.end().catch(() => undefined);
    await closeDb().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error("[e2e:aevum] FAILED:", err);
  process.exit(1);
});
