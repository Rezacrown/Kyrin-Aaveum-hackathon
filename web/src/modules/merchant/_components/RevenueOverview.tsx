import { formatTusd8 } from "@/utils/currency";

interface RevenueOverviewProps {
  totalNetBaseUnits: string;
  humanNetBaseUnits: string;
  agentNetBaseUnits: string;
  openCount: number;
}

export function RevenueOverview({
  totalNetBaseUnits,
  humanNetBaseUnits,
  agentNetBaseUnits,
  openCount,
}: RevenueOverviewProps) {
  return (
    <dl className="grid grid-cols-2 divide-y divide-[#EAECEE] rounded-[22px] border border-[#EAECEE] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Net Settled Revenue
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          {formatTusd8(totalNetBaseUnits)}{" "}
          <span className="text-[12px] text-[#878E9E]">tUSD8</span>
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">100% of quote subtotal</p>
      </div>

      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Human Checkout
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          {formatTusd8(humanNetBaseUnits)}{" "}
          <span className="text-[12px] text-[#878E9E]">tUSD8</span>
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">Paid via /pay/:id</p>
      </div>

      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          AI Agent · x402
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          {formatTusd8(agentNetBaseUnits)}{" "}
          <span className="text-[12px] text-[#878E9E]">tUSD8</span>
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">Settled via HTTP 402</p>
      </div>

      <div className="p-5">
        <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#878E9E]">
          Open Charges
        </dt>
        <dd className="mt-1.5 font-mono text-[22px] font-medium tabular-nums tracking-[-0.02em] text-[#111318]">
          {openCount}
        </dd>
        <p className="mt-1 text-[12px] text-[#4F5666]">Awaiting checkout or 402</p>
      </div>
    </dl>
  );
}
