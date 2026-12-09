"use client";

import { useEffect, useMemo, useState } from "react";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import {
  KyrinArrowLeftIcon,
  KyrinArrowRightIcon,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { CryptoAmountInput } from "@/components/ui/crypto-amount-input";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { HelpTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import type { CardType, VirtualCard } from "@/types/kyrin";
import { parseTusd8, shortenHex } from "@/utils/currency";
import { extractFieldErrors, issueCardSchema } from "@/utils/validation";
import type { IssueCardFormInput } from "../_hooks/useWalletWorkspace";
import { IssueCardStepperHeader } from "./IssueCardStepperHeader";

interface IssueCardModalProps {
  open: boolean;
  busy: boolean;
  ownerAddress: string;
  defaultCardType?: CardType;
  onClose: () => void;
  onSubmit: (form: IssueCardFormInput) => Promise<void>;
}

const LIMIT_PRESETS: Record<
  CardType,
  { id: string; label: string; maxPerTx: string; dailyLimit: string; totalLimit: string }[]
> = {
  HUMAN: [
    { id: "saas", label: "Starter ($25 / $100)", maxPerTx: "25.00", dailyLimit: "100.00", totalLimit: "500.00" },
    { id: "team", label: "Team Ops ($100 / $500)", maxPerTx: "100.00", dailyLimit: "500.00", totalLimit: "2500.00" },
    { id: "strict", label: "Strict ($10 / $30)", maxPerTx: "10.00", dailyLimit: "30.00", totalLimit: "150.00" },
  ],
  AGENT: [
    { id: "micro", label: "Micro x402 ($1 / $5)", maxPerTx: "1.00", dailyLimit: "5.00", totalLimit: "25.00" },
    { id: "std", label: "Standard Bot ($2 / $10)", maxPerTx: "2.00", dailyLimit: "10.00", totalLimit: "50.00" },
    { id: "scale", label: "High Volume ($5 / $25)", maxPerTx: "5.00", dailyLimit: "25.00", totalLimit: "200.00" },
  ],
};

function createInitialForm(cardType: CardType): IssueCardFormInput {
  if (cardType === "AGENT") {
    return {
      label: "API Agent · x402",
      cardType: "AGENT",
      signerMode: "GENERATE_AGENT",
      customSignerAddress: "",
      maxPerTx: "2.00",
      dailyLimit: "10.00",
      totalLimit: "50.00",
      expiryDays: "30",
      allowlistEnabled: true,
      merchantAllowlistRaw: "acmesaas, datafeed",
    };
  }
  return {
    label: "Ops Subscriptions",
    cardType: "HUMAN",
    signerMode: "OWNER",
    customSignerAddress: "",
    maxPerTx: "25.00",
    dailyLimit: "100.00",
    totalLimit: "500.00",
    expiryDays: "30",
    allowlistEnabled: false,
    merchantAllowlistRaw: "acmesaas, datafeed",
  };
}

function safeBaseUnits(val: string): string {
  try {
    return val.trim() ? parseTusd8(val).toString() : "0";
  } catch {
    return "0";
  }
}

export function IssueCardModal({
  open,
  busy,
  ownerAddress,
  defaultCardType = "HUMAN",
  onClose,
  onSubmit,
}: IssueCardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<IssueCardFormInput>(() =>
    createInitialForm(defaultCardType)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setStep(1);
      setForm(createInitialForm(defaultCardType));
      setErrors({});
    }
  }, [open, defaultCardType]);

  const switchCardType = (nextType: CardType) => {
    setForm(createInitialForm(nextType));
    setErrors({});
  };

  const validateFields = (keys: string[]): boolean => {
    const parsed = issueCardSchema.safeParse(form);
    if (parsed.success) {
      setErrors({});
      return true;
    }
    const allErrors = extractFieldErrors(parsed.error);
    const stepErrors: Record<string, string> = {};
    for (const k of keys) {
      if (allErrors[k]) stepErrors[k] = allErrors[k];
    }
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return false;
    }
    setErrors({});
    return true;
  };

  const handleNext = () => {
    if (step === 1) {
      if (validateFields(["label", "customSignerAddress"])) {
        setStep(2);
      }
      return;
    }
    if (step === 2) {
      if (validateFields(["maxPerTx", "dailyLimit", "totalLimit", "expiryDays"])) {
        setStep(3);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    const parsed = issueCardSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    await onSubmit(form);
  };

  const previewCard: VirtualCard = useMemo(() => {
    const signer =
      form.cardType === "AGENT"
        ? "0x881400000000000000000000000000000000NEW1"
        : form.signerMode === "CUSTOM" && form.customSignerAddress.length >= 4
          ? form.customSignerAddress
          : ownerAddress;
    return {
      id: "preview_card",
      label: form.label.trim() || "Untitled Card",
      cardType: form.cardType,
      signerAddress: signer,
      last4: form.cardType === "AGENT" ? "NEW1" : signer.slice(-4).toUpperCase(),
      maxPerTxBaseUnits: safeBaseUnits(form.maxPerTx),
      dailyLimitBaseUnits: safeBaseUnits(form.dailyLimit),
      totalLimitBaseUnits: safeBaseUnits(form.totalLimit),
      spentTodayBaseUnits: "0",
      totalSpentBaseUnits: "0",
      expiresAt: null,
      allowlistEnabled: form.allowlistEnabled,
      merchantAllowlist: [],
      frozen: false,
      revoked: false,
      spendNonce: 0,
      createdAt: new Date().toISOString(),
    };
  }, [form, ownerAddress]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Issue Virtual Card"
      description="Set up a programmable virtual card in 3 quick steps. Funds stay pooled in your Balance."
      maxWidthClass="max-w-[580px]"
    >
      <IssueCardStepperHeader currentStep={step} onSelectStep={setStep} />

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* STEP 1 — CARD TYPE, LABEL & SIGNER */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[13px] font-medium text-[#111318]">
                  Who will use this card?
                </span>
                <HelpTooltip
                  title="Human vs. AI Agent Card"
                  content="Human Cards approve purchases at Hosted Checkout using your wallet or a teammate address. Agent Cards generate a browser-side x402 signing key for automated HTTP 402 API calls."
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] p-1.5">
                {(["HUMAN", "AGENT"] as const).map((type) => {
                  const selected = form.cardType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => switchCardType(type)}
                      className={cn(
                        "cursor-pointer rounded-xl px-4 py-3 text-left transition-all",
                        selected
                          ? type === "AGENT"
                            ? "border border-[#EAE0B8] bg-[#FFFCEB] text-[#111318] shadow-[0_1px_2px_rgba(17,19,24,0.05)]"
                            : "bg-[#181B22] text-white shadow-[0_1px_2px_rgba(17,19,24,0.12)]"
                          : "border border-transparent text-[#4F5666] hover:text-[#111318]"
                      )}
                    >
                      <p className="text-[13.5px] font-medium">
                        {type === "HUMAN" ? "Human Card" : "AI Agent Card"}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 font-mono text-[10.5px]",
                          selected && type === "HUMAN"
                            ? "text-white/70"
                            : "text-[#878E9E]"
                        )}
                      >
                        {type === "HUMAN" ? "Hosted Checkout" : "HTTP 402 · x402"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField
              label="Card Label"
              htmlFor="issue-label"
              tooltip="Shown on the card face and transaction history so you can separate budgets clearly."
              error={errors.label}
            >
              <Input
                id="issue-label"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="e.g. Cloud & SaaS Ops"
                hasError={Boolean(errors.label)}
              />
            </FormField>

            {form.cardType === "AGENT" ? (
              <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/80 px-4 py-3.5 text-[12.5px] leading-[1.55] text-[#4F5666]">
                <strong className="font-medium text-[#111318]">
                  Automatic Browser Keypair:
                </strong>{" "}
                We will generate a dedicated{" "}
                <code className="font-mono text-[11.5px] text-[#111318]">
                  KYRIN_AGENT_KEY
                </code>{" "}
                inside your browser at the final step. It holds 0 tUSD8 and 0 tQDAY.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-[#111318]">
                    Authorized Signer
                  </span>
                  <HelpTooltip
                    title="Delegated Spending Signer"
                    content="Use your own Privy wallet or assign a teammate's 0x address. They can only spend within this card's caps and can never withdraw your Balance."
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "OWNER" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2.5 text-left font-mono text-[11.5px] transition-colors",
                      form.signerMode === "OWNER"
                        ? "border-[#181B22] bg-[#181B22] text-white"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    My Wallet ({shortenHex(ownerAddress, 6, 4)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "CUSTOM" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2.5 text-left font-mono text-[11.5px] transition-colors",
                      form.signerMode === "CUSTOM"
                        ? "border-[#181B22] bg-[#181B22] text-white"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    Teammate 0x Address
                  </button>
                </div>
                {form.signerMode === "CUSTOM" && (
                  <FormField
                    label="Teammate 0x Address"
                    htmlFor="custom-signer"
                    tooltip="CardVault verifies EIP-712 signatures from this address on every checkout."
                    error={errors.customSignerAddress}
                  >
                    <Input
                      id="custom-signer"
                      mono
                      value={form.customSignerAddress}
                      onChange={(e) =>
                        setForm({ ...form, customSignerAddress: e.target.value })
                      }
                      placeholder="0x..."
                      hasError={Boolean(errors.customSignerAddress)}
                    />
                  </FormField>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 2 — SPENDING CAPS & EXPIRY */}
        {step === 2 && (
          <div className="space-y-4">
            {/* Quick Safe Presets */}
            <div className="space-y-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#878E9E]">
                Quick Limit Presets
              </span>
              <div className="flex flex-wrap gap-2">
                {LIMIT_PRESETS[form.cardType].map((p) => {
                  const active =
                    form.maxPerTx === p.maxPerTx &&
                    form.dailyLimit === p.dailyLimit &&
                    form.totalLimit === p.totalLimit;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          maxPerTx: p.maxPerTx,
                          dailyLimit: p.dailyLimit,
                          totalLimit: p.totalLimit,
                        })
                      }
                      className={cn(
                        "cursor-pointer rounded-full border px-3 py-1 font-mono text-[11px] transition-colors",
                        active
                          ? "border-[#181B22] bg-[#181B22] text-white"
                          : "border-[#E5E7EB] bg-[#FAFAFA] text-[#4F5666] hover:border-[#E6DBA8] hover:bg-[#FFFCEB] hover:text-[#111318]"
                      )}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <FormField
                label="Max / tx"
                htmlFor="cap-tx"
                tooltip="Maximum single payment allowed (including the 0.50% fee). Set 0 for uncapped single tx."
                error={errors.maxPerTx}
              >
                <CryptoAmountInput
                  id="cap-tx"
                  compact
                  showTokenSelector={false}
                  showUsdParity={false}
                  value={form.maxPerTx}
                  onChange={(val) => setForm({ ...form, maxPerTx: val })}
                  placeholder="25.00"
                  hasError={Boolean(errors.maxPerTx)}
                />
              </FormField>

              <FormField
                label="Daily Cap"
                htmlFor="cap-daily"
                tooltip="Rolling 24-hour UTC spending limit. Must be greater than or equal to Max / tx."
                error={errors.dailyLimit}
              >
                <CryptoAmountInput
                  id="cap-daily"
                  compact
                  showTokenSelector={false}
                  showUsdParity={false}
                  value={form.dailyLimit}
                  onChange={(val) => setForm({ ...form, dailyLimit: val })}
                  placeholder="100.00"
                  hasError={Boolean(errors.dailyLimit)}
                />
              </FormField>

              <FormField
                label="Lifetime Cap"
                htmlFor="cap-total"
                tooltip="Total cumulative limit over the entire life of this card. Must be >= Daily Cap."
                error={errors.totalLimit}
              >
                <CryptoAmountInput
                  id="cap-total"
                  compact
                  showTokenSelector={false}
                  showUsdParity={false}
                  value={form.totalLimit}
                  onChange={(val) => setForm({ ...form, totalLimit: val })}
                  placeholder="500.00"
                  hasError={Boolean(errors.totalLimit)}
                />
              </FormField>
            </div>

            <FormField
              label="Card Expiry"
              htmlFor="card-expiry"
              tooltip="After expiry, CardVault automatically rejects any new payment attempt with CardExpired."
            >
              <Select
                value={form.expiryDays}
                onValueChange={(val) =>
                  setForm({
                    ...form,
                    expiryDays: val as IssueCardFormInput["expiryDays"],
                  })
                }
              >
                <SelectTrigger id="card-expiry">
                  <SelectValue placeholder="Choose duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 days — short trial or sprint</SelectItem>
                  <SelectItem value="30">30 days — monthly cycle</SelectItem>
                  <SelectItem value="90">90 days — quarterly budget</SelectItem>
                  <SelectItem value="0">No expiry — active until revoked</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        )}

        {/* STEP 3 — MERCHANT ALLOWLIST & LIVE CARD REVIEW */}
        {step === 3 && (
          <div className="space-y-4">
            <FormField
              label="Merchant Allowlist (Confirmation of Payee)"
              htmlFor="card-allowlist"
              tooltip="When enabled, this card can only pay the verified MerchantRegistry @handles listed below."
              error={errors.merchantAllowlistRaw}
            >
              <div className="space-y-2.5">
                <div className="flex h-11 items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5">
                  <div>
                    <p className="text-[13px] font-medium text-[#111318]">
                      Restrict to specific @handles
                    </p>
                    <p className="text-[11.5px] text-[#6B7280]">
                      Recommended for autonomous AI Agent Cards
                    </p>
                  </div>
                  <Switch
                    checked={form.allowlistEnabled}
                    onCheckedChange={(checked) =>
                      setForm({ ...form, allowlistEnabled: checked })
                    }
                    aria-label="Restrict card to verified merchant handles"
                  />
                </div>
                {form.allowlistEnabled && (
                  <Input
                    id="card-allowlist"
                    mono
                    value={form.merchantAllowlistRaw}
                    onChange={(e) =>
                      setForm({ ...form, merchantAllowlistRaw: e.target.value })
                    }
                    placeholder="acmesaas, datafeed"
                    hasError={Boolean(errors.merchantAllowlistRaw)}
                  />
                )}
              </div>
            </FormField>

            {/* Live Card Preview & Summary */}
            <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] p-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <PhysicalVirtualCard
                  card={previewCard}
                  status="ACTIVE"
                  interactive={false}
                />
              </div>
              <dl className="space-y-2 font-mono text-[11.5px] sm:col-span-6">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#878E9E]">Rail</dt>
                  <dd className="font-medium text-[#111318]">
                    {form.cardType === "AGENT" ? "Agent x402" : "Human Checkout"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#878E9E]">Limits</dt>
                  <dd className="tabular-nums text-[#111318]">
                    {form.maxPerTx || "0"} / {form.dailyLimit || "0"} / {form.totalLimit || "0"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#878E9E]">Expiry</dt>
                  <dd className="text-[#111318]">
                    {form.expiryDays === "0" ? "No expiry" : `${form.expiryDays} days`}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#878E9E]">Allowlist</dt>
                  <dd className="truncate text-[#111318]">
                    {form.allowlistEnabled
                      ? form.merchantAllowlistRaw || "Required"
                      : "Any verified"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-t border-[#EAECEE] pt-2">
                  <dt className="text-[#878E9E]">Gas Fee</dt>
                  <dd className="font-medium text-[#15803D]">0 tQDAY (Sponsored)</dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        {/* Stepper Footer Navigation */}
        <div className="flex items-center justify-between gap-3 border-t border-[#EAECEE] pt-4">
          {step === 1 ? (
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setErrors({});
                setStep((s) => (s === 3 ? 2 : 1));
              }}
            >
              <KyrinArrowLeftIcon size={14} />
              <span>Back</span>
            </Button>
          )}

          {step < 3 ? (
            <Button type="button" variant="charcoal" onClick={handleNext}>
              <span>Continue</span>
              <KyrinArrowRightIcon size={14} />
            </Button>
          ) : (
            <Button type="submit" variant="charcoal" disabled={busy}>
              {busy ? "Signing IssueCardMeta..." : "Issue Virtual Card (0 tQDAY)"}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
