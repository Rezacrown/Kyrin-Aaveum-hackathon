import {
  BaseError,
  ContractFunctionRevertedError,
  decodeErrorResult,
  isHex,
  parseAbi,
  type Abi,
  type Hex,
} from "viem";
import { cardVaultAbi, merchantRegistryAbi, mockUsd8Abi } from "./abis";
import { DEFAULT_TOKEN_DECIMALS, formatBaseUnits } from "./fees";

export interface DecodedKyrinError {
  errorCode: string;
  reasonHuman: string;
  args?: readonly unknown[];
}

export interface DecodeErrorOptions {
  tokenSymbol?: string;
  tokenDecimals?: number;
}

const standardRevertAbi = parseAbi(["error Error(string message)"]);

const ERROR_ABIS: readonly Abi[] = [
  cardVaultAbi,
  merchantRegistryAbi,
  mockUsd8Abi,
  standardRevertAbi,
];

function asBigInt(val: unknown): bigint | undefined {
  if (typeof val === "bigint") return val;
  if (typeof val === "number" && Number.isFinite(val)) return BigInt(Math.trunc(val));
  if (typeof val === "string" && /^\d+$/.test(val)) return BigInt(val);
  return undefined;
}

function formatErrorByName(
  errorCode: string,
  args: readonly unknown[] | undefined,
  opts?: DecodeErrorOptions,
): DecodedKyrinError {
  const sym = opts?.tokenSymbol ?? "tUSD8";
  const decimals = opts?.tokenDecimals ?? DEFAULT_TOKEN_DECIMALS;
  const fmt = (v: unknown) => {
    const bn = asBigInt(v);
    return bn !== undefined ? formatBaseUnits(bn, decimals) : String(v ?? "0");
  };

  switch (errorCode) {
    case "QuoteExpired":
      return {
        errorCode,
        args,
        reasonHuman: "Merchant ChargeQuote has expired. Request a new Charge.",
      };
    case "IntentExpired":
      return {
        errorCode,
        args,
        reasonHuman:
          "CardSpendIntent authorization deadline has expired. Sign again.",
      };
    case "ChargeAlreadySettled":
      return {
        errorCode,
        args,
        reasonHuman:
          "This charge has already been settled on-chain; replay blocked.",
      };
    case "UnsupportedToken":
      return {
        errorCode,
        args,
        reasonHuman: "This token is not enabled on CardVault.",
      };
    case "TokenMismatch":
      return {
        errorCode,
        args,
        reasonHuman:
          "Selected virtual card token does not match the ChargeQuote token.",
      };
    case "CardNotFound":
      return {
        errorCode,
        args,
        reasonHuman: "Virtual card was not found on-chain.",
      };
    case "CardRevoked":
      return {
        errorCode,
        args,
        reasonHuman:
          "Card is permanently REVOKED. Zero funds left Treasury; issue a new card.",
      };
    case "CardFrozen":
      return {
        errorCode,
        args,
        reasonHuman: "Card is currently FROZEN. Unfreeze it to approve spending.",
      };
    case "CardExpired":
      return {
        errorCode,
        args,
        reasonHuman: "Virtual card has EXPIRED. Issue a fresh card to continue.",
      };
    case "InvalidNonce":
      return {
        errorCode,
        args,
        reasonHuman: `Invalid card or owner nonce (expected ${String(args?.[0] ?? "?")}, provided ${String(args?.[1] ?? "?")}). Refresh state and sign again.`,
      };
    case "MerchantNotAllowed":
      return {
        errorCode,
        args,
        reasonHuman:
          "Merchant is outside this card's approved @handle allowlist.",
      };
    case "MerchantNotVerified":
      return {
        errorCode,
        args,
        reasonHuman:
          "Merchant Confirmation of Payee check failed: handle, payout address, or active status is unverified.",
      };
    case "InvalidMerchantSignature":
      return {
        errorCode,
        args,
        reasonHuman:
          "Merchant ChargeQuote signature failed verification against registered quoteSigner.",
      };
    case "InvalidCardSignature":
      return {
        errorCode,
        args,
        reasonHuman:
          "Card spend intent signature failed verification against card.signer.",
      };
    case "FeeExceedsMax":
      return {
        errorCode,
        args,
        reasonHuman: `Platform fee ${fmt(args?.[0])} ${sym} exceeds intent.maxFee bound (${fmt(args?.[1])} ${sym}).`,
      };
    case "MaxPerTxExceeded":
      return {
        errorCode,
        args,
        reasonHuman: `Max per-tx cap reached: payment needs ${fmt(args?.[0])} ${sym}, card limit is ${fmt(args?.[1])} ${sym}.`,
      };
    case "DailyLimitExceeded":
      return {
        errorCode,
        args,
        reasonHuman: `Daily limit reached: payment needs ${fmt(args?.[0])} ${sym}, only ${fmt(args?.[1])} ${sym} remains today.`,
      };
    case "TotalLimitExceeded":
      return {
        errorCode,
        args,
        reasonHuman: `Lifetime card cap reached: payment needs ${fmt(args?.[0])} ${sym}, only ${fmt(args?.[1])} ${sym} remains on this card.`,
      };
    case "InsufficientTreasuryBalance":
      return {
        errorCode,
        args,
        reasonHuman: `Insufficient Treasury balance: payment requires ${fmt(args?.[0])} ${sym}, Treasury holds ${fmt(args?.[1])} ${sym}.`,
      };
    case "SettlementRouterNotConfigured":
      return {
        errorCode,
        args,
        reasonHuman:
          "Cross-token settlement router is not configured on CardVault.",
      };
    case "InsufficientRoutedOutput":
      return {
        errorCode,
        args,
        reasonHuman: `Routed settlement output (${fmt(args?.[0])}) is below minimum expected (${fmt(args?.[1])}).`,
      };
    case "HandleAlreadyTaken":
      return {
        errorCode,
        args,
        reasonHuman:
          "This merchant @handle is already registered on MerchantRegistry.",
      };
    case "InvalidHandle":
      return {
        errorCode,
        args,
        reasonHuman:
          "Invalid @handle: must be 3–32 lowercase ASCII letters, numbers, or hyphens (no leading/trailing hyphen).",
      };
    case "MerchantNotFound":
      return {
        errorCode,
        args,
        reasonHuman: "Merchant @handle was not found in MerchantRegistry.",
      };
    case "Unauthorized":
      return {
        errorCode,
        args,
        reasonHuman: "Signer or caller is not authorized for this resource.",
      };
    case "SignatureExpired":
      return {
        errorCode,
        args,
        reasonHuman: "EIP-712 meta-transaction deadline has expired. Sign again.",
      };
    case "InvalidSignature":
      return {
        errorCode,
        args,
        reasonHuman: "Invalid EIP-712 or EIP-3009 signature.",
      };
    case "InvalidAmount":
      return {
        errorCode,
        args,
        reasonHuman:
          "Amount must be greater than zero and match the ChargeQuote amount.",
      };
    case "InvalidFeeBps":
      return {
        errorCode,
        args,
        reasonHuman: "Fee rate cannot exceed MAX_FEE_BPS (500 bps / 5.00%).",
      };
    case "InvalidLimitHierarchy":
      return {
        errorCode,
        args,
        reasonHuman:
          "Invalid card limits: enforce maxPerTx <= dailyLimit <= totalLimit (unless 0 for unlimited).",
      };
    case "ZeroAddress":
      return {
        errorCode,
        args,
        reasonHuman: "Zero address (0x000...000) is not permitted.",
      };
    case "AuthorizationNotYetValid":
      return {
        errorCode,
        args,
        reasonHuman: "EIP-3009 authorization validAfter is in the future.",
      };
    case "AuthorizationExpired":
      return {
        errorCode,
        args,
        reasonHuman: "EIP-3009 deposit authorization has expired. Sign again.",
      };
    case "AuthorizationUsedAlready":
      return {
        errorCode,
        args,
        reasonHuman:
          "This EIP-3009 authorization nonce was already used on-chain.",
      };
    case "CallerMustBePayee":
      return {
        errorCode,
        args,
        reasonHuman:
          "EIP-3009 receiveWithAuthorization payee (`to`) must match CardVault.",
      };
    case "ERC2612ExpiredSignature":
      return {
        errorCode,
        args,
        reasonHuman: "EIP-2612 permit signature deadline has expired. Sign again.",
      };
    case "ERC2612InvalidSigner":
      return {
        errorCode,
        args,
        reasonHuman: "EIP-2612 permit signer does not match token owner.",
      };
    case "ERC20InsufficientBalance":
      return {
        errorCode,
        args,
        reasonHuman: `Insufficient ${sym} wallet balance (holds ${fmt(args?.[1])} ${sym}, needs ${fmt(args?.[2])} ${sym}).`,
      };
    case "ERC20InsufficientAllowance":
      return {
        errorCode,
        args,
        reasonHuman: `Insufficient ${sym} allowance for CardVault.`,
      };
    case "OwnableUnauthorizedAccount":
      return {
        errorCode,
        args,
        reasonHuman: "Caller is not the contract owner.",
      };
    case "Error": {
      const msg = String(args?.[0] ?? "Contract execution reverted.");
      if (/authorization is used|already used/i.test(msg)) {
        return {
          errorCode: "AuthorizationUsedAlready",
          reasonHuman:
            "This EIP-3009 authorization nonce was already used on-chain.",
          args,
        };
      }
      if (/authorization is expired/i.test(msg)) {
        return {
          errorCode: "AuthorizationExpired",
          reasonHuman: "EIP-3009 deposit authorization has expired. Sign again.",
          args,
        };
      }
      if (/exceeds balance/i.test(msg)) {
        return {
          errorCode: "ERC20InsufficientBalance",
          reasonHuman: `Insufficient ${sym} wallet balance for this transfer.`,
          args,
        };
      }
      return { errorCode: "ContractRevert", reasonHuman: msg, args };
    }
    default:
      return {
        errorCode,
        args,
        reasonHuman: `Contract reverted with ${errorCode}.`,
      };
  }
}

