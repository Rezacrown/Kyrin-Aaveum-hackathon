"use client";

import { KyrinTokenMark } from "@/components/icons/KyrinUiIcons";
import { HelpTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import type { TreasurySummary } from "@/types/kyrin";
import { formatTusd8 } from "@/utils/currency";
import { SETTLEMENT_TOKENS } from "@/utils/tokens";

export function TreasuryAssetsPanel({
  treasury,
}: {
  treasury: TreasurySummary;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#EAECEE] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECEE] px-6 py-4">
        <div className="flex items-center gap-1.5">
          <h2 className="font-display text-[17px] font-medium text-[#111318]">
            Settlement Assets &amp; Mainnet Rails
          </h2>
          <HelpTooltip
            title="Multi-Asset Architecture"
            content="CardVault is built around ERC-20 settlement adapters. QDay Aevum settles natively in tUSD8; QDay Mainnet enables USD8, USDC, and USDT routing without changing your card rules."
          />
        </div>
        <span className="font-mono text-[11px] text-[#6B7280]">
          Chain ID · {treasury.chainId}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-[#F0F2F5] bg-[#FAFAFA] font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#878E9E]">
              <th className="px-6 py-3 font-medium">Asset</th>
              <th className="px-4 py-3 font-medium">Settlement Rail</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-6 py-3 text-right font-medium">Treasury Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F5]">
            {SETTLEMENT_TOKENS.map((tok) => {
              const isActive = tok.status === "ACTIVE";
              return (
                <tr
                  key={tok.symbol}
                  className={cn(
                    "transition-colors",
                    isActive ? "bg-[#FFFCEB]/35" : "hover:bg-[#FAFAFA]"
                  )}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <KyrinTokenMark symbol={tok.symbol} size={26} />
                      <div>
                        <p className="font-mono text-[13px] font-medium text-[#111318]">
                          {tok.symbol}
                        </p>
                        <p className="text-[12px] text-[#6B7280]">{tok.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-[13px] text-[#111318]">{tok.networkLabel}</p>
                    <p className="text-[11.5px] text-[#878E9E]">
                      {tok.description}
                    </p>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]",
                        isActive
                          ? "border-[#D5E7DA] bg-[#F7FCF8] text-[#15803D]"
                          : "border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isActive ? "bg-[#15803D]" : "bg-[#9CA3AF]"
                        )}
                      />
                      {tok.badge}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right font-mono tabular-nums">
                    {isActive ? (
                      <div>
                        <p className="text-[14px] font-medium text-[#111318]">
                          {formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8
                        </p>
                        <p className="text-[11px] text-[#878E9E]">
                          Wallet: {formatTusd8(treasury.externalWalletBalanceBaseUnits)}
                        </p>
                      </div>
                    ) : (
                      <span className="text-[12px] text-[#9CA3B4]">
                        Available on Mainnet
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
