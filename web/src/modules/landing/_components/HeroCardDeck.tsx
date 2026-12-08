"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { cn } from "@/lib/cn";

gsap.registerPlugin(ScrollTrigger);

export type CardId = "human" | "agent" | "treasury";

const CARD_ORDER: CardId[] = ["human", "agent", "treasury"];

const CARD_LABELS: { id: CardId; num: string; title: string }[] = [
  { id: "human", num: "01", title: "Human Card" },
  { id: "agent", num: "02", title: "Agent Card" },
  { id: "treasury", num: "03", title: "Treasury" },
];

function EmvChip({ tone }: { tone: "cream" | "charcoal" | "silver" }) {
  const fill =
    tone === "cream"
      ? "url(#emv-cream)"
      : tone === "charcoal"
        ? "url(#emv-dark)"
        : "url(#emv-silver)";
  const stroke =
    tone === "charcoal" ? "rgba(255,255,255,0.28)" : "rgba(24,27,34,0.28)";

  return (
    <svg
      width="42"
      height="32"
      viewBox="0 0 42 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="emv-cream" x1="0" y1="0" x2="42" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFCEB" />
          <stop offset="52%" stopColor="#FFF3B7" />
          <stop offset="100%" stopColor="#E6D89A" />
        </linearGradient>
        <linearGradient id="emv-dark" x1="0" y1="0" x2="42" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3D4350" />
          <stop offset="55%" stopColor="#232730" />
          <stop offset="100%" stopColor="#16181F" />
        </linearGradient>
        <linearGradient id="emv-silver" x1="0" y1="0" x2="42" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#ECEEF2" />
          <stop offset="100%" stopColor="#D7DCE4" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="40.5" height="30.5" rx="6" fill={fill} stroke={stroke} strokeWidth="1.2" />
      <path d="M14 1V31M28 1V31M1 11H14M28 11H41M1 21H14M28 21H41" stroke={stroke} strokeWidth="1" />
      <rect x="14" y="10.5" width="14" height="11" rx="2" stroke={stroke} strokeWidth="1" />
    </svg>
  );
}

interface HeroCardDeckProps {
  activeCard?: CardId;
  onSelectCard?: (id: CardId) => void;
}

/**
 * Interactive 3D Stacked Virtual Card Deck:
 * - Supports controlled selection synced with the Card Narrative section
 * - Soft cream/butter metallic finish (#FFFCEB -> #FFF7D1 -> #FFF3B7) paired with matte obsidian & pearl titanium
 * - Cursor specular sheen + GSAP quickTo 3D tilt + ScrollTrigger 3D fan-out
 */
