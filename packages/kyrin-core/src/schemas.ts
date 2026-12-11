import { z } from "zod";
import { computeHandleHash, isValidHandle, normalizeHandle } from "./handles";

export const evmAddressSchema = z
  .string()
  .trim()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid EVM address.");

export const bytes32Schema = z
  .string()
  .trim()
  .regex(/^0x[a-fA-F0-9]{64}$/, "Invalid bytes32 hex value.");

export const hexSignatureSchema = z
  .string()
  .trim()
  .regex(/^0x[a-fA-F0-9]{128,260}$/, "Invalid hex signature.");

export const uintStringSchema = z
  .string()
  .trim()
  .regex(/^\d{1,78}$/, "Must be a non-negative integer base-unit string.");

export const positiveUintStringSchema = uintStringSchema.refine(
  (v) => BigInt(v) > 0n,
  "Amount must be greater than zero.",
);

export const chainIdSchema = z.coerce.number().int().positive();

export const cardTypeSchema = z.enum(["HUMAN", "AGENT"]);

export const handleSchema = z
  .string()
  .refine((v) => isValidHandle(v), {
    message:
      "Handle must be 3–32 ASCII letters, numbers, or hyphens, with optional single leading @.",
  })
  .transform((v) => normalizeHandle(v));

export const chargeQuoteJsonSchema = z.object({
  chargeId: bytes32Schema,
  merchantHandleHash: bytes32Schema,
  token: evmAddressSchema,
  payoutAddress: evmAddressSchema,
  amount: positiveUintStringSchema,
  expiresAt: uintStringSchema,
});

export type ChargeQuoteJson = z.infer<typeof chargeQuoteJsonSchema>;

export const cardSpendIntentJsonSchema = z.object({
  cardId: bytes32Schema,
  chargeId: bytes32Schema,
  amount: positiveUintStringSchema,
  maxFee: uintStringSchema,
  deadline: uintStringSchema,
  nonce: uintStringSchema,
});

export type CardSpendIntentJson = z.infer<typeof cardSpendIntentJsonSchema>;

export const relayDepositSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("EIP3009"),
    chainId: chainIdSchema,
    token: evmAddressSchema,
    owner: evmAddressSchema,
    amount: positiveUintStringSchema,
    validAfter: uintStringSchema.default("0"),
    validBefore: uintStringSchema,
    salt: bytes32Schema,
    signature: hexSignatureSchema,
  }),
  z.object({
    mode: z.literal("EIP2612"),
    chainId: chainIdSchema,
    token: evmAddressSchema,
    owner: evmAddressSchema,
    amount: positiveUintStringSchema,
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
  }),
]);

export type RelayDepositInput = z.infer<typeof relayDepositSchema>;

export const issueCardParamsInputSchema = z
  .object({
    signer: evmAddressSchema,
    token: evmAddressSchema,
    cardType: cardTypeSchema,
    maxPerTx: uintStringSchema.default("0"),
    dailyLimit: uintStringSchema.default("0"),
    totalLimit: uintStringSchema.default("0"),
    expiresAt: uintStringSchema.default("0"),
    allowlistEnabled: z.boolean().default(false),
    initialAllowlist: z.array(bytes32Schema).max(64).default([]),
    label: z.string().trim().min(1).max(64).default("Virtual Card"),
    allowlistHandles: z.array(handleSchema).max(64).default([]),
  })
  .superRefine((data, ctx) => {
    const perTx = BigInt(data.maxPerTx);
    const daily = BigInt(data.dailyLimit);
    const total = BigInt(data.totalLimit);
    if (daily > 0n && perTx > daily) {
      ctx.addIssue({
        code: "custom",
        path: ["dailyLimit"],
        message: "dailyLimit must be >= maxPerTx.",
      });
    }
    if (total > 0n && daily > total) {
      ctx.addIssue({
        code: "custom",
        path: ["totalLimit"],
        message: "totalLimit must be >= dailyLimit.",
      });
    }
    if (total > 0n && perTx > total) {
      ctx.addIssue({
        code: "custom",
        path: ["totalLimit"],
        message: "totalLimit must be >= maxPerTx.",
      });
    }
    if (data.allowlistHandles.length > 0 && data.initialAllowlist.length > 0) {
      const expected = data.allowlistHandles.map((h) =>
        computeHandleHash(h).toLowerCase(),
      );
      const actual = data.initialAllowlist.map((h) => h.toLowerCase());
      if (
        expected.length !== actual.length ||
        expected.some((hash, idx) => hash !== actual[idx])
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["allowlistHandles"],
          message: "allowlistHandles must match initialAllowlist hashes.",
        });
      }
    }
  });

