"use client";

import {
  KyrinAgentIcon,
  KyrinGaslessIcon,
  KyrinMerchantIcon,
  KyrinShieldIcon,
  KyrinStackedCardsIcon,
  KyrinTreasuryIcon,
} from "@/components/icons/KyrinIcons";
import {
  ARCHITECTURE_PILLARS,
  STATEMENT_WORDS,
  type ArchitecturePillar,
} from "../constants";

const PILLAR_ICONS: Record<
  ArchitecturePillar["icon"],
  typeof KyrinTreasuryIcon
> = {
  stackedCards: KyrinStackedCardsIcon,
  treasury: KyrinTreasuryIcon,
  agent: KyrinAgentIcon,
  gasless: KyrinGaslessIcon,
  shield: KyrinShieldIcon,
  merchant: KyrinMerchantIcon,
};

export function ArchitectureSection() {
  return (
    <section
      id="architecture"
      className="border-b border-[#EAECEE] bg-white py-24 sm:py-32"
    >
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        {/* Scroll-Scrubbed Kinetic Editorial Statement */}
        <div
          data-statement-section
          className="mx-auto max-w-[920px] pb-20 sm:pb-24"
        >
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
            Protocol Architecture
          </p>
          <h2 className="mt-5 font-display text-[32px] font-normal leading-[1.16] tracking-[-0.035em] text-[#D1D6E0] sm:text-[46px] lg:text-[52px]">
            {STATEMENT_WORDS.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                data-statement-word
                className="inline-block pr-[0.24em]"
              >
                {word}
              </span>
            ))}
          </h2>
        </div>

        {/* Hairline 2x3 Architectural Grid with Custom Kyrin Duotone SVG Icons (Zero shadows, zero pastel pills) */}
        <div
          data-pillar-grid
          className="grid grid-cols-1 border-t border-[#E8EBEF] md:grid-cols-2 lg:grid-cols-3"
        >
          {ARCHITECTURE_PILLARS.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[pillar.icon];
            const borderClass = [
              idx % 2 !== 0 ? "md:border-l" : "md:border-l-0",
              idx % 3 !== 0 ? "lg:border-l" : "lg:border-l-0",
            ].join(" ");

            return (
              <article
                key={pillar.index}
                data-pillar-cell
                className={`flex flex-col justify-between gap-6 border-b border-[#E8EBEF] py-9 sm:px-7 ${borderClass}`}
              >
                <div className="flex items-center justify-between">
                  <Icon size={24} />
                  <span className="font-mono text-[12px] tabular-nums text-[#878E9E]">
                    {pillar.index}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-[20px] font-medium tracking-[-0.025em] text-[#111318]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-[1.6] text-[#4F5666]">
                    {pillar.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
