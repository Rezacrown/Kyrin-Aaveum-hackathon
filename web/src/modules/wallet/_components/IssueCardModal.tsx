"use client";

import { useEffect, useMemo, useState } from "react";
import { PhysicalVirtualCard } from "@/components/cards/PhysicalVirtualCard";
import {
  KyrinArrowLeftIcon,
  KyrinArrowRightIcon,
  KyrinTokenMark,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { HandleTagInput } from "@/components/ui/handle-tag-input";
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
import { TxProgressBanner } from "@/components/ui/tx-progress-banner";
import { cn } from "@/lib/cn";
import type { CardType, VirtualCard } from "@/types/kyrin";
import { normalizeHandle, parseTusd8, shortenHex } from "@/utils/currency";
import { sanitizeDecimalInput } from "@/utils/tokens";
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
  {
    id: string;
    title: string;
    detail: string;
    maxPerTx: string;
    dailyLimit: string;
    totalLimit: string;
  }[]
> = {
  HUMAN: [
    {
      id: "strict",
      title: "Strict",
      detail: "$10/tx · $30/day",
      maxPerTx: "10.00",
      dailyLimit: "30.00",
      totalLimit: "150.00",
    },
    {
      id: "saas",
      title: "Starter SaaS",
      detail: "$25/tx · $100/day",
      maxPerTx: "25.00",
      dailyLimit: "100.00",
      totalLimit: "500.00",
    },
    {
      id: "team",
      title: "Team Ops",
      detail: "$100/tx · $500/day",
      maxPerTx: "100.00",
      dailyLimit: "500.00",
      totalLimit: "2500.00",
    },
  ],
  AGENT: [
    {
      id: "micro",
      title: "Micro x402",
      detail: "$1/call · $5/day",
      maxPerTx: "1.00",
      dailyLimit: "5.00",
      totalLimit: "25.00",
    },
    {
      id: "std",
      title: "Standard Bot",
      detail: "$2/call · $10/day",
      maxPerTx: "2.00",
      dailyLimit: "10.00",
      totalLimit: "50.00",
    },
    {
      id: "scale",
      title: "High Volume",
      detail: "$5/call · $25/day",
      maxPerTx: "5.00",
      dailyLimit: "25.00",
      totalLimit: "200.00",
    },
  ],
};

const ALLOWED_NUM_KEYS = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

function CapNumericInput({
  id,
  value,
  onChange,
  placeholder,
  hasError,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  hasError?: boolean;
}) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ALLOWED_NUM_KEYS.has(e.key)) return;
    if (e.key >= "0" && e.key <= "9") return;
    if (e.key === "." && !value.includes(".")) return;
    e.preventDefault();
  };

  return (
    <div
      className={cn(
        "flex h-11 items-center rounded-xl border bg-white transition-colors focus-within:ring-2 focus-within:ring-[#181B22]/12",
        hasError
          ? "border-[#FCA5A5] focus-within:border-[#B91C1C]"
          : "border-[#E5E7EB] hover:border-[#CFD5DF] focus-within:border-[#181B22]"
      )}
    >
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={value}
        placeholder={placeholder}
        onKeyDown={handleKeyDown}
        onChange={(e) => onChange(sanitizeDecimalInput(e.target.value, 6))}
        className="h-full min-w-0 flex-1 bg-transparent px-3.5 font-mono text-[14.5px] font-medium tabular-nums text-[#111318] placeholder:text-[#9CA3B4] focus:outline-none"
      />
      <span className="mr-2.5 inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#F0F2F5] bg-[#FAFAFA] px-2 py-1 font-mono text-[11px] font-medium text-[#4F5666]">
        <KyrinTokenMark symbol="tUSD8" size={14} />
        <span>tUSD8</span>
      </span>
    </div>
  );
}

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
      allowlistEnabled: false,
      merchantAllowlistRaw: "",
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
    merchantAllowlistRaw: "",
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
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep(1);
      setForm(createInitialForm(defaultCardType));
      setErrors({});
      setSubmitError(null);
    }
  }, [open, defaultCardType]);

  const switchCardType = (nextType: CardType) => {
    setForm(createInitialForm(nextType));
    setErrors({});
    setSubmitError(null);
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
    setSubmitError(null);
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
    setSubmitError(null);
    try {
      await onSubmit(form);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to issue virtual card."
      );
    }
  };

  const previewCard: VirtualCard = useMemo(() => {
    const signer =
      form.signerMode === "GENERATE_AGENT"
        ? "0x881400000000000000000000000000000000NEW1"
        : form.signerMode === "CUSTOM" && form.customSignerAddress.length >= 4
          ? form.customSignerAddress
          : ownerAddress;
    return {
      id: "preview_card",
      label: form.label.trim() || "Untitled Card",
      cardType: form.cardType,
      signerAddress: signer,
      last4:
        form.signerMode === "GENERATE_AGENT"
          ? "NEW1"
          : signer.slice(-4).toUpperCase(),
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
      description="Create a programmable virtual card drawing from your shared Balance."
      maxWidthClass="max-w-[600px]"
    >
      <IssueCardStepperHeader currentStep={step} onSelectStep={setStep} />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* STEP 1 — CARD TYPE, LABEL & SIGNER */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[13px] font-medium text-[#111318]">
                  Card Type
                </span>
                <HelpTooltip
                  title="Human vs. AI Agent Card"
                  content="Human Cards approve purchases at Hosted Checkout using your wallet or a teammate address. Agent Cards generate a browser-side x402 signing key for automated HTTP 402 API payments."
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(["HUMAN", "AGENT"] as const).map((type) => {
                  const selected = form.cardType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => switchCardType(type)}
                      className={cn(
                        "cursor-pointer rounded-2xl border p-4 text-left transition-all",
                        selected
                          ? type === "AGENT"
                            ? "border-[#D8C784] bg-[#FFFCEB] text-[#111318] shadow-[0_1px_3px_rgba(17,19,24,0.06)]"
                            : "border-[#181B22] bg-[#181B22] text-white shadow-[0_4px_14px_-4px_rgba(17,19,24,0.28)]"
                          : "border-[#E5E7EB] bg-white text-[#4F5666] hover:border-[#CFD5DF] hover:bg-[#FAFAFA]"
                      )}
                    >
                      <p className="text-[14px] font-medium">
                        {type === "HUMAN" ? "Human Card" : "AI Agent Card"}
                      </p>
                      <p
                        className={cn(
                          "mt-1 text-[12px]",
                          selected && type === "HUMAN"
                            ? "text-white/75"
                            : "text-[#6B7280]"
                        )}
                      >
                        {type === "HUMAN"
                          ? "Checkout links & team spending"
                          : "Autonomous HTTP 402 / x402 APIs"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField
              label="Card Label"
              htmlFor="issue-label"
              tooltip="Displayed on the virtual card face and in your Transactions history."
              error={errors.label}
            >
              <Input
                id="issue-label"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="e.g. Cloud & SaaS Ops"
                className="h-11"
                hasError={Boolean(errors.label)}
              />
            </FormField>

            {form.cardType === "AGENT" ? (
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-[#111318]">
                    Agent Authorized Signer
                  </span>
                  <HelpTooltip
                    title="Who signs HTTP 402 intents for this card"
                    content="Generate a dedicated KYRIN_AGENT_KEY for headless scripts, or bind this Agent Card directly to your Privy wallet to sign in any browser session without pasting a key."
                  />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "GENERATE_AGENT" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors",
                      form.signerMode === "GENERATE_AGENT"
                        ? "border-[#181B22] bg-[#FFFCEB] text-[#111318] ring-1 ring-[#181B22]"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    <span className="block text-[12.5px] font-medium text-[#111318]">
                      Generate Agent Key
                    </span>
                    <span className="mt-0.5 block font-mono text-[10.5px] text-[#6B7280]">
                      KYRIN_AGENT_KEY
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "OWNER" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors",
                      form.signerMode === "OWNER"
                        ? "border-[#181B22] bg-[#FAFAFA] text-[#111318] ring-1 ring-[#181B22]"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    <span className="block text-[12.5px] font-medium text-[#111318]">
                      My Privy Wallet
                    </span>
                    <span className="mt-0.5 block font-mono text-[10.5px] text-[#6B7280]">
                      {shortenHex(ownerAddress, 6, 4)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "CUSTOM" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors",
                      form.signerMode === "CUSTOM"
                        ? "border-[#181B22] bg-[#FAFAFA] text-[#111318] ring-1 ring-[#181B22]"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    <span className="block text-[12.5px] font-medium text-[#111318]">
                      Custom Bot 0x
                    </span>
                    <span className="mt-0.5 block font-mono text-[10.5px] text-[#6B7280]">
                      Existing signer key
                    </span>
                  </button>
                </div>
                {form.signerMode === "GENERATE_AGENT" && (
                  <p className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/80 px-3.5 py-2.5 text-[12px] leading-[1.5] text-[#4F5666]">
                    Generates a dedicated <code className="font-mono text-[#111318]">KYRIN_AGENT_KEY</code> locally on issuance. It holds 0 tUSD8 and 0 tQDAY; save the key if you reload the browser or run CLI scripts.
                  </p>
                )}
                {form.signerMode === "CUSTOM" && (
                  <FormField
                    label="Agent / Bot 0x Signer Address"
                    htmlFor="custom-signer"
                    tooltip="CardVault verifies EIP-712 CardSpendIntent signatures from this address."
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
                      className="h-11"
                      hasError={Boolean(errors.customSignerAddress)}
                    />
                  </FormField>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-[#111318]">
                    Authorized Signer
                  </span>
                  <HelpTooltip
                    title="Who can spend with this card"
                    content="Use your own Privy wallet or delegate to a teammate's 0x address. Delegated signers can only spend within card caps and cannot withdraw your Balance."
                  />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "OWNER" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                      form.signerMode === "OWNER"
                        ? "border-[#181B22] bg-[#FAFAFA] text-[#111318] ring-1 ring-[#181B22]"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    <span className="block text-[13px] font-medium text-[#111318]">
                      My Privy Wallet
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] text-[#6B7280]">
                      {shortenHex(ownerAddress, 8, 6)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, signerMode: "CUSTOM" })}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                      form.signerMode === "CUSTOM"
                        ? "border-[#181B22] bg-[#FAFAFA] text-[#111318] ring-1 ring-[#181B22]"
                        : "border-[#E5E7EB] bg-white text-[#4F5666] hover:bg-[#FAFAFA]"
                    )}
                  >
                    <span className="block text-[13px] font-medium text-[#111318]">
                      Teammate Address
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] text-[#6B7280]">
                      Delegate to another 0x wallet
                    </span>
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
                      className="h-11"
                      hasError={Boolean(errors.customSignerAddress)}
                    />
                  </FormField>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 2 — SPACIOUS 2x2 DESKTOP SPENDING LIMITS & EXPIRY */}
        {step === 2 && (
          <div className="space-y-5">
            {/* Clean 3-Card Quick Limit Presets */}
            <div className="space-y-2">
              <span className="text-[12.5px] font-medium text-[#4F5666]">
                Recommended Presets
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                        "cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-all",
                        active
                          ? "border-[#181B22] bg-[#FFFCEB]/80 ring-1 ring-[#181B22]"
                          : "border-[#E5E7EB] bg-white hover:border-[#CFD5DF] hover:bg-[#FAFAFA]"
                      )}
                    >
                      <span className="block text-[13px] font-medium text-[#111318]">
                        {p.title}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] text-[#6B7280]">
                        {p.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spacious 2-Column Desktop Grid (never squished!) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Max per Transaction"
                htmlFor="cap-tx"
                hint="0 = uncapped"
                tooltip="Hard ceiling per single payment including the 0.50% fee."
                error={errors.maxPerTx}
              >
                <CapNumericInput
                  id="cap-tx"
                  value={form.maxPerTx}
                  onChange={(val) => setForm({ ...form, maxPerTx: val })}
                  placeholder="25.00"
                  hasError={Boolean(errors.maxPerTx)}
                />
              </FormField>

              <FormField
                label="Daily Spending Limit"
                htmlFor="cap-daily"
                hint="24h UTC"
                tooltip="Maximum total spend allowed per UTC day. Must be >= Max per Transaction."
                error={errors.dailyLimit}
              >
                <CapNumericInput
                  id="cap-daily"
                  value={form.dailyLimit}
                  onChange={(val) => setForm({ ...form, dailyLimit: val })}
                  placeholder="100.00"
                  hasError={Boolean(errors.dailyLimit)}
                />
              </FormField>

              <FormField
                label="Lifetime Cap"
                htmlFor="cap-total"
                hint="Total budget"
                tooltip="Cumulative spending limit across the card's entire lifetime. Must be >= Daily Limit."
                error={errors.totalLimit}
              >
                <CapNumericInput
                  id="cap-total"
                  value={form.totalLimit}
                  onChange={(val) => setForm({ ...form, totalLimit: val })}
                  placeholder="500.00"
                  hasError={Boolean(errors.totalLimit)}
                />
              </FormField>

              <FormField
                label="Card Expiry"
                htmlFor="card-expiry"
                tooltip="After expiry, CardVault automatically declines new spend intents with CardExpired."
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
                  <SelectTrigger id="card-expiry" className="h-11">
                    <SelectValue placeholder="Choose duration" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 days — short trial</SelectItem>
                    <SelectItem value="30">30 days — monthly cycle</SelectItem>
                    <SelectItem value="90">90 days — quarterly budget</SelectItem>
                    <SelectItem value="0">No expiry — until revoked</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>
          </div>
        )}

        {/* STEP 3 — MERCHANT ALLOWLIST & LIVE CARD REVIEW */}
        {step === 3 && (
          <div className="space-y-5">
            <FormField
              label="Merchant Allowlist (Confirmation of Payee)"
              htmlFor="card-allowlist"
              tooltip="When enabled, this card can only pay the verified MerchantRegistry @handles listed below. Prefix each handle with @ and press Enter."
              error={errors.merchantAllowlistRaw}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
                  <div>
                    <p className="text-[13.5px] font-medium text-[#111318]">
                      Restrict to specific @handles
                    </p>
                    <p className="text-[12px] text-[#6B7280]">
                      Recommended for autonomous AI Agent cards
                    </p>
                  </div>
                  <Switch
                    checked={form.allowlistEnabled}
                    onCheckedChange={(checked) => {
                      setForm({ ...form, allowlistEnabled: checked });
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.merchantAllowlistRaw;
                        return next;
                      });
                    }}
                    aria-label="Restrict card to verified merchant handles"
                  />
                </div>
                {form.allowlistEnabled && (
                  <HandleTagInput
                    id="card-allowlist"
                    handles={(form.merchantAllowlistRaw || "")
                      .split(",")
                      .map((h) => normalizeHandle(h))
                      .filter(Boolean)}
                    onChange={(nextHandles) => {
                      setForm({
                        ...form,
                        merchantAllowlistRaw: nextHandles.join(", "),
                      });
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.merchantAllowlistRaw;
                        return next;
                      });
                    }}
                    placeholder="@rezacrown"
                    hasError={Boolean(errors.merchantAllowlistRaw)}
                  />
                )}
              </div>
            </FormField>

            {/* Full-Size Live Card Preview & Clean Summary Strip */}
            <div className="space-y-4 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] p-5">
              <div className="mx-auto w-full max-w-[360px]">
                <PhysicalVirtualCard
                  card={previewCard}
                  status="ACTIVE"
                  size="lg"
                  interactive={false}
                />
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 border-t border-[#EAECEE] pt-4 font-mono text-[11.5px] sm:grid-cols-3">
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Card Rail
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#111318]">
                    {form.cardType === "AGENT" ? "AI Agent (x402)" : "Human Checkout"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Max / Daily
                  </dt>
                  <dd className="mt-0.5 tabular-nums text-[#111318]">
                    {form.maxPerTx || "0"} / {form.dailyLimit || "0"} tUSD8
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Lifetime Cap
                  </dt>
                  <dd className="mt-0.5 tabular-nums text-[#111318]">
                    {form.totalLimit || "0"} tUSD8
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Expiry
                  </dt>
                  <dd className="mt-0.5 text-[#111318]">
                    {form.expiryDays === "0" ? "No expiry" : `${form.expiryDays} days`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Allowlist
                  </dt>
                  <dd className="mt-0.5 truncate text-[#111318]">
                    {form.allowlistEnabled
                      ? `${
                          (form.merchantAllowlistRaw || "")
                            .split(",")
                            .map((h) => normalizeHandle(h))
                            .filter(Boolean).length
                        } verified`
                      : "Any verified"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.08em] text-[#878E9E]">
                    Gas Fee
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#15803D]">
                    0 tQDAY (Sponsored)
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        <TxProgressBanner active={busy} actions={["issueCard"]} />

        {submitError && (
          <p
            role="alert"
            className="break-words [overflow-wrap:anywhere] rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] text-[#B91C1C]"
          >
            {submitError}
          </p>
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
            <Button
              key="step-continue-btn"
              type="button"
              variant="charcoal"
              onClick={(e) => {
                e.preventDefault();
                handleNext();
              }}
            >
              <span>Continue</span>
              <KyrinArrowRightIcon size={14} />
            </Button>
          ) : (
            <Button
              key="step-submit-btn"
              type="submit"
              variant="charcoal"
              disabled={busy}
            >
              {busy ? "Confirming..." : "Confirm Add Virtual Card"}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
