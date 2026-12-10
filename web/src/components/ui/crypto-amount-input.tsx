"use client";

import * as React from "react";
import {
  KyrinCheckPlainIcon,
  KyrinChevronDownIcon,
  KyrinTokenMark,
} from "@/components/icons/KyrinUiIcons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { formatTusd8, parseTusd8 } from "@/utils/currency";
import {
  baseUnitsToInputString,
  sanitizeDecimalInput,
  SETTLEMENT_TOKENS,
  type SettlementTokenSymbol,
} from "@/utils/tokens";

export interface CryptoAmountPreset {
  label: string;
  value: string;
}

interface CryptoAmountInputProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  hasError?: boolean;
  disabled?: boolean;
  /** Optional available balance in 6-decimal base units (enables 25%/50%/MAX + exceed warning) */
  availableBaseUnits?: string;
  availableLabel?: string;
  /** Optional quick amount chips (e.g., for caps or charges when not using percentage of balance) */
  presets?: CryptoAmountPreset[];
  /** Compact mode for tighter 3-column cap inputs */
  compact?: boolean;
  /** Allow switching token popover (shows tUSD8 active + Mainnet USD8/USDC/USDT roadmap) */
  showTokenSelector?: boolean;
  /** Show ≈ $X.XX USD parity helper under input */
  showUsdParity?: boolean;
}

const ALLOWED_CONTROL_KEYS = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

