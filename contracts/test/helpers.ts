import { expect } from "chai";
import hre from "hardhat";
import {
  type Address,
  type Hex,
  BaseError,
  ContractFunctionRevertedError,
  decodeErrorResult,
  keccak256,
  toBytes,
  zeroAddress,
} from "viem";

export const ONE_DAY = 86_400n;
export const ONE_TUSD8 = 1_000_000n;

export const CARD_TYPE = {
  HUMAN: 0,
  AGENT: 1,
} as const;

export function handleHashOf(raw: string): Hex {
  const normalized = raw.trim().replace(/^@/, "").toLowerCase();
  return keccak256(toBytes(normalized));
}

export function chargeIdOf(label: string): Hex {
  return keccak256(toBytes(label));
}

export async function nowTimestamp(): Promise<bigint> {
  const publicClient = await hre.viem.getPublicClient();
  const block = await publicClient.getBlock();
  return block.timestamp;
}

export async function increaseTimeAndMine(seconds: number): Promise<bigint> {
  const testClient = await hre.viem.getTestClient();
  await testClient.increaseTime({ seconds });
  await testClient.mine({ blocks: 1 });
  return nowTimestamp();
}

export async function deployKyrinFixture() {
  const publicClient = await hre.viem.getPublicClient();
  const walletClients = await hre.viem.getWalletClients();
  const [deployer, owner, feeRecipient, merchantOwner, quoteSigner, payoutWallet, agentSigner, relayer, attacker] =
    walletClients;

  const mockUsd8 = await hre.viem.deployContract("MockUSD8", []);
  const mockTokenB = await hre.viem.deployContract("MockTokenB", []);
  const verifier = await hre.viem.deployContract("ECDSAVerifier", []);
  const merchantRegistry = await hre.viem.deployContract("MerchantRegistry", [
    verifier.address,
    deployer.account.address,
  ]);
  const cardVault = await hre.viem.deployContract("CardVault", [
    mockUsd8.address,
    feeRecipient.account.address,
    merchantRegistry.address,
    verifier.address,
    zeroAddress,
    deployer.account.address,
  ]);
  const mockRouter = await hre.viem.deployContract("MockSettlementRouter", []);

  const chainId = await publicClient.getChainId();

  return {
    chainId,
    publicClient,
    deployer,
    owner,
    feeRecipient,
    merchantOwner,
    quoteSigner,
    payoutWallet,
    agentSigner,
    relayer,
    attacker,
    mockUsd8,
    mockTokenB,
    verifier,
    merchantRegistry,
    cardVault,
    mockRouter,
  };
}

export function registryDomain(chainId: number, verifyingContract: Address) {
  return {
    name: "KyrinMerchantRegistry",
    version: "1",
    chainId,
    verifyingContract,
  } as const;
}

export function vaultDomain(chainId: number, verifyingContract: Address) {
  return {
    name: "KyrinCardVault",
    version: "1",
    chainId,
    verifyingContract,
  } as const;
}

export function tusd8Domain(chainId: number, verifyingContract: Address) {
  return {
    name: "tUSD8",
    version: "2",
    chainId,
    verifyingContract,
  } as const;
}

