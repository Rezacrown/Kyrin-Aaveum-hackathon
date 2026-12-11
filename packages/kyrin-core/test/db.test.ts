import assert from "node:assert/strict";
import test from "node:test";
import { and, eq } from "drizzle-orm";
import {
  encodeAbiParameters,
  encodeEventTopics,
  getAddress,
  type Address,
  type Hex,
  type Log,
  type PublicClient,
} from "viem";
import {
  AEVUM_CHAIN_ID,
  AEVUM_TUSD8_ADDRESS,
  ERC20_TRANSFER_TOPIC,
  LOCAL_HARDHAT_CHAIN_ID,
  cardVaultAbi,
  computeHandleHash,
  merchantRegistryAbi,
  predictCardId,
} from "../src/index";
import {
  apiKeys,
  charges,
  closeDb,
  createDb,
  getDb,
  indexerCursors,
  ledgerEvents,
  merchants,
  runMigrationsAndSeedAssets,
  sealManagedQuoteKey,
  sha256Hex,
  supportedAssets,
  syncChainEvents,
  unsealManagedQuoteKey,
  virtualCards,
  webhookDeliveries,
} from "../src/db/index";

const TEST_DB_URL =
  process.env.DATABASE_URL ?? "postgresql://kyrin:kyrin@localhost:54329/kyrin";

const VAULT_ADDR: Address = getAddress("0x1000000000000000000000000000000000000001");
const REGISTRY_ADDR: Address = getAddress("0x2000000000000000000000000000000000000002");
const OWNER_ADDR: Address = getAddress("0x71c49a8e2b014887f1e93382d05b94a1e921a9e2");
const SIGNER_ADDR: Address = getAddress("0x8814c92e5a4f117b2d399a1084e7c1f42b908814");
const PAYOUT_ADDR: Address = getAddress("0x94b2f0118c773a4901e2845c6f1280aa991131f8");
const TOKEN_ADDR: Address = getAddress(AEVUM_TUSD8_ADDRESS);

test("getDb throws lazily when DATABASE_URL is unset rather than on import", async () => {
  const prev = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    assert.throws(() => getDb(), /DATABASE_URL/);
  } finally {
    if (prev !== undefined) process.env.DATABASE_URL = prev;
  }
});

