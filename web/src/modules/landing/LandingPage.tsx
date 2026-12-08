"use client";

import { useRef } from "react";
import { ArchitectureSection } from "./_components/ArchitectureSection";
import { BentoShowcaseSection } from "./_components/BentoShowcaseSection";
import { CardNarrativeSection } from "./_components/CardNarrativeSection";
import { DevelopersAndFeesSection } from "./_components/DevelopersAndFeesSection";
import { ClosingAndFooter, FaqSection } from "./_components/FaqAndFooter";
import { GuardrailsSection } from "./_components/GuardrailsSection";
import { HeroSection } from "./_components/HeroSection";
import { LandingNavbar } from "./_components/LandingNavbar";
import { WorkflowSection } from "./_components/WorkflowSection";
import { useLandingAnimations } from "./_hooks/useLandingAnimations";

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);

  useLandingAnimations(rootRef);

  return (
    <div ref={rootRef} className="min-h-screen bg-white text-[#111318]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <CardNarrativeSection />
        <WorkflowSection />
        <ArchitectureSection />
        <BentoShowcaseSection />
        <GuardrailsSection />
        <DevelopersAndFeesSection />
        <FaqSection />
      </main>
      <ClosingAndFooter />
    </div>
  );
}