export const REGISTRY_TYPES = {
  RegisterMerchant: [
    { name: "owner", type: "address" },
    { name: "handleHash", type: "bytes32" },
    { name: "payoutAddress", type: "address" },
    { name: "quoteSigner", type: "address" },
    { name: "preferredToken", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  UpdateMerchant: [
    { name: "owner", type: "address" },
    { name: "handleHash", type: "bytes32" },
    { name: "payoutAddress", type: "address" },
    { name: "quoteSigner", type: "address" },
    { name: "preferredToken", type: "address" },
    { name: "active", type: "bool" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export const TUSD8_TYPES = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
  Permit: [
    { name: "owner", type: "address" },
    { name: "spender", type: "address" },
    { name: "value", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export const VAULT_TYPES = {
  WithdrawTreasury: [
    { name: "owner", type: "address" },
    { name: "token", type: "address" },
    { name: "to", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  IssueCard: [
    { name: "owner", type: "address" },
    { name: "signer", type: "address" },
    { name: "token", type: "address" },
    { name: "cardType", type: "uint8" },
    { name: "maxPerTx", type: "uint256" },
    { name: "dailyLimit", type: "uint256" },
    { name: "totalLimit", type: "uint256" },
    { name: "expiresAt", type: "uint64" },
    { name: "allowlistEnabled", type: "bool" },
    { name: "initialAllowlist", type: "bytes32[]" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  SetCardFrozen: [
    { name: "owner", type: "address" },
    { name: "cardId", type: "bytes32" },
    { name: "frozen", type: "bool" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  RevokeCard: [
    { name: "owner", type: "address" },
    { name: "cardId", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  SetCardMerchantAllowlist: [
    { name: "owner", type: "address" },
    { name: "cardId", type: "bytes32" },
    { name: "handles", type: "bytes32[]" },
    { name: "allowed", type: "bool" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  ChargeQuote: [
    { name: "chargeId", type: "bytes32" },
    { name: "merchantHandleHash", type: "bytes32" },
    { name: "token", type: "address" },
    { name: "payoutAddress", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "expiresAt", type: "uint64" },
  ],
  CardSpendIntent: [
    { name: "cardId", type: "bytes32" },
    { name: "chargeId", type: "bytes32" },
    { name: "amount", type: "uint256" },
    { name: "maxFee", type: "uint256" },
    { name: "deadline", type: "uint64" },
    { name: "nonce", type: "uint256" },
  ],
} as const;

export function splitSignature(sig: Hex): { v: number; r: Hex; s: Hex } {
  const clean = sig.slice(2);
  const r = `0x${clean.slice(0, 64)}` as Hex;
  const s = `0x${clean.slice(64, 128)}` as Hex;
  let v = Number.parseInt(clean.slice(128, 130), 16);
  if (v < 27) v += 27;
  return { v, r, s };
}

export async function expectCustomError(
  promise: Promise<unknown>,
  expectedErrorName: string,
  abi?: readonly unknown[]
): Promise<{ errorName: string; args?: readonly unknown[] }> {
  try {
    await promise;
    expect.fail(`Expected transaction/call to revert with ${expectedErrorName}, but it succeeded.`);
  } catch (err: unknown) {
    if (err instanceof BaseError) {
      const revertErr = err.walk((e) => e instanceof ContractFunctionRevertedError);
      if (revertErr instanceof ContractFunctionRevertedError && revertErr.data) {
        expect(revertErr.data.errorName).to.equal(expectedErrorName);
        return { errorName: revertErr.data.errorName, args: revertErr.data.args };
      }

      // Hardhat node / raw RPC fallback: scan error chain for raw revert hex
      let decodedName: string | undefined;
      let decodedArgs: readonly unknown[] | undefined;
      err.walk((e: unknown) => {
        const anyErr = e as { data?: Hex | { data?: Hex }; details?: string; message?: string };
        const rawHex = typeof anyErr?.data === "string" ? anyErr.data : anyErr?.data?.data;
        if (abi && rawHex && rawHex.startsWith("0x") && rawHex.length >= 10) {
          try {
            const decoded = decodeErrorResult({ abi, data: rawHex });
            decodedName = decoded.errorName;
            decodedArgs = decoded.args;
            return true;
          } catch {
            return false;
          }
        }
        return false;
      });
      if (decodedName) {
        expect(decodedName).to.equal(expectedErrorName);
        return { errorName: decodedName, args: decodedArgs };
      }
    }

    const message = err instanceof Error ? err.message : String(err);
    expect(message).to.include(expectedErrorName);
    return { errorName: expectedErrorName };
  }
}
