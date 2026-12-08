"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { cn } from "@/lib/cn";
import { WORKFLOW_STEPS } from "../constants";

const AUTO_CYCLE_SECONDS = 5.5;

export function WorkflowSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const progressBarRef = useRef<HTMLSpanElement>(null);
  const stagePanelRef = useRef<HTMLDivElement>(null);
  const activeStep = WORKFLOW_STEPS[activeIndex];

  // Auto-cycle active step with GSAP progress bar animation
  useEffect(() => {
    const bar = progressBarRef.current;
    if (!bar) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (paused || prefersReducedMotion) {
      gsap.killTweensOf(bar);
      gsap.set(bar, { scaleX: paused ? 0.35 : 1 });
      return;
    }

    const tween = gsap.fromTo(
      bar,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: AUTO_CYCLE_SECONDS,
        ease: "none",
        onComplete: () => {
          setActiveIndex((prev) => (prev + 1) % WORKFLOW_STEPS.length);
        },
      }
    );

    return () => {
      tween.kill();
    };
  }, [activeIndex, paused]);

  // Crisp transition whenever active step changes
  useEffect(() => {
    const panel = stagePanelRef.current;
    if (!panel) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    gsap.fromTo(
      panel.children,
      { y: 14, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.45,
        stagger: 0.06,
        ease: "power3.out",
        clearProps: "transform,opacity",
      }
    );
  }, [activeIndex]);

  return (
    <section
      id="workflow"
      className="border-b border-[#EAECEE] bg-[#FAFAFA] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-[600px]">
            <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
              Payment Lifecycle
            </p>
            <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[44px]">
              From Treasury funding to verified settlement in four steps.
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-4 py-2 font-mono text-[12px] text-[#4F5666] transition-colors hover:border-[#CFD5E0] hover:text-[#111318]"
          >
            {paused ? "Resume tour" : "Pause tour"}
          </button>
        </div>

        {/* 4-Column Interactive Tab Bar with GSAP Golden Progress Line */}
        <div
          role="tablist"
          aria-label="Kyrin payment lifecycle steps"
          className="mt-10 grid grid-cols-2 border-t border-[#E5E7EB] lg:grid-cols-4"
        >
          {WORKFLOW_STEPS.map((step, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={step.index}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "relative flex cursor-pointer flex-col items-start gap-1 border-b border-[#E5E7EB] px-4 py-5 text-left transition-colors focus-visible:outline-none sm:px-5",
                  isActive ? "bg-white text-[#111318]" : "text-[#878E9E] hover:text-[#4F5666]"
                )}
              >
                <span className="font-mono text-[11px] tabular-nums">
                  {step.index}
                </span>
                <span className="text-[15px] font-medium tracking-[-0.015em]">
                  {step.label}
                </span>
                {isActive && (
                  <span
                    ref={progressBarRef}
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#FFBA35]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Stage Panel: Bespoke Editorial Kyrin Illustration + Concrete Technical Breakdown */}
        <div
          ref={stagePanelRef}
          className="mt-6 grid grid-cols-1 items-center gap-8 rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-10 lg:grid-cols-12 lg:gap-12"
        >
          {/* Left: Editorial Text & Protocol Trace */}
          <div className="flex flex-col items-start lg:col-span-6">
            <span className="font-mono text-[12px] text-[#878E9E]">
              STEP {activeStep.index} / 04
            </span>
            <h3 className="mt-3 font-display text-[26px] font-normal leading-[1.15] tracking-[-0.03em] text-[#111318] sm:text-[34px]">
              {activeStep.title}
            </h3>
            <p className="mt-4 max-w-[490px] text-[16px] leading-[1.65] text-[#4F5666]">
              {activeStep.description}
            </p>

            {/* Concrete Protocol Spec Box */}
            <div className="mt-8 w-full border-t border-[#EAECEE] pt-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                Contract &amp; API Surface
              </p>
              <p className="mt-1.5 font-mono text-[13px] text-[#111318]">
                {activeStep.meta}
              </p>
            </div>
          </div>

          {/* Right: Crisp Editorial Isometric Kyrin Illustration */}
          <div className="relative flex items-center justify-center rounded-[20px] border border-[#F0F2F5] bg-[#FAFAFA] p-6 sm:p-10 lg:col-span-6">
            <img
              src={activeStep.illustration}
              alt={activeStep.illustrationAlt}
              className="h-[240px] w-full max-w-[360px] object-contain sm:h-[290px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
