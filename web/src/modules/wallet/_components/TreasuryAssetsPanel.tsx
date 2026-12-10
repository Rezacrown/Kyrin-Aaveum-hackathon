"use client";

import { KyrinNetworkMark, KyrinTokenMark } from "@/components/icons/KyrinUiIcons";
import { HelpTooltip } from "@/components/ui/tooltip";
import type { TreasurySummary } from "@/types/kyrin";
import { formatTusd8 } from "@/utils/currency";
import { SETTLEMENT_TOKENS } from "@/utils/tokens";

export function TreasuryAssetsPanel({
  treasury,
}: {
  treasury: TreasurySummary;
}) {
  const activeTokens = SETTLEMENT_TOKENS.filter((t) => t.status === "ACTIVE");
  const upcomingTokens = SETTLEMENT_TOKENS.filter(
    (t) => t.status === "MAINNET_READY"
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-[#EAECEE] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECEE] px-6 py-4">
        <div className="flex items-center gap-1.5">
          <h2 className="font-display text-[17px] font-medium text-[#111318]">
            Settlement Assets
          </h2>
          <HelpTooltip
            title="Testnet Live vs. Mainnet Roadmap"
            content="QDay Aevum Testnet currently settles in tUSD8. Additional stablecoins and cross-chain rails unlock automatically on QDay Mainnet."
          />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAECEE] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[10.5px] text-[#4F5666]">
          <KyrinNetworkMark networkId="qday-aevum" size={14} />
          <span>QDay Aevum · Chain {treasury.chainId}</span>
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-[#F0F2F5] bg-[#FAFAFA] font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#878E9E]">
              <th className="px-6 py-3 font-medium">Asset</th>
              <th className="px-4 py-3 font-medium">Settlement Rail</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-6 py-3 text-right font-medium">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F5]">
            {/* ACTIVE TESTNET ASSETS */}
            {activeTokens.map((tok) => (
              <tr key={tok.symbol} className="bg-[#FFFCEB]/40">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <KyrinTokenMark symbol={tok.symbol} size={28} />
                    <div>
                      <p className="font-mono text-[13.5px] font-semibold text-[#111318]">
                        {tok.symbol}
                      </p>
                      <p className="text-[12px] text-[#6B7280]">{tok.name}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <p className="text-[13px] font-medium text-[#111318]">
                    {tok.networkLabel}
                  </p>
                  <p className="text-[11.5px] text-[#6B7280]">{tok.description}</p>
                </td>
                <td className="px-4 py-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E7DA] bg-[#F7FCF8] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#15803D]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#15803D]"
                    />
                    Live
                  </span>
                </td>
                <td className="px-6 py-4 text-right font-mono tabular-nums">
                  <p className="text-[14.5px] font-semibold text-[#111318]">
                    {formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    Wallet: {formatTusd8(treasury.externalWalletBalanceBaseUnits)}
                  </p>
                </td>
              </tr>
            ))}

            {/* CLEAR SECTION DIVIDER FOR UPCOMING MAINNET ASSETS */}
            <tr className="bg-[#F6F7F9]">
              <td
                colSpan={4}
                className="px-6 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#878E9E]"
              >
                Coming Soon on Mainnet · Multi-Asset &amp; Cross-Chain Settlement
              </td>
            </tr>

            {/* DISABLED UPCOMING MAINNET ROWS */}
            {upcomingTokens.map((tok) => (
              <tr
                key={tok.symbol}
                aria-disabled="true"
                className="select-none bg-[#FAFAFA]/75 opacity-60"
              >
                <td className="px-6 py-3.5">
                  <div className="flex items-center gap-3">
                    <KyrinTokenMark
                      symbol={tok.symbol}
                      size={26}
                      className="grayscale-[55%]"
                    />
                    <div>
                      <p className="font-mono text-[13px] font-medium text-[#6B7280]">
                        {tok.symbol}
                      </p>
                      <p className="text-[11.5px] text-[#9CA3B4]">{tok.name}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-[12.5px] text-[#6B7280]">{tok.networkLabel}</p>
                  <p className="text-[11.5px] text-[#9CA3B4]">{tok.description}</p>
                </td>
                <td className="px-4 py-3.5">
                  <span className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F3F4F6] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B7280]">
                    Coming soon
                  </span>
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-[11.5px] text-[#9CA3B4]">
                  Coming soon on Mainnet
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
