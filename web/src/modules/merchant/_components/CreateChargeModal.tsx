"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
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

export function CreateChargeModal({
  open,
  feeBps,
  busy,
  onClose,
  onSubmit,
}: CreateChargeModalProps) {
  const [amount, setAmount] = useState("15.00");
  const [description, setDescription] = useState("Team Analytics API Plan");
  const [expiresInMinutes, setExpiresInMinutes] = useState(60);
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
      title="Create Charge"
      description="Generates one Charge serving both Hosted Checkout (/pay/:id) and HTTP 402 / x402 quotes (0 gas)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="Item Description"
          htmlFor="chg-desc"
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            label="Subtotal (tUSD8)"
            htmlFor="chg-amount"
            hint="100% net"
            error={errors.amount}
          >
            <Input
              id="chg-amount"
              mono
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="15.00"
              hasError={Boolean(errors.amount)}
            />
          </FormField>

          <FormField
            label="Expiry Window"
            htmlFor="chg-expiry"
            error={errors.expiresInMinutes}
          >
            <select
              id="chg-expiry"
              value={expiresInMinutes}
              onChange={(e) => setExpiresInMinutes(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[13.5px] text-[#111318] focus:border-[#181B22] focus:outline-none"
            >
              <option value={15}>15 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={360}>6 hours</option>
              <option value={1440}>24 hours</option>
            </select>
          </FormField>
        </div>

        {/* Live Transparent Additive Fee Breakdown */}
        {livePreview && (
          <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/75 p-4 text-[13px]">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#5F5841]">
              Live Payer Checkout Preview
            </p>
            <dl className="mt-2.5 space-y-1.5 font-mono text-[12px]">
              <div className="flex justify-between">
                <dt className="text-[#4F5666]">Merchant receives</dt>
                <dd className="tabular-nums text-[#111318]">
                  {formatTusd8(livePreview.subtotalBaseUnits)} tUSD8
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4F5666]">
                  Platform fee ({(feeBps / 100).toFixed(2)}%)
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
            {busy ? "Signing ChargeQuote..." : "Create Charge"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
