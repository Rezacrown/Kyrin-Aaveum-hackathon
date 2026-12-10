import { expect } from "chai";
import hre from "hardhat";
import { encodeAbiParameters, getAddress, keccak256, parseEventLogs, toBytes, zeroAddress } from "viem";
import {
  CARD_TYPE,
  chargeIdOf,
  deployKyrinFixture,
  expectCustomError,
  handleHashOf,
  increaseTimeAndMine,
  nowTimestamp,
  ONE_TUSD8,
  splitSignature,
  TUSD8_TYPES,
  tusd8Domain,
  VAULT_TYPES,
  vaultDomain,
} from "./helpers";

describe("CardVault", () => {
  let fix: Awaited<ReturnType<typeof deployKyrinFixture>>;

  beforeEach(async () => {
    fix = await deployKyrinFixture();
  });

  async function registerDefaultMerchant(preferredToken?: `0x${string}`) {
    const { merchantRegistry, merchantOwner, payoutWallet, quoteSigner, mockUsd8 } = fix;
    const registryAsMerchant = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
      client: { wallet: merchantOwner },
    });
    const token = preferredToken ?? mockUsd8.address;
    await registryAsMerchant.write.registerMerchant([
      "@acme-api",
      payoutWallet.account.address,
      quoteSigner.account.address,
      token,
    ]);
    return handleHashOf("acme-api");
  }

  async function signQuote(params: {
    chargeId: `0x${string}`;
    merchantHandleHash: `0x${string}`;
    token?: `0x${string}`;
    payoutAddress?: `0x${string}`;
    amount: bigint;
    expiresAt: bigint;
    signer?: typeof fix.quoteSigner;
    chainIdOverride?: number;
  }) {
    const { chainId, cardVault, mockUsd8, payoutWallet, quoteSigner } = fix;
    const quote = {
      chargeId: params.chargeId,
      merchantHandleHash: params.merchantHandleHash,
      token: params.token ?? mockUsd8.address,
      payoutAddress: params.payoutAddress ?? payoutWallet.account.address,
      amount: params.amount,
      expiresAt: params.expiresAt,
    };
    const merchantSig = await (params.signer ?? quoteSigner).signTypedData({
      domain: vaultDomain(params.chainIdOverride ?? chainId, cardVault.address),
      types: VAULT_TYPES,
      primaryType: "ChargeQuote",
      message: quote,
    });
    return { quote, merchantSig };
  }

  async function signSpendIntent(params: {
    cardId: `0x${string}`;
    chargeId: `0x${string}`;
    amount: bigint;
    maxFee: bigint;
    deadline: bigint;
    nonce: bigint;
    signer: typeof fix.owner;
    chainIdOverride?: number;
  }) {
    const { chainId, cardVault } = fix;
    const intent = {
      cardId: params.cardId,
      chargeId: params.chargeId,
      amount: params.amount,
      maxFee: params.maxFee,
      deadline: params.deadline,
      nonce: params.nonce,
    };
    const cardSig = await params.signer.signTypedData({
      domain: vaultDomain(params.chainIdOverride ?? chainId, cardVault.address),
      types: VAULT_TYPES,
      primaryType: "CardSpendIntent",
      message: intent,
    });
    return { intent, cardSig };
  }

  describe("Constructor, admin config & ceiling fee math", () => {
    it("initializes constructor parameters and ceiling fee math accurately", async () => {
      const { cardVault, mockUsd8, feeRecipient, merchantRegistry, verifier } = fix;

      expect(await cardVault.read.MAX_FEE_BPS()).to.equal(500);
      expect(await cardVault.read.feeBps()).to.equal(50);
      expect(getAddress(await cardVault.read.feeRecipient())).to.equal(getAddress(feeRecipient.account.address));
      expect(getAddress(await cardVault.read.merchantRegistry())).to.equal(getAddress(merchantRegistry.address));
      expect(getAddress(await cardVault.read.signatureVerifier())).to.equal(getAddress(verifier.address));
      expect(getAddress(await cardVault.read.settlementRouter())).to.equal(zeroAddress);
      expect(await cardVault.read.supportedTokens([mockUsd8.address])).to.equal(true);

      // Ceiling fee math: fee = (amount * 50 + 9999) / 10000
      expect(await cardVault.read.quoteFee([0n])).to.equal(0n);
      expect(await cardVault.read.quoteFee([1n])).to.equal(1n);
      expect(await cardVault.read.quoteFee([199n])).to.equal(1n);
      expect(await cardVault.read.quoteFee([200n])).to.equal(1n);
      expect(await cardVault.read.quoteFee([201n])).to.equal(2n);
      expect(await cardVault.read.quoteFee([10n * ONE_TUSD8])).to.equal(50_000n);
    });

    it("enforces onlyOwner and parameter guards on admin setters", async () => {
      const { cardVault, attacker, mockTokenB, owner } = fix;
      const vaultAsAttacker = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: attacker },
      });

      await expectCustomError(
        vaultAsAttacker.write.setFeeConfig([100, owner.account.address]),
        "OwnableUnauthorizedAccount",
        cardVault.abi
      );
      await expectCustomError(
        cardVault.write.setFeeConfig([501, owner.account.address]),
        "InvalidFeeBps",
        cardVault.abi
      );
      await expectCustomError(
        cardVault.write.setFeeConfig([100, zeroAddress]),
        "ZeroAddress",
        cardVault.abi
      );

      await cardVault.write.setFeeConfig([0, owner.account.address]);
      expect(await cardVault.read.quoteFee([10n * ONE_TUSD8])).to.equal(0n);

      await cardVault.write.setSupportedToken([mockTokenB.address, true]);
      expect(await cardVault.read.supportedTokens([mockTokenB.address])).to.equal(true);
    });
  });

  describe("Triple-mode Treasury deposits & direct/gasless withdrawals", () => {
    it("supports standard ERC-20 approve + deposit", async () => {
      const { mockUsd8, cardVault, owner, mockTokenB } = fix;
      await mockUsd8.write.mint([owner.account.address, 200n * ONE_TUSD8]);

      const usd8AsOwner = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, { client: { wallet: owner } });
      const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, { client: { wallet: owner } });

      await expectCustomError(vaultAsOwner.write.deposit([mockUsd8.address, 0n]), "InvalidAmount", cardVault.abi);
      await expectCustomError(
        vaultAsOwner.write.deposit([mockTokenB.address, ONE_TUSD8]),
        "UnsupportedToken",
        cardVault.abi
      );

      await usd8AsOwner.write.approve([cardVault.address, 150n * ONE_TUSD8]);
      await vaultAsOwner.write.deposit([mockUsd8.address, 150n * ONE_TUSD8]);

      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(150n * ONE_TUSD8);
      expect(await mockUsd8.read.balanceOf([cardVault.address])).to.equal(150n * ONE_TUSD8);
    });

    it("supports gasless EIP-3009 depositWithAuthorization (validAfter = 0) and blocks nonce replay", async () => {
      const { chainId, mockUsd8, cardVault, owner, relayer } = fix;
      await mockUsd8.write.mint([owner.account.address, 250n * ONE_TUSD8]);

      const amount = 100n * ONE_TUSD8;
      const salt = keccak256(toBytes("deposit-salt-1"));
      const authNonce = await cardVault.read.depositAuthorizationNonce([
        owner.account.address,
        mockUsd8.address,
        amount,
        salt,
      ]);
      const now = await nowTimestamp();
      const validBefore = now + 600n;

      const sig = await owner.signTypedData({
        domain: tusd8Domain(chainId, mockUsd8.address),
        types: TUSD8_TYPES,
        primaryType: "ReceiveWithAuthorization",
        message: {
          from: owner.account.address,
          to: cardVault.address,
          value: amount,
          validAfter: 0n,
          validBefore,
          nonce: authNonce,
        },
      });
      const { v, r, s } = splitSignature(sig);

      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });
      await vaultAsRelayer.write.depositWithAuthorization([
        mockUsd8.address,
        owner.account.address,
        amount,
        0n,
        validBefore,
        salt,
        v,
        r,
        s,
      ]);

      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(amount);

      // Replay reverts in MockUSD8
      await expectCustomError(
        vaultAsRelayer.write.depositWithAuthorization([
          mockUsd8.address,
          owner.account.address,
          amount,
          0n,
          validBefore,
          salt,
          v,
          r,
          s,
        ]),
        "AuthorizationUsedAlready",
        mockUsd8.abi
      );
    });

    it("supports gasless EIP-2612 depositWithPermit including front-run permit resilience", async () => {
      const { chainId, mockUsd8, cardVault, owner, relayer, attacker } = fix;
      await mockUsd8.write.mint([owner.account.address, 200n * ONE_TUSD8]);

      const amount = 80n * ONE_TUSD8;
      const now = await nowTimestamp();
      const deadline = now + 600n;
      const permitNonce = await mockUsd8.read.nonces([owner.account.address]);

      const sig = await owner.signTypedData({
        domain: tusd8Domain(chainId, mockUsd8.address),
        types: TUSD8_TYPES,
        primaryType: "Permit",
        message: {
          owner: owner.account.address,
          spender: cardVault.address,
          value: amount,
          nonce: permitNonce,
          deadline,
        },
      });
      const { v, r, s } = splitSignature(sig);

      // Attacker front-runs permit directly on the token before relayer submits depositWithPermit
      const usd8AsAttacker = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, {
        client: { wallet: attacker },
      });
      await usd8AsAttacker.write.permit([owner.account.address, cardVault.address, amount, deadline, v, r, s]);

      // depositWithPermit still succeeds via try/catch around permit + safeTransferFrom
      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });
      await vaultAsRelayer.write.depositWithPermit([
        mockUsd8.address,
        owner.account.address,
        amount,
        deadline,
        v,
        r,
        s,
      ]);
      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(amount);

      // Fresh non-front-run permit also succeeds
      const amount2 = 40n * ONE_TUSD8;
      const permitNonce2 = await mockUsd8.read.nonces([owner.account.address]);
      const sig2 = await owner.signTypedData({
        domain: tusd8Domain(chainId, mockUsd8.address),
        types: TUSD8_TYPES,
        primaryType: "Permit",
        message: {
          owner: owner.account.address,
          spender: cardVault.address,
          value: amount2,
          nonce: permitNonce2,
          deadline,
        },
      });
      const p2 = splitSignature(sig2);
      await vaultAsRelayer.write.depositWithPermit([
        mockUsd8.address,
        owner.account.address,
        amount2,
        deadline,
        p2.v,
        p2.r,
        p2.s,
      ]);
      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(
        amount + amount2
      );
    });

    it("allows direct and gasless withdrawals even when cards are frozen or revoked", async () => {
      const { chainId, mockUsd8, cardVault, owner, relayer, payoutWallet } = fix;
      await mockUsd8.write.mint([owner.account.address, 100n * ONE_TUSD8]);
      const usd8AsOwner = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, { client: { wallet: owner } });
      const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, { client: { wallet: owner } });
      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });

      await usd8AsOwner.write.approve([cardVault.address, 100n * ONE_TUSD8]);
      await vaultAsOwner.write.deposit([mockUsd8.address, 100n * ONE_TUSD8]);

      const cardId = await cardVault.read.predictCardId([owner.account.address, 0n]);
      await vaultAsOwner.write.issueCard([
        {
          signer: owner.account.address,
          token: mockUsd8.address,
          cardType: CARD_TYPE.HUMAN,
          maxPerTx: 50n * ONE_TUSD8,
          dailyLimit: 50n * ONE_TUSD8,
          totalLimit: 50n * ONE_TUSD8,
          expiresAt: 0n,
          allowlistEnabled: false,
          initialAllowlist: [],
        },
      ]);
      await vaultAsOwner.write.setCardFrozen([cardId, true]);
      await vaultAsOwner.write.revokeCard([cardId]);

      // Direct withdraw still works
      await vaultAsOwner.write.withdrawTreasury([mockUsd8.address, owner.account.address, 30n * ONE_TUSD8]);
      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(70n * ONE_TUSD8);

      // Overdraw reverts InsufficientTreasuryBalance
      await expectCustomError(
        vaultAsOwner.write.withdrawTreasury([mockUsd8.address, owner.account.address, 71n * ONE_TUSD8]),
        "InsufficientTreasuryBalance",
        cardVault.abi
      );

      // Gasless withdrawTreasuryWithSig
      const deadline = (await nowTimestamp()) + 600n;
      const nonce = await cardVault.read.nonces([owner.account.address]);
      const sig = await owner.signTypedData({
        domain: vaultDomain(chainId, cardVault.address),
        types: VAULT_TYPES,
        primaryType: "WithdrawTreasury",
        message: {
          owner: owner.account.address,
          token: mockUsd8.address,
          to: payoutWallet.account.address,
          amount: 25n * ONE_TUSD8,
          nonce,
          deadline,
        },
      });
      await vaultAsRelayer.write.withdrawTreasuryWithSig([
        owner.account.address,
        mockUsd8.address,
        payoutWallet.account.address,
        25n * ONE_TUSD8,
        deadline,
        sig,
      ]);

      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(45n * ONE_TUSD8);
      expect(await mockUsd8.read.balanceOf([payoutWallet.account.address])).to.equal(25n * ONE_TUSD8);
    });
  });

  describe("Card lifecycle, CardIssued reconstructability & *WithSig controls", () => {
    it("issues cards deterministically, emits full CardIssued event data, and manages freeze/revoke/allowlist", async () => {
      const { chainId, publicClient, mockUsd8, cardVault, owner, agentSigner, relayer, attacker } = fix;
      const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, { client: { wallet: owner } });
      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });
      const vaultAsAttacker = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: attacker },
      });

      const h1 = handleHashOf("acme-api");
      const h2 = handleHashOf("datafeed");

      // Invalid limit hierarchies revert
      await expectCustomError(
        vaultAsOwner.write.issueCard([
          {
            signer: agentSigner.account.address,
            token: mockUsd8.address,
            cardType: CARD_TYPE.AGENT,
            maxPerTx: 100n * ONE_TUSD8,
            dailyLimit: 50n * ONE_TUSD8,
            totalLimit: 200n * ONE_TUSD8,
            expiresAt: 0n,
            allowlistEnabled: false,
            initialAllowlist: [],
          },
        ]),
        "InvalidLimitHierarchy",
        cardVault.abi
      );
      await expectCustomError(
        vaultAsOwner.write.issueCard([
          {
            signer: agentSigner.account.address,
            token: mockUsd8.address,
            cardType: CARD_TYPE.AGENT,
            maxPerTx: 10n * ONE_TUSD8,
            dailyLimit: 100n * ONE_TUSD8,
            totalLimit: 50n * ONE_TUSD8,
            expiresAt: 0n,
            allowlistEnabled: false,
            initialAllowlist: [],
          },
        ]),
        "InvalidLimitHierarchy",
        cardVault.abi
      );

      // Gasless issueCardWithSig with initialAllowlist
      const now = await nowTimestamp();
      const deadline = now + 600n;
      const expiresAt = now + 86_400n;
      const expectedCardId = await cardVault.read.predictCardId([owner.account.address, 0n]);
      const nonce0 = await cardVault.read.nonces([owner.account.address]);

      const cardParams = {
        signer: agentSigner.account.address,
        token: mockUsd8.address,
        cardType: CARD_TYPE.AGENT,
        maxPerTx: 25n * ONE_TUSD8,
        dailyLimit: 100n * ONE_TUSD8,
        totalLimit: 500n * ONE_TUSD8,
        expiresAt,
        allowlistEnabled: true,
        initialAllowlist: [h1, h2],
      };

      const issueSig = await owner.signTypedData({
        domain: vaultDomain(chainId, cardVault.address),
        types: VAULT_TYPES,
        primaryType: "IssueCard",
        message: {
          owner: owner.account.address,
          ...cardParams,
          nonce: nonce0,
          deadline,
        },
      });

      const txHash = await vaultAsRelayer.write.issueCardWithSig([
        owner.account.address,
        cardParams,
        deadline,
        issueSig,
      ]);
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
      const issuedEvents = parseEventLogs({
        abi: cardVault.abi,
        eventName: "CardIssued",
        logs: receipt.logs,
      });

      expect(issuedEvents).to.have.lengthOf(1);
      expect(issuedEvents[0].args.cardId).to.equal(expectedCardId);
      expect(issuedEvents[0].args.initialAllowlist).to.deep.equal([h1, h2]);
      expect(issuedEvents[0].args.createdAt > 0n).to.equal(true);
      expect(await cardVault.read.isMerchantAllowed([expectedCardId, h1])).to.equal(true);
      expect(await cardVault.read.isMerchantAllowed([expectedCardId, handleHashOf("other")])).to.equal(false);

      // Gasless allowlist update (remove h2, add h3)
      const h3 = handleHashOf("qdaycloud");
      const nonce1 = await cardVault.read.nonces([owner.account.address]);
      const allowSig = await owner.signTypedData({
        domain: vaultDomain(chainId, cardVault.address),
        types: VAULT_TYPES,
        primaryType: "SetCardMerchantAllowlist",
        message: {
          owner: owner.account.address,
          cardId: expectedCardId,
          handles: [h3],
          allowed: true,
          nonce: nonce1,
          deadline,
        },
      });
      await vaultAsRelayer.write.setCardMerchantAllowlistWithSig([
        owner.account.address,
        expectedCardId,
        [h3],
        true,
        deadline,
        allowSig,
      ]);
      expect(await cardVault.read.isMerchantAllowed([expectedCardId, h3])).to.equal(true);

      // Unauthorized attacker cannot freeze or revoke
      await expectCustomError(
        vaultAsAttacker.write.setCardFrozen([expectedCardId, true]),
        "Unauthorized",
        cardVault.abi
      );

      // Gasless freeze & unfreeze
      const nonce2 = await cardVault.read.nonces([owner.account.address]);
      const freezeSig = await owner.signTypedData({
        domain: vaultDomain(chainId, cardVault.address),
        types: VAULT_TYPES,
        primaryType: "SetCardFrozen",
        message: { owner: owner.account.address, cardId: expectedCardId, frozen: true, nonce: nonce2, deadline },
      });
      await vaultAsRelayer.write.setCardFrozenWithSig([
        owner.account.address,
        expectedCardId,
        true,
        deadline,
        freezeSig,
      ]);
      expect((await cardVault.read.getCard([expectedCardId])).frozen).to.equal(true);

      // Gasless revoke
      const nonce3 = await cardVault.read.nonces([owner.account.address]);
      const revokeSig = await owner.signTypedData({
        domain: vaultDomain(chainId, cardVault.address),
        types: VAULT_TYPES,
        primaryType: "RevokeCard",
        message: { owner: owner.account.address, cardId: expectedCardId, nonce: nonce3, deadline },
      });
      await vaultAsRelayer.write.revokeCardWithSig([owner.account.address, expectedCardId, deadline, revokeSig]);
      expect((await cardVault.read.getCard([expectedCardId])).revoked).to.equal(true);

      // Further mutations on revoked card revert CardRevoked
      await expectCustomError(
        vaultAsOwner.write.setCardFrozen([expectedCardId, false]),
        "CardRevoked",
        cardVault.abi
      );
    });
  });

  describe("Settlement happy paths & ISettlementRouter", () => {
    it("settles Human and Agent charges with exact additive ceiling fee math", async () => {
      const { mockUsd8, cardVault, owner, agentSigner, feeRecipient, payoutWallet, relayer } = fix;
      const merchantHandleHash = await registerDefaultMerchant();

      await mockUsd8.write.mint([owner.account.address, 200n * ONE_TUSD8]);
      const usd8AsOwner = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, { client: { wallet: owner } });
      const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, { client: { wallet: owner } });
      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });
      await usd8AsOwner.write.approve([cardVault.address, 200n * ONE_TUSD8]);
      await vaultAsOwner.write.deposit([mockUsd8.address, 200n * ONE_TUSD8]);

      // Issue Human card (signer = owner) & Agent card (signer = agentSigner with 0 ETH/0 tUSD8)
      const humanCardId = await cardVault.read.predictCardId([owner.account.address, 0n]);
      await vaultAsOwner.write.issueCard([
        {
          signer: owner.account.address,
          token: mockUsd8.address,
          cardType: CARD_TYPE.HUMAN,
          maxPerTx: 50n * ONE_TUSD8,
          dailyLimit: 100n * ONE_TUSD8,
          totalLimit: 500n * ONE_TUSD8,
          expiresAt: 0n,
          allowlistEnabled: false,
          initialAllowlist: [],
        },
      ]);

      const agentCardId = await cardVault.read.predictCardId([owner.account.address, 1n]);
      await vaultAsOwner.write.issueCard([
        {
          signer: agentSigner.account.address,
          token: mockUsd8.address,
          cardType: CARD_TYPE.AGENT,
          maxPerTx: 50n * ONE_TUSD8,
          dailyLimit: 100n * ONE_TUSD8,
          totalLimit: 500n * ONE_TUSD8,
          expiresAt: 0n,
          allowlistEnabled: true,
          initialAllowlist: [merchantHandleHash],
        },
      ]);

      const now = await nowTimestamp();

      // 1) Human card pays 10 tUSD8 -> fee 0.05 tUSD8 (50_000 base units)
      const charge1 = chargeIdOf("human-charge-1");
      const amount1 = 10n * ONE_TUSD8;
      const expectedFee1 = 50_000n;
      const { quote: q1, merchantSig: ms1 } = await signQuote({
        chargeId: charge1,
        merchantHandleHash,
        amount: amount1,
        expiresAt: now + 600n,
      });
      const { intent: i1, cardSig: cs1 } = await signSpendIntent({
        cardId: humanCardId,
        chargeId: charge1,
        amount: amount1,
        maxFee: expectedFee1,
        deadline: now + 600n,
        nonce: 0n,
        signer: owner,
      });
      await vaultAsRelayer.write.settleCharge([q1, ms1, i1, cs1]);

      expect(await mockUsd8.read.balanceOf([payoutWallet.account.address])).to.equal(amount1);
      expect(await mockUsd8.read.balanceOf([feeRecipient.account.address])).to.equal(expectedFee1);
      expect(await cardVault.read.treasuryBalance([owner.account.address, mockUsd8.address])).to.equal(
        200n * ONE_TUSD8 - (amount1 + expectedFee1)
      );

      // 2) Agent card micro-payment of 1 base unit -> ceiling fee = 1 base unit
      const charge2 = chargeIdOf("agent-micro-charge");
      const amount2 = 1n;
      const expectedFee2 = 1n;
      const { quote: q2, merchantSig: ms2 } = await signQuote({
        chargeId: charge2,
        merchantHandleHash,
        amount: amount2,
        expiresAt: now + 600n,
      });
      const { intent: i2, cardSig: cs2 } = await signSpendIntent({
        cardId: agentCardId,
        chargeId: charge2,
        amount: amount2,
        maxFee: expectedFee2,
        deadline: now + 600n,
        nonce: 0n,
        signer: agentSigner,
      });
      await vaultAsRelayer.write.settleCharge([q2, ms2, i2, cs2]);

      const receipt2 = await cardVault.read.getSettlementReceipt([charge2]);
      expect(receipt2.cardId).to.equal(agentCardId);
      expect(receipt2.amount).to.equal(1n);
      expect(receipt2.fee).to.equal(1n);
      expect((await cardVault.read.getCard([agentCardId])).spendNonce).to.equal(1n);
      expect(await mockUsd8.read.balanceOf([payoutWallet.account.address])).to.equal(amount1 + 1n);
      expect(await mockUsd8.read.balanceOf([feeRecipient.account.address])).to.equal(expectedFee1 + 1n);
    });

    it("routes cross-token settlements via MockSettlementRouter and enforces SettlementRouterNotConfigured / slippage", async () => {
      const { mockUsd8, mockTokenB, mockRouter, cardVault, owner, payoutWallet, feeRecipient, relayer } = fix;
      const merchantHandleHash = await registerDefaultMerchant(mockTokenB.address);

      await mockUsd8.write.mint([owner.account.address, 100n * ONE_TUSD8]);
      await mockTokenB.write.mint([mockRouter.address, 100n * ONE_TUSD8]);

      const usd8AsOwner = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, { client: { wallet: owner } });
      const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, { client: { wallet: owner } });
      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });

      await usd8AsOwner.write.approve([cardVault.address, 100n * ONE_TUSD8]);
      await vaultAsOwner.write.deposit([mockUsd8.address, 100n * ONE_TUSD8]);

      const cardId = await cardVault.read.predictCardId([owner.account.address, 0n]);
      await vaultAsOwner.write.issueCard([
        {
          signer: owner.account.address,
          token: mockUsd8.address,
          cardType: CARD_TYPE.HUMAN,
          maxPerTx: 100n * ONE_TUSD8,
          dailyLimit: 100n * ONE_TUSD8,
          totalLimit: 100n * ONE_TUSD8,
          expiresAt: 0n,
          allowlistEnabled: false,
          initialAllowlist: [],
        },
      ]);

      const now = await nowTimestamp();
      const amount = 20n * ONE_TUSD8;
      const fee = await cardVault.read.quoteFee([amount]);
      const cid = chargeIdOf("cross-token-1");

      const { quote, merchantSig } = await signQuote({
        chargeId: cid,
        merchantHandleHash,
        token: mockUsd8.address,
        amount,
        expiresAt: now + 600n,
      });
      const { intent, cardSig } = await signSpendIntent({
        cardId,
        chargeId: cid,
        amount,
        maxFee: fee,
        deadline: now + 600n,
        nonce: 0n,
        signer: owner,
      });

      // Unconfigured router reverts SettlementRouterNotConfigured
      await expectCustomError(
        vaultAsRelayer.write.settleChargeRouted([quote, merchantSig, intent, cardSig, amount, "0x"]),
        "SettlementRouterNotConfigured",
        cardVault.abi
      );

      await cardVault.write.setSettlementRouter([mockRouter.address]);

      // Router returning below minAmountOut reverts
      const lowOutData = encodeAbiParameters([{ type: "uint256" }], [amount - 1n]);
      await expectCustomError(
        vaultAsRelayer.write.settleChargeRouted([quote, merchantSig, intent, cardSig, amount, lowOutData]),
        "SlippageExceeded",
        mockRouter.abi
      );

      // Successful 1:1 routed settlement
      await vaultAsRelayer.write.settleChargeRouted([quote, merchantSig, intent, cardSig, amount, "0x"]);

      expect(await mockTokenB.read.balanceOf([payoutWallet.account.address])).to.equal(amount);
      expect(await mockUsd8.read.balanceOf([feeRecipient.account.address])).to.equal(fee);
      expect(await mockUsd8.read.allowance([cardVault.address, mockRouter.address])).to.equal(0n);
    });
  });

  describe("Negative security & guardrail enforcement", () => {
    it("enforces every CardVault guardrail error and resets dailyLimit after 24h UTC rollover", async () => {
      const { mockUsd8, mockTokenB, cardVault, merchantRegistry, merchantOwner, owner, agentSigner, attacker, relayer } =
        fix;
      const merchantHandleHash = await registerDefaultMerchant();
      const otherHandleHash = handleHashOf("other-shop");
      const registryAsMerchant = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: merchantOwner },
      });
      await registryAsMerchant.write.registerMerchant([
        "@other-shop",
        merchantOwner.account.address,
        merchantOwner.account.address,
        mockUsd8.address,
      ]);

      await mockUsd8.write.mint([owner.account.address, 500n * ONE_TUSD8]);
      const usd8AsOwner = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, { client: { wallet: owner } });
      const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, { client: { wallet: owner } });
      const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: relayer },
      });

      await usd8AsOwner.write.approve([cardVault.address, 500n * ONE_TUSD8]);
      await vaultAsOwner.write.deposit([mockUsd8.address, 40n * ONE_TUSD8]); // deliberately bounded for Treasury test

      const now = await nowTimestamp();
      const cardExpiry = now + 300_000n;
      const cardId = await cardVault.read.predictCardId([owner.account.address, 0n]);
      await vaultAsOwner.write.issueCard([
        {
          signer: agentSigner.account.address,
          token: mockUsd8.address,
          cardType: CARD_TYPE.AGENT,
          maxPerTx: 12n * ONE_TUSD8,
          dailyLimit: 20n * ONE_TUSD8,
          totalLimit: 30n * ONE_TUSD8,
          expiresAt: cardExpiry,
          allowlistEnabled: true,
          initialAllowlist: [merchantHandleHash],
        },
      ]);

      const amount = 10n * ONE_TUSD8;
      const fee = await cardVault.read.quoteFee([amount]); // 50_000

      // 1) QuoteExpired
      {
        const cid = chargeIdOf("c-qexp");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now - 1n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "QuoteExpired",
          cardVault.abi
        );
      }

      // 2) IntentExpired
      {
        const cid = chargeIdOf("c-iexp");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now - 1n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "IntentExpired",
          cardVault.abi
        );
      }

      // 3) UnsupportedToken & TokenMismatch
      {
        const cid = chargeIdOf("c-tok");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          token: mockTokenB.address,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "UnsupportedToken",
          cardVault.abi
        );

        await cardVault.write.setSupportedToken([mockTokenB.address, true]);
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "TokenMismatch",
          cardVault.abi
        );
      }

      // 4) CardFrozen & unfreeze
      await vaultAsOwner.write.setCardFrozen([cardId, true]);
      {
        const cid = chargeIdOf("c-frozen");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "CardFrozen",
          cardVault.abi
        );
      }
      await vaultAsOwner.write.setCardFrozen([cardId, false]);

      // 5) InvalidNonce
      {
        const cid = chargeIdOf("c-nonce");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 99n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "InvalidNonce",
          cardVault.abi
        );
      }

      // 6) MerchantNotAllowed
      {
        const cid = chargeIdOf("c-allow");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash: otherHandleHash,
          payoutAddress: merchantOwner.account.address,
          amount,
          expiresAt: now + 600n,
          signer: merchantOwner,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "MerchantNotAllowed",
          cardVault.abi
        );
      }

      // 7) MerchantNotVerified (wrong payoutAddress)
      {
        const cid = chargeIdOf("c-cop");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          payoutAddress: attacker.account.address,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "MerchantNotVerified",
          cardVault.abi
        );
      }

      // 8) InvalidMerchantSignature & cross-chain replay
      {
        const cid = chargeIdOf("c-msig");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
          chainIdOverride: 44005, // wrong chain domain!
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "InvalidMerchantSignature",
          cardVault.abi
        );
      }

      // 9) InvalidCardSignature & cross-chain replay
      {
        const cid = chargeIdOf("c-csig");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: attacker,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "InvalidCardSignature",
          cardVault.abi
        );
      }

      // 10) FeeExceedsMax
      {
        const cid = chargeIdOf("c-fee");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee - 1n,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "FeeExceedsMax",
          cardVault.abi
        );
      }

      // 11) MaxPerTxExceeded (12.00 subtotal + 0.06 fee = 12.06 > 12.00 cap)
      {
        const cid = chargeIdOf("c-maxtx");
        const overTx = 12n * ONE_TUSD8;
        const overFee = await cardVault.read.quoteFee([overTx]);
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount: overTx,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount: overTx,
          maxFee: overFee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "MaxPerTxExceeded",
          cardVault.abi
        );
      }

      // 12) Settle charge 1 (10.05 tUSD8), then hit ChargeAlreadySettled on replay, then DailyLimitExceeded on 2nd 10.05
      const settledCid = chargeIdOf("c-settled-day1");
      {
        const { quote, merchantSig } = await signQuote({
          chargeId: settledCid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: settledCid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]);
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "ChargeAlreadySettled",
          cardVault.abi
        );
      }

      // 2nd 10.05 attempt same day -> 10.05 + 10.05 = 20.10 > 20.00 dailyLimit -> DailyLimitExceeded
      {
        const cid = chargeIdOf("c-daily-exceed");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: 1n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "DailyLimitExceeded",
          cardVault.abi
        );
      }

      // 13) Advance time by 24h -> daily budget resets cleanly! Spend 10.05 again (totalSpent = 20.10)
      const day2Now = await increaseTimeAndMine(86_400);
      expect(await cardVault.read.remainingDailyBudget([cardId])).to.equal(20n * ONE_TUSD8);
      {
        const cid = chargeIdOf("c-settled-day2");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: day2Now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: day2Now + 600n,
          nonce: 1n,
          signer: agentSigner,
        });
        await vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]);
      }

      // 14) Advance another 24h -> TotalLimitExceeded (20.10 + 10.05 = 30.15 > 30.00 totalLimit)
      const day3Now = await increaseTimeAndMine(86_400);
      {
        const cid = chargeIdOf("c-total-exceed");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: day3Now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: day3Now + 600n,
          nonce: 2n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "TotalLimitExceeded",
          cardVault.abi
        );
      }

      // 15) InsufficientTreasuryBalance (withdraw down to 1 tUSD8, spend 5 tUSD8 with uncapped card)
      await vaultAsOwner.write.withdrawTreasury([mockUsd8.address, owner.account.address, 18n * ONE_TUSD8]);
      const uncappedCardId = await cardVault.read.predictCardId([owner.account.address, 1n]);
      await vaultAsOwner.write.issueCard([
        {
          signer: agentSigner.account.address,
          token: mockUsd8.address,
          cardType: CARD_TYPE.AGENT,
          maxPerTx: 0n,
          dailyLimit: 0n,
          totalLimit: 0n,
          expiresAt: 0n,
          allowlistEnabled: false,
          initialAllowlist: [],
        },
      ]);
      {
        const cid = chargeIdOf("c-insuff-treasury");
        const amt = 5n * ONE_TUSD8;
        const f = await cardVault.read.quoteFee([amt]);
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount: amt,
          expiresAt: day3Now + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId: uncappedCardId,
          chargeId: cid,
          amount: amt,
          maxFee: f,
          deadline: day3Now + 600n,
          nonce: 0n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "InsufficientTreasuryBalance",
          cardVault.abi
        );
      }

      // 16) CardExpired after cardExpiry, and CardRevoked precedence over everything else
      const expiredNow = await increaseTimeAndMine(200_000);
      {
        const cid = chargeIdOf("c-card-exp");
        const { quote, merchantSig } = await signQuote({
          chargeId: cid,
          merchantHandleHash,
          amount,
          expiresAt: expiredNow + 600n,
        });
        const { intent, cardSig } = await signSpendIntent({
          cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: expiredNow + 600n,
          nonce: 2n,
          signer: agentSigner,
        });
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "CardExpired",
          cardVault.abi
        );

        await vaultAsOwner.write.revokeCard([cardId]);
        await expectCustomError(
          vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]),
          "CardRevoked",
          cardVault.abi
        );
      }
    });
  });
});
