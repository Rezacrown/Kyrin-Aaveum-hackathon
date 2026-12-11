"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { cn } from "@/lib/cn";
import { NAV_LINKS } from "../constants";

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-3 transition-all duration-500 sm:px-6">
      <div
        className={cn(
          "mx-auto flex items-center justify-between transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
          scrolled
            ? "h-14 max-w-[920px] rounded-full border border-[#E5E7EB] bg-white/90 px-4 shadow-[0_8px_30px_rgba(17,19,24,0.06)] backdrop-blur-md"
            : "h-16 max-w-[1220px] rounded-full border border-transparent bg-white/80 px-2 backdrop-blur-sm"
        )}
      >
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 pl-1 text-[#111318] transition-opacity hover:opacity-80"
        >
          <KyrinLogoMark size={26} />
          <span className="font-display text-[19px] font-semibold tracking-[-0.035em]">
            kyrin
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-1.5 text-[14px] font-normal text-[#4F5666] transition-colors hover:bg-[#F6F7F9] hover:text-[#111318]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <a
              href="https://github.com/Rezacrown/Kyrin-Aaveum-hackathon#readme"
              target="_blank"
              rel="noreferrer"
            >
              Docs
            </a>
          </Button>
          <Button asChild variant="charcoal" size="sm" className="px-4">
            <Link href="/overview">Open App</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
