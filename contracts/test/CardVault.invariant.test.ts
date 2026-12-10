import { expect } from "chai";
import hre from "hardhat";
import { type Hex, keccak256, toBytes } from "viem";
import {
  CARD_TYPE,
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

/** Deterministic PRNG (Mulberry32) so randomized fuzz sequences are 100% reproducible. */
function createPrng(seed: number) {
  let state = seed >>> 0;
  return {
    nextUint(maxExclusive: number): number {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return Math.floor(u * maxExclusive);
    },
  };
}

describe("CardVault Conservation Invariant (100-step Stateful Fuzz)", () => {
  it("preserves token.balanceOf(cardVault) == sum(treasuryBalance) across 100+ randomized multi-actor operations", async () => {
    const fix = await deployKyrinFixture();
    const {
      chainId,
      mockUsd8,
      cardVault,
      merchantRegistry,
      feeRecipient,
      merchantOwner,
      quoteSigner,
      payoutWallet,
      relayer,
    } = fix;

    const walletClients = await hre.viem.getWalletClients();
    // Pick 3 distinct Treasury owners + 2 distinct agent keys (disjoint from feeRecipient & payoutWallet)
    const actors = [walletClients[10], walletClients[11], walletClients[12]];
    const agentSigners = [walletClients[13], walletClients[14]];

    // Register verified merchant
    const registryAsMerchant = await hre.viem.getContractAt("MerchantRegistry", merchantRegistry.address, {
      client: { wallet: merchantOwner },
    });
    await registryAsMerchant.write.registerMerchant([
      "@fuzz-store",
      payoutWallet.account.address,
      quoteSigner.account.address,
      mockUsd8.address,
    ]);
    const merchantHandleHash = handleHashOf("fuzz-store");

    const vaultAsRelayer = await hre.viem.getContractAt("CardVault", cardVault.address, {
      client: { wallet: relayer },
    });

    interface TrackedCard {
      cardId: Hex;
      ownerIdx: number;
      signer: (typeof actors)[number];
      frozen: boolean;
      revoked: boolean;
      nonce: bigint;
    }

    const trackedCards: TrackedCard[] = [];
    const expectedTreasury = new Map<string, bigint>(actors.map((a) => [a.account.address, 0n]));
    let totalDeposited = 0n;
    let totalWithdrawn = 0n;
    let totalMerchantPaid = 0n;
    let totalFeesPaid = 0n;
    let successfulDeposits = 0;
    let successfulWithdrawals = 0;
    let successfulSettlements = 0;
    let expectedGuardrailReverts = 0;

    // Issue one initial card per actor
    for (let idx = 0; idx < actors.length; idx++) {
      const actor = actors[idx];
      const signer = idx === 0 ? actor : agentSigners[idx % agentSigners.length];
      const vaultAsActor = await hre.viem.getContractAt("CardVault", cardVault.address, {
        client: { wallet: actor },
      });
      const cardId = await cardVault.read.predictCardId([actor.account.address, 0n]);
      await vaultAsActor.write.issueCard([
        {
          signer: signer.account.address,
          token: mockUsd8.address,
          cardType: idx === 0 ? CARD_TYPE.HUMAN : CARD_TYPE.AGENT,
          maxPerTx: 25n * ONE_TUSD8,
          dailyLimit: 60n * ONE_TUSD8,
          totalLimit: 200n * ONE_TUSD8,
          expiresAt: 0n,
          allowlistEnabled: idx !== 0,
          initialAllowlist: idx !== 0 ? [merchantHandleHash] : [],
        },
      ]);
      trackedCards.push({
        cardId,
        ownerIdx: idx,
        signer,
        frozen: false,
        revoked: false,
        nonce: 0n,
      });
    }

    const rng = createPrng(20261210);
    const STEPS = 120;

    for (let step = 0; step < STEPS; step++) {
      const action = rng.nextUint(6);
      const actorIdx = rng.nextUint(actors.length);
      const actor = actors[actorIdx];

      if (action === 0 || action === 1) {
        // Deposit via one of all 3 deposit modes
        const amount = BigInt(rng.nextUint(50) + 1) * ONE_TUSD8;
        await mockUsd8.write.mint([actor.account.address, amount]);
        const mode = rng.nextUint(3);

        if (mode === 0) {
          const usd8AsActor = await hre.viem.getContractAt("MockUSD8", mockUsd8.address, {
            client: { wallet: actor },
          });
          const vaultAsActor = await hre.viem.getContractAt("CardVault", cardVault.address, {
            client: { wallet: actor },
          });
          await usd8AsActor.write.approve([cardVault.address, amount]);
          await vaultAsActor.write.deposit([mockUsd8.address, amount]);
        } else if (mode === 1) {
          const salt = keccak256(toBytes(`fuzz-salt-${step}`));
          const authNonce = await cardVault.read.depositAuthorizationNonce([
            actor.account.address,
            mockUsd8.address,
            amount,
            salt,
          ]);
          const validBefore = (await nowTimestamp()) + 600n;
          const sig = await actor.signTypedData({
            domain: tusd8Domain(chainId, mockUsd8.address),
            types: TUSD8_TYPES,
            primaryType: "ReceiveWithAuthorization",
            message: {
              from: actor.account.address,
              to: cardVault.address,
              value: amount,
              validAfter: 0n,
              validBefore,
              nonce: authNonce,
            },
          });
          const { v, r, s } = splitSignature(sig);
          await vaultAsRelayer.write.depositWithAuthorization([
            mockUsd8.address,
            actor.account.address,
            amount,
            0n,
            validBefore,
            salt,
            v,
            r,
            s,
          ]);
        } else {
          const deadline = (await nowTimestamp()) + 600n;
          const permitNonce = await mockUsd8.read.nonces([actor.account.address]);
          const sig = await actor.signTypedData({
            domain: tusd8Domain(chainId, mockUsd8.address),
            types: TUSD8_TYPES,
            primaryType: "Permit",
            message: {
              owner: actor.account.address,
              spender: cardVault.address,
              value: amount,
              nonce: permitNonce,
              deadline,
            },
          });
          const { v, r, s } = splitSignature(sig);
          await vaultAsRelayer.write.depositWithPermit([
            mockUsd8.address,
            actor.account.address,
            amount,
            deadline,
            v,
            r,
            s,
          ]);
        }

        expectedTreasury.set(actor.account.address, (expectedTreasury.get(actor.account.address) ?? 0n) + amount);
        totalDeposited += amount;
        successfulDeposits++;
      } else if (action === 2) {
        // Withdraw (direct or gasless, sometimes attempting overdraw)
        const currentBal = await cardVault.read.treasuryBalance([actor.account.address, mockUsd8.address]);
        const tryOverdraw = rng.nextUint(5) === 0;
        const amount = tryOverdraw
          ? currentBal + ONE_TUSD8
          : currentBal > 0n
            ? BigInt(rng.nextUint(Number(currentBal / ONE_TUSD8)) + 1) * ONE_TUSD8
            : ONE_TUSD8;

        if (currentBal >= amount && amount > 0n) {
          if (rng.nextUint(2) === 0) {
            const vaultAsActor = await hre.viem.getContractAt("CardVault", cardVault.address, {
              client: { wallet: actor },
            });
            await vaultAsActor.write.withdrawTreasury([mockUsd8.address, actor.account.address, amount]);
          } else {
            const deadline = (await nowTimestamp()) + 600n;
            const nonce = await cardVault.read.nonces([actor.account.address]);
            const sig = await actor.signTypedData({
              domain: vaultDomain(chainId, cardVault.address),
              types: VAULT_TYPES,
              primaryType: "WithdrawTreasury",
              message: {
                owner: actor.account.address,
                token: mockUsd8.address,
                to: actor.account.address,
                amount,
                nonce,
                deadline,
              },
            });
            await vaultAsRelayer.write.withdrawTreasuryWithSig([
              actor.account.address,
              mockUsd8.address,
              actor.account.address,
              amount,
              deadline,
              sig,
            ]);
          }
          expectedTreasury.set(actor.account.address, (expectedTreasury.get(actor.account.address) ?? 0n) - amount);
          totalWithdrawn += amount;
          successfulWithdrawals++;
        } else {
          const vaultAsActor = await hre.viem.getContractAt("CardVault", cardVault.address, {
            client: { wallet: actor },
          });
          await expectCustomError(
            vaultAsActor.write.withdrawTreasury([mockUsd8.address, actor.account.address, amount]),
            "InsufficientTreasuryBalance",
            cardVault.abi
          );
          expectedGuardrailReverts++;
        }
      } else if (action === 3 || action === 4) {
        // Attempt settlement across randomized amounts (including guardrail-breaching amounts)
        const card = trackedCards[rng.nextUint(trackedCards.length)];
        const cardOwner = actors[card.ownerIdx];
        const amount = BigInt(rng.nextUint(35) + 1) * ONE_TUSD8; // 1..35 tUSD8 (can exceed 25 maxPerTx or dailyLimit or treasury)
        const fee = await cardVault.read.quoteFee([amount]);
        const now = await nowTimestamp();
        const cid = keccak256(toBytes(`fuzz-charge-${step}`));

        const quote = {
          chargeId: cid,
          merchantHandleHash,
          token: mockUsd8.address,
          payoutAddress: payoutWallet.account.address,
          amount,
          expiresAt: now + 600n,
        };
        const merchantSig = await quoteSigner.signTypedData({
          domain: vaultDomain(chainId, cardVault.address),
          types: VAULT_TYPES,
          primaryType: "ChargeQuote",
          message: quote,
        });

        const intent = {
          cardId: card.cardId,
          chargeId: cid,
          amount,
          maxFee: fee,
          deadline: now + 600n,
          nonce: card.nonce,
        };
        const cardSig = await card.signer.signTypedData({
          domain: vaultDomain(chainId, cardVault.address),
          types: VAULT_TYPES,
          primaryType: "CardSpendIntent",
          message: intent,
        });

        try {
          await vaultAsRelayer.write.settleCharge([quote, merchantSig, intent, cardSig]);
          const total = amount + fee;
          expectedTreasury.set(
            cardOwner.account.address,
            (expectedTreasury.get(cardOwner.account.address) ?? 0n) - total
          );
          card.nonce += 1n;
          totalMerchantPaid += amount;
          totalFeesPaid += fee;
          successfulSettlements++;
        } catch {
          expectedGuardrailReverts++;
        }
      } else {
        // Toggle freeze, revoke rarely, or advance 24h day
        const sub = rng.nextUint(3);
        if (sub === 0) {
          const card = trackedCards[rng.nextUint(trackedCards.length)];
          if (!card.revoked) {
            const cardOwner = actors[card.ownerIdx];
            const vaultAsOwner = await hre.viem.getContractAt("CardVault", cardVault.address, {
              client: { wallet: cardOwner },
            });
            const nextFrozen = !card.frozen;
            await vaultAsOwner.write.setCardFrozen([card.cardId, nextFrozen]);
            card.frozen = nextFrozen;
          }
        } else if (sub === 1) {
          await increaseTimeAndMine(86_400);
        } else if (trackedCards.length < 6) {
          const vaultAsActor = await hre.viem.getContractAt("CardVault", cardVault.address, {
            client: { wallet: actor },
          });
          const seq = await cardVault.read.cardSeq([actor.account.address]);
          const cardId = await cardVault.read.predictCardId([actor.account.address, seq]);
          const signer = agentSigners[rng.nextUint(agentSigners.length)];
          await vaultAsActor.write.issueCard([
            {
              signer: signer.account.address,
              token: mockUsd8.address,
              cardType: CARD_TYPE.AGENT,
              maxPerTx: 30n * ONE_TUSD8,
              dailyLimit: 80n * ONE_TUSD8,
              totalLimit: 300n * ONE_TUSD8,
              expiresAt: 0n,
              allowlistEnabled: false,
              initialAllowlist: [],
            },
          ]);
          trackedCards.push({ cardId, ownerIdx: actorIdx, signer, frozen: false, revoked: false, nonce: 0n });
        }
      }

      // Assert conservation invariant at EVERY SINGLE STEP
      let sumTreasuries = 0n;
      for (const actor of actors) {
        const onChainBal = await cardVault.read.treasuryBalance([actor.account.address, mockUsd8.address]);
        expect(onChainBal).to.equal(expectedTreasury.get(actor.account.address));
        sumTreasuries += onChainBal;
      }

      const vaultTokenBal = await mockUsd8.read.balanceOf([cardVault.address]);
      expect(vaultTokenBal).to.equal(sumTreasuries);
      expect(vaultTokenBal >= sumTreasuries).to.equal(true);
      expect(sumTreasuries + totalMerchantPaid + totalFeesPaid).to.equal(totalDeposited - totalWithdrawn);
    }

    expect(await mockUsd8.read.balanceOf([payoutWallet.account.address])).to.equal(totalMerchantPaid);
    expect(await mockUsd8.read.balanceOf([feeRecipient.account.address])).to.equal(totalFeesPaid);
    expect(successfulDeposits).to.be.greaterThan(0);
    expect(successfulWithdrawals).to.be.greaterThan(0);
    expect(successfulSettlements).to.be.greaterThan(0);
    expect(expectedGuardrailReverts).to.be.greaterThan(0);
  });
});
