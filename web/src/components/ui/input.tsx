import * as React from "react";
import { HelpTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, mono = false, hasError = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "h-10 w-full rounded-xl border bg-white px-3.5 text-[14px] text-[#111318] transition-colors placeholder:text-[#9CA3B4] hover:border-[#CFD5DF] focus:outline-none focus:ring-2 focus:ring-[#181B22]/12 disabled:cursor-not-allowed disabled:bg-[#FAFAFA] disabled:text-[#878E9E]",
          mono && "font-mono text-[13px]",
          hasError
            ? "border-[#FCA5A5] focus:border-[#B91C1C]"
            : "border-[#E5E7EB] focus:border-[#181B22]",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  tooltip?: string;
  tooltipTitle?: string;
  error?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  hint,
  tooltip,
  tooltipTitle,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <label
            htmlFor={htmlFor}
            className="text-[13px] font-medium tracking-[-0.01em] text-[#111318]"
          >
            {label}
          </label>
          {tooltip && (
            <HelpTooltip title={tooltipTitle ?? label} content={tooltip} />
          )}
        </div>
        {hint && (
          <span className="font-mono text-[11px] text-[#878E9E]">{hint}</span>
        )}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
    </div>
  );
}
