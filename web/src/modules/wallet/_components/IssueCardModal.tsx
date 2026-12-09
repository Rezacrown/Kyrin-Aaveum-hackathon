"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import type { CardType } from "@/types/kyrin";
import { extractFieldErrors, issueCardSchema } from "@/utils/validation";
import type { IssueCardFormInput } from "../_hooks/useWalletWorkspace";

interface IssueCardModalProps {
  open: boolean;
  busy: boolean;
  ownerAddress: string;
  onClose: () => void;
  onSubmit: (form: IssueCardFormInput) => Promise<void>;
}

const INITIAL_FORM: IssueCardFormInput = {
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

export function IssueCardModal({
  open,
  busy,
  ownerAddress,
  onClose,
  onSubmit,
}: IssueCardModalProps) {
  const [form, setForm] = useState<IssueCardFormInput>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const switchCardType = (nextType: CardType) => {
    setForm((prev) => ({
      ...prev,
      cardType: nextType,
      label: nextType === "AGENT" ? "API Agent · x402" : "Ops Subscriptions",
      signerMode: nextType === "AGENT" ? "GENERATE_AGENT" : "OWNER",
      maxPerTx: nextType === "AGENT" ? "2.00" : "25.00",
      dailyLimit: nextType === "AGENT" ? "10.00" : "100.00",
      totalLimit: nextType === "AGENT" ? "50.00" : "500.00",
      allowlistEnabled: nextType === "AGENT",
    }));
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
      description="Virtual Cards enforce on-chain spending rules against your shared Treasury. Zero balance fragmentation."
      maxWidthClass="max-w-[560px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Card Type Switch */}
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
                      ? "border border-[#EAE0B8] bg-[#FFFCEB] text-[#111318]"
                      : "bg-[#181B22] text-white"
                    : "text-[#4F5666] hover:text-[#111318]"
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

        <FormField label="Card Label" htmlFor="issue-label" error={errors.label}>
          <Input
            id="issue-label"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            hasError={Boolean(errors.label)}
          />
        </FormField>

        {/* Signer Config */}
        {form.cardType === "AGENT" ? (
          <div className="rounded-xl border border-[#EFE9D2] bg-[#FFFCEB]/75 px-4 py-3 text-[12.5px] leading-[1.55] text-[#4F5666]">
            <strong className="font-medium text-[#111318]">
              Client-Side Keypair Generation:
            </strong>{" "}
            Issuing an Agent Card generates a fresh ECDSA{" "}
            <code className="font-mono text-[11.5px] text-[#111318]">
              KYRIN_AGENT_KEY
            </code>{" "}
            inside your browser. It holds 0 tUSD8 and 0 tQDAY and is shown once.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setForm({ ...form, signerMode: "OWNER" })}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 font-mono",
                  form.signerMode === "OWNER"
                    ? "border-[#181B22] bg-[#181B22] text-white"
                    : "border-[#E5E7EB] text-[#4F5666]"
                )}
              >
                My Privy Wallet ({ownerAddress.slice(0, 6)}...{ownerAddress.slice(-4)})
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, signerMode: "CUSTOM" })}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 font-mono",
                  form.signerMode === "CUSTOM"
                    ? "border-[#181B22] bg-[#181B22] text-white"
                    : "border-[#E5E7EB] text-[#4F5666]"
                )}
              >
                Teammate Address
              </button>
            </div>
            {form.signerMode === "CUSTOM" && (
              <FormField
                label="Teammate Signer Address"
                htmlFor="custom-signer"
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

        {/* Spending Limits */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField
            label="Max / tx"
            htmlFor="cap-tx"
            hint="tUSD8"
            error={errors.maxPerTx}
          >
            <Input
              id="cap-tx"
              mono
              value={form.maxPerTx}
              onChange={(e) => setForm({ ...form, maxPerTx: e.target.value })}
              hasError={Boolean(errors.maxPerTx)}
            />
          </FormField>
          <FormField
            label="Daily Cap"
            htmlFor="cap-daily"
            hint="24h window"
            error={errors.dailyLimit}
          >
            <Input
              id="cap-daily"
              mono
              value={form.dailyLimit}
              onChange={(e) => setForm({ ...form, dailyLimit: e.target.value })}
              hasError={Boolean(errors.dailyLimit)}
            />
          </FormField>
          <FormField
            label="Lifetime Cap"
            htmlFor="cap-total"
            hint="Total"
            error={errors.totalLimit}
          >
            <Input
              id="cap-total"
              mono
              value={form.totalLimit}
              onChange={(e) => setForm({ ...form, totalLimit: e.target.value })}
              hasError={Boolean(errors.totalLimit)}
            />
          </FormField>
        </div>

        {/* Expiry & Allowlist */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Card Expiry" htmlFor="card-expiry">
            <select
              id="card-expiry"
              value={form.expiryDays}
              onChange={(e) =>
                setForm({
                  ...form,
                  expiryDays: e.target.value as IssueCardFormInput["expiryDays"],
                })
              }
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[13.5px] text-[#111318] focus:border-[#181B22] focus:outline-none"
            >
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="0">No expiry</option>
            </select>
          </FormField>

          <FormField
            label="Merchant Allowlist (CoP)"
            htmlFor="card-allowlist"
            error={errors.merchantAllowlistRaw}
          >
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2 pt-2 text-[13px] text-[#111318]">
                <input
                  type="checkbox"
                  checked={form.allowlistEnabled}
                  onChange={(e) =>
                    setForm({ ...form, allowlistEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#181B22]"
                />
                <span>Restrict to verified @handles</span>
              </label>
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
