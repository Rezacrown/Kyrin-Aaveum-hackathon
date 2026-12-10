"use client";

import { KyrinSearchIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  CardSortKey,
  CardStatusFilter,
  CardTypeFilter,
} from "../_hooks/useVirtualCardsGallery";

interface CardsFilterToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  typeFilter: CardTypeFilter;
  onTypeChange: (t: CardTypeFilter) => void;
  statusFilter: CardStatusFilter;
  onStatusChange: (s: CardStatusFilter) => void;
  sortBy: CardSortKey;
  onSortChange: (k: CardSortKey) => void;
  hasActiveFilters: boolean;
  onReset: () => void;
  showingCount: number;
  filteredCount: number;
}

export function CardsFilterToolbar({
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
  hasActiveFilters,
  onReset,
  showingCount,
  filteredCount,
}: CardsFilterToolbarProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA]/75 p-3.5">
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
        {/* Search Input */}
        <div className="relative md:col-span-5">
          <KyrinSearchIcon
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#878E9E]"
          />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search label, last 4, signer, or @merchant..."
            className="pl-9"
          />
        </div>

        {/* Rail Type Select */}
        <div className="md:col-span-2">
          <Select
            value={typeFilter}
            onValueChange={(v) => onTypeChange(v as CardTypeFilter)}
          >
            <SelectTrigger aria-label="Filter by card rail">
              <SelectValue placeholder="Card Rail" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Rails</SelectItem>
              <SelectItem value="HUMAN">Human Checkout</SelectItem>
              <SelectItem value="AGENT">Agent x402</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Status Select */}
        <div className="md:col-span-2">
          <Select
            value={statusFilter}
            onValueChange={(v) => onStatusChange(v as CardStatusFilter)}
          >
            <SelectTrigger aria-label="Filter by card status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="FROZEN">Frozen</SelectItem>
              <SelectItem value="REVOKED">Revoked</SelectItem>
              <SelectItem value="EXPIRED">Expired</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Sort Select */}
        <div className="md:col-span-3">
          <Select
            value={sortBy}
            onValueChange={(v) => onSortChange(v as CardSortKey)}
          >
            <SelectTrigger aria-label="Sort virtual cards">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NEWEST">Sort: Recently issued</SelectItem>
              <SelectItem value="DAILY_SPEND">Sort: Highest daily spend</SelectItem>
              <SelectItem value="LIFETIME_SPEND">Sort: Lifetime volume</SelectItem>
              <SelectItem value="LABEL_ASC">Sort: Label (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[12px] text-[#6B7280]">
        <p className="font-mono text-[11px]">
          Showing{" "}
          <span className="font-medium text-[#111318]">{showingCount}</span> of{" "}
          <span className="font-medium text-[#111318]">{filteredCount}</span>{" "}
          matching virtual cards
        </p>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-7 px-2.5 text-[12px]"
          >
            Reset filters
          </Button>
        )}
      </div>
    </div>
  );
}
