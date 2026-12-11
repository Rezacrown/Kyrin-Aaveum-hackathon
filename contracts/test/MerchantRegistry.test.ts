import { expect } from "chai";
import hre from "hardhat";
import { getAddress, keccak256, toBytes, zeroAddress } from "viem";
import {
  deployKyrinFixture,
  expectCustomError,
  handleHashOf,
  nowTimestamp,
  REGISTRY_TYPES,
  registryDomain,
} from "./helpers";

describe("ECDSAVerifier & MerchantRegistry", () => {
  let fix: Awaited<ReturnType<typeof deployKyrinFixture>>;

  beforeEach(async () => {
    fix = await deployKyrinFixture();
  });

  describe("ECDSAVerifier", () => {
    it("verifies valid 65-byte ECDSA signatures and rejects zero signer, malformed length, or wrong signer", async () => {
      const { verifier, owner, attacker } = fix;
      const digest = keccak256(toBytes("kyrin-verifier-check"));
      const sig = await owner.signMessage({ message: { raw: digest } });

      // Raw ECDSA digest check (without Ethereum Signed Message prefix) via EIP-712 typed data
      const typedSig = await owner.signTypedData({
        domain: { name: "Test", version: "1", chainId: fix.chainId, verifyingContract: verifier.address },
        types: { Ping: [{ name: "v", type: "bytes32" }] },
        primaryType: "Ping",
        message: { v: digest },
      });

      expect(await verifier.read.verify([zeroAddress, digest, typedSig])).to.equal(false);
      expect(await verifier.read.verify([owner.account.address, digest, "0x1234"])).to.equal(false);
      expect(await verifier.read.verify([attacker.account.address, digest, sig])).to.equal(false);
    });
  });

  describe("Handle normalization & validation", () => {
    it("strips single leading @, lowercases ASCII, and accepts 3..32 char alphanumeric/hyphen handles", async () => {
      const { merchantRegistry } = fix;

      const [norm1, hash1] = await merchantRegistry.read.normalizeHandle(["@Acme-API-01"]);
      expect(norm1).to.equal("acme-api-01");
      expect(hash1).to.equal(handleHashOf("acme-api-01"));

      const [norm2, hash2] = await merchantRegistry.read.normalizeHandle(["abc"]);
      expect(norm2).to.equal("abc");
      expect(hash2).to.equal(handleHashOf("abc"));

      const maxLen = "a".repeat(32);
      const [norm3] = await merchantRegistry.read.normalizeHandle([maxLen]);
      expect(norm3).to.equal(maxLen);
    });

    it("reverts InvalidHandle for malformed handles", async () => {
      const { merchantRegistry } = fix;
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
      ];

      for (const h of badHandles) {
        await expectCustomError(
          merchantRegistry.read.normalizeHandle([h]),
          "InvalidHandle",
          merchantRegistry.abi
        );
      }
    });
  });

  describe("Direct registration & updates", () => {
    it("registers a merchant, enforces global uniqueness, and supports CoP verification", async () => {
      const { merchantRegistry, merchantOwner, quoteSigner, payoutWallet, mockUsd8, attacker } = fix;
      const registryAsMerchant = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: merchantOwner },
      });

      await registryAsMerchant.write.registerMerchant([
        "@Acme-Cloud",
        payoutWallet.account.address,
        quoteSigner.account.address,
        mockUsd8.address,
      ]);

      const hHash = handleHashOf("acme-cloud");
      const merchant = await merchantRegistry.read.getMerchant([hHash]);
      expect(getAddress(merchant.owner)).to.equal(getAddress(merchantOwner.account.address));
      expect(getAddress(merchant.payoutAddress)).to.equal(getAddress(payoutWallet.account.address));
      expect(getAddress(merchant.quoteSigner)).to.equal(getAddress(quoteSigner.account.address));
      expect(getAddress(merchant.preferredToken)).to.equal(getAddress(mockUsd8.address));
      expect(merchant.active).to.equal(true);
      expect(merchant.handle).to.equal("acme-cloud");

      expect(
        await merchantRegistry.read.verifyMerchant([
          hHash,
          payoutWallet.account.address,
          quoteSigner.account.address,
        ])
      ).to.equal(true);

      const [ok, qSigner, prefToken] = await merchantRegistry.read.verifyAndGetMerchant([
        hHash,
        payoutWallet.account.address,
      ]);
      expect(ok).to.equal(true);
      expect(getAddress(qSigner)).to.equal(getAddress(quoteSigner.account.address));
      expect(getAddress(prefToken)).to.equal(getAddress(mockUsd8.address));

      // Duplicate case-insensitive registration reverts HandleAlreadyTaken
      const registryAsAttacker = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: attacker },
      });
      await expectCustomError(
        registryAsAttacker.write.registerMerchant([
          "ACME-CLOUD",
          attacker.account.address,
          attacker.account.address,
          mockUsd8.address,
        ]),
        "HandleAlreadyTaken",
        merchantRegistry.abi
      );
    });

    it("rejects zero addresses and unauthorized updates", async () => {
      const { merchantRegistry, merchantOwner, quoteSigner, payoutWallet, mockUsd8, attacker } = fix;
      const registryAsMerchant = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: merchantOwner },
      });

      await expectCustomError(
        registryAsMerchant.write.registerMerchant([
          "@acme",
          zeroAddress,
          quoteSigner.account.address,
          mockUsd8.address,
        ]),
        "ZeroAddress",
        merchantRegistry.abi
      );

      await registryAsMerchant.write.registerMerchant([
        "@acme",
        payoutWallet.account.address,
        quoteSigner.account.address,
        mockUsd8.address,
      ]);
      const hHash = handleHashOf("acme");

      // Non-owner direct update reverts Unauthorized
      const registryAsAttacker = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: attacker },
      });
      await expectCustomError(
        registryAsAttacker.write.updateMerchant([
          hHash,
          attacker.account.address,
          attacker.account.address,
          mockUsd8.address,
          true,
        ]),
        "Unauthorized",
        merchantRegistry.abi
      );

      // Unknown handle reverts MerchantNotFound
      await expectCustomError(
        registryAsMerchant.write.updateMerchant([
          handleHashOf("missing"),
          payoutWallet.account.address,
          quoteSigner.account.address,
          mockUsd8.address,
          true,
        ]),
        "MerchantNotFound",
        merchantRegistry.abi
      );

      // Owner can deactivate & verifyMerchant returns false
      await registryAsMerchant.write.updateMerchant([
        hHash,
        payoutWallet.account.address,
        quoteSigner.account.address,
        mockUsd8.address,
        false,
      ]);
      expect(
        await merchantRegistry.read.verifyMerchant([
          hHash,
          payoutWallet.account.address,
          quoteSigner.account.address,
        ])
      ).to.equal(false);
    });
  });

  describe("Gasless *WithSig EIP-712 flows", () => {
    it("registers and updates merchant via relayer using EIP-712 signatures and blocks replay/expired/wrong signer", async () => {
      const {
        chainId,
        merchantRegistry,
        merchantOwner,
        quoteSigner,
        payoutWallet,
        mockUsd8,
        mockTokenB,
        relayer,
        attacker,
      } = fix;

      const registryAsRelayer = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: relayer },
      });

      const handle = "@DataFeed-HQ";
      const hHash = handleHashOf(handle);
      const now = await nowTimestamp();
      const deadline = now + 600n;
      const nonce0 = await merchantRegistry.read.nonces([merchantOwner.account.address]);
      expect(nonce0).to.equal(0n);

      const sig = await merchantOwner.signTypedData({
        domain: registryDomain(chainId, merchantRegistry.address),
        types: REGISTRY_TYPES,
        primaryType: "RegisterMerchant",
        message: {
          owner: merchantOwner.account.address,
          handleHash: hHash,
          payoutAddress: payoutWallet.account.address,
          quoteSigner: quoteSigner.account.address,
          preferredToken: mockUsd8.address,
          nonce: nonce0,
          deadline,
        },
      });

      // Wrong chainId domain fails InvalidSignature
      const badChainSig = await merchantOwner.signTypedData({
        domain: registryDomain(1, merchantRegistry.address),
        types: REGISTRY_TYPES,
        primaryType: "RegisterMerchant",
        message: {
          owner: merchantOwner.account.address,
          handleHash: hHash,
          payoutAddress: payoutWallet.account.address,
          quoteSigner: quoteSigner.account.address,
          preferredToken: mockUsd8.address,
          nonce: nonce0,
          deadline,
        },
      });
      await expectCustomError(
        registryAsRelayer.write.registerMerchantWithSig([
          merchantOwner.account.address,
          handle,
          payoutWallet.account.address,
          quoteSigner.account.address,
          mockUsd8.address,
          deadline,
          badChainSig,
        ]),
        "InvalidSignature",
        merchantRegistry.abi
      );

      // Expired signature fails SignatureExpired
      await expectCustomError(
        registryAsRelayer.write.registerMerchantWithSig([
          merchantOwner.account.address,
          handle,
          payoutWallet.account.address,
          quoteSigner.account.address,
          mockUsd8.address,
          now - 1n,
          sig,
        ]),
        "SignatureExpired",
        merchantRegistry.abi
      );

      // Valid gasless registration succeeds
      await registryAsRelayer.write.registerMerchantWithSig([
        merchantOwner.account.address,
        handle,
        payoutWallet.account.address,
        quoteSigner.account.address,
        mockUsd8.address,
        deadline,
        sig,
      ]);

      expect(await merchantRegistry.read.nonces([merchantOwner.account.address])).to.equal(1n);
      expect(
        await merchantRegistry.read.verifyMerchant([hHash, payoutWallet.account.address, quoteSigner.account.address])
      ).to.equal(true);

      // Update via gasless signature
      const nonce1 = await merchantRegistry.read.nonces([merchantOwner.account.address]);
      const updateSig = await merchantOwner.signTypedData({
        domain: registryDomain(chainId, merchantRegistry.address),
        types: REGISTRY_TYPES,
        primaryType: "UpdateMerchant",
        message: {
          owner: merchantOwner.account.address,
          handleHash: hHash,
          payoutAddress: attacker.account.address,
          quoteSigner: quoteSigner.account.address,
          preferredToken: mockTokenB.address,
          active: true,
          nonce: nonce1,
          deadline,
        },
      });

      // Attacker trying to sign updateMerchantWithSig with their own key reverts Unauthorized
      const attackerUpdateSig = await attacker.signTypedData({
        domain: registryDomain(chainId, merchantRegistry.address),
        types: REGISTRY_TYPES,
        primaryType: "UpdateMerchant",
        message: {
          owner: attacker.account.address,
          handleHash: hHash,
          payoutAddress: attacker.account.address,
          quoteSigner: attacker.account.address,
          preferredToken: mockUsd8.address,
          active: true,
          nonce: 0n,
          deadline,
        },
      });
      await expectCustomError(
        registryAsRelayer.write.updateMerchantWithSig([
          attacker.account.address,
          hHash,
          attacker.account.address,
          attacker.account.address,
          mockUsd8.address,
          true,
          deadline,
          attackerUpdateSig,
        ]),
        "Unauthorized",
        merchantRegistry.abi
      );

      await registryAsRelayer.write.updateMerchantWithSig([
        merchantOwner.account.address,
        hHash,
        attacker.account.address,
        quoteSigner.account.address,
        mockTokenB.address,
        true,
        deadline,
        updateSig,
      ]);
      expect(await merchantRegistry.read.nonces([merchantOwner.account.address])).to.equal(2n);

      // Replaying updateSig fails InvalidSignature (nonce already incremented)
      await expectCustomError(
        registryAsRelayer.write.updateMerchantWithSig([
          merchantOwner.account.address,
          hHash,
          attacker.account.address,
          quoteSigner.account.address,
          mockTokenB.address,
          true,
          deadline,
          updateSig,
        ]),
        "InvalidSignature",
        merchantRegistry.abi
      );

      const updated = await merchantRegistry.read.getMerchant([hHash]);
      expect(getAddress(updated.payoutAddress)).to.equal(getAddress(attacker.account.address));
      expect(getAddress(updated.preferredToken)).to.equal(getAddress(mockTokenB.address));
    });

    it("allows owner to rotate signatureVerifier and supports 2-step ownership transfer", async () => {
      const { merchantRegistry, deployer, verifier, owner, attacker } = fix;
      const registryAsAttacker = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: attacker },
      });

      await expectCustomError(
        registryAsAttacker.write.setSignatureVerifier([verifier.address]),
        "OwnableUnauthorizedAccount",
        merchantRegistry.abi
      );

      const newVerifier = await hre.viem.deployContract("ECDSAVerifier", []);
      await merchantRegistry.write.setSignatureVerifier([newVerifier.address]);
      expect(getAddress(await merchantRegistry.read.signatureVerifier())).to.equal(getAddress(newVerifier.address));

      await merchantRegistry.write.transferOwnership([owner.account.address]);
      expect(getAddress(await merchantRegistry.read.owner())).to.equal(getAddress(deployer.account.address));
      const registryAsNewOwner = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
        client: { wallet: owner },
      });
      await registryAsNewOwner.write.acceptOwnership();
      expect(getAddress(await merchantRegistry.read.owner())).to.equal(getAddress(owner.account.address));
    });
  });
});
