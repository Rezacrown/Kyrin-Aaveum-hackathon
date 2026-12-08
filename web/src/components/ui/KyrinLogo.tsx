import * as React from "react";
import { cn } from "@/lib/cn";

interface KyrinLogoProps {
  className?: string;
  size?: number;
  inverted?: boolean;
}

/**
 * Stacked-card geometric mark from Kyrin's brand sheet:
 * front-left card + angled rear-right golden accent card.
 */
export function KyrinLogoMark({
  className,
  size = 32,
  inverted = false,
}: KyrinLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      {/* Back upper-right golden card */}
      <rect
        x="11"
        y="4"
        width="21"
        height="16"
        rx="5"
        transform="rotate(9 11 4)"
        fill="#FFBA35"
      />
      {/* Subtle separation cutout */}
      <rect
        x="4"
        y="12"
        width="22"
        height="16.5"
        rx="5.5"
        transform="rotate(9 4 12)"
        fill={inverted ? "#303541" : "#FFFFFF"}
      />
      {/* Front lower-left card */}
      <rect
        x="5"
        y="13.5"
        width="20"
        height="14.5"
        rx="4.5"
        transform="rotate(9 5 13.5)"
        fill={inverted ? "#FFFFFF" : "#303541"}
      />
    </svg>
  );
}