function tryDecodeHex(
  rawHex: string,
  opts?: DecodeErrorOptions,
): DecodedKyrinError | null {
  if (!isHex(rawHex) || rawHex.length < 10) return null;
  for (const abi of ERROR_ABIS) {
    try {
      const decoded = decodeErrorResult({ abi, data: rawHex as Hex });
      return formatErrorByName(decoded.errorName, decoded.args, opts);
    } catch {
      // try next ABI
    }
  }
  return null;
}

function collectCandidates(
  err: unknown,
  visited = new Set<unknown>(),
  depth = 0,
): { hexes: string[]; messages: string[]; reverted?: ContractFunctionRevertedError } {
  const result: {
    hexes: string[];
    messages: string[];
    reverted?: ContractFunctionRevertedError;
  } = { hexes: [], messages: [] };

  if (!err || typeof err !== "object" || visited.has(err) || depth > 8) {
    if (typeof err === "string") {
      if (isHex(err) && err.length >= 10) result.hexes.push(err);
      else result.messages.push(err);
    }
    return result;
  }
  visited.add(err);

  if (err instanceof ContractFunctionRevertedError) {
    result.reverted = err;
  }

  const record = err as Record<string, unknown>;
  for (const field of ["raw", "data"] as const) {
    const val = record[field];
    if (typeof val === "string" && isHex(val) && val.length >= 10) {
      result.hexes.push(val);
    } else if (val && typeof val === "object") {
      const nested = collectCandidates(val, visited, depth + 1);
      result.hexes.push(...nested.hexes);
      result.messages.push(...nested.messages);
      if (!result.reverted && nested.reverted) result.reverted = nested.reverted;
    }
  }

  for (const field of ["shortMessage", "details", "reason", "message"] as const) {
    const val = record[field];
    if (typeof val === "string" && val.length > 0) {
      result.messages.push(val);
      const hexMatches = val.match(/0x[0-9a-fA-F]{8,}/g);
      if (hexMatches) {
        result.hexes.push(...hexMatches);
      }
    }
  }

  if (record.cause) {
    const nested = collectCandidates(record.cause, visited, depth + 1);
    result.hexes.push(...nested.hexes);
    result.messages.push(...nested.messages);
    if (!result.reverted && nested.reverted) result.reverted = nested.reverted;
  }

  return result;
}

