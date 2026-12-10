import * as React from "react";
import { cn } from "@/lib/cn";
import type { KyrinIconProps } from "./KyrinIcons";

const uiProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
  className: cn("shrink-0", className),
  "aria-hidden": true as const,
});

/**
 * UI action & control icons matching Kyrin's Charcoal + Soft Cream identity
 * (#262A33 + #FFFCEB / #FFF7D1 / #FFF3B7) — zero generic icon dependencies.
 */

export function KyrinCopyIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <rect x="8" y="8" width="11" height="12" rx="2.2" fill="#FFFCEB" stroke="#262A33" strokeWidth="1.6" />
      <path d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinCheckIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <circle cx="12" cy="12" r="9" fill="#FFF7D1" stroke="#262A33" strokeWidth="1.6" />
      <path d="M8.5 12.2 10.9 14.5 15.6 9.6" stroke="#262A33" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinCheckPlainIcon({ size = 14, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M5 12.5 9.8 17 19 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinCloseIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinPlusIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinArrowRightIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinArrowLeftIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M19 12H5M10.5 6.5 5 12l5.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinExternalIcon({ size = 15, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M14 5h5v5M19 5l-8.5 8.5M17 14v3.5a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 17.5V8.5A1.5 1.5 0 0 1 6.5 7H10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinFreezeIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <circle cx="12" cy="12" r="8.5" fill="#FFFCEB" stroke="#262A33" strokeWidth="1.6" />
      <path d="M10 9.2v5.6M14 9.2v5.6" stroke="#262A33" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinRevokeIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <circle cx="12" cy="12" r="8.5" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="1.6" />
      <path d="M8.8 8.8 15.2 15.2" stroke="#B91C1C" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinWebhookIcon({ size = 18, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <circle cx="7" cy="16" r="2.8" fill="#FFF3B7" stroke="#262A33" strokeWidth="1.6" />
      <circle cx="17" cy="16" r="2.8" fill="#FFFCEB" stroke="#262A33" strokeWidth="1.6" />
      <circle cx="12" cy="7" r="2.8" fill="#FFF7D1" stroke="#262A33" strokeWidth="1.6" />
      <path d="M9.5 15.5h5M8.2 13.5l2.5-4.3M15.8 13.5l-2.5-4.3" stroke="#262A33" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinRefreshIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M19 8.5A7.5 7.5 0 0 0 6.2 6.8L4.5 8.5M4.5 5v3.5H8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 15.5a7.5 7.5 0 0 0 12.8 1.7l1.7-1.7M19.5 19v-3.5H16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinOverviewIcon({ size = 18, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill="#FFF3B7" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" fill="#FFFCEB" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function KyrinChevronDownIcon({ size = 15, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M6.5 9.5 12 15l5.5-5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinChevronRightIcon({ size = 15, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M9.5 6.5 15 12l-5.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinSearchIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 16l4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinHelpCircleIcon({ size = 15, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <circle cx="12" cy="12" r="9" fill="#FAFAFA" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9.6 9.6a2.4 2.4 0 0 1 4.65.8c0 1.4-2.25 1.85-2.25 3.1" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
      <circle cx="12" cy="16.6" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function KyrinSidebarToggleIcon({ size = 17, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <rect x="3.5" y="4" width="17" height="16" rx="3" stroke="currentColor" strokeWidth="1.55" />
      <path d="M9.5 4v16" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function KyrinMenuIcon({ size = 18, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinFlipIcon({ size = 15, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M4.5 9.5a7.5 7.5 0 0 1 13.7-2.6L19.5 8.5M19.5 5v3.5H16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 14.5a7.5 7.5 0 0 1-13.7 2.6L4.5 15.5M4.5 19v-3.5H8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinLinkIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1.3 1.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M13.5 10.5a3.5 3.5 0 0 0-5 0L6 13a3.5 3.5 0 0 0 5 5l1.3-1.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinLogOutIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M10 4.5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14.5 8.5 19 12l-4.5 3.5M18.5 12H9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KyrinAnalyticsIcon({ size = 18, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M4 19.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="6" y="12.5" width="3" height="7" rx="1" fill="#FFFCEB" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="8.5" width="3" height="11" rx="1" fill="#FFF3B7" stroke="currentColor" strokeWidth="1.5" />
      <rect x="16" y="5" width="3" height="14.5" rx="1" fill="currentColor" />
    </svg>
  );
}

const TOKEN_ICON_MAP: Record<string, string> = {
  tUSD8: "/tokens/tusd8.svg",
  USD8: "/tokens/usd8.svg",
  USDC: "/tokens/usdc.svg",
  USDT: "/tokens/usdt.svg",
  DAI: "/tokens/dai.svg",
};

const NETWORK_ICON_MAP: Record<string, string> = {
  "qday-aevum": "/networks/qday.svg",
  "qday-mainnet": "/networks/qday.svg",
  ethereum: "/networks/ethereum.svg",
  base: "/networks/base.svg",
  arbitrum: "/networks/arbitrum.svg",
};

export function KyrinTokenMark({
  symbol,
  size = 20,
  className,
}: {
  symbol: string;
  size?: number;
  className?: string;
}) {
  const src = TOKEN_ICON_MAP[symbol] ?? "/tokens/tusd8.svg";
  return (
    <img
      src={src}
      alt={`${symbol} token logo`}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn("shrink-0 rounded-full object-contain select-none", className)}
    />
  );
}

export function KyrinNetworkMark({
  networkId,
  size = 18,
  className,
}: {
  networkId: string;
  size?: number;
  className?: string;
}) {
  const src = NETWORK_ICON_MAP[networkId] ?? "/networks/qday.svg";
  return (
    <img
      src={src}
      alt={`${networkId} network logo`}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn("shrink-0 rounded-full object-contain select-none", className)}
    />
  );
}
