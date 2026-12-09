"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KyrinGooseMarkIcon } from "@/components/icons/KyrinIcons";
import { KyrinRefreshIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { cn } from "@/lib/cn";
import { useKyrinStore } from "@/store/useKyrinStore";

const APP_NAV_LINKS = [
  { href: "/wallet", label: "Wallet" },
  { href: "/merchant", label: "Merchant" },
  { href: "/activity", label: "Money Flow" },
  { href: "/pay/chg_demo_pro_api", label: "Demo Checkout" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const session = useKyrinStore((s) => s.session);
  const hydrated = useKyrinStore((s) => s.hydrated);
  const hydrate = useKyrinStore((s) => s.hydrate);
  const signIn = useKyrinStore((s) => s.signIn);
  const signOut = useKyrinStore((s) => s.signOut);
  const resetDemo = useKyrinStore((s) => s.resetDemo);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const isNavActive = (href: string) =>
    href.startsWith("/pay/")
      ? pathname.startsWith("/pay")
      : pathname === href;

  return (
    <div className="min-h-screen bg-white text-[#111318]">
      <header className="sticky top-0 z-40 border-b border-[#EAECEE] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between gap-4 px-5 sm:px-8">
          {/* Left: Brand mark back to Landing */}
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[#111318] transition-opacity hover:opacity-80"
            >
              <KyrinLogoMark size={26} />
              <span className="font-display text-[19px] font-semibold tracking-[-0.035em]">
                kyrin
              </span>
            </Link>
            <span className="hidden items-center gap-1.5 rounded-full border border-[#EAECEE] bg-[#FAFAFA] px-2.5 py-0.5 font-mono text-[10.5px] text-[#4F5666] sm:inline-flex">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#15803D]"
              />
              QDay Aevum · 44005
            </span>
          </div>

          {/* Center: Desktop Primary Navigation */}
          <nav
            aria-label="Application navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {APP_NAV_LINKS.map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-full px-3.5 py-1.5 text-[14px] font-medium tracking-[-0.01em] transition-colors",
                    active
                      ? "bg-[#FFFCEB] text-[#111318]"
                      : "text-[#4F5666] hover:bg-[#FAFAFA] hover:text-[#111318]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Session & Demo State Controls */}
          <div className="relative flex items-center gap-2">
            {hydrated && !session.authenticated ? (
              <Button
                type="button"
                variant="charcoal"
                size="sm"
                onClick={() => void signIn("email")}
              >
                Sign in with Privy
              </Button>
            ) : (
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12.5px] text-[#111318] transition-colors hover:border-[#D5DBE3] hover:bg-[#FFFCEB]/60"
              >
                <KyrinGooseMarkIcon size={17} />
                <span className="hidden max-w-[140px] truncate font-medium sm:inline">
                  {session.identifier}
                </span>
                <span className="font-mono text-[11px] text-[#15803D]">
                  0 tQDAY
                </span>
              </button>
            )}

            {menuOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-40"
                />
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-50 w-64 rounded-[20px] border border-[#E8EBEF] bg-white p-2 shadow-[0_18px_45px_-12px_rgba(17,19,24,0.16)]"
                >
                  <div className="border-b border-[#EAECEE] px-3 py-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#878E9E]">
                      Privy Session (Phase 1 Mock)
                    </p>
                    <p className="mt-1 truncate text-[13px] font-medium text-[#111318]">
                      {session.identifier}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#4F5666]">
                      {session.ownerAddress.slice(0, 6)}...
                      {session.ownerAddress.slice(-4)} · 0 tQDAY
                    </p>
                  </div>

                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void resetDemo("seeded");
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] text-[#111318] transition-colors hover:bg-[#FFFCEB]"
                    >
                      <KyrinRefreshIcon size={15} />
                      <span>Reset seeded demo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void resetDemo("empty");
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] text-[#4F5666] transition-colors hover:bg-[#FAFAFA] hover:text-[#111318]"
                    >
                      <span>Switch to empty state</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOut();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                    >
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Mobile Scrollable Nav Row (< md) */}
        <nav
          aria-label="Mobile application navigation"
          className="flex items-center gap-1 overflow-x-auto border-t border-[#EAECEE] bg-[#FAFAFA] px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
        >
          {APP_NAV_LINKS.map((item) => {
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-[#181B22] text-white"
                    : "text-[#4F5666] hover:text-[#111318]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-[1220px] px-5 py-8 sm:px-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