export function CryptoAmountInput({
  id,
  value,
  onChange,
  placeholder = "0.00",
  hasError = false,
  disabled = false,
  availableBaseUnits,
  availableLabel = "Available",
  presets,
  compact = false,
  showTokenSelector = true,
  showUsdParity = true,
}: CryptoAmountInputProps) {
  const [tokenOpen, setTokenOpen] = React.useState(false);
  const selectedSymbol: SettlementTokenSymbol = "tUSD8";

  const parsedBaseUnits = React.useMemo(() => {
    if (!value.trim()) return 0n;
    try {
      return parseTusd8(value.endsWith(".") ? `${value}0` : value);
    } catch {
      return 0n;
    }
  }, [value]);

  const availableBig = availableBaseUnits ? BigInt(availableBaseUnits) : null;
  const exceedsAvailable =
    availableBig !== null && parsedBaseUnits > availableBig;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ALLOWED_CONTROL_KEYS.has(e.key)) return;
    if (e.key >= "0" && e.key <= "9") return;
    if (e.key === "." && !value.includes(".")) return;
    // Block all letters, signs, spaces, and extra decimal dots
    e.preventDefault();
  };

  const handlePercentage = (bps: bigint) => {
    if (availableBig === null || availableBig <= 0n) return;
    const next = (availableBig * bps) / 10_000n;
    onChange(baseUnitsToInputString(next));
  };

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "flex items-center rounded-xl border bg-white transition-colors focus-within:ring-2 focus-within:ring-[#181B22]/12",
          hasError || exceedsAvailable
            ? "border-[#FCA5A5] focus-within:border-[#B91C1C]"
            : "border-[#E5E7EB] hover:border-[#CFD5DF] focus-within:border-[#181B22]",
          disabled && "bg-[#FAFAFA] opacity-65"
        )}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onKeyDown={handleKeyDown}
          onChange={(e) => onChange(sanitizeDecimalInput(e.target.value, 6))}
          className={cn(
            "min-w-0 flex-1 bg-transparent font-mono tabular-nums text-[#111318] placeholder:text-[#9CA3B4] focus:outline-none",
            compact ? "h-10 px-3 text-[13.5px]" : "h-12 px-3.5 text-[18px] font-medium"
          )}
        />

        {showTokenSelector ? (
          <Popover open={tokenOpen} onOpenChange={setTokenOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={disabled}
                aria-label="Select settlement token"
                className={cn(
                  "mr-1.5 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#EAECEE] bg-[#FAFAFA] font-mono text-[#111318] transition-colors hover:border-[#E6DBA8] hover:bg-[#FFFCEB]",
                  compact ? "h-7 px-2 text-[11px]" : "h-9 px-2.5 text-[12px]"
                )}
              >
                <KyrinTokenMark symbol={selectedSymbol} size={compact ? 15 : 18} />
                <span className="font-medium">{selectedSymbol}</span>
                <KyrinChevronDownIcon size={13} className="text-[#6B7280]" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-2">
              <div className="border-b border-[#EAECEE] px-2.5 pb-2 pt-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#878E9E]">
                  Live on QDay Aevum
                </p>
              </div>
              <div className="mt-1.5 space-y-1">
                {SETTLEMENT_TOKENS.filter((t) => t.status === "ACTIVE").map((tok) => (
                  <button
                    key={tok.symbol}
                    type="button"
                    onClick={() => setTokenOpen(false)}
                    className="flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-xl bg-[#FFFCEB] px-2.5 py-2 text-left transition-colors hover:bg-[#FFF7D1]"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5">
                        <KyrinTokenMark symbol={tok.symbol} size={20} />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[12.5px] font-medium text-[#111318]">
                            {tok.symbol}
                          </span>
                          <span className="rounded-full bg-[#EAF7EE] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#15803D]">
                            Live
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#4F5666]">
                          {tok.name} · {tok.networkLabel}
                        </p>
                      </div>
                    </div>
                    <KyrinCheckPlainIcon
                      size={14}
                      className="mt-1 shrink-0 text-[#181B22]"
                    />
                  </button>
                ))}
              </div>

              <div className="mt-2 border-t border-[#EAECEE] px-2.5 pb-1 pt-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#878E9E]">
                  Coming soon on Mainnet
                </p>
              </div>
              <div className="mt-1 space-y-1">
                {SETTLEMENT_TOKENS.filter((t) => t.status === "MAINNET_READY").map((tok) => (
                  <button
                    key={tok.symbol}
                    type="button"
                    disabled
                    className="flex w-full cursor-not-allowed items-start justify-between gap-2.5 rounded-xl bg-[#FAFAFA] px-2.5 py-2 text-left opacity-55"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5">
                        <KyrinTokenMark
                          symbol={tok.symbol}
                          size={20}
                          className="grayscale-[55%]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[12.5px] font-medium text-[#6B7280]">
                            {tok.symbol}
                          </span>
                          <span className="rounded-full bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[9.5px] text-[#6B7280]">
                            Coming soon
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#9CA3B4]">
                          {tok.name} · {tok.networkLabel}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          <span className="mr-3 shrink-0 font-mono text-[11px] text-[#878E9E]">
            tUSD8
          </span>
        )}
      </div>

      {/* Balance parity + Quick percentage / preset row */}
      {(showUsdParity || availableBig !== null || (presets && presets.length > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-2 font-mono">
            {showUsdParity && (
              <span className="text-[#878E9E] tabular-nums">
                ≈ ${formatTusd8(parsedBaseUnits, { minFractionDigits: 2, maxFractionDigits: 2 })} USD
              </span>
            )}
            {availableBig !== null && (
              <span
                className={cn(
                  "tabular-nums",
                  exceedsAvailable ? "font-medium text-[#B91C1C]" : "text-[#4F5666]"
                )}
              >
                · {availableLabel}: {formatTusd8(availableBig)} tUSD8
              </span>
            )}
          </div>

          {availableBig !== null && availableBig > 0n && (
            <div className="flex items-center gap-1">
              {[
                { label: "25%", bps: 2500n },
                { label: "50%", bps: 5000n },
                { label: "MAX", bps: 10000n },
              ].map((pct) => (
                <button
                  key={pct.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => handlePercentage(pct.bps)}
                  className="cursor-pointer rounded-md border border-[#EAECEE] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#4F5666] transition-colors hover:border-[#E6DBA8] hover:bg-[#FFFCEB] hover:text-[#111318]"
                >
                  {pct.label}
                </button>
              ))}
            </div>
          )}

          {presets && presets.length > 0 && (
            <div className="flex items-center gap-1">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange(p.value)}
                  className={cn(
                    "cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10.5px] transition-colors",
                    value === p.value
                      ? "border-[#181B22] bg-[#181B22] text-white"
                      : "border-[#EAECEE] bg-[#FAFAFA] text-[#4F5666] hover:border-[#E6DBA8] hover:bg-[#FFFCEB] hover:text-[#111318]"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
