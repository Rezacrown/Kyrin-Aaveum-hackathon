import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors select-none",
  {
    variants: {
      variant: {
        golden: "bg-[#FFF0CE] text-[#9A6200] border border-[#F9DF9F]",
        mint: "bg-[#ECFDF3] text-[#15803D] border border-[#BBF7D0]",
        sky: "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]",
        violet: "bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]",
        coral: "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]",
        neutral: "bg-[#F4F5F8] text-[#303541] border border-[#E6E9F0]",
        charcoal: "bg-[#303541] text-white border border-[#303541]",
      },
      size: {
        sm: "px-2.5 py-0.5 text-xs",
        md: "px-3.5 py-1.5 text-sm",
        lg: "px-4 py-2 text-[15px]",
      },
    },
    defaultVariants: {
      variant: "neutral",
      size: "md",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}
