"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { CARD_NARRATIVE_ITEMS } from "../constants";
import { HeroCardDeck, type CardId } from "./HeroCardDeck";

/**
 * Dedicated Section 2 narrative explaining Kyrin's core mental model:
 * money stays pooled in one shared Treasury, while each Virtual Card is an
 * enforceable on-chain rule layer brought to life by the interactive 3D card deck.
 */
export function CardNarrativeSection() {
  const [activeCard, setActiveCard] = useState<CardId>("human");

  return (
    <section
      id="cards"
      data-cards-section
      className="kyrin-sunlit-band border-b border-[#EAECEE] py-20 sm:py-28"
    >
      <div className="mx-auto grid max-w-[1220px] grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12">
        {/* Left: Interactive Architectural Narrative synced with the 3D Card Deck */}
        <div className="lg:col-span-6">
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
            Shared Treasury Model
          </p>
          <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[44px]">
            Cards are{" "}
            <span className="kyrin-paper-highlight">on-chain rules,</span> not
            fragmented balances.
          </h2>
          <p className="mt-4 max-w-[500px] text-[16px] leading-[1.65] text-[#4F5666]">
            Fund one non-custodial Treasury in CardVault once. Every Human Card
            and Agent Card draws from that shared pool only when its spending
            caps, allowlist, and status checks pass.
          </p>

          {/* Interactive 3-layer Narrative Selector synced with 3D Deck */}
          <div className="mt-8 divide-y divide-[#EAECEE] border-y border-[#EAECEE]">
            {CARD_NARRATIVE_ITEMS.map((item) => {
              const isSelected = activeCard === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveCard(item.id)}
                  className={cn(
                    "group flex w-full cursor-pointer flex-col gap-1.5 px-4 py-5 text-left transition-colors focus-visible:outline-none",
                    isSelected
                      ? "bg-[#FFFCEB]"
                      : "bg-transparent hover:bg-[#FFFCEB]/45"
                  )}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[12px] tabular-nums text-[#878E9E]">
                        {item.index}
                      </span>
                      <span className="font-display text-[18px] font-medium tracking-[-0.02em] text-[#111318]">
                        {item.title}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "font-mono text-[11px] transition-colors",
                        isSelected
                          ? "kyrin-paper-highlight-soft"
                          : "text-[#878E9E]"
                      )}
                    >
                      {item.spec}
                    </span>
                  </div>
                  <p className="pl-7 text-[14px] leading-[1.6] text-[#4F5666]">
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Synchronized 3D Stacked Virtual Card Deck */}
        <div className="lg:col-span-6">
          <HeroCardDeck activeCard={activeCard} onSelectCard={setActiveCard} />
        </div>
      </div>
    </section>
  );
}
