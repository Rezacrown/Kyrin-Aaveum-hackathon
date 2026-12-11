import assert from "node:assert/strict";
import test from "node:test";
import {
  BaseError,
  ContractFunctionRevertedError,
  encodeErrorResult,
  hashTypedData,
  keccak256,
  toBytes,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import {
  AEVUM_CHAIN_ID,
  AEVUM_TUSD8_ADDRESS,
  DEFAULT_ASSET_CATALOG,
  ERC20_TRANSFER_TOPIC,
  LOCAL_HARDHAT_CHAIN_ID,
  MAX_LOG_RANGE,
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
  calculateChargeBreakdown,
  cardVaultAbi,
  cardVaultDomain,
  computeDepositAuthorizationNonce,
  computeHandleHash,
  createChargeSchema,
  decodeKyrinError,
  decodePaymentRequired,
  decodePaymentResponse,
  decodePaymentSignature,
  eip3009TokenDomain,
  encodePaymentRequired,
  encodePaymentResponse,
  encodePaymentSignature,
  fetchBlockscoutLogs,
  filterNonZeroTransferLogs,
  formatBaseUnits,
  getLogsChunked,
  isValidHandle,
  merchantRegistryAbi,
  merchantRegistryDomain,
  mockUsd8Abi,
  normalizeHandle,
  parseBaseUnits,
  predictCardId,
  quotePlatformFee,
  relayCardSchema,
  relayDepositSchema,
  relayMerchantSchema,
  relaySettleSchema,
} from "../src/index";

const ADDR_1: Address = "0x1111111111111111111111111111111111111111";
const ADDR_2: Address = "0x2222222222222222222222222222222222222222";
const ADDR_3: Address = "0x3333333333333333333333333333333333333333";
const ADDR_4: Address = "0x4444444444444444444444444444444444444444";
const BYTES32_1: Hex = `0x${"aa".repeat(32)}`;
const BYTES32_2: Hex = `0x${"bb".repeat(32)}`;
const SIG_DUMMY: Hex = `0x${"12".repeat(64)}1b`;

test("fee ceiling math, charge breakdown, and base-unit parsing/formatting", () => {
  assert.equal(quotePlatformFee(0n, 50), 0n);
  assert.equal(quotePlatformFee(1n, 50), 1n);
  assert.equal(quotePlatformFee(199n, 50), 1n);
  assert.equal(quotePlatformFee(200n, 50), 1n);
  assert.equal(quotePlatformFee(201n, 50), 2n);
  assert.equal(quotePlatformFee(10_000_000n, 50), 50_000n);
  assert.equal(quotePlatformFee(10_000_000n, 0), 0n);

  const bd = calculateChargeBreakdown(10_000_000n, 50);
  assert.equal(bd.subtotal, 10_000_000n);
  assert.equal(bd.platformFee, 50_000n);
  assert.equal(bd.total, 10_050_000n);
  assert.equal(bd.subtotalBaseUnits, "10000000");
  assert.equal(bd.platformFeeBaseUnits, "50000");
  assert.equal(bd.totalBaseUnits, "10050000");
  assert.equal(bd.gasTqd, "0");

  assert.equal(parseBaseUnits("10.05"), 10_050_000n);
  assert.equal(parseBaseUnits("0.000001"), 1n);
  assert.throws(() => parseBaseUnits("-1"));
  assert.throws(() => parseBaseUnits("1.1234567"));

  assert.equal(formatBaseUnits(10_050_000n), "10.05");
  assert.equal(formatBaseUnits(502_500n), "0.5025");
  assert.equal(formatBaseUnits(1n), "0.000001");
});

test("handle normalization and hash match MerchantRegistry.sol byte-for-byte", () => {
  assert.equal(normalizeHandle("@Acme-API-01"), "acme-api-01");
  assert.equal(normalizeHandle("abc"), "abc");
  assert.equal(normalizeHandle("a".repeat(32)), "a".repeat(32));
  assert.equal(
    computeHandleHash("@Acme-Cloud"),
    keccak256(toBytes("acme-cloud")),
  );

  const badHandles = [
    "",
    "@",
    "ab",
    "@ab",
    "a".repeat(33),
    "-acme",
    "acme-",
    "@-acme",
    "@@acme",
    "acme_api",
    "acme.api",
    "acme api",
    "acme$pay",
    " acme",
    "acme ",
  ];
  for (const h of badHandles) {
    assert.equal(isValidHandle(h), false, `Expected invalid handle: ${h}`);
    assert.throws(() => normalizeHandle(h));
  }
});

test("decodeKyrinError decodes every CardVault, MerchantRegistry, and MockUSD8 custom error across nested causes", () => {
  const cases: Array<{
    abi: readonly unknown[];
    errorName: string;
    args?: readonly unknown[];
    expectSubstring: string;
  }> = [
    { abi: cardVaultAbi, errorName: "QuoteExpired", expectSubstring: "expired" },
    { abi: cardVaultAbi, errorName: "IntentExpired", expectSubstring: "deadline" },
    {
      abi: cardVaultAbi,
      errorName: "ChargeAlreadySettled",
      args: [BYTES32_1],
      expectSubstring: "already been settled",
    },
    {
      abi: cardVaultAbi,
      errorName: "UnsupportedToken",
      args: [ADDR_1],
      expectSubstring: "not enabled",
    },
    {
      abi: cardVaultAbi,
      errorName: "TokenMismatch",
      args: [ADDR_1, ADDR_2],
      expectSubstring: "does not match",
    },
    {
      abi: cardVaultAbi,
      errorName: "CardNotFound",
      args: [BYTES32_1],
      expectSubstring: "not found",
    },
    {
      abi: cardVaultAbi,
      errorName: "CardRevoked",
      args: [BYTES32_1],
      expectSubstring: "REVOKED",
    },
    {
      abi: cardVaultAbi,
      errorName: "CardFrozen",
      args: [BYTES32_1],
      expectSubstring: "FROZEN",
    },
    {
      abi: cardVaultAbi,
      errorName: "CardExpired",
      args: [BYTES32_1, 1700000000n],
      expectSubstring: "EXPIRED",
    },
    {
      abi: cardVaultAbi,
      errorName: "InvalidNonce",
      args: [2n, 5n],
      expectSubstring: "expected 2, provided 5",
    },
    {
      abi: cardVaultAbi,
      errorName: "MerchantNotAllowed",
      args: [BYTES32_1, BYTES32_2],
      expectSubstring: "allowlist",
    },
    {
      abi: cardVaultAbi,
      errorName: "MerchantNotVerified",
      args: [BYTES32_2],
      expectSubstring: "Confirmation of Payee",
    },
    {
      abi: cardVaultAbi,
      errorName: "InvalidMerchantSignature",
      expectSubstring: "quoteSigner",
    },
    {
      abi: cardVaultAbi,
      errorName: "InvalidCardSignature",
      expectSubstring: "card.signer",
    },
    {
      abi: cardVaultAbi,
      errorName: "FeeExceedsMax",
      args: [50_000n, 10_000n],
      expectSubstring: "0.05 tUSD8",
    },
    {
      abi: cardVaultAbi,
      errorName: "MaxPerTxExceeded",
      args: [12_060_000n, 12_000_000n],
      expectSubstring: "12.06 tUSD8",
    },
    {
      abi: cardVaultAbi,
      errorName: "DailyLimitExceeded",
      args: [10_050_000n, 2_000_000n],
      expectSubstring: "only 2.00 tUSD8 remains today",
    },
    {
      abi: cardVaultAbi,
      errorName: "TotalLimitExceeded",
      args: [10_050_000n, 5_000_000n],
      expectSubstring: "only 5.00 tUSD8 remains",
    },
    {
      abi: cardVaultAbi,
      errorName: "InsufficientTreasuryBalance",
      args: [20_000_000n, 4_500_000n],
      expectSubstring: "Treasury holds 4.50 tUSD8",
    },
    {
      abi: cardVaultAbi,
      errorName: "SettlementRouterNotConfigured",
      expectSubstring: "router is not configured",
    },
    {
      abi: cardVaultAbi,
      errorName: "InsufficientRoutedOutput",
      args: [900_000n, 1_000_000n],
      expectSubstring: "below minimum",
    },
    {
      abi: merchantRegistryAbi,
      errorName: "HandleAlreadyTaken",
      expectSubstring: "already registered",
    },
    {
      abi: merchantRegistryAbi,
      errorName: "InvalidHandle",
      expectSubstring: "3–32",
    },
    {
      abi: mockUsd8Abi,
      errorName: "AuthorizationUsedAlready",
      expectSubstring: "already used",
    },
  ];

  for (const c of cases) {
    const rawHex = encodeErrorResult({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      abi: c.abi as any,
      errorName: c.errorName,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      args: c.args as any,
    });

    // Nested cause wrapper simulating viem RPC error shape
    const nestedErr = new BaseError("Simulation failed", {
      cause: Object.assign(new Error("execution reverted"), {
        data: {
          data: rawHex,
        },
      }),
    });
    const decoded = decodeKyrinError(nestedErr);
    assert.equal(decoded.errorCode, c.errorName);
    assert.ok(
      decoded.reasonHuman.toLowerCase().includes(c.expectSubstring.toLowerCase()),
      `Expected "${decoded.reasonHuman}" to include "${c.expectSubstring}"`,
    );
  }

  // Also test ContractFunctionRevertedError path
  const revertErr = new ContractFunctionRevertedError({
    abi: cardVaultAbi,
    functionName: "settleCharge",
    data: encodeErrorResult({
      abi: cardVaultAbi,
      errorName: "CardFrozen",
      args: [BYTES32_1],
    }),
  });
  const decodedRevert = decodeKyrinError(new BaseError("Call reverted", { cause: revertErr }));
  assert.equal(decodedRevert.errorCode, "CardFrozen");
});

test("EIP-712, EIP-3009, and EIP-2612 builders produce valid digests & nonces", () => {
  const depositAuth = buildDepositWithAuthorizationTypedData({
    chainId: AEVUM_CHAIN_ID,
    token: AEVUM_TUSD8_ADDRESS,
    cardVault: ADDR_1,
    owner: ADDR_2,
    amount: 25_000_000n,
    validBefore: 1_900_000_000n,
    salt: BYTES32_1,
  });
  assert.equal(depositAuth.message.validAfter, 0n);
  assert.equal(
    depositAuth.message.nonce,
    computeDepositAuthorizationNonce(
      ADDR_1,
      ADDR_2,
      AEVUM_TUSD8_ADDRESS,
      25_000_000n,
      BYTES32_1,
    ),
  );
  assert.deepEqual(
    depositAuth.domain,
    eip3009TokenDomain(AEVUM_CHAIN_ID, AEVUM_TUSD8_ADDRESS, "tUSD8", "2"),
  );
  assert.match(hashTypedData(depositAuth), /^0x[0-9a-f]{64}$/);

  const permitData = buildEip2612PermitTypedData({
    chainId: AEVUM_CHAIN_ID,
    token: AEVUM_TUSD8_ADDRESS,
    owner: ADDR_2,
    spender: ADDR_1,
    value: 50_000_000n,
    nonce: 3n,
    deadline: 1_900_000_000n,
  });
  assert.match(hashTypedData(permitData), /^0x[0-9a-f]{64}$/);

  const regMerchant = buildRegisterMerchantTypedData({
    chainId: AEVUM_CHAIN_ID,
    merchantRegistry: ADDR_3,
    owner: ADDR_2,
    handle: "@Acme-SaaS",
    payoutAddress: ADDR_4,
    quoteSigner: ADDR_4,
    preferredToken: AEVUM_TUSD8_ADDRESS,
    nonce: 0n,
    deadline: 1_900_000_000n,
  });
  assert.deepEqual(
    regMerchant.domain,
    merchantRegistryDomain(AEVUM_CHAIN_ID, ADDR_3),
  );
  assert.equal(
    regMerchant.message.handleHash,
    computeHandleHash("acme-saas"),
  );
  assert.match(hashTypedData(regMerchant), /^0x[0-9a-f]{64}$/);

  const updMerchant = buildUpdateMerchantTypedData({
    chainId: AEVUM_CHAIN_ID,
    merchantRegistry: ADDR_3,
    owner: ADDR_2,
    handleHash: computeHandleHash("acme-saas"),
    payoutAddress: ADDR_4,
    quoteSigner: ADDR_4,
    preferredToken: AEVUM_TUSD8_ADDRESS,
    active: false,
    nonce: 1n,
    deadline: 1_900_000_000n,
  });
  assert.match(hashTypedData(updMerchant), /^0x[0-9a-f]{64}$/);

  const cardId = predictCardId(AEVUM_CHAIN_ID, ADDR_1, ADDR_2, 0n);
  assert.match(cardId, /^0x[0-9a-f]{64}$/);

  const issueData = buildIssueCardTypedData({
    chainId: AEVUM_CHAIN_ID,
    cardVault: ADDR_1,
    owner: ADDR_2,
    signer: ADDR_3,
    token: AEVUM_TUSD8_ADDRESS,
    cardType: "AGENT",
    maxPerTx: 5_000_000n,
    dailyLimit: 25_000_000n,
    totalLimit: 100_000_000n,
    expiresAt: 0n,
    allowlistEnabled: true,
    initialAllowlist: [computeHandleHash("acme-saas")],
    nonce: 0n,
    deadline: 1_900_000_000n,
  });
  assert.deepEqual(issueData.domain, cardVaultDomain(AEVUM_CHAIN_ID, ADDR_1));
  assert.equal(issueData.message.cardType, 1);
  assert.match(hashTypedData(issueData), /^0x[0-9a-f]{64}$/);

  assert.match(
    hashTypedData(
      buildWithdrawTreasuryTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: ADDR_1,
        owner: ADDR_2,
        token: AEVUM_TUSD8_ADDRESS,
        to: ADDR_4,
        amount: 10_000_000n,
        nonce: 0n,
        deadline: 1_900_000_000n,
      }),
    ),
    /^0x[0-9a-f]{64}$/,
  );
  assert.match(
    hashTypedData(
      buildSetCardFrozenTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: ADDR_1,
        owner: ADDR_2,
        cardId,
        frozen: true,
        nonce: 1n,
        deadline: 1_900_000_000n,
      }),
    ),
    /^0x[0-9a-f]{64}$/,
  );
  assert.match(
    hashTypedData(
      buildRevokeCardTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: ADDR_1,
        owner: ADDR_2,
        cardId,
        nonce: 2n,
        deadline: 1_900_000_000n,
      }),
    ),
    /^0x[0-9a-f]{64}$/,
  );
  assert.match(
    hashTypedData(
      buildSetCardMerchantAllowlistTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: ADDR_1,
        owner: ADDR_2,
        cardId,
        handles: [computeHandleHash("acme-saas")],
        allowed: true,
        nonce: 3n,
        deadline: 1_900_000_000n,
      }),
    ),
    /^0x[0-9a-f]{64}$/,
  );
  assert.match(
    hashTypedData(
      buildChargeQuoteTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: ADDR_1,
        chargeId: BYTES32_1,
        merchantHandleHash: computeHandleHash("acme-saas"),
        token: AEVUM_TUSD8_ADDRESS,
        payoutAddress: ADDR_4,
        amount: 10_000_000n,
        expiresAt: 1_900_000_000n,
      }),
    ),
    /^0x[0-9a-f]{64}$/,
  );
  assert.match(
    hashTypedData(
      buildCardSpendIntentTypedData({
        chainId: AEVUM_CHAIN_ID,
        cardVault: ADDR_1,
        cardId,
        chargeId: BYTES32_1,
        amount: 10_000_000n,
        maxFee: 50_000n,
        deadline: 1_900_000_000n,
        nonce: 0n,
      }),
    ),
    /^0x[0-9a-f]{64}$/,
  );
});

