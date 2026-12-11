"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CryptoAmountInput } from "@/components/ui/crypto-amount-input";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import { TxProgressBanner } from "@/components/ui/tx-progress-banner";
import type { TreasurySummary } from "@/types/kyrin";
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

  useEffect(() => {
    if (mode !== null) {
      setAmount("25.00");
      setToAddress(defaultAddress);
      setErrors({});
      setSubmitError(null);
    }
  }, [mode, defaultAddress]);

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
      title={isDeposit ? "Deposit to Shared Treasury" : "Withdraw from Treasury"}
      description={
        isDeposit
          ? "Moves tUSD8 into your non-custodial CardVault balance using EIP-3009 receiveWithAuthorization (0 tQDAY gas)."
          : "Pulls funds out of CardVault directly to any EVM address. No lockup or custody delay."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label={isDeposit ? "Deposit Amount" : "Withdrawal Amount"}
          htmlFor="treasury-amount"
          tooltip={
            isDeposit
              ? "Enter how much tUSD8 to pool into CardVault. All your active Human and Agent cards share this balance according to their own spending caps."
              : "Specify how much tUSD8 to withdraw from CardVault. You can also call withdrawTreasury() directly on-chain without Kyrin's relayer."
          }
          error={errors.amount}
        >
          <CryptoAmountInput
            id="treasury-amount"
            value={amount}
            onChange={setAmount}
            placeholder="25.00"
            hasError={Boolean(errors.amount)}
            availableBaseUnits={
              isDeposit
                ? treasury.externalWalletBalanceBaseUnits
                : treasury.vaultBalanceBaseUnits
            }
            availableLabel={isDeposit ? "Wallet" : "Treasury"}
          />
        </FormField>

        {!isDeposit && (
          <FormField
            label="Recipient Address"
            htmlFor="withdraw-recipient"
            tooltip="Any 0x EVM address on QDay Aevum (defaults to your connected Privy wallet)."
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

        <div className="flex items-center justify-between rounded-xl border border-[#EAECEE] bg-[#FAFAFA] px-3.5 py-2.5 font-mono text-[11.5px]">
          <span className="text-[#4F5666]">Relayer Gas Fee</span>
          <span className="font-medium text-[#15803D]">0 tQDAY (Sponsored)</span>
        </div>

        <TxProgressBanner active={busy} actions={["deposit", "withdraw"]} />

        {submitError && (
          <p
            role="alert"
            className="break-words [overflow-wrap:anywhere] rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] text-[#B91C1C]"
          >
            {submitError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 border-t border-[#EAECEE] pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="charcoal" disabled={busy}>
            {busy
              ? "Signing & Submitting..."
              : isDeposit
                ? "Sign & Deposit (0 tQDAY)"
                : "Sign & Withdraw"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
