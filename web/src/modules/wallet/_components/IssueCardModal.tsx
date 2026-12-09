"use client";

import { useEffect, useState } from "react";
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
import type { CardType } from "@/types/kyrin";
import { shortenHex } from "@/utils/currency";
import { extractFieldErrors, issueCardSchema } from "@/utils/validation";
import type { IssueCardFormInput } from "../_hooks/useWalletWorkspace";

interface IssueCardModalProps {
  open: boolean;
  busy: boolean;
  ownerAddress: string;
  defaultCardType?: CardType;
  onClose: () => void;
  onSubmit: (form: IssueCardFormInput) => Promise<void>;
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

export function IssueCardModal({
  open,
  busy,
  ownerAddress,
  defaultCardType = "HUMAN",
  onClose,
  onSubmit,
}: IssueCardModalProps) {
  const [form, setForm] = useState<IssueCardFormInput>(() =>
    createInitialForm(defaultCardType)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setForm(createInitialForm(defaultCardType));
      setErrors({});
    }
  }, [open, defaultCardType]);

  const switchCardType = (nextType: CardType) => {
    setForm(createInitialForm(nextType));
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = issueCardSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    await onSubmit(form);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Issue Virtual Card"
      description="Create a programmable rule set backed by your shared Treasury. Cards hold zero separate balance."
      maxWidthClass="max-w-[580px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Card Type Selector */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5">
            <span className="text-[13px] font-medium text-[#111318]">
              Card Rail
            </span>
            <HelpTooltip
              title="Human vs. Agent Card"
              content="Human Cards approve purchases at Hosted Checkout using your Privy wallet or a teammate address. Agent Cards generate a browser-side x402 signing key for autonomous HTTP 402 API payments."
            />
          </div>
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA] p-1.5">
            {(["HUMAN", "AGENT"] as const).map((type) => {
              const selected = form.cardType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => switchCardType(type)}
                  className={cn(
                    "cursor-pointer rounded-xl px-4 py-2.5 text-left transition-all",
                    selected
                      ? type === "AGENT"
                        ? "border border-[#EAE0B8] bg-[#FFFCEB] text-[#111318] shadow-[0_1px_2px_rgba(17,19,24,0.05)]"
                        : "bg-[#181B22] text-white shadow-[0_1px_2px_rgba(17,19,24,0.12)]"
                      : "border border-transparent text-[#4F5666] hover:text-[#111318]"
                  )}
                >
                  <p className="text-[13px] font-medium">
                    {type === "HUMAN" ? "Human Card" : "Agent Card"}
                  </p>
                  <p
                    className={cn(
                      "font-mono text-[10.5px]",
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
          tooltip="A short name shown on the physical card face and in Money Flow logs so you can tell budgets apart (e.g. Cloud Infra, Research Bot)."
          error={errors.label}
        >
          <Input
            id="issue-label"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            placeholder="e.g. Team SaaS & Ops"
            hasError={Boolean(errors.label)}
          />
        </FormField>

        {/* Signer Configuration */}
        {form.cardType === "AGENT" ? (
          <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/80 px-4 py-3 text-[12.5px] leading-[1.55] text-[#4F5666]">
            <strong className="font-medium text-[#111318]">
              Client-Side Keypair Generation:
            </strong>{" "}
            Issuing an Agent Card creates a fresh ECDSA{" "}
            <code className="font-mono text-[11.5px] text-[#111318]">
              KYRIN_AGENT_KEY
            </code>{" "}
            in your browser. It holds 0 tUSD8 and 0 tQDAY and is shown once.
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5">
              <span className="text-[13px] font-medium text-[#111318]">
                Authorized Signer
              </span>
              <HelpTooltip
                title="Who can spend with this card"
                content="Choose your own Privy wallet or delegate to a teammate's EVM address. They can only spend within this card's caps and can never withdraw your Treasury."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, signerMode: "OWNER" })}
                className={cn(
                  "cursor-pointer rounded-xl border px-3 py-2 text-left font-mono text-[11.5px] transition-colors",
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
                  "cursor-pointer rounded-xl border px-3 py-2 text-left font-mono text-[11.5px] transition-colors",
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
                label="Teammate Signer Address"
                htmlFor="custom-signer"
                tooltip="Paste the teammate's 0x EVM address. CardVault checks their EIP-712 signature on every checkout."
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

        {/* Spending Limits (Strict Numeric CryptoAmountInput) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField
            label="Max / tx"
            htmlFor="cap-tx"
            tooltip="Hard ceiling per single payment (including the 0.50% platform fee). Enter 0 to leave single transactions uncapped."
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
            tooltip="Maximum total spend allowed across a rolling 24-hour UTC window. Must be greater than or equal to Max / tx."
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
            tooltip="Cumulative spending limit across the card's entire lifetime. Once reached, future charges decline until a new card is issued."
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

        {/* Expiry & Merchant Allowlist */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Card Expiry"
            htmlFor="card-expiry"
            tooltip="After this window passes, CardVault automatically declines any new spend intent with CardExpired."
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
                <SelectItem value="7">7 days</SelectItem>
                <SelectItem value="30">30 days</SelectItem>
                <SelectItem value="90">90 days</SelectItem>
                <SelectItem value="0">No expiry</SelectItem>
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Merchant Allowlist"
            htmlFor="card-allowlist"
            tooltip="Confirmation of Payee (CoP) filter. When turned on, this card can only pay the verified merchant @handles you list below."
            error={errors.merchantAllowlistRaw}
          >
            <div className="space-y-2.5">
              <div className="flex h-10 items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3">
                <span className="text-[13px] text-[#111318]">
                  Restrict to @handles
                </span>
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
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#EAECEE] pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="charcoal" disabled={busy}>
            {busy ? "Signing IssueCardMeta..." : "Issue Card (0 tQDAY)"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