test("x402 Base64-JSON encode/decode and Gateway Zod v4 schemas validate cleanly", () => {
  const quote = {
    chargeId: BYTES32_1,
    merchantHandleHash: computeHandleHash("acme-saas"),
    token: AEVUM_TUSD8_ADDRESS,
    payoutAddress: ADDR_4,
    amount: "10000000",
    expiresAt: "1900000000",
  };
  const encodedReq = encodePaymentRequired({
    version: "2",
    scheme: "kyrin-card-exact",
    network: `eip155:${AEVUM_CHAIN_ID}`,
    asset: AEVUM_TUSD8_ADDRESS,
    chargeId: BYTES32_1,
    quote,
    merchantSignature: SIG_DUMMY,
    subtotal: "10000000",
    platformFee: "50000",
    total: "10050000",
    feeBps: 50,
    settleEndpoint: "/api/relay/settle",
  });
  const decodedReq = decodePaymentRequired(encodedReq);
  assert.equal(decodedReq.total, "10050000");

  const encodedSig = encodePaymentSignature({
    version: "2",
    scheme: "kyrin-card-exact",
    chargeId: BYTES32_1,
    intent: {
      cardId: BYTES32_2,
      chargeId: BYTES32_1,
      amount: "10000000",
      maxFee: "50000",
      deadline: "1900000000",
      nonce: "0",
    },
    cardSignature: SIG_DUMMY,
  });
  assert.equal(decodePaymentSignature(encodedSig).intent.cardId, BYTES32_2);

  const encodedResp = encodePaymentResponse({
    version: "2",
    txHash: BYTES32_1,
    explorerUrl: `https://explorer-test.qday.info/tx/${BYTES32_1}`,
    chargeId: BYTES32_1,
    settledTotal: "10050000",
  });
  assert.equal(decodePaymentResponse(encodedResp).txHash, BYTES32_1);

  assert.equal(
    relayDepositSchema.safeParse({
      mode: "EIP3009",
      chainId: AEVUM_CHAIN_ID,
      token: AEVUM_TUSD8_ADDRESS,
      owner: ADDR_2,
      amount: "1000000",
      validBefore: "1900000000",
      salt: BYTES32_1,
      signature: SIG_DUMMY,
    }).success,
    true,
  );
  assert.equal(
    relayCardSchema.safeParse({
      action: "ISSUE_CARD",
      chainId: LOCAL_HARDHAT_CHAIN_ID,
      owner: ADDR_2,
      deadline: "1900000000",
      signature: SIG_DUMMY,
      params: {
        signer: ADDR_3,
        token: AEVUM_TUSD8_ADDRESS,
        cardType: "AGENT",
        maxPerTx: "5000000",
        dailyLimit: "2000000", // invalid hierarchy (< maxPerTx)
        totalLimit: "10000000",
      },
    }).success,
    false,
  );
  assert.equal(
    relayMerchantSchema.safeParse({
      action: "REGISTER",
      chainId: AEVUM_CHAIN_ID,
      owner: ADDR_2,
      handle: "@acme-api",
      payoutAddress: ADDR_4,
      quoteSigner: ADDR_4,
      preferredToken: AEVUM_TUSD8_ADDRESS,
      deadline: "1900000000",
      signature: SIG_DUMMY,
    }).success,
    true,
  );
  assert.equal(
    relaySettleSchema.safeParse({
      chainId: AEVUM_CHAIN_ID,
      chargeId: BYTES32_1,
      intent: {
        cardId: BYTES32_2,
        chargeId: BYTES32_1,
        amount: "10000000",
        maxFee: "50000",
        deadline: "1900000000",
        nonce: "0",
      },
      cardSignature: SIG_DUMMY,
    }).success,
    true,
  );
  assert.equal(
    createChargeSchema.safeParse({
      amount: "10000000",
      description: "Pro API",
      expiresInSeconds: 900,
    }).success,
    true,
  );
  assert.ok(
    DEFAULT_ASSET_CATALOG.some(
      (a) => a.chainId === 44005 && a.status === "LIVE" && a.symbol === "tUSD8",
    ),
  );
});

