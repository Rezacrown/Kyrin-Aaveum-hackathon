import * as React from "react";
import { cn } from "@/lib/cn";

interface EmptyStateProps {
  illustration: string;
  illustrationAlt: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  illustration,
  illustrationAlt,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[24px] border border-[#E8EBEF] bg-[#FAFAFA] px-6 py-14 text-center",
        className
      )}
    >
      <div className="flex h-36 w-44 items-center justify-center">
        <img
          src={illustration}
          alt={illustrationAlt}
          width={176}
          height={144}
          className="h-36 w-44 object-contain"
        />
      </div>
      <h3 className="mt-5 font-display text-[22px] font-normal tracking-[-0.025em] text-[#111318]">
        {title}
      </h3>
      <p className="mt-2 max-w-[420px] text-[14.5px] leading-[1.6] text-[#4F5666]">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
