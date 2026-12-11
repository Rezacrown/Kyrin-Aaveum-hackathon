"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section
      data-hero-section
      className="kyrin-sunlit-hero relative overflow-hidden border-b border-[#EAECEE] bg-white pb-14 pt-28 sm:pb-16 sm:pt-32"
    >
      <div className="mx-auto flex max-w-[920px] flex-col items-center px-5 text-center sm:px-8">
        {/* Back Layer (z-10): Large Editorial Mascot with Progressive Depth-of-Field Blur on Lower Chest */}
        <div
          data-hero-mascot-wrap
          className="relative z-10 flex w-full justify-center"
        >
          {/* Unclipped ambient sunlit halo behind mascot */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-[#FFF7D1]/70 blur-3xl sm:h-80 sm:w-80"
          />

          {/* Pixel-locked dual layer: sharp upper mascot + progressive blurred chest zone */}
          <div
            data-hero-mascot
            className="relative z-10 h-[250px] sm:h-[310px] lg:h-[336px]"
          >
            {/* Layer 1: Razor-sharp head, sunglasses, beak, card hand & upper collar */}
            <img
              src="/brand/illustrations/mascot.png"
              alt="Editorial line-art illustration of Kyrin goose mascot holding a virtual card"
              className="h-full w-auto select-none object-contain [mask-image:linear-gradient(to_bottom,black_0%,black_58%,rgba(0,0,0,0.42)_74%,transparent_88%)]"
            />

            {/* Layer 2: Soft depth-of-field blur strictly over lower chest transition zone */}
            <img
              src="/brand/illustrations/mascot.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-auto select-none object-contain opacity-65 blur-[8px] [mask-image:linear-gradient(to_bottom,transparent_48%,rgba(0,0,0,0.9)_66%,rgba(0,0,0,0.45)_82%,transparent_98%)]"
            />
          </div>
        </div>

        {/* Front Layer (z-20): Headline seamlessly fused via feathered luminous atmospheric veil */}
        <div className="relative z-20 -mt-[70px] flex flex-col items-center sm:-mt-[86px] lg:-mt-[96px]">
          {/* Feathered soft-focus mist cushion strictly behind "Virtual cards for" so ink lines never clash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-5 left-1/2 -z-10 h-28 w-[340px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_68%_60%_at_50%_50%,rgba(255,255,255,0.92)_0%,rgba(255,253,245,0.72)_46%,transparent_84%)] backdrop-blur-[4px] [mask-image:radial-gradient(ellipse_70%_65%_at_50%_50%,black_42%,transparent_100%)] sm:-top-6 sm:h-32 sm:w-[540px]"
          />

          <h1
            data-hero-line
            className="font-display text-[40px] font-normal leading-[1.12] tracking-[-0.045em] text-[#111318] sm:text-[58px] lg:text-[66px]"
          >
            Virtual cards for
            <br />
            <span className="kyrin-paper-highlight">people and agents.</span>
          </h1>

          <p
            data-hero-line
            className="mt-5 max-w-[540px] text-[16px] leading-[1.6] tracking-[-0.01em] text-[#4F5666] sm:text-[17px]"
          >
            <span className="font-medium text-[#111318]">
              Stablecoin virtual cards for teams and AI agents on QDay Aevum.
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
              <Link href="/overview">Open App</Link>
            </Button>
          </div>
        </div>

        {/* Integrated Hairline Separator + Protocol Label + 3-Column Spec Strip */}
        <div
          data-hero-line
          className="relative z-20 mt-10 w-full max-w-[580px] sm:mt-12"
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