export function HeroCardDeck({
  activeCard: controlledCard,
  onSelectCard,
}: HeroCardDeckProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<CardId, HTMLButtonElement | null>>({
    human: null,
    agent: null,
    treasury: null,
  });

  const [internalCard, setInternalCard] = useState<CardId>("human");
  const activeCard = controlledCard ?? internalCard;
  const selectCard = (id: CardId) => {
    setInternalCard(id);
    onSelectCard?.(id);
  };

  const [isHovered, setIsHovered] = useState(false);
  const [sheen, setSheen] = useState({ x: 30, y: 20 });

  const tiltXTo = useRef<gsap.QuickToFunc | null>(null);
  const tiltYTo = useRef<gsap.QuickToFunc | null>(null);
  const scrollProgressRef = useRef(0);

  const animateStack = (
    active: CardId,
    hovered: boolean,
    scrollProg: number,
    immediate = false
  ) => {
    const activeIdx = CARD_ORDER.indexOf(active);
    const fanBoost = (hovered ? 0.95 : 0) + scrollProg * 1.1;

    CARD_ORDER.forEach((id, idx) => {
      const el = cardRefs.current[id];
      if (!el) return;

      const slot = (idx - activeIdx + CARD_ORDER.length) % CARD_ORDER.length;

      let x = 0;
      let y = 0;
      let z = 0;
      let rotateZ = 0;
      let rotateY = 0;
      let rotateX = 0;
      let scale = 1;
      let opacity = 1;
      let zIndex = 30;

      if (slot === 0) {
        x = -5 * fanBoost;
        y = -8 - 10 * fanBoost;
        z = 70;
        rotateZ = -1.4 - 2 * fanBoost;
        rotateY = -3;
        rotateX = 3;
        scale = hovered ? 1.02 : 1;
        zIndex = 30;
      } else if (slot === 1) {
        x = 20 + 22 * fanBoost;
        y = 34 + 24 * fanBoost;
        z = 12;
        rotateZ = 4.2 + 4 * fanBoost;
        rotateY = -6;
        rotateX = 5;
        scale = 0.96;
        opacity = 0.98;
        zIndex = 20;
      } else {
        x = 38 + 40 * fanBoost;
        y = 72 + 44 * fanBoost;
        z = -46;
        rotateZ = 9.5 + 6.5 * fanBoost;
        rotateY = -9;
        rotateX = 7;
        scale = 0.92;
        opacity = 0.94;
        zIndex = 10;
      }

      gsap.to(el, {
        x,
        y,
        z,
        rotateZ,
        rotateY,
        rotateX,
        scale,
        opacity,
        zIndex,
        duration: immediate ? 0 : 0.72,
        ease: "power3.out",
        overwrite: "auto",
      });
    });
  };

  useEffect(() => {
    const stage = stageRef.current;
    const deck = deckRef.current;
    if (!stage || !deck) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      animateStack(activeCardRef.current, false, 0, true);
      return;
    }

    const ctx = gsap.context(() => {
      tiltXTo.current = gsap.quickTo(deck, "rotateX", {
        duration: 0.45,
        ease: "power3.out",
      });
      tiltYTo.current = gsap.quickTo(deck, "rotateY", {
        duration: 0.45,
        ease: "power3.out",
      });

      animateStack(activeCardRef.current, false, 0, true);

      ScrollTrigger.create({
        trigger: stage,
        start: "top 80%",
        end: "bottom 20%",
        scrub: 0.65,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
          animateStack(
            activeCardRef.current,
            hoveredRef.current,
            self.progress,
            false
          );
        },
      });
    }, stage);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCardRef = useRef(activeCard);
  const hoveredRef = useRef(isHovered);

  useEffect(() => {
    activeCardRef.current = activeCard;
    hoveredRef.current = isHovered;
    animateStack(activeCard, isHovered, scrollProgressRef.current, false);
  }, [activeCard, isHovered]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setSheen({ x: Math.round(nx * 100), y: Math.round(ny * 100) });

    tiltYTo.current?.((nx - 0.5) * 16);
    tiltXTo.current?.((0.5 - ny) * 14);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    tiltXTo.current?.(0);
    tiltYTo.current?.(0);
    setSheen({ x: 30, y: 20 });
  };

  return (
    <div ref={stageRef} className="relative flex flex-col items-center">
      <div
        onPointerEnter={() => setIsHovered(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="kyrin-perspective relative flex h-[370px] w-full max-w-[520px] items-center justify-center sm:h-[420px]"
      >
        {/* Whisper-warm sunlit dot grid behind the deck */}
        <div
          aria-hidden="true"
          className="kyrin-dot-grid pointer-events-none absolute inset-0 rounded-[32px] [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_80%)]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 h-20 w-72 rounded-full bg-[#111318]/[0.07] blur-2xl"
        />

        {/* 3D Card Stack */}
        <div
          ref={deckRef}
          className="kyrin-preserve-3d relative h-[194px] w-[288px] -translate-x-2 -translate-y-4 sm:h-[234px] sm:w-[374px] sm:-translate-x-6"
        >
          {/* 01 — HUMAN CARD (Matte Obsidian Charcoal + Pale Cream Metallic) */}
          <button
            ref={(el) => {
              cardRefs.current.human = el;
            }}
            type="button"
            onClick={() => selectCard("human")}
            aria-label="Inspect Human Card"
            className="kyrin-preserve-3d absolute inset-0 cursor-pointer overflow-hidden rounded-[22px] border border-white/15 bg-[linear-gradient(135deg,#252A35_0%,#151820_58%,#202530_100%)] p-5 text-left text-white shadow-[0_24px_50px_-14px_rgba(17,19,24,0.36),inset_0_1px_0_rgba(255,255,255,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22] sm:p-6"
          >
            <div aria-hidden="true" className="kyrin-card-grain pointer-events-none absolute inset-0" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                background: `radial-gradient(circle at ${sheen.x}% ${sheen.y}%, rgba(255,247,209,0.18), transparent 55%)`,
              }}
            />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/55">
                    Human Card · Active
                  </p>
                  <p className="mt-1 text-[16px] font-medium tracking-[-0.02em] text-white sm:text-[17px]">
                    Team SaaS &amp; Ops
                  </p>
                </div>
                <KyrinLogoMark size={28} inverted />
              </div>

              <div className="flex items-center justify-between gap-2">
                <EmvChip tone="cream" />
                <span className="font-mono text-[12px] tracking-[0.16em] text-white/85 sm:text-[13px]">
                  4092 •••• 8820
                </span>
              </div>

              <div className="flex items-end justify-between border-t border-white/12 pt-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/50">
                    Spend Caps
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium tabular-nums text-white sm:text-[12px]">
                    25 / tx · 100 / day
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/50">
                    Settlement
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-[#FFF3B7] sm:text-[12px]">
                    0 tQDAY gas
                  </p>
                </div>
              </div>
            </div>
          </button>

          {/* 02 — AGENT CARD (Silky Champagne Cream #FFFCEB -> #FFF7D1 -> #FFF3B7) */}
          <button
            ref={(el) => {
              cardRefs.current.agent = el;
            }}
            type="button"
            onClick={() => selectCard("agent")}
            aria-label="Inspect Agent Card"
            className="kyrin-preserve-3d absolute inset-0 cursor-pointer overflow-hidden rounded-[22px] border border-[#EAE0B8] bg-[linear-gradient(135deg,#FFFCEB_0%,#FFF7D1_48%,#FFF3B7_100%)] p-5 text-left text-[#181B22] shadow-[0_24px_48px_-16px_rgba(145,130,78,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22] sm:p-6"
          >
            <div aria-hidden="true" className="kyrin-card-grain pointer-events-none absolute inset-0" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at ${100 - sheen.x}% ${sheen.y}%, rgba(255,255,255,0.65), transparent 58%)`,
              }}
            />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5F5841]">
                    Agent Card · HTTP 402
                  </p>
                  <p className="mt-1 text-[16px] font-medium tracking-[-0.02em] text-[#181B22] sm:text-[17px]">
                    Autonomous x402 Key
                  </p>
                </div>
                <KyrinLogoMark size={28} />
              </div>

              <div className="flex items-center justify-between gap-2">
                <EmvChip tone="charcoal" />
                <span className="font-mono text-[12px] font-medium tracking-[0.12em] text-[#181B22] sm:text-[13px] sm:tracking-[0.14em]">
                  KYRIN_AG_8814
                </span>
              </div>

              <div className="flex items-end justify-between border-t border-[#181B22]/12 pt-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#6B644C]">
                    Rule Scope
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#181B22] sm:text-[12px]">
                    1.00 / call · 5.00 / day
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#6B644C]">
                    Custody
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#181B22] sm:text-[12px]">
                    Zero-custody
                  </p>
                </div>
              </div>
            </div>
          </button>

          {/* 03 — TREASURY CARD (Architectural Pearl White) */}
          <button
            ref={(el) => {
              cardRefs.current.treasury = el;
            }}
            type="button"
            onClick={() => selectCard("treasury")}
            aria-label="Inspect Shared Treasury Card"
            className="kyrin-preserve-3d absolute inset-0 cursor-pointer overflow-hidden rounded-[22px] border border-[#E2E5EC] bg-[linear-gradient(135deg,#FFFFFF_0%,#F8F9FB_54%,#FFFFFF_100%)] p-5 text-left text-[#111318] shadow-[0_22px_45px_-16px_rgba(17,19,24,0.14),inset_0_1px_0_rgba(255,255,255,0.95)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22] sm:p-6"
          >
            <div aria-hidden="true" className="kyrin-card-grain pointer-events-none absolute inset-0" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at ${sheen.x}% ${100 - sheen.y}%, rgba(255,247,209,0.35), transparent 58%)`,
              }}
            />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#878E9E]">
                    Shared Treasury · CardVault
                  </p>
                  <p className="mt-1 text-[16px] font-medium tracking-[-0.02em] text-[#111318] sm:text-[17px]">
                    Non-Custodial Pool
                  </p>
                </div>
                <KyrinLogoMark size={28} />
              </div>

              <div className="flex items-center justify-between gap-2">
                <EmvChip tone="silver" />
                <span className="font-mono text-[12px] font-medium tabular-nums tracking-[0.06em] text-[#111318] sm:text-[13px]">
                  250.00 tUSD8
                </span>
              </div>

              <div className="flex items-end justify-between border-t border-[#E5E7EB] pt-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#878E9E]">
                    Ownership
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-[#111318] sm:text-[12px]">
                    Direct on-chain withdraw
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#878E9E]">
                    Network
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-[#4F5666] sm:text-[12px]">
                    QDay 44005
                  </p>
                </div>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Minimal hairline index selector */}
      <div
        role="tablist"
        aria-label="Inspect virtual card layer"
        className="mt-2 flex items-center gap-6 border-t border-[#EAECEE] pt-4"
      >
        {CARD_LABELS.map((item) => {
          const isSelected = activeCard === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => selectCard(item.id)}
              className={cn(
                "group relative cursor-pointer pb-1.5 text-left transition-colors focus-visible:outline-none",
                isSelected ? "text-[#111318]" : "text-[#878E9E] hover:text-[#4F5666]"
              )}
            >
              <span className="mr-1.5 font-mono text-[11px] tabular-nums">
                {item.num}
              </span>
              <span className="text-[13px] font-medium tracking-[-0.01em]">
                {item.title}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-0 bottom-0 h-[2px] transition-all duration-300",
                  isSelected ? "bg-[#181B22] opacity-100" : "bg-transparent opacity-0"
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
