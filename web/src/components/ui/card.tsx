import * as React from "react";
import { cn } from "@/lib/cn";

export function Tray({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="tray"
      className={cn(
        "rounded-[32px] bg-[#F4F5F8] p-2.5 border border-[#ECEEF4]",
        className
      )}
      {...props}
    />
  );
}

export function SurfaceCard({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="surface-card"
      className={cn(
        "rounded-[24px] bg-white border border-[#E6E9F0]",
        className
      )}
      {...props}
    />
  );
}
