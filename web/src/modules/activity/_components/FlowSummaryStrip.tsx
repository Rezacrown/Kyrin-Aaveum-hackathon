import { formatTusd8 } from "@/utils/currency";

interface FlowSummaryStripProps {
  settledVolumeBaseUnits: string;
  declinedCount: number;
  humanCount: number;
  agentCount: number;
}

export function FlowSummaryStrip({
  settledVolumeBaseUnits,
  declinedCount,
  humanCount,
  agentCount,
}: FlowSummaryStripProps) {
  return (
    <dl className="grid grid-cols-2 divide-y divide-[#EAECEE] rounded-[22px] border border-[#EAECEE] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Settled Spend
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          {formatTusd8(settledVolumeBaseUnits)}{" "}
          <span className="text-[12px] text-[#878E9E]">tUSD8</span>
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">Subtotal + 0.50% fee</p>
      </div>

      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Guardrails Blocked
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#B91C1C]">
          {declinedCount}
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">0 tUSD8 moved · 0 gas</p>
      </div>

      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Human vs Agent
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          {humanCount} <span className="text-[#878E9E]">/</span> {agentCount}
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">Settled across rails</p>
      </div>

      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Network Gas Paid
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#15803D]">
          0.00 <span className="text-[12px]">tQDAY</span>
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">Relayed on QDay 44005</p>
      </div>
    </dl>
  );
}