test("getLogsChunked splits >1000 blocks into <=1000 chunks with backoff retries, and filterNonZeroTransferLogs drops 0n ERC-20 transfers", async () => {
  const ranges: Array<[bigint, bigint]> = [];
  let transientFailures = 0;

  const mockClient = {
    async getBlockNumber() {
      return 2500n;
    },
    async getLogs(args: { fromBlock: bigint; toBlock: bigint }) {
      const span = args.toBlock - args.fromBlock + 1n;
      assert.ok(
        span <= MAX_LOG_RANGE,
        `Chunk span ${span} exceeded MAX_LOG_RANGE ${MAX_LOG_RANGE}`,
      );
      if (args.fromBlock === 1000n && transientFailures < 2) {
        transientFailures += 1;
        throw new Error("ECONNRESET: socket hang up");
      }
      ranges.push([args.fromBlock, args.toBlock]);
      return [
        {
          address: ADDR_1,
          topics: [BYTES32_1],
          data: "0x",
          blockNumber: args.fromBlock,
          blockHash: BYTES32_1,
          transactionHash: BYTES32_2,
          transactionIndex: 0,
          logIndex: 0,
          removed: false,
        },
      ];
    },
  } as unknown as PublicClient;

  const logs = await getLogsChunked(mockClient, {
    address: ADDR_1,
    fromBlock: 0n,
    toBlock: 2500n,
    retryDelayMs: 1,
  });

  assert.equal(transientFailures, 2);
  assert.deepEqual(ranges, [
    [0n, 999n],
    [1000n, 1999n],
    [2000n, 2500n],
  ]);
  assert.equal(logs.length, 3);

  // Blockscout log fetcher test
  const blockscoutLogs = await fetchBlockscoutLogs({
    explorerApiUrl: "https://explorer-test.qday.info/api",
    address: ADDR_1,
    fromBlock: 0n,
    toBlock: 500n,
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({
          status: "1",
          message: "OK",
          result: [
            {
              address: ADDR_1,
              topics: [ERC20_TRANSFER_TOPIC, BYTES32_1, BYTES32_2],
              data: "0x0",
              blockNumber: "0x64",
              transactionHash: BYTES32_1,
              logIndex: "0x0",
            },
            {
              address: ADDR_1,
              topics: [ERC20_TRANSFER_TOPIC, BYTES32_1, BYTES32_2],
              data: "0x00000000000000000000000000000000000000000000000000000000000f4240",
              blockNumber: "0x65",
              transactionHash: BYTES32_2,
              logIndex: "0x1",
            },
          ],
        }),
        { status: 200 },
      )) as unknown as typeof fetch,
  });

  assert.equal(blockscoutLogs.length, 2);

  // Zero-value ERC-20 transfer filter preserves non-zero Transfer & non-Transfer events, drops 0n ERC-20 Transfer
  const filtered = filterNonZeroTransferLogs([
    ...blockscoutLogs,
    {
      address: ADDR_1,
      topics: [BYTES32_1],
      data: "0x",
      transactionHash: BYTES32_1,
    },
  ]);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].transactionHash, BYTES32_2);
});
