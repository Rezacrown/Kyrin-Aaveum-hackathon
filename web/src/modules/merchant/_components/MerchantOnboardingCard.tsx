"use client";

import { useEffect, useState } from "react";
import { KyrinMerchantIcon } from "@/components/icons/KyrinIcons";
import { KyrinPlusIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/status-pill";
import type { MerchantProfile } from "@/types/kyrin";
import { shortenHex } from "@/utils/currency";
import {
  extractFieldErrors,
  registerMerchantSchema,
} from "@/utils/validation";

interface MerchantOnboardingCardProps {
  merchant: MerchantProfile | null;
  defaultPayoutAddress: string;
  busy: boolean;
  onRegister: (input: {
    handle: string;
    payoutAddress: string;
    webhookUrl: string;
  }) => Promise<void>;
  onOpenCreateCharge: () => void;
}

export function MerchantOnboardingCard({
  merchant,
  defaultPayoutAddress,
  busy,
  onRegister,
  onOpenCreateCharge,
}: MerchantOnboardingCardProps) {
  const [handle, setHandle] = useState("kafeshop");
  const [payoutAddress, setPayoutAddress] = useState(defaultPayoutAddress);
  const [webhookUrl, setWebhookUrl] = useState("https://api.kafeshop.dev/webhooks/kyrin");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [txProgress, setTxProgress] = useState<{
    stage: string;
    message: string;
    txHash?: string;
    explorerUrl?: string;
  } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const onProgress = (e: Event) => {
      const detail = (e as CustomEvent<{
        action?: string;
        stage?: string;
        message?: string;
        txHash?: string;
        explorerUrl?: string;
      }>).detail;
      if (detail?.action === "registerMerchant" && detail.message) {
        setTxProgress({
          stage: detail.stage ?? "working",
          message: detail.message,
          txHash: detail.txHash,
          explorerUrl: detail.explorerUrl,
        });
      }
    };
    window.addEventListener("kyrin:tx-progress", onProgress);
    return () => window.removeEventListener("kyrin:tx-progress", onProgress);
  }, []);

  useEffect(() => {
    if (!busy) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [busy]);

  useEffect(() => {
    if (
      defaultPayoutAddress &&
      defaultPayoutAddress !== "0x0000000000000000000000000000000000000000" &&
      (!payoutAddress ||
        payoutAddress === "0x0000000000000000000000000000000000000000")
    ) {
      setPayoutAddress(defaultPayoutAddress);
    }
  }, [defaultPayoutAddress, payoutAddress]);

  if (merchant) {
    return (
      <section className="overflow-hidden rounded-[28px] border border-[#EFE9D2] bg-gradient-to-b from-[#FFFCEB]/80 via-white to-white p-6 sm:p-9">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <KyrinMerchantIcon size={20} />
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#4F5666]">
                Verified Merchant · Confirmation of Payee
              </span>
              <StatusPill status="ACTIVE" />
            </div>

            <h1 className="mt-3 font-display text-[36px] font-normal leading-none tracking-[-0.04em] text-[#111318] sm:text-[46px]">
              @{merchant.handle}
            </h1>

            <p className="mt-3 max-w-[540px] text-[14.5px] leading-[1.6] text-[#4F5666]">
              Every <code className="font-mono text-[12.5px] text-[#111318]">Charge</code>{" "}
              quote signs under your MerchantRegistry handle and pays 100% of
              listed subtotal to{" "}
              <code className="font-mono text-[12.5px] text-[#111318]">
                {shortenHex(merchant.payoutAddress)}
              </code>
              .
            </p>
          </div>

          <Button
            type="button"
            variant="charcoal"
            size="lg"
            onClick={onOpenCreateCharge}
            className="gap-2"
          >
            <KyrinPlusIcon size={16} />
            <span>Create Charge</span>
          </Button>
        </div>
      </section>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const parsed = registerMerchantSchema.safeParse({
      handle,
      payoutAddress,
      webhookUrl,
    });
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    try {
      await onRegister(parsed.data);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Merchant registration failed."
      );
    }
  };

  return (
    <section className="grid grid-cols-1 items-center gap-8 rounded-[28px] border border-[#E8EBEF] bg-[#FAFAFA] p-6 sm:p-10 lg:grid-cols-12">
      <div className="flex flex-col items-start lg:col-span-5">
        <img
          src="/brand/illustrations/checkout.png"
          alt="Editorial illustration of Kyrin merchant checkout terminal"
          className="h-44 w-auto object-contain"
        />
        <h1 className="mt-5 font-display text-[30px] font-normal leading-[1.1] tracking-[-0.03em] text-[#111318]">
          Claim your verified merchant @handle.
        </h1>
        <p className="mt-3 text-[14.5px] leading-[1.6] text-[#4F5666]">
          Register once in MerchantRegistry via gasless EIP-712 meta-tx
          (0 tQDAY) to accept Hosted Checkout and HTTP 402 payments under a
          verified name.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[22px] border border-[#E8EBEF] bg-white p-6 lg:col-span-7"
      >
        <FormField
          label="Merchant @handle"
          htmlFor="reg-handle"
          hint="Lowercase a–z, 0–9, hyphens"
          tooltip="Your public Confirmation of Payee (CoP) identity registered in MerchantRegistry. Spenders see @handle on Checkout and can allowlist it on cards."
          error={errors.handle}
        >
          <Input
            id="reg-handle"
            mono
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="acmesaas"
            hasError={Boolean(errors.handle)}
          />
        </FormField>

        <FormField
          label="Payout Address (tUSD8)"
          htmlFor="reg-payout"
          tooltip="The EVM address that receives 100% of every settled Charge subtotal on QDay Aevum."
          error={errors.payoutAddress}
        >
          <Input
            id="reg-payout"
            mono
            value={payoutAddress}
            onChange={(e) => setPayoutAddress(e.target.value)}
            hasError={Boolean(errors.payoutAddress)}
          />
        </FormField>

        <FormField
          label="Webhook URL (Optional)"
          htmlFor="reg-webhook"
          hint="HMAC-SHA256"
          tooltip="HTTPS endpoint that receives signed charge.settled POST notifications whenever a human or agent pays your Charge."
          error={errors.webhookUrl}
        >
          <Input
            id="reg-webhook"
            mono
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            hasError={Boolean(errors.webhookUrl)}
          />
        </FormField>

        {busy && txProgress && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-[12.5px] text-[#334155]"
          >
            <span className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#16A34A]" />
              <span>{txProgress.message}</span>
            </span>
            <span className="flex items-center gap-2 font-mono text-[11.5px] text-[#64748B]">
              {txProgress.txHash && (
                txProgress.explorerUrl ? (
                  <a
                    href={txProgress.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-dotted hover:text-[#111318]"
                  >
                    {shortenHex(txProgress.txHash, 6)}
                  </a>
                ) : (
                  <span>{shortenHex(txProgress.txHash, 6)}</span>
                )
              )}
              <span>{elapsedSec}s</span>
            </span>
          </div>
        )}

        {submitError && (
          <p
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] text-[#B91C1C]"
          >
            {submitError}
          </p>
        )}

        <div className="pt-2">
          <Button type="submit" variant="charcoal" disabled={busy}>
            {busy
              ? txProgress?.stage === "confirming"
                ? `Confirming on QDay Aevum (${elapsedSec}s)...`
                : txProgress?.stage === "broadcasting"
                  ? "Broadcasting via Relayer..."
                  : "Signing RegisterMerchantMeta..."
              : "Register @handle (0 tQDAY)"}
          </Button>
        </div>
      </form>
    </section>
  );
}
