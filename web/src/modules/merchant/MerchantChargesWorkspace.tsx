"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { KyrinPlusIcon, KyrinSearchIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { ChargeStatus } from "@/types/kyrin";
import { ChargesTable } from "./_components/ChargesTable";
import { CreateChargeModal } from "./_components/CreateChargeModal";
import { useMerchantConsole } from "./_hooks/useMerchantConsole";

export function MerchantChargesWorkspace() {
  const {
    hydrated,
    loading,
    pendingAction,
    session,
    treasury,
    merchant,
    stats,
    activeAgentCard,
    createChargeOpen,
    setCreateChargeOpen,
    banner,
    clearBanner,
    signIn,
    handleCreateCharge,
    handleSettleViaAgentDemo,
  } = useMerchantConsole();

  const [statusFilter, setStatusFilter] = useState<"ALL" | ChargeStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCharges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stats.merchantCharges.filter((ch) => {
      if (statusFilter !== "ALL" && ch.status !== statusFilter) return false;
      if (q) {
        const hay = `${ch.description} ${ch.chargeId} ${ch.cardLabel ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stats.merchantCharges, statusFilter, searchQuery]);

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-80 w-full" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Kyrin merchant checkout"
        title="Sign in to manage Charges & Payment Links"
        description="Issue one unified Charge serving both Hosted Checkout and HTTP 402 agent quotes."
        action={
          <Button type="button" variant="charcoal" onClick={() => void signIn("email")}>
            Sign in with Privy
          </Button>
        }
      />
    );
  }

  if (!merchant) {
    return (
      <EmptyState
        illustration="/brand/illustrations/checkout.png"
        illustrationAlt="Kyrin merchant onboarding"
        title="Claim your merchant @handle first"
        description="Register a verified @handle on Merchant Overview before creating Hosted Checkout links or HTTP 402 charges."
        action={
          <Button asChild variant="charcoal" size="sm">
            <Link href="/merchant">Go to Merchant Overview</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-medium tracking-[-0.03em] text-[#111318]">
            Charges &amp; Payment Links
          </h1>
          <p className="mt-1 text-[14px] text-[#4F5666]">
            Create payment links for{" "}
            <span className="font-mono text-[13px] font-medium text-[#111318]">
              @{merchant.handle}
            </span>{" "}
            or copy x402 quote payloads for AI agents.
          </p>
        </div>

        <Button
          type="button"
          variant="charcoal"
          size="sm"
          onClick={() => setCreateChargeOpen(true)}
        >
          <KyrinPlusIcon size={14} />
          <span>Create Payment Link</span>
        </Button>
      </div>

      {banner && (
        <div
          role="status"
          className={cn(
            "flex items-start justify-between gap-4 rounded-2xl border px-4 py-3 text-[13px]",
            banner.tone === "settled"
              ? "border-[#D5E7DA] bg-[#F7FCF8] text-[#14532D]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
          )}
        >
          <div>
            <p className="font-medium">{banner.title}</p>
            <p className="mt-0.5 opacity-90">{banner.detail}</p>
          </div>
          <button
            type="button"
            onClick={clearBanner}
            className="cursor-pointer font-mono text-[11px] underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA]/75 p-3.5 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <KyrinSearchIcon
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#878E9E]"
          />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search description, charge ID, or payer card..."
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-4">
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as "ALL" | ChargeStatus)}
          >
            <SelectTrigger aria-label="Filter charges by status">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="OPEN">Open</SelectItem>
              <SelectItem value="SETTLED">Settled</SelectItem>
              <SelectItem value="EXPIRED">Expired</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <ChargesTable
        charges={filteredCharges}
        activeAgentCard={activeAgentCard}
        pendingAction={pendingAction}
        onOpenCreate={() => setCreateChargeOpen(true)}
        onRunAgentDemo={(id, maxFee) => void handleSettleViaAgentDemo(id, maxFee)}
      />

      <CreateChargeModal
        open={createChargeOpen}
        feeBps={treasury.feeBps}
        busy={pendingAction === "createCharge"}
        onClose={() => setCreateChargeOpen(false)}
        onSubmit={handleCreateCharge}
      />
    </div>
  );
}
