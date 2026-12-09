"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Coordinates unmistakable, editorial GSAP + ScrollTrigger choreography across
 * the Kyrin landing page: masked hero typography, scroll-scrubbed kinetic statement,
 * hairline architecture grid choreography, bento reveals, and closing word rotation.
 */
export function useLandingAnimations(rootRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      root
        .querySelectorAll<HTMLElement>("[data-statement-word]")
        .forEach((word) => {
          word.style.color = "#111318";
        });
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Crisp Hero typographic rise + layered mascot entrance & depth parallax
      gsap.from("[data-hero-mascot-wrap]", {
        y: 26,
        scale: 0.96,
        opacity: 0,
        duration: 0.9,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      gsap.from("[data-hero-line]", {
        y: 32,
        opacity: 0,
        duration: 0.85,
        delay: 0.08,
        stagger: 0.09,
        ease: "power4.out",
        clearProps: "transform,opacity",
      });

      gsap.to("[data-hero-mascot]", {
        y: -6,
        duration: 3.2,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
      });

      gsap.to("[data-hero-mascot-wrap]", {
        y: 42,
        ease: "none",
        scrollTrigger: {
          trigger: "[data-hero-section]",
          start: "top top",
          end: "bottom top",
          scrub: 0.7,
        },
      });

      // 2. Scroll-scrubbed kinetic editorial statement
      const statementWords = gsap.utils.toArray<HTMLElement>(
        "[data-statement-word]"
      );
      if (statementWords.length > 0) {
        gsap.fromTo(
          statementWords,
          { color: "#D1D6E0" },
          {
            color: "#111318",
            stagger: 0.07,
            ease: "none",
            scrollTrigger: {
              trigger: "[data-statement-section]",
              start: "top 78%",
              end: "bottom 58%",
              scrub: 0.55,
            },
          }
        );
      }

      // 3. Architectural 2x3 hairline grid choreographed entrance
      gsap.from("[data-pillar-cell]", {
        y: 28,
        opacity: 0,
        duration: 0.65,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "[data-pillar-grid]",
          start: "top 86%",
          once: true,
        },
      });

      // 4. Bento showcase tiles + editorial illustration subtle parallax
      gsap.from("[data-bento-tile]", {
        y: 34,
        opacity: 0,
        duration: 0.72,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "[data-bento-grid]",
          start: "top 85%",
          once: true,
        },
      });

      gsap.utils
        .toArray<HTMLElement>("[data-illustration-drift]")
        .forEach((el) => {
          gsap.fromTo(
            el,
            { y: 18 },
            {
              y: -14,
              ease: "none",
              scrollTrigger: {
                trigger: el.closest("[data-bento-tile]") ?? el,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.9,
              },
            }
          );
        });

      // 5. Guardrails & Developers section crisp reveals
      gsap.from("[data-section-reveal]", {
        y: 28,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "[data-guardrails-section]",
          start: "top 84%",
          once: true,
        },
      });

      gsap.from("[data-dev-reveal]", {
        y: 28,
        opacity: 0,
        duration: 0.7,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "[data-dev-section]",
          start: "top 84%",
          once: true,
        },
      });

      // 6. Fee table rows staggered entry
      gsap.from("[data-fee-row]", {
        x: -14,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "[data-fee-card]",
          start: "top 84%",
          once: true,
        },
      });
    }, root);

    return () => ctx.revert();
  }, [rootRef]);
}
