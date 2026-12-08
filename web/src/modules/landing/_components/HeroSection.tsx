"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { HeroCardDeck } from "./HeroCardDeck";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-[#EAECEE] bg-white pb-16 pt-28 sm:pb-24 sm:pt-36">
      <div className="mx-auto grid max-w-[1220px] grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Pure Editorial Neo-Grotesk Typography (Zero badges, zero emojis, zero icon noise) */}
        <div className="flex flex-col items-start lg:col-span-6">
          <p
            data-hero-line
            className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]"
          >
            QDay Aevum · Stablecoin Payment Infrastructure
          </p>

          <h1
            data-hero-line
            className="mt-5 font-display text-[44px] font-normal leading-[1.04] tracking-[-0.045em] text-[#111318] sm:text-[58px] lg:text-[66px]"
          >
            Virtual cards for
            <br />
            people and agents.
          </h1>

          <p
            data-hero-line
            className="mt-6 max-w-[490px] text-[17px] leading-[1.6] tracking-[-0.01em] text-[#4F5666]"
          >
            <span className="font-medium text-[#111318]">
              Programmable virtual cards and merchant settlement on QDay.
            </span>{" "}
            Pool tUSD8 in one non-custodial Treasury, enforce spending rules
            on-chain, and settle human checkout or HTTP 402 agent requests with
            zero gas tokens.
          </p>

          <div
            data-hero-line
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <Button asChild variant="charcoal" size="lg">
              <a href="#workflow">Explore how it works</a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/docs">Read Aevum docs</Link>
            </Button>
          </div>

          {/* Understated architectural hairline specification strip */}
          <dl
            data-hero-line
            className="mt-12 grid w-full max-w-[460px] grid-cols-3 border-t border-[#EAECEE] pt-6"
          >
            <div className="pr-2 sm:pr-4">
              <dt className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em] text-[#878E9E] sm:text-[11px] sm:tracking-[0.1em]">
                Gas Required
              </dt>
              <dd className="mt-1 whitespace-nowrap font-mono text-[16px] font-medium tabular-nums tracking-[-0.02em] text-[#111318] sm:text-[18px]">
                0 tQDAY
              </dd>
            </div>
            <div className="border-l border-[#EAECEE] px-2.5 sm:px-4">
              <dt className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em] text-[#878E9E] sm:text-[11px] sm:tracking-[0.1em]">
                Platform Fee
              </dt>
              <dd className="mt-1 whitespace-nowrap font-mono text-[16px] font-medium tabular-nums tracking-[-0.02em] text-[#111318] sm:text-[18px]">
                0.50%
              </dd>
            </div>
            <div className="border-l border-[#EAECEE] pl-2.5 sm:pl-4">
              <dt className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em] text-[#878E9E] sm:text-[11px] sm:tracking-[0.1em]">
                Payer Rails
              </dt>
              <dd className="mt-1 whitespace-nowrap font-mono text-[16px] font-medium tabular-nums tracking-[-0.02em] text-[#111318] sm:text-[18px]">
                1 Charge
              </dd>
            </div>
          </dl>
        </div>

        {/* Right Column: Interactive 3D Stacked Virtual Card Deck */}
        <div className="lg:col-span-6">
          <HeroCardDeck />
        </div>
      </div>
    </section>
  );
}