const KNOWN_ERROR_NAMES = [
  "QuoteExpired",
  "IntentExpired",
  "ChargeAlreadySettled",
  "UnsupportedToken",
  "TokenMismatch",
  "CardNotFound",
  "CardRevoked",
  "CardFrozen",
  "CardExpired",
  "InvalidNonce",
  "MerchantNotAllowed",
  "MerchantNotVerified",
  "InvalidMerchantSignature",
  "InvalidCardSignature",
  "FeeExceedsMax",
  "MaxPerTxExceeded",
  "DailyLimitExceeded",
  "TotalLimitExceeded",
  "InsufficientTreasuryBalance",
  "SettlementRouterNotConfigured",
  "InsufficientRoutedOutput",
  "HandleAlreadyTaken",
  "InvalidHandle",
  "MerchantNotFound",
  "Unauthorized",
  "SignatureExpired",
  "InvalidSignature",
  "InvalidAmount",
  "InvalidFeeBps",
  "InvalidLimitHierarchy",
  "ZeroAddress",
  "AuthorizationUsedAlready",
  "AuthorizationExpired",
  "AuthorizationNotYetValid",
] as const;

/**
 * Decodes nested viem / JSON-RPC / Hardhat contract errors into canonical Kyrin errorCode + human message.
 */
export function decodeKyrinError(
  err: unknown,
  opts?: DecodeErrorOptions,
): DecodedKyrinError {
  if (err instanceof BaseError) {
    const reverted = err.walk(
      (e) => e instanceof ContractFunctionRevertedError,
    );
    if (reverted instanceof ContractFunctionRevertedError) {
      if (reverted.data?.errorName) {
        return formatErrorByName(
          reverted.data.errorName,
          reverted.data.args,
          opts,
        );
      }
      if (reverted.raw) {
        const decoded = tryDecodeHex(reverted.raw, opts);
        if (decoded) return decoded;
      }
    }
  }

  const collected = collectCandidates(err);
  if (collected.reverted?.data?.errorName) {
    return formatErrorByName(
      collected.reverted.data.errorName,
      collected.reverted.data.args,
      opts,
    );
  }

  for (const hex of collected.hexes) {
    const decoded = tryDecodeHex(hex, opts);
    if (decoded) return decoded;
  }

  const combined = collected.messages.join(" | ");
  for (const known of KNOWN_ERROR_NAMES) {
    if (combined.includes(known)) {
      return formatErrorByName(known, undefined, opts);
    }
  }

  if (err instanceof Error && err.message) {
    return {
      errorCode: "TransactionFailed",
      reasonHuman: err.message,
    };
  }

  return {
    errorCode: "TransactionFailed",
    reasonHuman: typeof err === "string" ? err : "Transaction execution failed.",
  };
}
