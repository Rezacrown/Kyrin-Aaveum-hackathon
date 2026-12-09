import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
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

const STATUS_TABS: { id: FlowStatusFilter; label: string }[] = [
  { id: "ALL", label: "All Events" },
  { id: "SETTLED", label: "Settled" },
  { id: "DECLINED", label: "Declined" },
  { id: "TREASURY", label: "Treasury" },
];

const CARD_TYPE_TABS: { id: FlowCardTypeFilter; label: string }[] = [
  { id: "ALL", label: "All Rails" },
  { id: "HUMAN", label: "Human" },
  { id: "AGENT", label: "Agent x402" },
];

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
    <div className="flex flex-col gap-3 rounded-[20px] border border-[#EAECEE] bg-[#FAFAFA] p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {/* Status Filter */}
        <div
          role="tablist"
          aria-label="Filter by status"
          className="inline-flex max-w-full items-center overflow-x-auto rounded-full border border-[#E5E7EB] bg-white p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {STATUS_TABS.map((t) => {
            const active = statusFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusChange(t.id)}
                className={cn(
                  "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11.5px] transition-colors",
                  active
                    ? "bg-[#181B22] text-white"
                    : "text-[#4F5666] hover:text-[#111318]"
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Human vs Agent Filter */}
        <div
          role="tablist"
          aria-label="Filter by payer rail"
          className="inline-flex max-w-full items-center overflow-x-auto rounded-full border border-[#E5E7EB] bg-white p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {CARD_TYPE_TABS.map((t) => {
            const active = cardTypeFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCardTypeChange(t.id)}
                className={cn(
                  "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11.5px] transition-colors",
                  active
                    ? "border border-[#EAE0B8] bg-[#FFFCEB] font-medium text-[#111318]"
                    : "text-[#4F5666] hover:text-[#111318]"
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Card Dropdown & Handle Search */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <select
          aria-label="Filter by specific Virtual Card"
          value={selectedCardId}
          onChange={(e) => onCardIdChange(e.target.value)}
          className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111318] focus:border-[#181B22] focus:outline-none"
        >
          <option value="ALL">All Virtual Cards</option>
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} ({c.cardType})
            </option>
          ))}
        </select>

        <Input
          aria-label="Search merchant handle, chargeId, or error"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter @merchant or error..."
          className="h-10 sm:w-56"
        />
      </div>
    </div>
  );
}
