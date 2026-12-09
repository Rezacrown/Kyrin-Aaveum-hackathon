import { cn } from "@/lib/cn";

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[20px] border border-[#EAECEE] bg-[#FAFAFA]",
        className
      )}
    />
  );
}