export const relayCardSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ISSUE_CARD"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
    params: issueCardParamsInputSchema,
  }),
  z.object({
    action: z.literal("SET_FROZEN"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    cardId: bytes32Schema,
    frozen: z.boolean(),
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
  }),
  z.object({
    action: z.literal("REVOKE_CARD"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    cardId: bytes32Schema,
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
  }),
  z.object({
    action: z.literal("SET_ALLOWLIST"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    cardId: bytes32Schema,
    handles: z.array(bytes32Schema).min(1).max(64),
    handleNames: z.array(handleSchema).max(64).optional(),
    allowed: z.boolean(),
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
  }),
  z.object({
    action: z.literal("WITHDRAW_TREASURY"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    token: evmAddressSchema,
    to: evmAddressSchema,
    amount: positiveUintStringSchema,
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
  }),
]);

export type RelayCardInput = z.infer<typeof relayCardSchema>;

const optionalWebhookUrlSchema = z
  .string()
  .trim()
  .refine((val) => val === "" || /^https?:\/\/.+/.test(val), {
    message: "webhookUrl must start with https:// or http://",
  })
  .optional();

export const relayMerchantSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("REGISTER"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    handle: z.string().refine((v) => isValidHandle(v), "Invalid handle."),
    payoutAddress: evmAddressSchema,
    quoteSigner: evmAddressSchema,
    preferredToken: evmAddressSchema,
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
    sealedQuoteKey: z.string().min(16).optional(),
    webhookUrl: optionalWebhookUrlSchema,
  }),
  z.object({
    action: z.literal("UPDATE"),
    chainId: chainIdSchema,
    owner: evmAddressSchema,
    handleHash: bytes32Schema,
    payoutAddress: evmAddressSchema,
    quoteSigner: evmAddressSchema,
    preferredToken: evmAddressSchema,
    active: z.boolean(),
    deadline: uintStringSchema,
    signature: hexSignatureSchema,
    sealedQuoteKey: z.string().min(16).optional(),
    webhookUrl: optionalWebhookUrlSchema,
  }),
]);

export type RelayMerchantInput = z.infer<typeof relayMerchantSchema>;

export const relaySettleSchema = z.object({
  chainId: chainIdSchema,
  chargeId: bytes32Schema,
  intent: cardSpendIntentJsonSchema,
  cardSignature: hexSignatureSchema,
  quote: chargeQuoteJsonSchema.optional(),
  merchantSignature: hexSignatureSchema.optional(),
});

export type RelaySettleInput = z.infer<typeof relaySettleSchema>;

export const createChargeSchema = z
  .object({
    chainId: chainIdSchema.optional(),
    tokenAddress: evmAddressSchema.optional(),
    amountBaseUnits: positiveUintStringSchema.optional(),
    amount: positiveUintStringSchema.optional(),
    description: z.string().trim().min(2).max(200),
    expiresInSeconds: z.number().int().min(60).max(86_400).optional(),
    expiresInMinutes: z.number().int().min(1).max(1440).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((data) => Boolean(data.amountBaseUnits || data.amount), {
    message: "Either amountBaseUnits or amount is required.",
    path: ["amountBaseUnits"],
  });

export type CreateChargeInput = z.infer<typeof createChargeSchema>;

export const merchantPrepareSchema = z.object({
  chainId: chainIdSchema.optional(),
  ownerAddress: evmAddressSchema,
  handle: handleSchema,
});

export type MerchantPrepareInput = z.infer<typeof merchantPrepareSchema>;

export const createApiKeySchema = z.object({
  label: z.string().trim().min(2).max(40),
});

export const updateWebhookSchema = z.object({
  webhookUrl: z
    .string()
    .trim()
    .refine((val) => val === "" || /^https?:\/\/.+/.test(val), {
      message: "Webhook URL must start with https:// or http://",
    }),
});
