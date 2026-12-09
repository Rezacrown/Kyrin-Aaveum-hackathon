"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import type { TreasurySummary } from "@/types/kyrin";
import { formatTusd8 } from "@/utils/currency";
import {
  depositSchema,
  extractFieldErrors,
  withdrawSchema,
} from "@/utils/validation";

interface TreasuryTransferModalProps {
  mode: "deposit" | "withdraw" | null;
  treasury: TreasurySummary;
  defaultAddress: string;
  busy: boolean;
  onClose: () => void;
  onDeposit: (amountDisplay: string) => Promise<void>;
  onWithdraw: (amountDisplay: string, toAddress: string) => Promise<void>;
}

export function TreasuryTransferModal({
  mode,
  treasury,
  defaultAddress,
  busy,
  onClose,
  onDeposit,
  onWithdraw,
}: TreasuryTransferModalProps) {
  const [amount, setAmount] = useState("25.00");
  const [toAddress, setToAddress] = useState(defaultAddress);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isDeposit = mode === "deposit";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitError(null);

    if (isDeposit) {
      const parsed = depositSchema.safeParse({ amount });
      if (!parsed.success) {
        setErrors(extractFieldErrors(parsed.error));
        return;
      }
      try {
        await onDeposit(parsed.data.amount);
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Deposit failed.");
      }
      return;
    }

    const parsed = withdrawSchema.safeParse({ amount, toAddress });
    if (!parsed.success) {
      setErrors(extractFieldErrors(parsed.error));
      return;
    }
    try {
      await onWithdraw(parsed.data.amount, parsed.data.toAddress);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Withdrawal failed.");
    }
  };

  return (
    <Dialog
      open={mode !== null}
      onClose={onClose}
      title={isDeposit ? "Gasless Deposit to Treasury" : "Withdraw from Treasury"}
      description={
        isDeposit
          ? "Uses tUSD8 EIP-3009 receiveWithAuthorization. Zero tQDAY gas required."
          : "Withdraw directly from your CardVault pool via EIP-712 meta-tx or direct call."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/75 px-4 py-3 text-[12.5px] text-[#4F5666]">
          {isDeposit ? (
            <>
              Available in connected wallet:{" "}
              <strong className="font-mono font-medium text-[#111318]">
                {formatTusd8(treasury.externalWalletBalanceBaseUnits)} tUSD8
              </strong>
            </>
          ) : (
            <>
              Available in CardVault Treasury:{" "}
              <strong className="font-mono font-medium text-[#111318]">
                {formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8
              </strong>
            </>
          )}
        </div>

        <FormField
          label="Amount (tUSD8)"
          htmlFor="treasury-amount"
          hint="6 decimals · 0 tQDAY gas"
          error={errors.amount}
        >
          <Input
            id="treasury-amount"
            mono
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="25.00"
            hasError={Boolean(errors.amount)}
          />
        </FormField>

        {!isDeposit && (
          <FormField
            label="Recipient Address"
            htmlFor="withdraw-recipient"
            error={errors.toAddress}
          >
            <Input
              id="withdraw-recipient"
              mono
              value={toAddress}
              onChange={(e) => setToAddress(e.target.value)}
              placeholder="0x..."
              hasError={Boolean(errors.toAddress)}
            />
          </FormField>
        )}

        {submitError && (
          <p
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] text-[#B91C1C]"
          >
            {submitError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="charcoal" disabled={busy}>
            {busy
              ? "Simulating EIP-712..."
              : isDeposit
                ? "Sign & Deposit (0 tQDAY)"
                : "Sign & Withdraw"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
