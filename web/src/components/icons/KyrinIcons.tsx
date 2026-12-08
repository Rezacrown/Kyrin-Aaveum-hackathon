import * as React from "react";
import { cn } from "@/lib/cn";

export interface KyrinIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
  className: cn("shrink-0", className),
  "aria-hidden": true as const,
});

/**
 * Custom Kyrin Duotone SVG Icon System (Charcoal #262A33 + Golden #FFBA35 + Soft Gold #FFE8A3).
 * Matches Kyrin's visual identity sheet so the landing page and app share one bespoke icon set
 * without generic stock icon libraries or emojis.
 */

export function KyrinTreasuryIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3" fill="#FFF4D6" stroke="#262A33" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3.2" fill="#FFBA35" stroke="#262A33" strokeWidth="1.6" />
      <path d="M12 8.8V7.2M12 16.8V15.2M8.8 12H7.2M16.8 12H15.2" stroke="#262A33" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinVirtualCardIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect x="2.5" y="5" width="19" height="14" rx="3" fill="#FFFFFF" stroke="#262A33" strokeWidth="1.6" />
      <rect x="2.5" y="8.5" width="19" height="3" fill="#FFBA35" stroke="#262A33" strokeWidth="1.4" />
      <rect x="6" y="14" width="4.5" height="2" rx="0.8" fill="#262A33" />
    </svg>
  );
}

export function KyrinStackedCardsIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect x="5" y="4" width="16" height="11" rx="2.5" fill="#FFBA35" stroke="#262A33" strokeWidth="1.6" />
      <rect x="3" y="9" width="16" height="11" rx="2.5" fill="#FFFFFF" stroke="#262A33" strokeWidth="1.6" />
      <path d="M6.5 14.5H11" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinAgentIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect x="4" y="6" width="16" height="13" rx="3.5" fill="#FFF4D6" stroke="#262A33" strokeWidth="1.6" />
      <path d="M12 3V6" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9.2" cy="12" r="1.4" fill="#262A33" />
      <circle cx="14.8" cy="12" r="1.4" fill="#262A33" />
      <path d="M9.5 15.5H14.5" stroke="#FFBA35" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinGaslessIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path
        d="M13.2 2.8L5.5 13.1H11.5L10.8 21.2L18.5 10.9H12.5L13.2 2.8Z"
        fill="#FFBA35"
        stroke="#262A33"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KyrinShieldIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path
        d="M12 3L19 5.8V11.6C19 16.2 15.9 19.6 12 21C8.1 19.6 5 16.2 5 11.6V5.8L12 3Z"
        fill="#FFF4D6"
        stroke="#262A33"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 12.1L11.1 14L15 10"
        stroke="#262A33"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KyrinMerchantIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path
        d="M4 9.5L5.4 4.5H18.6L20 9.5H4Z"
        fill="#FFBA35"
        stroke="#262A33"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 9.5V19.5H18.5V9.5"
        fill="#FFFFFF"
        stroke="#262A33"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="10" y="13.5" width="4" height="6" fill="#FFF4D6" stroke="#262A33" strokeWidth="1.5" />
    </svg>
  );
}

export function KyrinLedgerIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" fill="#FFFFFF" stroke="#262A33" strokeWidth="1.6" />
      <rect x="7.5" y="13" width="2.4" height="4" rx="0.6" fill="#FFE8A3" stroke="#262A33" strokeWidth="1.2" />
      <rect x="10.8" y="10.5" width="2.4" height="6.5" rx="0.6" fill="#FFBA35" stroke="#262A33" strokeWidth="1.2" />
      <rect x="14.1" y="7.5" width="2.4" height="9.5" rx="0.6" fill="#262A33" />
    </svg>
  );
}

export function KyrinKeyIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <circle cx="8.5" cy="12" r="4" fill="#FFBA35" stroke="#262A33" strokeWidth="1.6" />
      <circle cx="8.5" cy="12" r="1.2" fill="#FFFFFF" />
      <path d="M12.5 12H20.5M17.5 12V15M20 12V14.5" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function KyrinSlidersIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path d="M4 7.5H20M4 16.5H20" stroke="#262A33" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9.5" cy="7.5" r="2.5" fill="#FFBA35" stroke="#262A33" strokeWidth="1.5" />
      <circle cx="15" cy="16.5" r="2.5" fill="#FFF4D6" stroke="#262A33" strokeWidth="1.5" />
    </svg>
  );
}

export function KyrinCodeIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <rect x="3" y="4.5" width="18" height="15" rx="3" fill="#FFF4D6" stroke="#262A33" strokeWidth="1.6" />
      <path
        d="M9.5 9.5L7 12L9.5 14.5M14.5 9.5L17 12L14.5 14.5M12.8 8.8L11.2 15.2"
        stroke="#262A33"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KyrinGooseMarkIcon({ size = 22, className, ...props }: KyrinIconProps) {
  return (
    <svg {...baseProps(size, className)} {...props}>
      <path
        d="M9 20V13.5C9 10.5 7 9.5 7 7.8C7 5.2 9.4 3.5 12.2 3.5C15.2 3.5 17 5.5 17 8.4V20"
        fill="#FFFFFF"
        stroke="#262A33"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5 8.8L9.6 7.8C10.5 8.2 10.7 9.7 9.5 10.2L5.3 9.9C4.6 9.8 4.5 9 5 8.8Z" fill="#FFBA35" stroke="#262A33" strokeWidth="1.4" />
      <rect x="8.8" y="5.7" width="6.8" height="2.6" rx="1.2" fill="#262A33" />
      <path d="M8.5 15.5C11 14.2 15 14.2 17.5 15.5V20H8.5V15.5Z" fill="#FFBA35" stroke="#262A33" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
