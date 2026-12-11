"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { isLiveModeEnabled } from "@/services/client/kyrinService";
import { CardSelectorPanel } from "./_components/CardSelectorPanel";
import { ChargeSummaryCard } from "./_components/ChargeSummaryCard";
import { CheckoutShell } from "./_components/CheckoutShell";
import { SettlementReceiptCard } from "./_components/SettlementReceiptCard";
import { useHostedCheckout } from "./_hooks/useHostedCheckout";

export function HostedCheckout({ chargeId }: { chargeId: string }) {
  const liveMode = isLiveModeEnabled();
  const {
    hydrated,
    fetching,
    session,
    treasury,
    charge,
    humanCards,
    selectedCard,
    declined,
    paying,
    signingIn,
    signIn,
    handleSelectCard,
    handlePay,
  } = useHostedCheckout(chargeId);

  if (!hydrated || fetching) {
    return (
      <CheckoutShell>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-[420px]" />
          <SkeletonBlock className="h-[420px]" />
        </div>
      </CheckoutShell>
    );
  }

  if (!charge) {
    return (
      <CheckoutShell>
        <EmptyState
          illustration="/brand/illustrations/guardrails.png"
          illustrationAlt="Editorial illustration of Kyrin shield guardrails"
          title="Charge not found"
          description={
            liveMode
              ? `No ChargeQuote exists for ${chargeId} on this network. Create a Payment Link in the Merchant Console to generate a live checkout URL.`
              : `No ChargeQuote exists for ${chargeId} in this browser session. Create one in Merchant Console or test one of the seeded demo checkouts.`
          }
          action={
            <div className="flex flex-wrap justify-center gap-3">
              {!liveMode && (
                <Button asChild variant="charcoal">
                  <Link href="/pay/chg_demo_pro_api">Open Demo Charge (10.05)</Link>
                </Button>
              )}
              <Button asChild variant={liveMode ? "charcoal" : "outline"}>
                <Link href="/merchant/charges">Go to Merchant Payment Links</Link>
              </Button>
            </div>
          }
        />
      </CheckoutShell>
    );
  }

  return (
    <CheckoutShell>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChargeSummaryCard charge={charge} />

        {charge.status === "SETTLED" ? (
          <SettlementReceiptCard charge={charge} />
        ) : (
          <CardSelectorPanel
            authenticated={session.authenticated}
            signingIn={signingIn}
            treasury={treasury}
            cards={humanCards}
            selectedCardId={selectedCard?.id ?? null}
            totalChargeBaseUnits={charge.totalBaseUnits}
            declined={declined}
            paying={paying}
            onSignIn={() => void signIn("email")}
            onSelectCard={handleSelectCard}
            onPay={() => void handlePay()}
          />
        )}
      </div>

      {/* Demo mode switcher between happy-path 10.05 and over-limit 40.20 Charge */}
      {!liveMode && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECEE] pt-5 text-[12.5px] text-[#4F5666]">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#878E9E]">
            Demo Presets
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[12px]">
            <Link
              href="/pay/chg_demo_pro_api"
              className="underline underline-offset-4 hover:text-[#111318]"
            >
              Happy Path (10.00 + 0.05 fee)
            </Link>
            <span aria-hidden="true" className="text-[#D5DBE3]">
              ·
            </span>
            <Link
              href="/pay/chg_demo_enterprise"
              className="underline underline-offset-4 hover:text-[#111318]"
            >
              Over-Cap Test (40.00 + 0.20 fee)
            </Link>
          </div>
        </div>
      )}
    </CheckoutShell>
  );
}
