"use client";

import * as React from "react";
import Link from "next/link";
import {
  KyrinAgentIcon,
  KyrinCodeIcon,
  KyrinGooseMarkIcon,
  KyrinLedgerIcon,
  KyrinMerchantIcon,
  KyrinTreasuryIcon,
  KyrinVirtualCardIcon,
} from "@/components/icons/KyrinIcons";
import {
  KyrinAnalyticsIcon,
  KyrinChevronDownIcon,
  KyrinChevronRightIcon,
  KyrinExternalIcon,
  KyrinLinkIcon,
  KyrinLogOutIcon,
  KyrinOverviewIcon,
  KyrinRefreshIcon,
  KyrinSidebarToggleIcon,
} from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";
import { cn } from "@/lib/cn";
import { isLiveModeEnabled } from "@/services/client/kyrinService";
import type { SessionUser } from "@/types/kyrin";
import { shortenHex } from "@/utils/currency";
import { SIDEBAR_GROUPS } from "./sidebarConfig";

function renderNavIcon(id: string, active: boolean) {
  const cls = active ? "text-[#111318]" : "text-[#6B7280]";
  switch (id) {
    case "overview":
      return <KyrinOverviewIcon size={17} className={cls} />;
    case "balance":
      return <KyrinTreasuryIcon size={17} className={cls} />;
    case "cards":
      return <KyrinVirtualCardIcon size={17} className={cls} />;
    case "transactions":
      return <KyrinLedgerIcon size={17} className={cls} />;
    case "agents":
      return <KyrinAgentIcon size={17} className={cls} />;
    case "merchant-overview":
      return <KyrinMerchantIcon size={17} className={cls} />;
    case "merchant-analytics":
      return <KyrinAnalyticsIcon size={17} className={cls} />;
    case "merchant-charges":
      return <KyrinLinkIcon size={16} className={cls} />;
    case "merchant-developers":
      return <KyrinCodeIcon size={17} className={cls} />;
    default:
      return <KyrinOverviewIcon size={17} className={cls} />;
  }
}

interface SidebarNavProps {
  pathname: string;
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  session: SessionUser;
  chainId: number;
  hydrated: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onResetDemo: (mode: "seeded" | "empty") => void;
}

