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

export function KyrinCloseIcon({ size = 16, className, ...props }: KyrinIconProps) {
  return (
    <svg {...uiProps(size, className)} {...props}>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" stroke="#262A33" strokeWidth="1.7" strokeLinecap="round" />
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
      <path d="M19 8.5A7.5 7.5 0 0 0 6.2 6.8L4.5 8.5M4.5 5v3.5H8" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 15.5a7.5 7.5 0 0 0 12.8 1.7l1.7-1.7M19.5 19v-3.5H16" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
