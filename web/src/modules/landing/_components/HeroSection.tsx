"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section className="kyrin-sunlit-hero relative overflow-hidden border-b border-[#EAECEE] bg-white pb-12 pt-24 sm:pb-16 sm:pt-28">
      <div className="mx-auto flex max-w-[920px] flex-col items-center px-5 text-center sm:px-8">
        <p
          data-hero-line
          className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]"
        >
          QDay Aevum · Stablecoin Payment Infrastructure
        </p>

        <h1
          data-hero-line
          className="mt-4 font-display text-[42px] font-normal leading-[1.12] tracking-[-0.045em] text-[#111318] sm:text-[58px] lg:text-[66px]"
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

        {/* Centered Editorial Mascot Anchor sitting cleanly above the desktop fold */}
        <div
          data-hero-line
          className="relative mt-8 flex flex-col items-center sm:mt-9"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFF7D1]/70 blur-3xl sm:h-56 sm:w-56"
          />
          <img
            data-hero-mascot
            src="/brand/illustrations/mascot.png"
            alt="Editorial line-art illustration of Kyrin goose mascot holding a virtual card"
            className="relative z-10 h-[176px] w-auto object-contain sm:h-[204px]"
          />
        </div>

        {/* Centered Hairline Specification Strip */}
        <dl
          data-hero-line
          className="mt-7 grid w-full max-w-[540px] grid-cols-3 border-t border-[#EAECEE] pt-5 text-center"
        >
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
    </section>
  );
}
