"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import {
  CLOSING_KINETIC_WORDS,
  FAQ_ITEMS,
  FOOTER_COLUMNS,
} from "../constants";

export function FaqSection() {
  return (
    <section
      id="faq"
      className="border-b border-[#EAECEE] bg-white py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Sticky Column with Editorial Monoline Mascot Integrated Organically */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
                FAQ
              </p>
              <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[42px]">
                A few things worth knowing.
              </h2>
              <p className="mt-4 max-w-[380px] text-[15px] leading-[1.65] text-[#4F5666]">
                Direct answers on custody, on-chain limits, agent keys, and
                QDay&apos;s post-quantum upgrade path.
              </p>

              {/* Editorial mascot integrated directly on clean canvas (zero clunky sticker frame) */}
              <div className="mt-10 hidden lg:block">
                <img
                  src="/brand/illustrations/mascot.png"
                  alt="Editorial line-art illustration of Kyrin goose mascot holding a virtual card"
                  className="h-56 w-auto object-contain"
                />
              </div>
            </div>
          </div>

          {/* Right Clean Hairline Accordion */}
          <div className="lg:col-span-7">
            <Accordion
              type="single"
              collapsible
              defaultValue={FAQ_ITEMS[0].id}
            >
              {FAQ_ITEMS.map((item) => (
                <AccordionItem key={item.id} value={item.id}>
                  <AccordionTrigger>{item.question}</AccordionTrigger>
                  <AccordionContent>{item.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ClosingAndFooter() {
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % CLOSING_KINETIC_WORDS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      {/* Editorial Kinetic Closing CTA */}
      <section className="bg-white py-24 text-center sm:py-32">
        <div className="mx-auto max-w-[780px] px-5 sm:px-8">
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
            Built for QDay Aevum · Chain 44005
          </p>
          <h2 className="mt-4 font-display text-[38px] font-normal leading-[1.06] tracking-[-0.04em] text-[#111318] sm:text-[56px]">
            Move stablecoins{" "}
            <span
              key={CLOSING_KINETIC_WORDS[wordIdx]}
              className="inline-block text-[#D9900B] transition-opacity duration-300"
            >
              {CLOSING_KINETIC_WORDS[wordIdx]}
            </span>
          </h2>
          <p className="mx-auto mt-5 max-w-[500px] text-[16px] leading-[1.6] text-[#4F5666]">
            Programmable virtual cards and merchant settlement on QDay. Inspect
            the setup docs or review the open specification on GitHub.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button asChild variant="charcoal" size="lg">
              <Link href="/docs">Read Aevum docs</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a
                href="https://github.com/Rezacrown/Kyrin-Aaveum-hackathon"
                target="_blank"
                rel="noreferrer"
              >
                View repository
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Full-Light Architectural Footer with Oversized Cropped Wordmark */}
      <footer className="relative overflow-hidden border-t border-[#EAECEE] bg-[#FAFAFA]">
        <div className="mx-auto max-w-[1220px] px-5 pb-8 pt-16 sm:px-8 sm:pt-20">
          <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
            <div className="md:col-span-5">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 text-[#111318]"
              >
                <KyrinLogoMark size={26} />
                <span className="font-display text-[20px] font-semibold tracking-[-0.035em]">
                  kyrin
                </span>
              </Link>
              <p className="mt-3.5 max-w-[320px] text-[14px] leading-[1.6] text-[#4F5666]">
                Programmable virtual cards and merchant settlement on QDay.
              </p>
              <p className="mt-5 font-mono text-[12px] text-[#878E9E]">
                Non-custodial CardVault · Shanghai EVM · tUSD8
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.heading}>
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                    {col.heading}
                  </p>
                  <ul className="mt-4 space-y-2.5 text-[14px] text-[#4F5666]">
                    {col.links.map((link) => {
                      const isExternal = "external" in link && link.external;
                      return (
                        <li key={link.label}>
                          {isExternal ? (
                            <a
                              href={link.href}
                              target="_blank"
                              rel="noreferrer"
                              className="transition-colors hover:text-[#111318]"
                            >
                              {link.label}
                            </a>
                          ) : link.href.startsWith("/") ? (
                            <Link
                              href={link.href}
                              className="transition-colors hover:text-[#111318]"
                            >
                              {link.label}
                            </Link>
                          ) : (
                            <a
                              href={link.href}
                              className="transition-colors hover:text-[#111318]"
                            >
                              {link.label}
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-14 flex flex-col items-start justify-between gap-2 border-t border-[#EAECEE] pt-6 font-mono text-[12px] text-[#878E9E] sm:flex-row sm:items-center">
            <p>Kyrin · Aevum Builder Challenge #1 (QDay Testnet 44005)</p>
            <p>0 tQDAY gas · 0.50% additive platform fee</p>
          </div>
        </div>

        {/* Oversized cropped editorial wordmark along bottom edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none overflow-hidden px-4 text-center leading-none"
        >
          <span className="block translate-y-[26%] font-display text-[22vw] font-medium tracking-[-0.06em] text-[#111318]/[0.045] sm:text-[180px] lg:text-[230px]">
            kyrin
          </span>
        </div>
      </footer>
    </>
  );
}