test("PostgreSQL 16 migrations, supported_assets seeding, 8-table CRUD & idempotency, and Hybrid Indexer", async () => {
  const db = createDb(TEST_DB_URL);

  try {
    // 1. Run Drizzle SQL migrations + idempotent seeding
    await runMigrationsAndSeedAssets(db, AEVUM_CHAIN_ID, AEVUM_TUSD8_ADDRESS);
    await runMigrationsAndSeedAssets(db, AEVUM_CHAIN_ID, AEVUM_TUSD8_ADDRESS);

    const assets = await db.select().from(supportedAssets);
    assert.ok(assets.length >= 7);
    assert.ok(
      assets.some(
        (a) =>
          a.chainId === AEVUM_CHAIN_ID &&
          a.tokenAddress === getAddress(AEVUM_TUSD8_ADDRESS) &&
          a.status === "LIVE",
      ),
    );
    assert.ok(
      assets.some(
        (a) =>
          a.chainId === 44002 &&
          a.symbol === "USD8" &&
          a.status === "COMING_SOON",
      ),
    );

    // Also test 31337 activeTokenAddress replacement
    const customMockToken: Address = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";
    await runMigrationsAndSeedAssets(db, LOCAL_HARDHAT_CHAIN_ID, customMockToken);
    const localAssets = await db
      .select()
      .from(supportedAssets)
      .where(eq(supportedAssets.chainId, LOCAL_HARDHAT_CHAIN_ID));
    assert.equal(localAssets.length, 1);
    assert.equal(localAssets[0].tokenAddress, getAddress(customMockToken));
    assert.equal(localAssets[0].status, "LIVE");

    // Clean test data for AEVUM_CHAIN_ID before CRUD + Indexer test
    await db.delete(ledgerEvents).where(eq(ledgerEvents.chainId, AEVUM_CHAIN_ID));
    await db.delete(charges).where(eq(charges.chainId, AEVUM_CHAIN_ID));
    await db.delete(apiKeys).where(eq(apiKeys.chainId, AEVUM_CHAIN_ID));
    await db.delete(virtualCards).where(eq(virtualCards.chainId, AEVUM_CHAIN_ID));
    await db.delete(merchants).where(eq(merchants.chainId, AEVUM_CHAIN_ID));
    await db.delete(indexerCursors).where(eq(indexerCursors.chainId, AEVUM_CHAIN_ID));

    // 2. Sealed quote key crypto roundtrip & AAD tamper detection
    const masterKey = "test-kyrin-master-key-32-bytes-minimum";
    const handleHash = computeHandleHash("acme-api");
    const aad = `${AEVUM_CHAIN_ID}:${OWNER_ADDR}:${handleHash}`;
    const rawKey = `0x${"ab".repeat(32)}`;
    const sealed = sealManagedQuoteKey(rawKey, masterKey, aad);
    assert.equal(unsealManagedQuoteKey(sealed, masterKey, aad), rawKey);
    assert.throws(() =>
      unsealManagedQuoteKey(sealed, masterKey, `${AEVUM_CHAIN_ID}:${PAYOUT_ADDR}:${handleHash}`),
    );

    // 3. Insert into merchants + api_keys + virtual_cards + charges + ledger_events + webhook_deliveries + indexer_cursors
    await db.insert(merchants).values({
      chainId: AEVUM_CHAIN_ID,
      handleHash,
      handle: "acme-api",
      ownerAddress: OWNER_ADDR,
      payoutAddress: PAYOUT_ADDR,
      quoteSignerAddress: SIGNER_ADDR,
      managedQuoteKeyEnc: sealed,
      preferredToken: TOKEN_ADDR,
      webhookUrl: "https://merchant.example/webhook",
      webhookSecret: "whsec_test_123",
      active: true,
    });

    const apiKeySecret = "kyrin_sk_test_secret_value";
    await db.insert(apiKeys).values({
      chainId: AEVUM_CHAIN_ID,
      merchantHandleHash: handleHash,
      label: "Primary Prod Key",
      keyPrefix: "kyrin_sk_test",
      keyHash: sha256Hex(apiKeySecret),
    });

    const cardId = predictCardId(AEVUM_CHAIN_ID, VAULT_ADDR, OWNER_ADDR, 0n).toLowerCase() as Hex;
    await db.insert(virtualCards).values({
      chainId: AEVUM_CHAIN_ID,
      cardId,
      ownerAddress: OWNER_ADDR,
      signerAddress: SIGNER_ADDR,
      tokenAddress: TOKEN_ADDR,
      cardType: "AGENT",
      label: "Custom Offchain Agent Label",
      last4: cardId.slice(-4).toUpperCase(),
      maxPerTxBaseUnits: "25000000",
      dailyLimitBaseUnits: "100000000",
      totalLimitBaseUnits: "500000000",
      allowlistEnabled: true,
      allowlistHandles: ["acme-api"],
      allowlistHashes: [handleHash],
    });

    const chargeId = `0x${"cc".repeat(32)}`;
    await db.insert(charges).values({
      chargeId,
      chainId: AEVUM_CHAIN_ID,
      merchantHandleHash: handleHash,
      tokenAddress: TOKEN_ADDR,
      tokenSymbol: "tUSD8",
      subtotalBaseUnits: "10000000",
      feeBaseUnits: "50000",
      totalBaseUnits: "10050000",
      feeBps: 50,
      description: "Pro API Batch",
      status: "OPEN",
      quoteJson: {
        chargeId,
        merchantHandleHash: handleHash,
        token: TOKEN_ADDR,
        payoutAddress: PAYOUT_ADDR,
        amount: "10000000",
        expiresAt: "1900000000",
      },
      merchantSignature: `0x${"11".repeat(65)}`,
      expiresAt: new Date(Date.now() + 600_000),
    });

    await db.insert(webhookDeliveries).values({
      chargeId,
      event: "charge.settled",
      url: "https://merchant.example/webhook",
      httpStatus: 200,
      signatureHeader: "sha256=deadbeef",
      attemptCount: 1,
      responseSnippet: '{"ok":true}',
      deliveredAt: new Date(),
    });

    // Partial unique index check: multiple CHARGE_DECLINED (txHash = NULL) are allowed!
    await db.insert(ledgerEvents).values([
      {
        chainId: AEVUM_CHAIN_ID,
        ownerAddress: OWNER_ADDR,
        tokenAddress: TOKEN_ADDR,
        direction: "BLOCKED",
        kind: "CHARGE_DECLINED",
        status: "DECLINED",
        cardId,
        cardType: "AGENT",
        merchantHandle: "acme-api",
        chargeId,
        totalBaseUnits: "10050000",
        errorCode: "DailyLimitExceeded",
        reasonHuman: "Daily limit reached",
      },
      {
        chainId: AEVUM_CHAIN_ID,
        ownerAddress: OWNER_ADDR,
        tokenAddress: TOKEN_ADDR,
        direction: "BLOCKED",
        kind: "CHARGE_DECLINED",
        status: "DECLINED",
        cardId,
        cardType: "AGENT",
        merchantHandle: "acme-api",
        chargeId,
        totalBaseUnits: "10050000",
        errorCode: "DailyLimitExceeded",
        reasonHuman: "Daily limit reached retry",
      },
    ]);

    // Pre-write atomic write-through deposit BEFORE indexer sees the same txHash
    const depositTxHash = `0x${"dd".repeat(32)}`;
    await db.insert(ledgerEvents).values({
      chainId: AEVUM_CHAIN_ID,
      ownerAddress: OWNER_ADDR,
      tokenAddress: TOKEN_ADDR,
      direction: "IN",
      kind: "TREASURY_DEPOSIT",
      status: "SETTLED",
      subtotalBaseUnits: "100000000",
      feeBaseUnits: "0",
      totalBaseUnits: "100000000",
      txHash: depositTxHash,
    });

    // 4. Construct encoded CardVault & MerchantRegistry logs + 0n ERC-20 Transfer noise
    const depositTopics = encodeEventTopics({
      abi: cardVaultAbi,
      eventName: "TreasuryDeposited",
      args: {
        owner: OWNER_ADDR,
        token: TOKEN_ADDR,
        depositor: OWNER_ADDR,
      },
    });
    const depositData = encodeAbiParameters(
      [{ type: "uint256" }],
      [100_000_000n],
    );

    const cardIssuedTopics = encodeEventTopics({
      abi: cardVaultAbi,
      eventName: "CardIssued",
      args: {
        cardId,
        owner: OWNER_ADDR,
        signer: SIGNER_ADDR,
      },
    });
    const cardIssuedData = encodeAbiParameters(
      [
        { type: "address" },
        { type: "uint8" },
        { type: "uint256" },
        { type: "uint256" },
        { type: "uint256" },
        { type: "uint64" },
        { type: "bool" },
        { type: "bytes32[]" },
        { type: "uint64" },
      ],
      [
        TOKEN_ADDR,
        1,
        25_000_000n,
        100_000_000n,
        500_000_000n,
        0n,
        true,
        [handleHash as Hex],
        1_733_800_000n,
      ],
    );

    const settleTxHash = `0x${"ee".repeat(32)}`;
    const settleTopics = encodeEventTopics({
      abi: cardVaultAbi,
      eventName: "ChargeSettled",
      args: {
        chargeId: chargeId as Hex,
        cardId,
        owner: OWNER_ADDR,
      },
    });
    const settleData = encodeAbiParameters(
      [
        { type: "uint8" },
        { type: "bytes32" },
        { type: "address" },
        { type: "address" },
        { type: "uint256" },
        { type: "uint256" },
      ],
      [1, handleHash as Hex, PAYOUT_ADDR, TOKEN_ADDR, 10_000_000n, 50_000n],
    );

    const regTopics = encodeEventTopics({
      abi: merchantRegistryAbi,
      eventName: "MerchantRegistered",
      args: {
        handleHash: handleHash as Hex,
        owner: OWNER_ADDR,
      },
    });
    const regData = encodeAbiParameters(
      [
        { type: "address" },
        { type: "address" },
        { type: "address" },
        { type: "string" },
      ],
      [PAYOUT_ADDR, SIGNER_ADDR, TOKEN_ADDR, "acme-api"],
    );

    const zeroTransferNoise: Log = {
      address: TOKEN_ADDR,
      topics: [
        ERC20_TRANSFER_TOPIC,
        `0x000000000000000000000000${OWNER_ADDR.slice(2).toLowerCase()}`,
        `0x000000000000000000000000${VAULT_ADDR.slice(2).toLowerCase()}`,
      ] as [Hex, ...Hex[]],
      data: "0x0000000000000000000000000000000000000000000000000000000000000000",
      blockNumber: 12n,
      blockHash: `0x${"11".repeat(32)}`,
      transactionHash: `0x${"ff".repeat(32)}`,
      transactionIndex: 0,
      logIndex: 0,
      removed: false,
    };

    const mockPublicClient = {
      async getBlockNumber() {
        return 15n;
      },
      async getLogs(args: { address: Address }) {
        if (getAddress(args.address) === getAddress(REGISTRY_ADDR)) {
          return [
            {
              address: REGISTRY_ADDR,
              topics: regTopics,
              data: regData,
              blockNumber: 10n,
              blockHash: `0x${"10".repeat(32)}`,
              transactionHash: `0x${"aa".repeat(32)}`,
              transactionIndex: 0,
              logIndex: 0,
              removed: false,
            },
          ];
        }
        return [
          zeroTransferNoise,
          {
            address: VAULT_ADDR,
            topics: depositTopics,
            data: depositData,
            blockNumber: 11n,
            blockHash: `0x${"11".repeat(32)}`,
            transactionHash: depositTxHash as Hex,
            transactionIndex: 0,
            logIndex: 0,
            removed: false,
          },
          {
            address: VAULT_ADDR,
            topics: cardIssuedTopics,
            data: cardIssuedData,
            blockNumber: 12n,
            blockHash: `0x${"12".repeat(32)}`,
            transactionHash: `0x${"22".repeat(32)}`,
            transactionIndex: 0,
            logIndex: 1,
            removed: false,
          },
          {
            address: VAULT_ADDR,
            topics: settleTopics,
            data: settleData,
            blockNumber: 14n,
            blockHash: `0x${"14".repeat(32)}`,
            transactionHash: settleTxHash as Hex,
            transactionIndex: 0,
            logIndex: 0,
            removed: false,
          },
        ];
      },
      async readContract() {
        return {
          owner: OWNER_ADDR,
          signer: SIGNER_ADDR,
          cardType: 1,
          allowlistEnabled: true,
          frozen: false,
          revoked: false,
          lastSpendDay: 20_067n,
          token: TOKEN_ADDR,
          expiresAt: 0n,
          maxPerTx: 25_000_000n,
          dailyLimit: 100_000_000n,
          totalLimit: 500_000_000n,
          spentToday: 10_050_000n,
          totalSpent: 10_050_000n,
          spendNonce: 1n,
        };
      },
    } as unknown as PublicClient;

    // Run sync twice to verify complete idempotency!
    const sync1 = await syncChainEvents({
      db,
      publicClient: mockPublicClient,
      chainId: AEVUM_CHAIN_ID,
      cardVaultAddress: VAULT_ADDR,
      merchantRegistryAddress: REGISTRY_ADDR,
      deployBlock: 1n,
      explorerApiUrl: null,
    });
    assert.equal(sync1.toBlock, 15n);

    const sync2 = await syncChainEvents({
      db,
      publicClient: mockPublicClient,
      chainId: AEVUM_CHAIN_ID,
      cardVaultAddress: VAULT_ADDR,
      merchantRegistryAddress: REGISTRY_ADDR,
      deployBlock: 1n,
      explorerApiUrl: null,
    });
    assert.equal(sync2.processedLogs, 0);

    // Verify off-chain label, allowlistHandles, and webhook/API key were preserved
    const [cardRow] = await db
      .select()
      .from(virtualCards)
      .where(
        and(
          eq(virtualCards.chainId, AEVUM_CHAIN_ID),
          eq(virtualCards.cardId, cardId),
        ),
      );
    assert.equal(cardRow.label, "Custom Offchain Agent Label");
    assert.deepEqual(cardRow.allowlistHandles, ["acme-api"]);
    assert.equal(cardRow.totalSpentBaseUnits, "10050000");
    assert.equal(cardRow.spendNonce, 1);

    const [merchantRow] = await db
      .select()
      .from(merchants)
      .where(
        and(
          eq(merchants.chainId, AEVUM_CHAIN_ID),
          eq(merchants.handleHash, handleHash),
        ),
      );
    assert.equal(merchantRow.managedQuoteKeyEnc, sealed);
    assert.equal(merchantRow.webhookUrl, "https://merchant.example/webhook");

    const [chargeRow] = await db
      .select()
      .from(charges)
      .where(eq(charges.chargeId, chargeId));
    assert.equal(chargeRow.status, "SETTLED");
    assert.equal(chargeRow.txHash, settleTxHash);

    // Verify atomic write-through + indexer produced ZERO duplicate TREASURY_DEPOSIT rows!
    const allLedger = await db
      .select()
      .from(ledgerEvents)
      .where(eq(ledgerEvents.chainId, AEVUM_CHAIN_ID));
    const deposits = allLedger.filter((e) => e.kind === "TREASURY_DEPOSIT");
    const settled = allLedger.filter((e) => e.kind === "CHARGE_SETTLED");
    const declined = allLedger.filter((e) => e.kind === "CHARGE_DECLINED");
    assert.equal(deposits.length, 1);
    assert.equal(deposits[0].blockNumber, 11);
    assert.equal(settled.length, 1);
    assert.equal(settled[0].merchantHandle, "acme-api");
    assert.equal(declined.length, 2);

    const cursors = await db
      .select()
      .from(indexerCursors)
      .where(eq(indexerCursors.chainId, AEVUM_CHAIN_ID));
    assert.equal(cursors.length, 2);
    assert.ok(cursors.every((c) => c.lastSyncedBlock === 15));
  } finally {
    await db.$pool.end();
    await closeDb();
  }
});
