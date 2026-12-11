"use client";

import { useState } from "react";
import Link from "next/link";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import {
  KyrinArrowLeftIcon,
  KyrinCheckIcon,
  KyrinCopyIcon,
  KyrinFlipIcon,
  KyrinRevokeIcon,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField, Input } from "@/components/ui/input";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { Switch } from "@/components/ui/switch";
import { HelpTooltip } from "@/components/ui/tooltip";
import { TxProgressBanner } from "@/components/ui/tx-progress-banner";
import { getSessionAgentKey } from "@/integrations/privy/privyBridge";
import { cn } from "@/lib/cn";
import { useKyrinStore } from "@/store/useKyrinStore";
import {
  deriveCardStatus,
  formatDateTime,
  formatTusd8,
  shortenHex,
} from "@/utils/currency";

function calcPercent(spent: string, limit: string): number {
  const s = BigInt(spent || "0");
  const l = BigInt(limit || "0");
  if (l <= 0n) return 0;
  const pct = Number((s * 100n) / l);
  return Math.max(0, Math.min(100, pct));
}

export function CardDetailWorkspace({ cardId }: { cardId: string }) {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const pendingAction = useKyrinStore((s) => s.pendingAction);
  const session = useKyrinStore((s) => s.session);
  const merchant = useKyrinStore((s) => s.merchant);
  const cards = useKyrinStore((s) => s.cards);
  const moneyFlow = useKyrinStore((s) => s.moneyFlow);
  const toggleCardFrozen = useKyrinStore((s) => s.toggleCardFrozen);
  const revokeCard = useKyrinStore((s) => s.revokeCard);
  const simulateAgentX402 = useKyrinStore((s) => s.simulateAgentX402);

  const [flipped, setFlipped] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [agentPrivateKey, setAgentPrivateKey] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "settled" | "declined";
    title: string;
    detail: string;
  } | null>(null);

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <SkeletonBlock className="aspect-[1.586/1] lg:col-span-5" />
          <SkeletonBlock className="h-72 lg:col-span-7" />
        </div>
      </div>
    );
  }

  const card = cards.find((c) => c.id === cardId);

  if (!card) {
    return (
      <EmptyState
        illustration="/brand/illustrations/guardrails.png"
        illustrationAlt="Kyrin card guardrails"
        title="Virtual Card not found"
        description={`No virtual card with ID ${cardId} exists in this session.`}
        action={
          <Button asChild variant="charcoal" size="sm">
            <Link href="/cards">Back to Virtual Cards</Link>
          </Button>
        }
      />
    );
  }

  const status = deriveCardStatus(card);
  const isAgent = card.cardType === "AGENT";
  const isRevoked = status === "REVOKED";
  const cardHistory = moneyFlow.filter((m) => m.cardId === card.id);

  const dailyPct = calcPercent(card.spentTodayBaseUnits, card.dailyLimitBaseUnits);
  const totalPct = calcPercent(card.totalSpentBaseUnits, card.totalLimitBaseUnits);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      setCopiedField(null);
    }
  };

  const handleToggleFreeze = async (checked: boolean) => {
    try {
      await toggleCardFrozen(card.id, checked);
      setFeedback({
        tone: "settled",
        title: checked ? "Card frozen immediately" : "Card unfrozen and active",
        detail: checked
          ? "All payment attempts on this card now decline cleanly with CardFrozen."
          : "Spending rules are active again against your shared Treasury.",
      });
    } catch (err) {
      setFeedback({
        tone: "declined",
        title: checked ? "Failed to freeze card" : "Failed to unfreeze card",
        detail: err instanceof Error ? err.message : "Unable to update card state.",
      });
    }
  };

  const handleConfirmRevoke = async () => {
    try {
      await revokeCard(card.id);
      setRevokeConfirmOpen(false);
      setFeedback({
        tone: "declined",
        title: "Card permanently revoked",
        detail:
          "Signer authorization has been removed on-chain. Your shared Treasury funds remain untouched.",
      });
    } catch (err) {
      setRevokeConfirmOpen(false);
      setFeedback({
        tone: "declined",
        title: "Failed to revoke card",
        detail: err instanceof Error ? err.message : "Unable to revoke card.",
      });
    }
  };

  const signerMatchesWallet = Boolean(
    session.ownerAddress &&
      card.signerAddress.toLowerCase() === session.ownerAddress.toLowerCase(),
  );
  const hasCachedSessionKey = Boolean(getSessionAgentKey(card.id));
  const showAgentKeyInput = isAgent && !signerMatchesWallet && !hasCachedSessionKey;

  const handleRunAgentScenario = async (
    scenario: "valid" | "over-cap" | "unlisted"
  ) => {
    if ((scenario === "valid" || scenario === "over-cap") && !merchant?.handle) {
      setFeedback({
        tone: "declined",
        title: "No registered merchant @handle yet",
        detail:
          "Register a merchant @handle under Merchant -> Overview first, or run Test @unknown-api to verify the unlisted-merchant guardrail.",
      });
      return;
    }

    const validHandle = merchant?.handle ?? "unknown-api";
    const payload =
      scenario === "valid"
        ? {
            merchantHandle: validHandle,
            amountBaseUnits: "500000",
            description: `HTTP 402 · Live API payment to @${validHandle}`,
          }
        : scenario === "over-cap"
          ? {
              merchantHandle: validHandle,
              amountBaseUnits: "3000000",
              description: "HTTP 402 · Bulk Historical Dump",
            }
          : {
              merchantHandle: "unknown-api",
              amountBaseUnits: "500000",
              description: "HTTP 402 · Unlisted Endpoint",
            };

    try {
      const res = await simulateAgentX402({
        cardId: card.id,
        ...payload,
        agentPrivateKey: agentPrivateKey.trim() || undefined,
      });
      if (res.ok) {
        setFeedback({
          tone: "settled",
          title: `HTTP 402 settled with @${payload.merchantHandle}`,
          detail: `Deducted ${formatTusd8(res.entry.totalBaseUnits)} tUSD8 from Treasury (0 tQDAY gas).`,
        });
      } else {
        setFeedback({
          tone: "declined",
          title: `Guardrail Blocked · ${res.errorCode}`,
          detail: res.reasonHuman,
        });
      }
    } catch (err) {
      setFeedback({
        tone: "declined",
        title: "HTTP 402 Signing / Settlement Failed",
        detail:
          err instanceof Error
            ? err.message
            : "Failed to sign or execute HTTP 402 charge.",
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/cards"
            className="inline-flex items-center gap-1.5 text-[13px] text-[#6B7280] transition-colors hover:text-[#111318]"
          >
            <KyrinArrowLeftIcon size={14} />
            <span>Back to Virtual Cards</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[26px] font-medium tracking-[-0.03em] text-[#111318]">
              {card.label}
            </h1>
            <StatusPill status={status} />
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setFlipped((f) => !f)}
        >
          <KyrinFlipIcon size={14} />
          <span>{flipped ? "Show Card Front" : "Flip Card Details"}</span>
        </Button>
      </div>

      {/* Progress / Feedback Banner */}
      <TxProgressBanner
        active={
          pendingAction === `freeze:${card.id}` ||
          pendingAction === `revoke:${card.id}` ||
          pendingAction === `x402:${card.id}`
        }
        actions={[
          `freeze:${card.id}`,
          `revoke:${card.id}`,
          `x402:${card.id}`,
          "settleCharge",
        ]}
      />
      {feedback && (
        <div
          role="status"
          className={cn(
            "flex items-start justify-between gap-4 rounded-2xl border px-4 py-3 text-[13px]",
            feedback.tone === "settled"
              ? "border-[#D5E7DA] bg-[#F7FCF8] text-[#14532D]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
          )}
        >
          <div>
            <p className="font-medium">{feedback.title}</p>
            <p className="mt-0.5 opacity-90">{feedback.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer font-mono text-[11px] underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-Column Interactive Stage */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Standalone Flippable Physical Virtual Card + Quick Identifiers */}
        <div className="space-y-4 lg:col-span-5">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label="Flip virtual card to inspect on-chain details"
            className="block w-full cursor-pointer text-left focus-visible:outline-none"
          >
            <PhysicalVirtualCard
              card={card}
              status={status}
              flipped={flipped}
              size="lg"
            />
          </button>

          <div className="divide-y divide-[#F0F2F5] rounded-2xl border border-[#EAECEE] bg-white">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
                  Authorized Signer
                </p>
                <p className="mt-0.5 font-mono text-[12.5px] text-[#111318]">
                  {shortenHex(card.signerAddress, 10, 8)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText("signer", card.signerAddress)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1 font-mono text-[11px] text-[#4F5666] hover:bg-[#FFFCEB] hover:text-[#111318]"
              >
                {copiedField === "signer" ? (
                  <>
                    <KyrinCheckIcon size={13} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <KyrinCopyIcon size={13} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
                  Card ID &amp; Nonce
                </p>
                <p
                  title={card.id}
                  className="mt-0.5 truncate font-mono text-[12.5px] text-[#111318]"
                >
                  {shortenHex(card.id, 10, 6)} · Nonce #{card.spendNonce}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText("id", card.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1 font-mono text-[11px] text-[#4F5666] hover:bg-[#FFFCEB] hover:text-[#111318]"
              >
                {copiedField === "id" ? (
                  <>
                    <KyrinCheckIcon size={13} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <KyrinCopyIcon size={13} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between px-4 py-3 text-[12.5px]">
              <span className="text-[#6B7280]">Expires</span>
              <span className="font-mono text-[#111318]">
                {card.expiresAt ? formatDateTime(card.expiresAt) : "No expiry"}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Limits, Controls & Allowlist */}
        <div className="space-y-5 lg:col-span-7">
          {/* Limit Utilization Card */}
          <div className="rounded-2xl border border-[#EAECEE] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-[#111318]">
                On-Chain Spending Caps
              </h2>
              <HelpTooltip
                title="Enforced by CardVault"
                content="Every cap is checked atomically on QDay before tUSD8 leaves your Treasury. Caps include the 0.50% additive platform fee."
              />
            </div>

            <div className="mt-5 space-y-5">
              {/* Max Per Tx */}
              <div className="flex items-baseline justify-between border-b border-[#F0F2F5] pb-4">
                <div>
                  <p className="text-[13px] font-medium text-[#111318]">
                    Max per Transaction
                  </p>
                  <p className="text-[12px] text-[#6B7280]">
                    Single-charge hard ceiling
                  </p>
                </div>
                <p className="font-mono text-[16px] font-medium tabular-nums text-[#111318]">
                  {BigInt(card.maxPerTxBaseUnits) === 0n
                    ? "Unlimited"
                    : `${formatTusd8(card.maxPerTxBaseUnits)} tUSD8`}
                </p>
              </div>

              {/* Daily Limit Meter */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium text-[#111318]">
                    Daily Limit (24h UTC)
                  </span>
                  <span className="font-mono text-[12.5px] tabular-nums text-[#4F5666]">
                    <strong className="font-medium text-[#111318]">
                      {formatTusd8(card.spentTodayBaseUnits)}
                    </strong>{" "}
                    /{" "}
                    {BigInt(card.dailyLimitBaseUnits) === 0n
                      ? "Unlimited"
                      : `${formatTusd8(card.dailyLimitBaseUnits)} tUSD8`}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#F1F3F5]">
                  <div
                    className="h-full rounded-full bg-[#181B22] transition-all duration-300"
                    style={{ width: `${dailyPct}%` }}
                  />
                </div>
              </div>

              {/* Lifetime Limit Meter */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium text-[#111318]">
                    Lifetime Cap
                  </span>
                  <span className="font-mono text-[12.5px] tabular-nums text-[#4F5666]">
                    <strong className="font-medium text-[#111318]">
                      {formatTusd8(card.totalSpentBaseUnits)}
                    </strong>{" "}
                    /{" "}
                    {BigInt(card.totalLimitBaseUnits) === 0n
                      ? "Unlimited"
                      : `${formatTusd8(card.totalLimitBaseUnits)} tUSD8`}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#F1F3F5]">
                  <div
                    className="h-full rounded-full bg-[#C9B15A] transition-all duration-300"
                    style={{ width: `${totalPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card Controls + Merchant Allowlist */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-2xl border border-[#EAECEE] bg-white p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[14px] font-medium text-[#111318]">
                      Freeze Card
                    </span>
                    <HelpTooltip
                      title="Reversible Freeze"
                      content="Temporarily pauses all spending on this card without deleting it. Flip back off any time."
                    />
                  </div>
                  <Switch
                    checked={card.frozen}
                    disabled={isRevoked || pendingAction === `freeze:${card.id}`}
                    onCheckedChange={(v) => void handleToggleFreeze(v)}
                    aria-label="Freeze virtual card"
                  />
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#6B7280]">
                  {isRevoked
                    ? "Revoked cards cannot be unfrozen."
                    : card.frozen
                      ? "Paused — intents revert with CardFrozen."
                      : "Active — ready to sign within caps."}
                </p>
              </div>

              {!isRevoked && (
                <div className="mt-4 border-t border-[#F0F2F5] pt-3.5">
                  <button
                    type="button"
                    onClick={() => setRevokeConfirmOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-[#B91C1C] transition-opacity hover:opacity-80"
                  >
                    <KyrinRevokeIcon size={15} />
                    <span>Revoke card permanently</span>
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#EAECEE] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-medium text-[#111318]">
                  Merchant Allowlist (CoP)
                </span>
                <HelpTooltip
                  title="Confirmation of Payee"
                  content="Restricts settlement strictly to verified MerchantRegistry @handles. Unlisted merchants are blocked on-chain with MerchantNotAllowed."
                />
              </div>
              {card.allowlistEnabled && card.merchantAllowlist.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {card.merchantAllowlist.map((handle) => (
                    <span
                      key={handle}
                      className="rounded-lg border border-[#EFE7C8] bg-[#FFFCEB] px-2.5 py-1 font-mono text-[11.5px] text-[#111318]"
                    >
                      @{handle}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[12.5px] text-[#6B7280]">
                  Open to any verified merchant registered in{" "}
                  <code className="font-mono text-[11.5px] text-[#111318]">
                    MerchantRegistry
                  </code>
                  .
                </p>
              )}
            </div>
          </div>

          {/* Agent HTTP 402 Live Guardrail Bench (Agent Cards only) */}
          {isAgent && (
            <div className="rounded-2xl border border-[#EFE7C8] bg-[#FFFCEB]/75 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#5F5841]">
                    HTTP 402 · Live Guardrail Runner
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#4F5666]">
                    Execute a real signed HTTP 402 payment intent against this card&apos;s live on-chain rules.
                  </p>
                </div>
              </div>
              {showAgentKeyInput && (
                <div className="mt-3 rounded-xl border border-[#E5DCC0] bg-white px-3.5 py-2.5">
                  <FormField
                    label="Agent Card Signer Key (KYRIN_AGENT_KEY)"
                    htmlFor="detail-agent-key"
                    hint={`Required for ${shortenHex(card.signerAddress, 6, 4)} in this tab`}
                  >
                    <Input
                      id="detail-agent-key"
                      type="password"
                      mono
                      value={agentPrivateKey}
                      onChange={(e) => setAgentPrivateKey(e.target.value)}
                      placeholder="0x... (64-hex private key held in browser RAM only)"
                      autoComplete="off"
                    />
                  </FormField>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="charcoal"
                  size="sm"
                  disabled={pendingAction === `x402:${card.id}`}
                  onClick={() => void handleRunAgentScenario("valid")}
                >
                  {merchant?.handle
                    ? `Pay 0.50 @${merchant.handle}`
                    : "Pay 0.50 (Register merchant)"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pendingAction === `x402:${card.id}`}
                  onClick={() => void handleRunAgentScenario("over-cap")}
                >
                  Test 3.00 Over-Cap
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pendingAction === `x402:${card.id}`}
                  onClick={() => void handleRunAgentScenario("unlisted")}
                >
                  Test @unknown-api
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Card-Scoped Transaction History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[18px] font-medium text-[#111318]">
            Card Transactions ({cardHistory.length})
          </h2>
          <Link
            href={`/transactions?cardId=${card.id}`}
            className="text-[13px] font-medium text-[#4F5666] hover:text-[#111318]"
          >
            Inspect in Transactions →
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#EAECEE] bg-white">
          {cardHistory.length === 0 ? (
            <div className="px-6 py-10 text-center text-[13px] text-[#6B7280]">
              No payment attempts recorded on this card yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {cardHistory.map((entry) => {
                const isDeclined = entry.kind === "CHARGE_DECLINED";
                return (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={entry.status} />
                        <span className="text-[13.5px] font-medium text-[#111318]">
                          @{entry.merchantHandle ?? "merchant"}
                        </span>
                        {entry.chargeId && (
                          <span
                            title={entry.chargeId}
                            className="font-mono text-[11px] text-[#878E9E]"
                          >
                            {shortenHex(entry.chargeId, 10, 6)}
                          </span>
                        )}
                      </div>
                      {isDeclined && entry.reasonHuman && (
                        <p className="mt-1 text-[12px] text-[#B91C1C]">
                          {entry.errorCode}: {entry.reasonHuman}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          "font-mono text-[13.5px] font-medium tabular-nums",
                          isDeclined ? "text-[#B91C1C] line-through" : "text-[#111318]"
                        )}
                      >
                        -{formatTusd8(entry.totalBaseUnits)} tUSD8
                      </p>
                      <p className="font-mono text-[10.5px] text-[#878E9E]">
                        {formatDateTime(entry.timestamp)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Revoke Confirmation Modal */}
      <Dialog
        open={revokeConfirmOpen}
        onClose={() => setRevokeConfirmOpen(false)}
        title="Revoke Virtual Card permanently?"
        description="This action cannot be undone. Signer authorization is removed immediately while your shared Treasury balance stays untouched."
        maxWidthClass="max-w-[440px]"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[12.5px] text-[#991B1B]">
            Card <strong>{card.label}</strong> ({card.last4}) will permanently reject all future checkout and HTTP 402 intents with{" "}
            <code className="font-mono">CardRevoked</code>.
          </div>
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRevokeConfirmOpen(false)}
            >
              Keep card
            </Button>
            <Button
              type="button"
              variant="charcoal"
              className="bg-[#B91C1C] hover:bg-[#991B1B]"
              disabled={pendingAction === `revoke:${card.id}`}
              onClick={() => void handleConfirmRevoke()}
            >
              Confirm Permanent Revoke
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
