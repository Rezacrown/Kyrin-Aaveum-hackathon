"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section
      data-hero-section
      className="kyrin-sunlit-hero relative overflow-hidden border-b border-[#EAECEE] bg-white pb-16 pt-28 sm:pb-20 sm:pt-36"
    >
      <div className="mx-auto flex max-w-[920px] flex-col items-center px-5 text-center sm:px-8">
        {/* Back Layer (z-10): Large Editorial Mascot with generous breathing room from navbar */}
        <div
          data-hero-mascot-wrap
          className="relative z-10 flex w-full justify-center"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-[#FFF7D1]/75 blur-3xl sm:h-80 sm:w-80"
          />
          <img
            data-hero-mascot
            src="/brand/illustrations/mascot.png"
            alt="Editorial line-art illustration of Kyrin goose mascot holding a virtual card"
            className="relative z-10 h-[250px] w-auto select-none object-contain [mask-image:linear-gradient(to_bottom,black_0%,black_64%,rgba(0,0,0,0.45)_82%,transparent_98%)] sm:h-[310px] lg:h-[340px]"
          />
        </div>

        {/* Front Layer (z-20): Editorial Headline overlapping neatly across mascot chest */}
        <div className="relative z-20 -mt-[78px] flex flex-col items-center sm:-mt-[100px] lg:-mt-[112px]">
          <h1
            data-hero-line
            className="font-display text-[42px] font-normal leading-[1.12] tracking-[-0.045em] text-[#111318] sm:text-[60px] lg:text-[68px]"
          >
            <span className="inline-block [text-shadow:0_2px_18px_rgba(255,255,255,0.95),0_0_8px_rgba(255,255,255,0.9)]">
              Virtual cards for
            </span>
            <br />
            <span className="kyrin-paper-highlight">people and agents.</span>
          </h1>

          <p
            data-hero-line
            className="mt-5 max-w-[540px] text-[16px] leading-[1.6] tracking-[-0.01em] text-[#4F5666] sm:text-[17px]"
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
            className="mt-7 flex flex-wrap items-center justify-center gap-3"
          >
            <Button asChild variant="charcoal" size="lg">
              <a href="#cards">Explore virtual cards</a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/docs">Read Aevum docs</Link>
            </Button>
          </div>
        </div>

        {/* Integrated Hairline Separator + Protocol Label + 3-Column Spec Strip */}
        <div
          data-hero-line
          className="relative z-20 mt-12 w-full max-w-[580px] sm:mt-14"
        >
          <div className="flex items-center gap-3 sm:gap-4">
            <span aria-hidden="true" className="h-px flex-1 bg-[#EAECEE]" />
            <p className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-[#878E9E] sm:text-[11px]">
              QDay Aevum · Stablecoin Payment Infrastructure
            </p>
            <span aria-hidden="true" className="h-px flex-1 bg-[#EAECEE]" />
          </div>

          <dl className="mt-5 grid w-full grid-cols-3 text-center">
            <div className="px-2 sm:px-4">
              <dt className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em] text-[#878E9E] sm:text-[11px] sm:tracking-[0.1em]">
                Gas Required
              </dt>
              <dd className="mt-1 whitespace-nowrap font-mono text-[16px] font-medium tabular-nums tracking-[-0.02em] text-[#111318] sm:text-[18px]">
                0 tQDAY
              </dd>
            </div>
            <div className="border-l border-[#EAECEE] px-2 sm:px-4">
              <dt className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em] text-[#878E9E] sm:text-[11px] sm:tracking-[0.1em]">
                Platform Fee
              </dt>
              <dd className="mt-1 whitespace-nowrap font-mono text-[16px] font-medium tabular-nums tracking-[-0.02em] text-[#111318] sm:text-[18px]">
                0.50%
              </dd>
            </div>
            <div className="border-l border-[#EAECEE] px-2 sm:px-4">
              <dt className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em] text-[#878E9E] sm:text-[11px] sm:tracking-[0.1em]">
                Payer Rails
              </dt>
              <dd className="mt-1 whitespace-nowrap font-mono text-[16px] font-medium tabular-nums tracking-[-0.02em] text-[#111318] sm:text-[18px]">
                1 Charge
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
