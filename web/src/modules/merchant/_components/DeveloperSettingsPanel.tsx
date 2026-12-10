"use client";

import { useState } from "react";
import { KyrinKeyIcon } from "@/components/icons/KyrinIcons";
import {
  KyrinCheckIcon,
  KyrinCopyIcon,
  KyrinWebhookIcon,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/status-pill";
import type { EphemeralApiSecret } from "@/store/useKyrinStore";
import type {
  ApiKeyRecord,
  MerchantProfile,
  WebhookDelivery,
} from "@/types/kyrin";
import { formatDateTime, shortenHex } from "@/utils/currency";
import {
  apiKeySchema,
  extractFieldErrors,
  webhookConfigSchema,
} from "@/utils/validation";

interface DeveloperSettingsPanelProps {
  merchant: MerchantProfile;
  apiKeys: ApiKeyRecord[];
  webhooks: WebhookDelivery[];
  ephemeralApiKey: EphemeralApiSecret | null;
  pendingAction: string | null;
  onCreateApiKey: (label: string) => Promise<void>;
  onRevokeApiKey: (id: string) => Promise<void>;
  onClearEphemeralApiKey: () => void;
  onUpdateWebhook: (url: string) => Promise<void>;
}

export function DeveloperSettingsPanel({
  merchant,
  apiKeys,
  webhooks,
  ephemeralApiKey,
  pendingAction,
  onCreateApiKey,
  onRevokeApiKey,
  onClearEphemeralApiKey,
  onUpdateWebhook,
}: DeveloperSettingsPanelProps) {
  const [keyLabel, setKeyLabel] = useState("Backend Billing Worker");
  const [keyError, setKeyError] = useState<string | undefined>();
  const [webhookUrl, setWebhookUrl] = useState(merchant.webhookUrl);
  const [webhookError, setWebhookError] = useState<string | undefined>();
  const [copiedSecret, setCopiedSecret] = useState(false);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = apiKeySchema.safeParse({ label: keyLabel });
    if (!parsed.success) {
      setKeyError(extractFieldErrors(parsed.error).label);
      return;
    }
    setKeyError(undefined);
    await onCreateApiKey(parsed.data.label);
    setKeyLabel("");
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = webhookConfigSchema.safeParse({ webhookUrl });
    if (!parsed.success) {
      setWebhookError(extractFieldErrors(parsed.error).webhookUrl);
      return;
    }
    setWebhookError(undefined);
    await onUpdateWebhook(parsed.data.webhookUrl);
  };

  const copySecret = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 1600);
    } catch {
      setCopiedSecret(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Merchant API Keys */}
      <section className="rounded-[22px] border border-[#E8EBEF] bg-white p-6 lg:col-span-6">
        <div className="flex items-center gap-2">
          <KyrinKeyIcon size={18} />
          <h2 className="font-display text-[18px] font-medium text-[#111318]">
            API Keys (POST /api/v1/charges)
          </h2>
        </div>
        <p className="mt-1 text-[13px] text-[#4F5666]">
          Hashed server-side; raw secret shown once on creation.
        </p>

        {ephemeralApiKey && (
          <div className="mt-4 rounded-xl border border-[#EAE0B8] bg-[#FFFCEB] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5F5841]">
                One-time secret · {ephemeralApiKey.label}
              </span>
              <button
                type="button"
                onClick={onClearEphemeralApiKey}
                className="cursor-pointer font-mono text-[11px] underline"
              >
                Dismiss
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
              <code className="truncate font-mono text-[12px] text-[#111318]">
                {ephemeralApiKey.rawSecret}
              </code>
              <button
                type="button"
                onClick={() => void copySecret(ephemeralApiKey.rawSecret)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-mono text-[11px] text-[#111318]"
              >
                {copiedSecret ? <KyrinCheckIcon size={13} /> : <KyrinCopyIcon size={13} />}
                <span>{copiedSecret ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleCreateKey} className="mt-4 flex items-start gap-2">
          <div className="flex-1">
            <FormField
              label="New Key Label"
              htmlFor="api-key-label"
              tooltip="Give each backend service its own key (e.g. Production Checkout, x402 Worker) so you can revoke one without rotating the others."
              error={keyError}
            >
              <Input
                id="api-key-label"
                value={keyLabel}
                onChange={(e) => setKeyLabel(e.target.value)}
                placeholder="CI Checkout Worker"
                hasError={Boolean(keyError)}
              />
            </FormField>
          </div>
          <Button
            type="submit"
            variant="charcoal"
            disabled={pendingAction === "createApiKey"}
            className="mt-6 h-10 shrink-0"
          >
            Generate
          </Button>
        </form>

        <ul className="mt-5 divide-y divide-[#EAECEE] border-t border-[#EAECEE]">
          {apiKeys.map((k) => (
            <li
              key={k.id}
              className="flex items-center justify-between gap-3 py-3 text-[13px]"
            >
              <div>
                <p className="font-medium text-[#111318]">{k.label}</p>
                <p className="font-mono text-[11.5px] text-[#878E9E]">
                  {k.keyPrefix}••••
                </p>
              </div>
              {k.revokedAt ? (
                <StatusPill status="REVOKED" />
              ) : (
                <button
                  type="button"
                  onClick={() => void onRevokeApiKey(k.id)}
                  className="cursor-pointer rounded-full border border-[#FECACA] px-3 py-1 font-mono text-[11px] text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Right: HMAC Webhooks */}
      <section className="rounded-[22px] border border-[#E8EBEF] bg-white p-6 lg:col-span-6">
        <div className="flex items-center gap-2">
          <KyrinWebhookIcon size={18} />
          <h2 className="font-display text-[18px] font-medium text-[#111318]">
            Settlement Webhooks (HMAC-SHA256)
          </h2>
        </div>
        <p className="mt-1 text-[13px] text-[#4F5666]">
          Signing secret:{" "}
          <code className="font-mono text-[11.5px] text-[#111318]">
            {merchant.webhookSecret}
          </code>
        </p>

        <form onSubmit={handleSaveWebhook} className="mt-4 flex items-start gap-2">
          <div className="flex-1">
            <FormField
              label="Endpoint URL"
              htmlFor="wh-url"
              tooltip="Verify the X-Kyrin-Signature header using your HMAC-SHA256 signing secret before fulfilling paid orders."
              error={webhookError}
            >
              <Input
                id="wh-url"
                mono
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://api.example.com/webhooks/kyrin"
                hasError={Boolean(webhookError)}
              />
            </FormField>
          </div>
          <Button
            type="submit"
            variant="outline"
            disabled={pendingAction === "updateWebhook"}
            className="mt-6 h-10 shrink-0"
          >
            Save
          </Button>
        </form>

        <div className="mt-5 border-t border-[#EAECEE] pt-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
            Recent Deliveries ({webhooks.length})
          </p>
          {webhooks.length === 0 ? (
            <p className="mt-2 text-[13px] text-[#878E9E]">
              No charge.settled deliveries logged yet.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#EAECEE]">
              {webhooks.slice(0, 4).map((wh) => (
                <li
                  key={wh.id}
                  className="flex items-center justify-between gap-3 py-2.5 font-mono text-[11.5px]"
                >
                  <div className="min-w-0">
                    <p title={wh.chargeId} className="truncate text-[#111318]">
                      {wh.event} · {shortenHex(wh.chargeId, 10, 6)}
                    </p>
                    <p className="truncate text-[10.5px] text-[#878E9E]">
                      {wh.signatureHeader}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-medium text-[#15803D]">
                      HTTP {wh.httpStatus}
                    </span>
                    <p className="text-[10.5px] text-[#878E9E]">
                      {formatDateTime(wh.deliveredAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
