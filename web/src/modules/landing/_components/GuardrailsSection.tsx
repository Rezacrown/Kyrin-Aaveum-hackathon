"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { cn } from "@/lib/cn";

type TestAmount = "0.50" | "2.50";

export function GuardrailsSection() {
  const [cardFrozen, setCardFrozen] = useState(false);
  const [testAmount, setTestAmount] = useState<TestAmount>("0.50");
  const verdictRef = useRef<HTMLDivElement>(null);

  const isOverCap = testAmount === "2.50";
  const isDeclined = cardFrozen || isOverCap;

  const verdictReason = cardFrozen
    ? "CardFrozen — Card is paused on-chain. Treasury untouched."
    : isOverCap
      ? "MaxPerTxExceeded — 2.50 tUSD8 exceeds 1.00 tUSD8 per-call limit."
      : "Settled — Within per-tx cap (1.00) and daily cap (5.00).";

  useEffect(() => {
    const el = verdictRef.current;
    if (!el) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    gsap.fromTo(
      el,
      { y: 6, opacity: 0.45 },
      { y: 0, opacity: 1, duration: 0.35, ease: "power2.out" }
    );
  }, [cardFrozen, testAmount]);

  return (
    <section
      id="guardrails"
      data-guardrails-section
      className="border-b border-[#EAECEE] bg-white py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div
          data-section-reveal
          className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
              On-Chain Guardrails
            </p>
            <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[44px]">
              Stop unwanted spend before a single token leaves Treasury.
            </h2>
            <p className="mt-4 max-w-[540px] text-[16px] leading-[1.65] text-[#4F5666]">
              Giving a raw wallet key to a teammate or AI agent exposes the
              entire balance. Kyrin replaces all-or-nothing access with
              deterministic Solidity rules.
            </p>
          </div>

          <div className="flex justify-start lg:col-span-5 lg:justify-end">
            <img
              src="/brand/illustrations/guardrails.png"
              alt="Editorial isometric illustration of Kyrin mascot beside a security shield and card lock"
              className="h-44 w-auto object-contain sm:h-48"
            />
          </div>
        </div>

        {/* Side-by-Side Light Editorial Comparison */}
        <div
          data-section-reveal
          className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          {/* Left: Direct EOA Wallet */}
          <div className="rounded-[24px] border border-[#E8EBEF] bg-[#FAFAFA] p-6 sm:p-8 lg:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
              Without Kyrin
            </p>
            <h3 className="mt-2 font-display text-[22px] font-normal tracking-[-0.025em] text-[#111318]">
              Direct EOA Wallet
            </h3>

            <ul className="mt-6 divide-y divide-[#E8EBEF] border-t border-[#E8EBEF] text-[14px]">
              <li className="flex items-start justify-between gap-4 py-3.5">
                <span className="text-[#4F5666]">Blast radius</span>
                <span className="text-right font-mono text-[12px] text-[#B91C1C]">
                  100% wallet balance exposed
                </span>
              </li>
              <li className="flex items-start justify-between gap-4 py-3.5">
                <span className="text-[#4F5666]">Native gas token</span>
                <span className="text-right font-mono text-[12px] text-[#4F5666]">
                  Must pre-fund tQDAY
                </span>
              </li>
              <li className="flex items-start justify-between gap-4 py-3.5">
                <span className="text-[#4F5666]">Retry safety</span>
                <span className="text-right font-mono text-[12px] text-[#4F5666]">
                  Double-spend risk on timeout
                </span>
              </li>
              <li className="flex items-start justify-between gap-4 py-3.5">
                <span className="text-[#4F5666]">Failure audit</span>
                <span className="text-right font-mono text-[12px] text-[#878E9E]">
                  Opaque hex revert 0x82b4...
                </span>
              </li>
            </ul>
          </div>

          {/* Right: Interactive Scoped Virtual Card Rule Inspector */}
          <div className="rounded-[24px] border border-[#EAE0B8]/80 bg-gradient-to-b from-[#FFFCEB]/65 via-white to-white p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="kyrin-paper-highlight-soft font-mono text-[11px] uppercase tracking-[0.1em]">
                  With Kyrin CardVault · Interactive Rule Check
                </p>
                <h3 className="mt-2.5 font-display text-[22px] font-normal tracking-[-0.025em] text-[#111318]">
                  Scoped Agent Card · Max 1.00 tUSD8 / tx
                </h3>
              </div>

              {/* Clean Freeze Toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={cardFrozen}
                onClick={() => setCardFrozen((prev) => !prev)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2 font-mono text-[12px] transition-colors",
                  cardFrozen
                    ? "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]"
                    : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111318] hover:border-[#CFD5E0]"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-2 w-2 rounded-full transition-colors",
                    cardFrozen ? "bg-[#B91C1C]" : "bg-[#15803D]"
                  )}
                />
                <span>{cardFrozen ? "Card Frozen" : "Card Active"}</span>
              </button>
            </div>

            {/* Test Charge Selector */}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#EAECEE] pt-5">
              <span className="font-mono text-[12px] text-[#878E9E]">
                Test agent charge:
              </span>
              {(["0.50", "2.50"] as const).map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTestAmount(amt)}
                  className={cn(
                    "cursor-pointer rounded-full border px-4 py-1.5 font-mono text-[12px] tabular-nums transition-all",
                    testAmount === amt
                      ? "border-[#181B22] bg-[#181B22] text-white"
                      : "border-[#E5E7EB] bg-white text-[#4F5666] hover:border-[#CFD5E0]"
                  )}
                >
                  {amt} tUSD8
                </button>
              ))}
            </div>

            {/* Deterministic On-Chain Check Output */}
            <div
              ref={verdictRef}
              className={cn(
                "mt-5 rounded-[18px] border p-5 transition-colors",
                isDeclined
                  ? "border-[#FECACA] bg-[#FEF2F2]/60"
                  : "border-[#E5E7EB] bg-[#FAFAFA]"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    "font-mono text-[12px] font-semibold uppercase tracking-[0.1em]",
                    isDeclined ? "text-[#B91C1C]" : "text-[#15803D]"
                  )}
                >
                  {isDeclined ? "DECLINED ON-CHAIN" : "SETTLED ON-CHAIN"}
                </span>
                <span className="font-mono text-[12px] tabular-nums text-[#878E9E]">
                  Debited: {isDeclined ? "0.00" : "0.5025"} tUSD8
                </span>
              </div>
              <p className="mt-2 font-mono text-[13px] text-[#111318]">
                {verdictReason}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#EAECEE] pt-4 font-mono text-[12px]">
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
                  Replay Guard
                </p>
                <p className="mt-1 text-[#111318]">settledCharges[id]</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
                  Fee Bound
                </p>
                <p className="mt-1 text-[#111318]">intent.maxFee</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
                  Key Balance
                </p>
                <p className="mt-1 text-[#111318]">0 tUSD8 · 0 tQDAY</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
