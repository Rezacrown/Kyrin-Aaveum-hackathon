import {
  encodeAbiParameters,
  getAddress,
  keccak256,
  parseSignature,
  type Address,
  type Hex,
} from "viem";
import { computeHandleHash } from "./handles";

export function cardVaultDomain(chainId: number, verifyingContract: Address) {
  return {
    name: "KyrinCardVault",
    version: "1",
    chainId,
    verifyingContract: getAddress(verifyingContract),
  } as const;
}

export function merchantRegistryDomain(
  chainId: number,
  verifyingContract: Address,
) {
  return {
    name: "KyrinMerchantRegistry",
    version: "1",
    chainId,
    verifyingContract: getAddress(verifyingContract),
  } as const;
}

export function eip3009TokenDomain(
  chainId: number,
  tokenAddress: Address,
  name: string = "tUSD8",
  version: string = "2",
) {
  return {
    name,
    version,
    chainId,
    verifyingContract: getAddress(tokenAddress),
  } as const;
}

export const eip2612TokenDomain = eip3009TokenDomain;

export const EIP3009_TYPES = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

export const EIP2612_TYPES = {
  Permit: [
    { name: "owner", type: "address" },
    { name: "spender", type: "address" },
    { name: "value", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export const MERCHANT_REGISTRY_TYPES = {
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

export const CARD_VAULT_TYPES = {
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

/**
 * Matches CardVault.depositAuthorizationNonce(owner, token, amount, salt):
 * keccak256(abi.encode(address(cardVault), owner, token, amount, salt))
 */
export function computeDepositAuthorizationNonce(
  cardVault: Address,
  owner: Address,
  token: Address,
  amount: bigint,
  salt: Hex,
): Hex {
  return keccak256(
    encodeAbiParameters(
      [
        { type: "address" },
        { type: "address" },
        { type: "address" },
        { type: "uint256" },
        { type: "bytes32" },
      ],
      [
        getAddress(cardVault),
        getAddress(owner),
        getAddress(token),
        amount,
        salt,
      ],
    ),
  );
}

/**
 * Matches CardVault.predictCardId(owner, seq):
 * keccak256(abi.encode(block.chainid, address(cardVault), owner, seq))
 */
export function predictCardId(
  chainId: number,
  cardVault: Address,
  owner: Address,
  seq: bigint,
): Hex {
  return keccak256(
    encodeAbiParameters(
      [
        { type: "uint256" },
        { type: "address" },
        { type: "address" },
        { type: "uint256" },
      ],
      [BigInt(chainId), getAddress(cardVault), getAddress(owner), seq],
    ),
  );
}

export function splitSignature(signature: Hex): {
  v: number;
  r: Hex;
  s: Hex;
} {
  const parsed = parseSignature(signature);
  const v =
    parsed.v !== undefined ? Number(parsed.v) : 27 + (parsed.yParity ?? 0);
  return {
    v: v < 27 ? v + 27 : v,
    r: parsed.r,
    s: parsed.s,
  };
}

export function buildDepositWithAuthorizationTypedData(params: {
  chainId: number;
  token: Address;
  cardVault: Address;
  owner: Address;
  amount: bigint;
  validAfter?: bigint;
  validBefore: bigint;
  salt: Hex;
  tokenName?: string;
  tokenVersion?: string;
}) {
  const validAfter = params.validAfter ?? 0n;
  const nonce = computeDepositAuthorizationNonce(
    params.cardVault,
    params.owner,
    params.token,
    params.amount,
    params.salt,
  );
  return {
    domain: eip3009TokenDomain(
      params.chainId,
      params.token,
      params.tokenName ?? "tUSD8",
      params.tokenVersion ?? "2",
    ),
    types: {
      ReceiveWithAuthorization: EIP3009_TYPES.ReceiveWithAuthorization,
    },
    primaryType: "ReceiveWithAuthorization" as const,
    message: {
      from: getAddress(params.owner),
      to: getAddress(params.cardVault),
      value: params.amount,
      validAfter,
      validBefore: params.validBefore,
      nonce,
    },
  };
}

export function buildEip2612PermitTypedData(params: {
  chainId: number;
  token: Address;
  owner: Address;
  spender: Address;
  value: bigint;
  nonce: bigint;
  deadline: bigint;
  tokenName?: string;
  tokenVersion?: string;
}) {
  return {
    domain: eip2612TokenDomain(
      params.chainId,
      params.token,
      params.tokenName ?? "tUSD8",
      params.tokenVersion ?? "2",
    ),
    types: {
      Permit: EIP2612_TYPES.Permit,
    },
    primaryType: "Permit" as const,
    message: {
      owner: getAddress(params.owner),
      spender: getAddress(params.spender),
      value: params.value,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildRegisterMerchantTypedData(params: {
  chainId: number;
  merchantRegistry: Address;
  owner: Address;
  handleHash?: Hex;
  handle?: string;
  payoutAddress: Address;
  quoteSigner: Address;
  preferredToken: Address;
  nonce: bigint;
  deadline: bigint;
}) {
  const handleHash =
    params.handleHash ??
    (params.handle ? computeHandleHash(params.handle) : undefined);
  if (!handleHash) {
    throw new Error(
      "buildRegisterMerchantTypedData requires handleHash or handle.",
    );
  }
  return {
    domain: merchantRegistryDomain(params.chainId, params.merchantRegistry),
    types: {
      RegisterMerchant: MERCHANT_REGISTRY_TYPES.RegisterMerchant,
    },
    primaryType: "RegisterMerchant" as const,
    message: {
      owner: getAddress(params.owner),
      handleHash,
      payoutAddress: getAddress(params.payoutAddress),
      quoteSigner: getAddress(params.quoteSigner),
      preferredToken: getAddress(params.preferredToken),
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildUpdateMerchantTypedData(params: {
  chainId: number;
  merchantRegistry: Address;
  owner: Address;
  handleHash: Hex;
  payoutAddress: Address;
  quoteSigner: Address;
  preferredToken: Address;
  active: boolean;
  nonce: bigint;
  deadline: bigint;
}) {
  return {
    domain: merchantRegistryDomain(params.chainId, params.merchantRegistry),
    types: {
      UpdateMerchant: MERCHANT_REGISTRY_TYPES.UpdateMerchant,
    },
    primaryType: "UpdateMerchant" as const,
    message: {
      owner: getAddress(params.owner),
      handleHash: params.handleHash,
      payoutAddress: getAddress(params.payoutAddress),
      quoteSigner: getAddress(params.quoteSigner),
      preferredToken: getAddress(params.preferredToken),
      active: params.active,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildWithdrawTreasuryTypedData(params: {
  chainId: number;
  cardVault: Address;
  owner: Address;
  token: Address;
  to: Address;
  amount: bigint;
  nonce: bigint;
  deadline: bigint;
}) {
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      WithdrawTreasury: CARD_VAULT_TYPES.WithdrawTreasury,
    },
    primaryType: "WithdrawTreasury" as const,
    message: {
      owner: getAddress(params.owner),
      token: getAddress(params.token),
      to: getAddress(params.to),
      amount: params.amount,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildIssueCardTypedData(params: {
  chainId: number;
  cardVault: Address;
  owner: Address;
  signer: Address;
  token: Address;
  cardType: 0 | 1 | "HUMAN" | "AGENT";
  maxPerTx: bigint;
  dailyLimit: bigint;
  totalLimit: bigint;
  expiresAt: bigint;
  allowlistEnabled: boolean;
  initialAllowlist: readonly Hex[];
  nonce: bigint;
  deadline: bigint;
}) {
  const numericCardType =
    typeof params.cardType === "number"
      ? params.cardType
      : params.cardType === "HUMAN"
        ? 0
        : 1;
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      IssueCard: CARD_VAULT_TYPES.IssueCard,
    },
    primaryType: "IssueCard" as const,
    message: {
      owner: getAddress(params.owner),
      signer: getAddress(params.signer),
      token: getAddress(params.token),
      cardType: numericCardType,
      maxPerTx: params.maxPerTx,
      dailyLimit: params.dailyLimit,
      totalLimit: params.totalLimit,
      expiresAt: params.expiresAt,
      allowlistEnabled: params.allowlistEnabled,
      initialAllowlist: [...params.initialAllowlist],
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildSetCardFrozenTypedData(params: {
  chainId: number;
  cardVault: Address;
  owner: Address;
  cardId: Hex;
  frozen: boolean;
  nonce: bigint;
  deadline: bigint;
}) {
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      SetCardFrozen: CARD_VAULT_TYPES.SetCardFrozen,
    },
    primaryType: "SetCardFrozen" as const,
    message: {
      owner: getAddress(params.owner),
      cardId: params.cardId,
      frozen: params.frozen,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildRevokeCardTypedData(params: {
  chainId: number;
  cardVault: Address;
  owner: Address;
  cardId: Hex;
  nonce: bigint;
  deadline: bigint;
}) {
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      RevokeCard: CARD_VAULT_TYPES.RevokeCard,
    },
    primaryType: "RevokeCard" as const,
    message: {
      owner: getAddress(params.owner),
      cardId: params.cardId,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildSetCardMerchantAllowlistTypedData(params: {
  chainId: number;
  cardVault: Address;
  owner: Address;
  cardId: Hex;
  handles: readonly Hex[];
  allowed: boolean;
  nonce: bigint;
  deadline: bigint;
}) {
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      SetCardMerchantAllowlist: CARD_VAULT_TYPES.SetCardMerchantAllowlist,
    },
    primaryType: "SetCardMerchantAllowlist" as const,
    message: {
      owner: getAddress(params.owner),
      cardId: params.cardId,
      handles: [...params.handles],
      allowed: params.allowed,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

export function buildChargeQuoteTypedData(params: {
  chainId: number;
  cardVault: Address;
  chargeId: Hex;
  merchantHandleHash: Hex;
  token: Address;
  payoutAddress: Address;
  amount: bigint;
  expiresAt: bigint;
}) {
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      ChargeQuote: CARD_VAULT_TYPES.ChargeQuote,
    },
    primaryType: "ChargeQuote" as const,
    message: {
      chargeId: params.chargeId,
      merchantHandleHash: params.merchantHandleHash,
      token: getAddress(params.token),
      payoutAddress: getAddress(params.payoutAddress),
      amount: params.amount,
      expiresAt: params.expiresAt,
    },
  };
}

export function buildCardSpendIntentTypedData(params: {
  chainId: number;
  cardVault: Address;
  cardId: Hex;
  chargeId: Hex;
  amount: bigint;
  maxFee: bigint;
  deadline: bigint;
  nonce: bigint;
}) {
  return {
    domain: cardVaultDomain(params.chainId, params.cardVault),
    types: {
      CardSpendIntent: CARD_VAULT_TYPES.CardSpendIntent,
    },
    primaryType: "CardSpendIntent" as const,
    message: {
      cardId: params.cardId,
      chargeId: params.chargeId,
      amount: params.amount,
      maxFee: params.maxFee,
      deadline: params.deadline,
      nonce: params.nonce,
    },
  };
}
