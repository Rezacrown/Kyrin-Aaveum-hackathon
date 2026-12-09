import * as React from "react";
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
          "h-11 w-full rounded-xl border bg-white px-3.5 text-[14px] text-[#111318] transition-colors placeholder:text-[#9CA3B4] focus:outline-none focus:ring-2 focus:ring-[#181B22]/12 disabled:cursor-not-allowed disabled:bg-[#FAFAFA] disabled:text-[#878E9E]",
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
  error?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="text-[13px] font-medium tracking-[-0.01em] text-[#111318]"
        >
          {label}
        </label>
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
