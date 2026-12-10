import { formatTusd8 } from "@/utils/currency";

interface FlowSummaryStripProps {
  settledVolumeBaseUnits: string;
  depositedVolumeBaseUnits: string;
  declinedCount: number;
  humanCount: number;
  agentCount: number;
}

export function FlowSummaryStrip({
  settledVolumeBaseUnits,
  depositedVolumeBaseUnits,
  declinedCount,
  humanCount,
  agentCount,
}: FlowSummaryStripProps) {
  return (
    <dl className="grid grid-cols-2 divide-y divide-[#EAECEE] overflow-hidden rounded-2xl border border-[#EAECEE] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
      <div className="p-5">
        <dt className="text-[12px] text-[#6B7280]">Card Spending (Out)</dt>
        <dd className="mt-1.5 font-mono text-[21px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          -{formatTusd8(settledVolumeBaseUnits)}{" "}
          <span className="text-[12px] text-[#878E9E]">tUSD8</span>
        </dd>
        <p className="mt-1 text-[11.5px] text-[#878E9E]">
          {humanCount} Human · {agentCount} AI Agent
        </p>
      </div>

      <div className="p-5">
        <dt className="text-[12px] text-[#6B7280]">Deposits to Balance (In)</dt>
        <dd className="mt-1.5 font-mono text-[21px] font-medium tabular-nums tracking-[-0.02em] text-[#15803D]">
          +{formatTusd8(depositedVolumeBaseUnits)}{" "}
          <span className="text-[12px] text-[#878E9E]">tUSD8</span>
        </dd>
        <p className="mt-1 text-[11.5px] text-[#878E9E]">EIP-3009 gasless top-ups</p>
      </div>

      <div className="p-5">
        <dt className="text-[12px] text-[#6B7280]">Blocked by Rules</dt>
        <dd className="mt-1.5 font-mono text-[21px] font-medium tabular-nums tracking-[-0.02em] text-[#B91C1C]">
          {declinedCount}
        </dd>
        <p className="mt-1 text-[11.5px] text-[#878E9E]">0 tUSD8 moved · 0 gas</p>
      </div>

      <div className="p-5">
        <dt className="text-[12px] text-[#6B7280]">Gas Paid by You</dt>
        <dd className="mt-1.5 font-mono text-[21px] font-medium tabular-nums tracking-[-0.02em] text-[#15803D]">
          0.00 <span className="text-[12px]">tQDAY</span>
        </dd>
        <p className="mt-1 text-[11.5px] text-[#878E9E]">Sponsored on QDay 44005</p>
      </div>
    </dl>
  );
}
