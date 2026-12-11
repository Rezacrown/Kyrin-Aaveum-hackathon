"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  KyrinCloseIcon,
  KyrinMenuIcon,
  KyrinNetworkMark,
  KyrinTokenMark,
} from "@/components/icons/KyrinUiIcons";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useKyrinStore } from "@/store/useKyrinStore";
import { formatTusd8 } from "@/utils/currency";
import { getRouteBreadcrumb } from "./sidebarConfig";
import { SidebarNav } from "./SidebarNav";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const session = useKyrinStore((s) => s.session);
  const treasury = useKyrinStore((s) => s.treasury);
  const hydrated = useKyrinStore((s) => s.hydrated);
  const hydrate = useKyrinStore((s) => s.hydrate);
  const signIn = useKyrinStore((s) => s.signIn);
  const signOut = useKyrinStore((s) => s.signOut);
  const resetDemo = useKyrinStore((s) => s.resetDemo);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const crumb = getRouteBreadcrumb(pathname);

  return (
    <TooltipProvider delayDuration={180}>
      <div className="min-h-screen bg-[#F7F8FA] text-[#111318]">
        {/* Mobile Top Bar (< lg) */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[#E6E9EE] bg-white/95 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation sidebar"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#111318]"
            >
              <KyrinMenuIcon size={18} />
            </button>
            <Link href="/overview" className="inline-flex items-center gap-2">
              <KyrinLogoMark size={22} />
              <span className="font-display text-[17px] font-semibold tracking-[-0.035em]">
                kyrin
              </span>
            </Link>
          </div>
          <Link
            href="/balance"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE7C8] bg-[#FFFCEB] px-3 py-1 font-mono text-[11.5px] font-medium tabular-nums text-[#111318]"
          >
            <KyrinTokenMark symbol="tUSD8" size={16} />
            <span>{formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8</span>
          </Link>
        </header>

        {/* Mobile Drawer Overlay */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#111318]/30 backdrop-blur-[2px]"
            />
            <aside className="relative z-10 flex h-full w-[276px] max-w-[85vw] flex-col border-r border-[#E6E9EE] bg-[#F7F8FA] shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="absolute right-3 top-3.5 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4F5666]"
              >
                <KyrinCloseIcon size={15} />
              </button>
              <SidebarNav
                pathname={pathname}
                collapsed={false}
                onNavigate={() => setMobileOpen(false)}
                session={session}
                chainId={treasury.chainId}
                hydrated={hydrated}
                onSignIn={() => void signIn("email")}
                onSignOut={() => void signOut()}
                onResetDemo={(mode) => void resetDemo(mode)}
              />
            </aside>
          </div>
        )}

        <div className="flex min-h-screen">
          {/* Desktop Fixed Sidebar (>= lg) */}
          <aside
            className={cn(
              "hidden shrink-0 border-r border-transparent transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen",
              collapsed ? "w-[74px]" : "w-[252px]"
            )}
          >
            <SidebarNav
              pathname={pathname}
              collapsed={collapsed}
              onToggleCollapse={() => setCollapsed((c) => !c)}
              session={session}
              chainId={treasury.chainId}
              hydrated={hydrated}
              onSignIn={() => void signIn("email")}
              onSignOut={() => void signOut()}
              onResetDemo={(mode) => void resetDemo(mode)}
            />
          </aside>

          {/* Elevated White Workspace Frame */}
          <div className="min-w-0 flex-1 lg:py-3 lg:pr-3">
            <div className="flex min-h-full flex-col bg-white lg:rounded-[20px] lg:border lg:border-[#EAECEE] lg:shadow-[0_1px_3px_rgba(17,19,24,0.03)]">
              {/* Subtle Desktop Workspace Status Bar */}
              <div className="hidden h-13 items-center justify-between border-b border-[#F0F2F5] px-7 lg:flex">
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="text-[#878E9E]">{crumb.group}</span>
                  <span aria-hidden="true" className="text-[#D5DBE3]">
                    /
                  </span>
                  <span className="font-medium text-[#111318]">{crumb.title}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Link
                    href="/balance"
                    className="inline-flex items-center gap-2 rounded-full border border-[#EFE7C8] bg-[#FFFCEB] px-3 py-1 font-mono text-[11.5px] text-[#111318] transition-colors hover:bg-[#FFF7D1]"
                  >
                    <KyrinTokenMark symbol="tUSD8" size={16} />
                    <span className="text-[#6B644C]">Balance</span>
                    <span className="font-medium tabular-nums">
                      {formatTusd8(treasury.vaultBalanceBaseUnits)} tUSD8
                    </span>
                  </Link>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAECEE] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[10.5px] text-[#4F5666]">
                    <KyrinNetworkMark networkId="qday-aevum" size={15} />
                    <span>
                      {treasury.chainId === 31337
                        ? "Local Hardhat · 0 Gas"
                        : "QDay Aevum · 0 Gas"}
                    </span>
                  </span>
                </div>
              </div>

              <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-6 sm:px-7 sm:py-8">
                {children}
              </main>
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