export function SidebarNav({
  pathname,
  collapsed,
  onToggleCollapse,
  onNavigate,
  session,
  chainId,
  hydrated,
  onSignIn,
  onSignOut,
  onResetDemo,
}: SidebarNavProps) {
  const [merchantExpanded, setMerchantExpanded] = React.useState(true);
  const networkSubtitle =
    chainId === 31337 ? "Local Hardhat · 31337" : `QDay Aevum · ${chainId}`;

  const isItemActive = (href: string) => {
    if (href === "/merchant") return pathname === "/merchant";
    if (href === "/cards") return pathname === "/cards" || pathname.startsWith("/cards/");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex h-full flex-col justify-between bg-[#F7F8FA] px-3 py-4">
      {/* Top: Brand + Grouped Context Navigation */}
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Brand Row */}
        <div
          className={cn(
            "mb-5 flex items-center px-1.5",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/overview"
            onClick={onNavigate}
            className="inline-flex items-center gap-2.5 text-[#111318] transition-opacity hover:opacity-80"
          >
            <KyrinLogoMark size={26} />
            {!collapsed && (
              <div className="leading-tight">
                <span className="block font-display text-[17px] font-semibold tracking-[-0.035em] text-[#111318]">
                  kyrin
                </span>
                <span className="block font-mono text-[9.5px] text-[#6B7280]">
                  {networkSubtitle}
                </span>
              </div>
            )}
          </Link>

          {onToggleCollapse && !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-[#EAECEE] hover:text-[#111318]"
            >
              <KyrinSidebarToggleIcon size={16} />
            </button>
          )}
        </div>

        {onToggleCollapse && collapsed && (
          <div className="mb-4 flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-[#EAECEE] hover:text-[#111318]"
            >
              <KyrinSidebarToggleIcon size={16} />
            </button>
          </div>
        )}

        {/* Context Groups */}
        <nav aria-label="Workspace navigation" className="space-y-5">
          {SIDEBAR_GROUPS.map((group) => {
            const isCollapsible = Boolean(group.collapsible) && !collapsed;
            const expanded = isCollapsible ? merchantExpanded : true;

            return (
              <div key={group.id}>
                {!collapsed && (
                  <div className="mb-1.5 flex items-center justify-between px-2.5">
                    {isCollapsible ? (
                      <button
                        type="button"
                        onClick={() => setMerchantExpanded((v) => !v)}
                        className="flex w-full cursor-pointer items-center justify-between text-left font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#878E9E] transition-colors hover:text-[#111318]"
                      >
                        <span>{group.label}</span>
                        {expanded ? (
                          <KyrinChevronDownIcon size={13} />
                        ) : (
                          <KyrinChevronRightIcon size={13} />
                        )}
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#878E9E]">
                        {group.label}
                      </span>
                    )}
                  </div>
                )}

                {expanded && (
                  <ul
                    className={cn(
                      "space-y-0.5",
                      group.collapsible && !collapsed && "ml-2.5 border-l border-[#E5E7EB] pl-2"
                    )}
                  >
                    {group.items.map((item) => {
                      const active = isItemActive(item.href);
                      return (
                        <li key={item.id}>
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            title={collapsed ? item.label : undefined}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex items-center rounded-xl text-[13.5px] transition-all duration-150",
                              collapsed
                                ? "justify-center p-2.5"
                                : "justify-between gap-2.5 px-2.5 py-2",
                              active
                                ? "border border-[#EFE7C8] bg-[#FFFCEB] font-medium text-[#111318] shadow-[0_1px_2px_rgba(17,19,24,0.04)]"
                                : "border border-transparent text-[#4F5666] hover:bg-white hover:text-[#111318]"
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              {renderNavIcon(item.id, active)}
                              {!collapsed && (
                                <span className="truncate">{item.label}</span>
                              )}
                            </span>
                            {!collapsed && item.badge && (
                              <span className="shrink-0 rounded-md border border-[#EAE0B8] bg-[#FFF7D1] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#181B22]">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Utility Links + Privy Account Footer */}
      <div className="mt-4 space-y-2 border-t border-[#E6E9EE] pt-3">
        {!collapsed && (
          <div className="space-y-0.5 px-1">
            {!isLiveModeEnabled() && (
              <Link
                href="/pay/chg_demo_pro_api"
                onClick={onNavigate}
                className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[12.5px] text-[#4F5666] transition-colors hover:bg-white hover:text-[#111318]"
              >
                <span>Hosted Checkout Demo</span>
                <KyrinExternalIcon size={13} className="text-[#878E9E]" />
              </Link>
            )}
            <Link
              href="/"
              onClick={onNavigate}
              className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[12.5px] text-[#4F5666] transition-colors hover:bg-white hover:text-[#111318]"
            >
              <span>Back to Landing</span>
              <KyrinExternalIcon size={13} className="text-[#878E9E]" />
            </Link>
          </div>
        )}

        {hydrated && !session.authenticated ? (
          <Button
            type="button"
            variant="charcoal"
            size="sm"
            onClick={onSignIn}
            className="w-full"
          >
            {collapsed ? "In" : "Sign in with Privy"}
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex w-full cursor-pointer items-center rounded-2xl border border-[#E6E9EE] bg-white p-2 text-left transition-colors hover:border-[#D5DBE3] hover:bg-[#FFFCEB]/40",
                  collapsed ? "justify-center" : "gap-2.5"
                )}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#EFE7C8] bg-[#FFFCEB]">
                  <KyrinGooseMarkIcon size={17} />
                </div>
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-[#111318]">
                      {session.identifier}
                    </p>
                    <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#6B7280]">
                      <span>{shortenHex(session.ownerAddress, 5, 4)}</span>
                      <span>·</span>
                      <span className="text-[#15803D]">0 tQDAY</span>
                    </p>
                  </div>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-60">
              <DropdownMenuLabel className="pb-2">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#878E9E]">
                  {chainId === 31337
                    ? "Local Hardhat Session"
                    : isLiveModeEnabled()
                      ? "Privy Session"
                      : "Privy Session (Demo Mode)"}
                </p>
                <p className="mt-0.5 truncate text-[13px] font-medium text-[#111318]">
                  {session.identifier}
                </p>
                <p className="font-mono text-[11px] text-[#4F5666]">
                  {shortenHex(session.ownerAddress, 6, 4)} · Gas sponsored
                </p>
              </DropdownMenuLabel>
              {!isLiveModeEnabled() && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => onResetDemo("seeded")}>
                    <KyrinRefreshIcon size={14} className="text-[#4F5666]" />
                    <span>Reset seeded demo (14 cards)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onResetDemo("empty")}>
                    <span className="pl-5 text-[#4F5666]">Switch to empty state</span>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={onSignOut}
                className="text-[#B91C1C] focus:bg-[#FEF2F2] focus:text-[#B91C1C]"
              >
                <KyrinLogOutIcon size={14} />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
