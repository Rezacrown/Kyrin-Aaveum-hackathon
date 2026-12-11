"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import { KyrinPlusIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { CryptoAmountInput } from "@/components/ui/crypto-amount-input";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField, Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { HelpTooltip } from "@/components/ui/tooltip";
import { TxProgressBanner } from "@/components/ui/tx-progress-banner";
import { getSessionAgentKey } from "@/integrations/privy/privyBridge";
import { cn } from "@/lib/cn";
import { AgentKeyRevealModal } from "@/modules/wallet/_components/AgentKeyRevealModal";
import { IssueCardModal } from "@/modules/wallet/_components/IssueCardModal";
import type { IssueCardFormInput } from "@/modules/wallet/_hooks/useWalletWorkspace";
import { useKyrinStore } from "@/store/useKyrinStore";
import { generateAgentKeyPair } from "@/utils/agentKeygen";
import {
  deriveCardStatus,
  formatTusd8,
  normalizeHandle,
  parseTusd8,
  shortenHex,
} from "@/utils/currency";

export function AgentFleetWorkspace() {
  const hydrated = useKyrinStore((s) => s.hydrated);
  const loading = useKyrinStore((s) => s.loading);
  const pendingAction = useKyrinStore((s) => s.pendingAction);
  const session = useKyrinStore((s) => s.session);
  const merchant = useKyrinStore((s) => s.merchant);
  const cards = useKyrinStore((s) => s.cards);
  const moneyFlow = useKyrinStore((s) => s.moneyFlow);
  const ephemeralAgentKey = useKyrinStore((s) => s.ephemeralAgentKey);

  const signIn = useKyrinStore((s) => s.signIn);
  const issueCardAction = useKyrinStore((s) => s.issueCard);
  const clearEphemeralAgentKey = useKyrinStore((s) => s.clearEphemeralAgentKey);
  const simulateAgentX402 = useKyrinStore((s) => s.simulateAgentX402);

  const agentCards = useMemo(
    () =>
      cards
        .filter((c) => c.cardType === "AGENT")
        .map((card) => ({ card, status: deriveCardStatus(card) })),
    [cards]
  );

  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [merchantHandle, setMerchantHandle] = useState("");
  const [amount, setAmount] = useState("0.50");
  const [agentPrivateKey, setAgentPrivateKey] = useState("");
  const [issueOpen, setIssueOpen] = useState(false);
  const [simResult, setSimResult] = useState<{
    tone: "settled" | "declined";
    title: string;
    detail: string;
  } | null>(null);

  useEffect(() => {
    if (!merchantHandle && merchant?.handle) {
      setMerchantHandle(merchant.handle);
    }
  }, [merchant?.handle, merchantHandle]);

  const effectiveCardId =
    selectedCardId && agentCards.some((a) => a.card.id === selectedCardId)
      ? selectedCardId
      : (agentCards.find((a) => a.status === "ACTIVE")?.card.id ??
        agentCards[0]?.card.id ??
        "");

  const selectedAgentCard = useMemo(
    () => agentCards.find((a) => a.card.id === effectiveCardId)?.card ?? null,
    [agentCards, effectiveCardId],
  );

  const signerMatchesWallet = Boolean(
    selectedAgentCard &&
      session.ownerAddress &&
      selectedAgentCard.signerAddress.toLowerCase() ===
        session.ownerAddress.toLowerCase(),
  );
  const hasCachedSessionKey = Boolean(
    selectedAgentCard && getSessionAgentKey(selectedAgentCard.id),
  );
  const showAgentKeyInput = Boolean(
    selectedAgentCard && !signerMatchesWallet && !hasCachedSessionKey,
  );

  const stats = useMemo(() => {
    const activeCount = agentCards.filter((a) => a.status === "ACTIVE").length;
    const agentEvents = moneyFlow.filter((m) => m.cardType === "AGENT");
    const settledCount = agentEvents.filter((m) => m.kind === "CHARGE_SETTLED").length;
    const blockedCount = agentEvents.filter((m) => m.kind === "CHARGE_DECLINED").length;
    const spentToday = agentCards.reduce(
      (acc, a) => acc + BigInt(a.card.spentTodayBaseUnits || "0"),
      0n
    );
    return { activeCount, settledCount, blockedCount, spentToday };
  }, [agentCards, moneyFlow]);

  const handleRunSimulation = async (override?: {
    merchant: string;
    amt: string;
    desc: string;
  }) => {
    if (!effectiveCardId) return;
    setSimResult(null);

    let targetMerchant = "";
    try {
      targetMerchant = normalizeHandle(override?.merchant ?? merchantHandle);
    } catch (err) {
      setSimResult({
        tone: "declined",
        title: "Invalid merchant @handle",
        detail:
          err instanceof Error
            ? err.message
            : "Enter a valid lowercase merchant @handle.",
      });
      return;
    }

    const rawAmt = override?.amt ?? amount;
    if (!targetMerchant) {
      setSimResult({
        tone: "declined",
        title: "Target merchant required",
        detail:
          "Enter a registered merchant @handle (for example your handle from /merchant).",
      });
      return;
    }

    let amountBaseUnits: string;
    try {
      const parsed = parseTusd8(rawAmt);
      if (parsed <= 0n) {
        setSimResult({
          tone: "declined",
          title: "Invalid amount",
          detail: "Charge subtotal must be greater than zero tUSD8.",
        });
        return;
      }
      amountBaseUnits = parsed.toString();
    } catch {
      setSimResult({
        tone: "declined",
        title: "Invalid amount format",
        detail: "Enter a valid tUSD8 amount with up to 6 decimals.",
      });
      return;
    }

    try {
      const res = await simulateAgentX402({
        cardId: effectiveCardId,
        merchantHandle: targetMerchant,
        amountBaseUnits,
        description:
          override?.desc ?? `HTTP 402 · Paid API call to @${targetMerchant}`,
        agentPrivateKey: agentPrivateKey.trim() || undefined,
      });

      if (res.ok) {
        setSimResult({
          tone: "settled",
          title: `HTTP 200 · Settled ${formatTusd8(res.entry.totalBaseUnits)} tUSD8 to @${targetMerchant}`,
          detail: `Signed with Agent Card and settled on QDay Aevum via CardVault (0 tQDAY gas).`,
        });
      } else {
        setSimResult({
          tone: "declined",
          title: `HTTP 402 Blocked · ${res.errorCode}`,
          detail: res.reasonHuman,
        });
      }
    } catch (err) {
      setSimResult({
        tone: "declined",
        title: "HTTP 402 Signing / Settlement Failed",
        detail:
          err instanceof Error
            ? err.message
            : "Failed to sign or settle HTTP 402 charge.",
      });
    }
  };

  const handleIssueAgentCard = async (form: IssueCardFormInput) => {
    let signerAddress = session.ownerAddress;
    let clientPrivateKey: string | undefined;

    if (form.cardType === "AGENT" && form.signerMode === "GENERATE_AGENT") {
      const pair = generateAgentKeyPair();
      signerAddress = pair.address;
      clientPrivateKey = pair.privateKey;
    } else if (form.signerMode === "CUSTOM") {
      signerAddress = form.customSignerAddress.trim();
    }

    const days = Number(form.expiryDays);
    const expiresAt =
      days > 0
        ? new Date(Date.now() + days * 24 * 60 * 60_000).toISOString()
        : null;

    const allowlist = form.allowlistEnabled
      ? (form.merchantAllowlistRaw || "")
          .split(",")
          .map((h) => normalizeHandle(h))
          .filter(Boolean)
      : [];

    await issueCardAction(
      {
        label: form.label.trim(),
        cardType: form.cardType,
        signerAddress,
        maxPerTxBaseUnits: form.maxPerTx ? parseTusd8(form.maxPerTx).toString() : "0",
        dailyLimitBaseUnits: form.dailyLimit
          ? parseTusd8(form.dailyLimit).toString()
          : "0",
        totalLimitBaseUnits: form.totalLimit
          ? parseTusd8(form.totalLimit).toString()
          : "0",
        expiresAt,
        allowlistEnabled: form.allowlistEnabled,
        merchantAllowlist: allowlist,
      },
      clientPrivateKey
    );
    setIssueOpen(false);
  };

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-44 w-full" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          <SkeletonBlock className="aspect-[1.586/1]" />
          <SkeletonBlock className="aspect-[1.586/1]" />
          <SkeletonBlock className="aspect-[1.586/1]" />
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/agent.png"
        illustrationAlt="Kyrin AI Agent x402 card illustration"
        title="Sign in to manage your AI Agent Fleet"
        description="Provision zero-custody HTTP 402 signing keys with strict per-call, daily, and verified-merchant guardrails."
        action={
          <Button
            type="button"
            variant="charcoal"
            onClick={() => void signIn("email")}
          >
            Sign in with Privy
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
            AI Agents (x402)
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Autonomous HTTP 402 signing keys with strict per-call limits, daily caps, and verified merchant allowlists.
          </p>
        </div>

        <Button
          type="button"
          variant="charcoal"
          size="sm"
          onClick={() => setIssueOpen(true)}
        >
          <KyrinPlusIcon size={14} />
          <span>Issue Agent Card</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <dl className="grid grid-cols-1 divide-y divide-[#EAECEE] overflow-hidden rounded-2xl border border-[#EAECEE] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <dt className="text-[12.5px] text-[#6B7280]">Active Agent Keys</dt>
          <dd className="mt-1.5 font-display text-[26px] font-medium tabular-nums text-[#111318]">
            {stats.activeCount}
            <span className="ml-1.5 text-[14px] font-normal text-[#878E9E]">
              / {agentCards.length}
            </span>
          </dd>
          <p className="mt-1 text-[12px] text-[#878E9E]">
            Zero balance held inside agent keys
          </p>
        </div>

        <div className="p-5">
          <dt className="text-[12.5px] text-[#6B7280]">Agent Spend Today</dt>
          <dd className="mt-1.5 font-display text-[26px] font-medium tabular-nums text-[#111318]">
            {formatTusd8(stats.spentToday)}{" "}
            <span className="font-mono text-[13px] font-normal text-[#6B7280]">
              tUSD8
            </span>
          </dd>
          <p className="mt-1 text-[12px] text-[#878E9E]">
            {stats.settledCount} settled HTTP 402 payments
          </p>
        </div>

        <div className="p-5">
          <dt className="inline-flex items-center gap-1.5 text-[12.5px] text-[#6B7280]">
            <span>Guardrail Blocks</span>
            <HelpTooltip
              title="Prompt-Injection Containment"
              content="Out-of-cap or unlisted-merchant agent calls revert inside CardVault before funds leave your Treasury."
            />
          </dt>
          <dd className="mt-1.5 font-display text-[26px] font-medium tabular-nums text-[#111318]">
            {stats.blockedCount}
          </dd>
          <p className="mt-1 text-[12px] text-[#15803D]">
            100% blocked on-chain before debit
          </p>
        </div>
      </dl>

      {/* Interactive x402 Test Bench */}
      {agentCards.length > 0 && (
        <section className="rounded-2xl border border-[#EFE7C8] bg-[#FFFCEB]/65 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#5F5841]">
                HTTP 402 · Live Agent Payment Runner
              </p>
              <p className="mt-1 text-[13.5px] text-[#4F5666]">
                Execute a real signed HTTP 402 intent against your verified merchant or test live CardVault guardrails on QDay Aevum.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {merchant?.handle && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-white"
                  disabled={pendingAction === `x402:${effectiveCardId}`}
                  onClick={() => {
                    setMerchantHandle(merchant.handle);
                    setAmount("0.50");
                    void handleRunSimulation({
                      merchant: merchant.handle,
                      amt: "0.50",
                      desc: `HTTP 402 · Live API call to @${merchant.handle}`,
                    });
                  }}
                >
                  0.50 @{merchant.handle}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-white"
                disabled={pendingAction === `x402:${effectiveCardId}`}
                onClick={() => {
                  const target = merchant?.handle || merchantHandle || "unknown-api";
                  setMerchantHandle(target);
                  setAmount("3.00");
                  void handleRunSimulation({
                    merchant: target,
                    amt: "3.00",
                    desc: "HTTP 402 · Over-Cap Spike Test",
                  });
                }}
              >
                3.00 Over-Cap
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-white"
                disabled={pendingAction === `x402:${effectiveCardId}`}
                onClick={() => {
                  setMerchantHandle("unknown-api");
                  setAmount("0.50");
                  void handleRunSimulation({
                    merchant: "unknown-api",
                    amt: "0.50",
                    desc: "HTTP 402 · Unlisted Merchant Test",
                  });
                }}
              >
                @unknown-api
              </Button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-12">
            <div className="md:col-span-4">
              <FormField
                label="Agent Card"
                tooltip="Select which Agent Card key signs this simulated HTTP 402 CardSpendIntent."
              >
                <Select value={effectiveCardId} onValueChange={setSelectedCardId}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Choose Agent Card" />
                  </SelectTrigger>
                  <SelectContent>
                    {agentCards.map(({ card, status }) => (
                      <SelectItem key={card.id} value={card.id}>
                        {card.label} ({status})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="md:col-span-3">
              <FormField
                label="Target Merchant @handle"
                tooltip="The verified MerchantRegistry handle requesting payment via HTTP 402."
              >
                <Input
                  mono
                  value={merchantHandle}
                  onChange={(e) => setMerchantHandle(e.target.value)}
                  placeholder={merchant?.handle ?? "your-merchant-handle"}
                  className="bg-white"
                />
              </FormField>
            </div>

            <div className="md:col-span-3">
              <FormField
                label="API Charge Subtotal"
                tooltip="Subtotal requested by the API endpoint before Kyrin's 0.50% additive platform fee."
              >
                <CryptoAmountInput
                  compact
                  showUsdParity={false}
                  value={amount}
                  onChange={setAmount}
                  placeholder="0.50"
                />
              </FormField>
            </div>

            <div className="flex items-end md:col-span-2">
              <Button
                type="button"
                variant="charcoal"
                className="h-10 w-full"
                disabled={pendingAction === `x402:${effectiveCardId}`}
                onClick={() => void handleRunSimulation()}
              >
                {pendingAction === `x402:${effectiveCardId}` ? "Running..." : "Send 402"}
              </Button>
            </div>
          </div>

          {showAgentKeyInput && selectedAgentCard && (
            <div className="mt-4 rounded-xl border border-[#E5DCC0] bg-white px-4 py-3">
              <FormField
                label="Agent Card Signer Key (KYRIN_AGENT_KEY)"
                htmlFor="agent-session-key"
                hint={`Required for ${shortenHex(selectedAgentCard.signerAddress, 6, 4)} in this tab`}
                tooltip="Agent keys are never stored in Kyrin's database or localStorage. Paste the KYRIN_AGENT_KEY you saved at card creation to sign in this tab, or issue an Agent Card with My Privy Wallet."
              >
                <Input
                  id="agent-session-key"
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

          <div className="mt-4">
            <TxProgressBanner
              active={pendingAction === `x402:${effectiveCardId}`}
              actions={[`x402:${effectiveCardId}`, "settleCharge"]}
            />
          </div>

          {simResult && (
            <div
              role="status"
              className={cn(
                "mt-4 rounded-xl border px-4 py-3 text-[13px]",
                simResult.tone === "settled"
                  ? "border-[#D5E7DA] bg-white text-[#14532D]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
              )}
            >
              <p className="font-medium">{simResult.title}</p>
              <p className="mt-0.5 text-[12.5px] opacity-90">{simResult.detail}</p>
            </div>
          )}
        </section>
      )}

      {/* Standalone Agent Cards Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[19px] font-medium text-[#111318]">
            Provisioned Agent Cards ({agentCards.length})
          </h2>
          <Link
            href="/cards"
            className="text-[13px] font-medium text-[#4F5666] hover:text-[#111318]"
          >
            View all Human &amp; Agent cards →
          </Link>
        </div>

        {agentCards.length === 0 ? (
          <EmptyState
            illustration="/brand/illustrations/agent.png"
            illustrationAlt="Kyrin AI Agent card illustration"
            title="No Agent Cards provisioned yet"
            description="Issue an Agent Card to generate a browser-side KYRIN_AGENT_KEY for autonomous HTTP 402 calls."
            action={
              <Button
                type="button"
                variant="charcoal"
                onClick={() => setIssueOpen(true)}
              >
                Issue Agent Card
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {agentCards.map(({ card, status }) => (
              <Link
                key={card.id}
                href={`/cards/${card.id}`}
                className="block rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22]"
              >
                <PhysicalVirtualCard card={card} status={status} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <IssueCardModal
        open={issueOpen}
        busy={pendingAction === "issueCard"}
        ownerAddress={session.ownerAddress}
        defaultCardType="AGENT"
        onClose={() => setIssueOpen(false)}
        onSubmit={handleIssueAgentCard}
      />

      <AgentKeyRevealModal
        secret={ephemeralAgentKey}
        onDismiss={clearEphemeralAgentKey}
      />
    </div>
  );
}
