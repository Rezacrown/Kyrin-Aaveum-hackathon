"use client";

import { useMemo, useState } from "react";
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
import { HelpTooltip } from "@/components/ui/tooltip";
import {
  calculateChargeBreakdown,
  formatTusd8,
  parseTusd8,
} from "@/utils/currency";
import { createChargeSchema, extractFieldErrors } from "@/utils/validation";

interface CreateChargeModalProps {
  open: boolean;
  feeBps: number;
  busy: boolean;
  onClose: () => void;
  onSubmit: (input: {
    amountDisplay: string;
    description: string;
    expiresInMinutes: number;
  }) => Promise<void>;
}

const CHARGE_PRESETS = [
  { label: "$5", value: "5" },
  { label: "$15", value: "15" },
  { label: "$50", value: "50" },
  { label: "$100", value: "100" },
];

export function CreateChargeModal({
  open,
  feeBps,
  busy,
  onClose,
  onSubmit,
}: CreateChargeModalProps) {
  const [amount, setAmount] = useState("15.00");
  const [description, setDescription] = useState("Team Analytics API Plan");
  const [expiresInMinutes, setExpiresInMinutes] = useState("60");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const livePreview = useMemo(() => {
    try {
      const sub = parseTusd8(amount);
      if (sub <= 0n) return null;
      return calculateChargeBreakdown(sub, feeBps);
    } catch {
      return null;
    }
  }, [amount, feeBps]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createChargeSchema.safeParse({
      amount,
      description,
      expiresInMinutes: Number(expiresInMinutes),
    });
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    await onSubmit({
      amountDisplay: parsed.data.amount,
      description: parsed.data.description,
      expiresInMinutes: parsed.data.expiresInMinutes,
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Payment Link & Charge"
      description="Issues one signed ChargeQuote that serves both Hosted Checkout (/pay/:id) and HTTP 402 agent quotes."
      maxWidthClass="max-w-[540px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="Item Description"
          htmlFor="chg-desc"
          tooltip="Shown to the customer on Hosted Checkout and recorded in both your Merchant ledger and the spender's Money Flow."
          error={errors.description}
        >
          <Input
            id="chg-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Pro API Credits (10k calls)"
            hasError={Boolean(errors.description)}
          />
        </FormField>

        <FormField
          label="Merchant Net Subtotal"
          htmlFor="chg-amount"
          hint="You receive 100%"
          tooltip="The exact net amount settled to your payoutAddress. Kyrin adds the 0.50% platform fee on top so your margin is never clipped."
          error={errors.amount}
        >
          <CryptoAmountInput
            id="chg-amount"
            value={amount}
            onChange={setAmount}
            placeholder="15.00"
            presets={CHARGE_PRESETS}
            hasError={Boolean(errors.amount)}
          />
        </FormField>

        <FormField
          label="Quote Expiry Window"
          htmlFor="chg-expiry"
          tooltip="How long the signed ChargeQuote stays valid. Expired links cannot be settled on-chain and return QuoteExpired."
          error={errors.expiresInMinutes}
        >
          <Select value={expiresInMinutes} onValueChange={setExpiresInMinutes}>
            <SelectTrigger id="chg-expiry" hasError={Boolean(errors.expiresInMinutes)}>
              <SelectValue placeholder="Choose expiry" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15 minutes — short API quote</SelectItem>
              <SelectItem value="60">60 minutes — standard checkout</SelectItem>
              <SelectItem value="360">6 hours — async invoice</SelectItem>
              <SelectItem value="1440">24 hours — full-day payment link</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        {/* Live Transparent Additive Fee Breakdown */}
        {livePreview && (
          <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/80 p-4 text-[13px]">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5F5841]">
              Live Payer Checkout Preview
            </p>
            <dl className="mt-2.5 space-y-1.5 font-mono text-[12px]">
              <div className="flex justify-between">
                <dt className="text-[#4F5666]">Merchant receives</dt>
                <dd className="tabular-nums text-[#111318]">
                  {formatTusd8(livePreview.subtotalBaseUnits)} tUSD8
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-1.5 text-[#4F5666]">
                  <span>Platform fee ({(feeBps / 100).toFixed(2)}%)</span>
                  <HelpTooltip
                    title="Additive Platform Fee"
                    content="Paid by the spender on top of your subtotal. Covers sponsored QDay gas relayer costs and is hard-capped at 5% in CardVault."
                  />
                </dt>
                <dd className="tabular-nums text-[#111318]">
                  {formatTusd8(livePreview.platformFeeBaseUnits)} tUSD8
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4F5666]">Network gas</dt>
                <dd className="text-[#15803D]">0 tQDAY</dd>
              </div>
              <div className="flex justify-between border-t border-[#EAE0B8] pt-2 font-medium text-[#111318]">
                <dt>Total paid by spender</dt>
                <dd className="tabular-nums">
                  {formatTusd8(livePreview.totalBaseUnits)} tUSD8
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-[#EAECEE] pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="charcoal" disabled={busy}>
            {busy ? "Signing ChargeQuote..." : "Create Payment Link"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
