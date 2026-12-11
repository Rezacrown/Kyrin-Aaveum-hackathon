import "server-only";

import { createHmac } from "node:crypto";
import { webhookDeliveries, type KyrinDb } from "@kyrin/core/db";
import type { CardType, WebhookDelivery } from "@/types/kyrin";

export interface DispatchChargeSettledWebhookParams {
  chainId: number;
  chargeId: string;
  merchantHandle: string;
  merchantHandleHash: string;
  webhookUrl: string | null | undefined;
  webhookSecret: string | null | undefined;
  cardType: CardType;
  subtotalBaseUnits: string;
  feeBaseUnits: string;
  totalBaseUnits: string;
  txHash: string;
  explorerUrl: string | null;
  settledAt: string;
}

export function computeWebhookSignatureHeader(
  body: string,
  webhookSecret: string,
): string {
  const digest = createHmac("sha256", webhookSecret)
    .update(body, "utf8")
    .digest("hex");
  return `sha256=${digest}`;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function dispatchChargeSettledWebhook(
  db: KyrinDb,
  params: DispatchChargeSettledWebhookParams,
): Promise<WebhookDelivery | undefined> {
  const url = params.webhookUrl?.trim();
  if (!url || !/^https?:\/\/.+/.test(url)) {
    return undefined;
  }

  const secret = params.webhookSecret?.trim() ?? "";
  const payload = {
    event: "charge.settled" as const,
    chainId: params.chainId,
    chargeId: params.chargeId,
    merchantHandle: params.merchantHandle,
    merchantHandleHash: params.merchantHandleHash,
    cardType: params.cardType,
    subtotal: params.subtotalBaseUnits,
    platformFee: params.feeBaseUnits,
    total: params.totalBaseUnits,
    txHash: params.txHash,
    explorerUrl: params.explorerUrl,
    settledAt: params.settledAt,
  };

  const body = JSON.stringify(payload);
  const signatureHeader = computeWebhookSignatureHeader(body, secret);

  const maxAttempts = 3; // initial attempt + up to 2 retries on network/5xx errors
  let attemptCount = 0;
  let httpStatus = 0;
  let responseSnippet = "";
  let deliveredAt: Date | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    attemptCount = attempt;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "Kyrin-Gateway/1.0",
          "X-Kyrin-Event": "charge.settled",
          "X-Kyrin-Signature": signatureHeader,
        },
        body,
        signal: AbortSignal.timeout(5_000),
      });

      httpStatus = res.status;
      responseSnippet = (await res.text().catch(() => "")).slice(0, 500);

      if (res.ok) {
        deliveredAt = new Date();
        break;
      }

      if (res.status < 500 || attempt === maxAttempts) {
        break;
      }
    } catch (err) {
      httpStatus = 0;
      responseSnippet = (
        err instanceof Error ? err.message : "Webhook delivery failed"
      ).slice(0, 500);
      if (attempt === maxAttempts) {
        break;
      }
    }

    await sleep(250 * attempt);
  }

  const [inserted] = await db
    .insert(webhookDeliveries)
    .values({
      chargeId: params.chargeId,
      event: "charge.settled",
      url,
      httpStatus,
      signatureHeader,
      attemptCount,
      responseSnippet: responseSnippet || null,
      deliveredAt,
    })
    .returning();

  return {
    id: inserted.id,
    chargeId: inserted.chargeId,
    event: "charge.settled",
    url: inserted.url,
    httpStatus: inserted.httpStatus ?? 0,
    signatureHeader: inserted.signatureHeader,
    deliveredAt: (inserted.deliveredAt ?? inserted.createdAt).toISOString(),
  };
}
