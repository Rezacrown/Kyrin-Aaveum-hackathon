import { z } from "zod";
import {
  bytes32Schema,
  cardSpendIntentJsonSchema,
  chargeQuoteJsonSchema,
  evmAddressSchema,
  hexSignatureSchema,
  positiveUintStringSchema,
  uintStringSchema,
} from "./schemas";

export const X402_VERSION = "2" as const;
export const X402_SCHEME = "kyrin-card-exact" as const;

export const X402_HEADERS = {
  PAYMENT_REQUIRED: "PAYMENT-REQUIRED",
  PAYMENT_SIGNATURE: "PAYMENT-SIGNATURE",
  PAYMENT_RESPONSE: "PAYMENT-RESPONSE",
} as const;

export const paymentRequiredPayloadSchema = z.object({
  version: z.literal("2"),
  scheme: z.literal("kyrin-card-exact"),
  network: z.string().regex(/^eip155:\d+$/, "Expected CAIP-2 eip155:<chainId>."),
  asset: evmAddressSchema,
  cardVault: evmAddressSchema.optional(),
  chargeId: bytes32Schema,
  merchantHandle: z.string().optional(),
  description: z.string().optional(),
  quote: chargeQuoteJsonSchema,
  merchantSignature: hexSignatureSchema,
  subtotal: positiveUintStringSchema,
  platformFee: uintStringSchema,
  total: positiveUintStringSchema,
  feeBps: z.number().int().min(0).max(500),
  settleEndpoint: z.string().min(1),
  expiresAt: z.string().optional(),
});

export type PaymentRequiredPayload = z.infer<
  typeof paymentRequiredPayloadSchema
>;

export const paymentSignaturePayloadSchema = z.object({
  version: z.literal("2").default("2"),
  scheme: z.literal("kyrin-card-exact").default("kyrin-card-exact"),
  network: z
    .string()
    .regex(/^eip155:\d+$/)
    .optional(),
  chargeId: bytes32Schema,
  intent: cardSpendIntentJsonSchema,
  cardSignature: hexSignatureSchema,
});

export type PaymentSignaturePayload = z.infer<
  typeof paymentSignaturePayloadSchema
>;

export const paymentResponsePayloadSchema = z.object({
  version: z.literal("2").default("2"),
  txHash: bytes32Schema,
  explorerUrl: z.string().nullable(),
  chargeId: bytes32Schema,
  settledTotal: positiveUintStringSchema,
  subtotal: positiveUintStringSchema.optional(),
  platformFee: uintStringSchema.optional(),
  settledAt: z.string().optional(),
});

export type PaymentResponsePayload = z.infer<
  typeof paymentResponsePayloadSchema
>;

function toBase64Utf8(json: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(json, "utf8").toString("base64");
  }
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64Utf8(encoded: string): string {
  const normalized = encoded.trim().replace(/-/g, "+").replace(/_/g, "/");
  if (typeof Buffer !== "undefined") {
    return Buffer.from(normalized, "base64").toString("utf8");
  }
  const bin = atob(normalized);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeBase64Json<T>(payload: T): string {
  return toBase64Utf8(JSON.stringify(payload));
}

export function decodeBase64Json<S extends z.ZodTypeAny>(
  headerValue: string,
  schema: S,
): z.infer<S> {
  let rawJson: string;
  try {
    rawJson = fromBase64Utf8(headerValue);
  } catch {
    throw new Error("Invalid Base64 x402 header encoding.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON inside x402 header.");
  }

  return schema.parse(parsed);
}

export function encodePaymentRequired(payload: PaymentRequiredPayload): string {
  return encodeBase64Json(paymentRequiredPayloadSchema.parse(payload));
}

export function decodePaymentRequired(headerValue: string): PaymentRequiredPayload {
  return decodeBase64Json(headerValue, paymentRequiredPayloadSchema);
}

export function encodePaymentSignature(
  payload: PaymentSignaturePayload,
): string {
  return encodeBase64Json(paymentSignaturePayloadSchema.parse(payload));
}

export function decodePaymentSignature(
  headerValue: string,
): PaymentSignaturePayload {
  return decodeBase64Json(headerValue, paymentSignaturePayloadSchema);
}

export function encodePaymentResponse(payload: PaymentResponsePayload): string {
  return encodeBase64Json(paymentResponsePayloadSchema.parse(payload));
}

export function decodePaymentResponse(headerValue: string): PaymentResponsePayload {
  return decodeBase64Json(headerValue, paymentResponsePayloadSchema);
}
