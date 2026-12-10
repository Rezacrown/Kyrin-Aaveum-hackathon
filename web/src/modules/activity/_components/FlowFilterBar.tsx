"use client";

import { KyrinSearchIcon } from "@/components/icons/KyrinUiIcons";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { VirtualCard } from "@/types/kyrin";
import type { FlowCardTypeFilter, FlowStatusFilter } from "../_hooks/useMoneyFlow";

interface FlowFilterBarProps {
  cards: VirtualCard[];
  statusFilter: FlowStatusFilter;
  cardTypeFilter: FlowCardTypeFilter;
  selectedCardId: string;
  searchQuery: string;
  onStatusChange: (status: FlowStatusFilter) => void;
  onCardTypeChange: (type: FlowCardTypeFilter) => void;
  onCardIdChange: (cardId: string) => void;
  onSearchChange: (q: string) => void;
}

export function FlowFilterBar({
  cards,
  statusFilter,
  cardTypeFilter,
  selectedCardId,
  searchQuery,
  onStatusChange,
  onCardTypeChange,
  onCardIdChange,
  onSearchChange,
}: FlowFilterBarProps) {
  return (
    <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#EAECEE] bg-[#FAFAFA]/75 p-3.5 md:grid-cols-12">
      <div className="relative md:col-span-4">
        <KyrinSearchIcon
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#878E9E]"
        />
        <Input
          aria-label="Search merchant handle, card, or error"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search @merchant, card, or reason..."
          className="pl-9"
        />
      </div>

      <div className="md:col-span-3">
        <Select
          value={statusFilter}
          onValueChange={(v) => onStatusChange(v as FlowStatusFilter)}
        >
          <SelectTrigger aria-label="Filter by transaction direction">
            <SelectValue placeholder="All Activity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Personal Activity</SelectItem>
            <SelectItem value="SPENDING">Card Spending (Out)</SelectItem>
            <SelectItem value="DEPOSITS">Deposits to Balance (In)</SelectItem>
            <SelectItem value="WITHDRAWALS">Withdrawals (Out)</SelectItem>
            <SelectItem value="DECLINED">Blocked by Card Rules</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="md:col-span-2">
        <Select
          value={cardTypeFilter}
          onValueChange={(v) => onCardTypeChange(v as FlowCardTypeFilter)}
        >
          <SelectTrigger aria-label="Filter by card rail">
            <SelectValue placeholder="Card Rail" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Card Rails</SelectItem>
            <SelectItem value="HUMAN">Human Cards</SelectItem>
            <SelectItem value="AGENT">AI Agent (x402)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="md:col-span-3">
        <Select value={selectedCardId} onValueChange={onCardIdChange}>
          <SelectTrigger aria-label="Filter by specific Virtual Card">
            <SelectValue placeholder="All Virtual Cards" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Virtual Cards</SelectItem>
            {cards.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label} ({c.cardType})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
