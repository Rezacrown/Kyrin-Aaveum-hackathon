"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { KyrinHelpCircleIcon } from "@/components/icons/KyrinUiIcons";
import { cn } from "@/lib/cn";

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export const TooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "z-[100] max-w-[270px] rounded-xl border border-[#2C313D] bg-[#181B22] px-3 py-2 text-[12px] leading-[1.5] text-white shadow-[0_14px_34px_-8px_rgba(17,19,24,0.34)]",
        "animate-in fade-in-0 zoom-in-95",
        className
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

interface HelpTooltipProps {
  content: string;
  title?: string;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}

/**
 * Contextual "?" hover/focus tooltip for forms and fintech metrics.
 */
export function HelpTooltip({
  content,
  title,
  side = "top",
  className,
}: HelpTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={title ? `Help: ${title}` : "More information"}
          className={cn(
            "inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full text-[#878E9E] transition-colors hover:text-[#111318] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181B22]/25",
            className
          )}
        >
          <KyrinHelpCircleIcon size={14} />
        </button>
      </TooltipTrigger>
      <TooltipContent side={side}>
        {title && (
          <p className="mb-0.5 text-[11.5px] font-medium text-[#FFF3B7]">
            {title}
          </p>
        )}
        <p className="text-[12px] font-normal text-white/90">{content}</p>
      </TooltipContent>
    </Tooltip>
  );
}
