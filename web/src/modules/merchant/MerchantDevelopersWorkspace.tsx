"use client";

import { useState } from "react";
import Link from "next/link";
import { KyrinCheckIcon, KyrinCopyIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { DeveloperSettingsPanel } from "./_components/DeveloperSettingsPanel";
import { useMerchantConsole } from "./_hooks/useMerchantConsole";

export function MerchantDevelopersWorkspace() {
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    merchant,
    apiKeys,
    webhooks,
    ephemeralApiKey,
    clearEphemeralApiKey,
    banner,
    clearBanner,
    signIn,
    updateWebhook,
    createApiKey,
    revokeApiKey,
  } = useMerchantConsole();

  const [copiedCurl, setCopiedCurl] = useState(false);

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Kyrin API & Webhooks"
        title="Sign in to manage API Keys & Webhooks"
        description="Issue hashed server API keys and verify HMAC-SHA256 charge.settled webhooks."
        action={
          <Button type="button" variant="charcoal" onClick={() => void signIn("email")}>
            Sign in with Privy
          </Button>
        }
      />
    );
  }

  if (!merchant) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Kyrin merchant onboarding"
        title="Register your merchant @handle first"
        description="API keys and webhook signing secrets are bound to your verified MerchantRegistry handle."
        action={
          <Button asChild variant="charcoal" size="sm">
            <Link href="/merchant">Go to Merchant Overview</Link>
          </Button>
        }
      />
    );
  }

  const curlSnippet = `curl -X POST https://api.kyrin.pay/api/v1/charges \\
  -H "Authorization: Bearer kyrin_sk_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "merchantHandle": "${merchant.handle}",
    "subtotalBaseUnits": "15000000",
    "description": "Pro API Credits (10k calls)",
    "expiresInMinutes": 60
  }'`;

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlSnippet);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1600);
    } catch {
      setCopiedCurl(false);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
          API Keys &amp; Webhooks
        </h1>
        <p className="mt-1 text-[14px] text-[#4F5666]">
          Programmatically create Charges and receive HMAC-SHA256 settlement events for{" "}
          <span className="font-mono text-[13px] font-medium text-[#111318]">
            @{merchant.handle}
          </span>
          .
        </p>
      </div>

      {banner && (
        <div
          role="status"
          className={cn(
            "flex items-start justify-between gap-4 rounded-2xl border px-4 py-3 text-[13px]",
            banner.tone === "settled"
              ? "border-[#D5E7DA] bg-[#F7FCF8] text-[#14532D]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
          )}
        >
          <div>
            <p className="font-medium">{banner.title}</p>
            <p className="mt-0.5 opacity-90">{banner.detail}</p>
          </div>
          <button
            type="button"
            onClick={clearBanner}
            className="cursor-pointer font-mono text-[11px] underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      <DeveloperSettingsPanel
        merchant={merchant}
        apiKeys={apiKeys}
        webhooks={webhooks}
        ephemeralApiKey={ephemeralApiKey}
        pendingAction={pendingAction}
        onCreateApiKey={createApiKey}
        onRevokeApiKey={revokeApiKey}
        onClearEphemeralApiKey={clearEphemeralApiKey}
        onUpdateWebhook={updateWebhook}
      />

      {/* Quick Integration Snippet */}
      <section className="overflow-hidden rounded-[22px] border border-[#EAECEE] bg-[#181B22] text-white">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#FFF3B7]">
              Quick Start · Create Charge API
            </p>
            <p className="text-[12.5px] text-white/65">
              Returns both a Hosted Checkout URL and a signed HTTP 402 quote payload.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyCurl()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 font-mono text-[11px] text-white hover:bg-white/15"
          >
            {copiedCurl ? <KyrinCheckIcon size={13} /> : <KyrinCopyIcon size={13} />}
            <span>{copiedCurl ? "Copied" : "Copy cURL"}</span>
          </button>
        </div>
        <pre className="overflow-x-auto p-5 font-mono text-[12px] leading-[1.65] text-white/90">
          {curlSnippet}
        </pre>
      </section>
    </div>
  );
}
