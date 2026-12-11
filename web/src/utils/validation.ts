import { z } from "zod";
import { normalizeHandle, parseTusd8 } from "./currency";

export function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : "_form";
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

const positiveTusd8Amount = z
  .string()
  .trim()
  .refine((val) => /^\d+(\.\d{1,6})?$/.test(val), {
    message: "Enter a decimal amount (up to 6 decimals).",
  })
  .refine(
    (val) => {
      try {
        return parseTusd8(val) > 0n;
      } catch {
        return false;
      }
    },
    { message: "Amount must be greater than 0 tUSD8." }
  );

const optionalCapTusd8Amount = z
  .string()
  .trim()
  .refine((val) => val === "" || /^\d+(\.\d{1,6})?$/.test(val), {
    message: "Enter a valid cap or 0 for unlimited.",
  });

const evmAddressSchema = z
  .string()
  .trim()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Enter a valid 0x EVM address.");

export const depositSchema = z.object({
  amount: positiveTusd8Amount,
});

export const withdrawSchema = z.object({
  amount: positiveTusd8Amount,
  toAddress: evmAddressSchema,
});

export const issueCardSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, "Card label needs at least 2 characters.")
      .max(36, "Keep label under 36 characters."),
    cardType: z.enum(["HUMAN", "AGENT"]),
    signerMode: z.enum(["OWNER", "CUSTOM", "GENERATE_AGENT"]),
    customSignerAddress: z.string().trim().optional(),
    maxPerTx: optionalCapTusd8Amount,
    dailyLimit: optionalCapTusd8Amount,
    totalLimit: optionalCapTusd8Amount,
    expiryDays: z.enum(["0", "7", "30", "90"]),
    allowlistEnabled: z.boolean(),
    merchantAllowlistRaw: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.signerMode === "CUSTOM") {
      if (!data.customSignerAddress || !/^0x[a-fA-F0-9]{40}$/.test(data.customSignerAddress)) {
        ctx.addIssue({
          code: "custom",
          path: ["customSignerAddress"],
          message: "Provide a valid 0x signer address.",
        });
      }
    }

    const perTx = data.maxPerTx ? parseTusd8(data.maxPerTx) : 0n;
    const daily = data.dailyLimit ? parseTusd8(data.dailyLimit) : 0n;
    const total = data.totalLimit ? parseTusd8(data.totalLimit) : 0n;

    if (perTx > 0n && daily > 0n && daily < perTx) {
      ctx.addIssue({
        code: "custom",
        path: ["dailyLimit"],
        message: "Daily cap must be >= max per transaction.",
      });
    }

    if (daily > 0n && total > 0n && total < daily) {
      ctx.addIssue({
        code: "custom",
        path: ["totalLimit"],
        message: "Total cap must be >= daily cap.",
      });
    }

    if (perTx > 0n && total > 0n && total < perTx) {
      ctx.addIssue({
        code: "custom",
        path: ["totalLimit"],
        message: "Total cap must be >= max per transaction.",
      });
    }

    if (data.allowlistEnabled) {
      const handles = (data.merchantAllowlistRaw ?? "")
        .split(",")
        .map((h) => normalizeHandle(h))
        .filter(Boolean);
      if (handles.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["merchantAllowlistRaw"],
          message: "Add at least one verified @handle or disable the allowlist.",
        });
      }
    }
  });

export const registerMerchantSchema = z.object({
  handle: z
    .string()
    .trim()
    .transform((v) => normalizeHandle(v))
    .refine((v) => /^[a-z0-9-]{3,32}$/.test(v), {
      message: "Handle must be 3–32 lowercase letters, numbers, or hyphens.",
    }),
  payoutAddress: evmAddressSchema,
  webhookUrl: z
    .string()
    .trim()
    .refine((val) => val === "" || /^https?:\/\/.+/.test(val), {
      message: "Webhook URL must start with https:// or http://",
    }),
});

export const createChargeSchema = z.object({
  amount: positiveTusd8Amount,
  description: z
    .string()
    .trim()
    .min(2, "Add a short item description (at least 2 chars).")
    .max(120, "Keep description under 120 characters."),
  expiresInMinutes: z
    .number()
    .int()
    .min(5, "Expiry must be at least 5 minutes.")
    .max(1440, "Expiry cannot exceed 24 hours."),
});

export const apiKeySchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Key label needs at least 2 characters.")
    .max(40, "Keep label under 40 characters."),
});

export const webhookConfigSchema = z.object({
  webhookUrl: z
    .string()
    .trim()
    .refine((val) => val === "" || /^https?:\/\/.+/.test(val), {
      message: "Webhook URL must start with https:// or http://",
    }),
});
