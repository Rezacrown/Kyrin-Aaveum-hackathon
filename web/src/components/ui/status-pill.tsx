import { cn } from "@/lib/cn";
import type { CardStatus, ChargeStatus } from "@/types/kyrin";

export type EditorialStatus =
  | CardStatus
  | ChargeStatus
  | "DECLINED";

const STATUS_STYLES: Record<
  EditorialStatus,
  { dot: string; text: string; box: string }
> = {
  ACTIVE: {
    dot: "bg-[#15803D]",
    text: "text-[#15803D]",
    box: "border-[#D5E7DA] bg-[#F7FCF8]",
  },
  SETTLED: {
    dot: "bg-[#15803D]",
    text: "text-[#15803D]",
    box: "border-[#D5E7DA] bg-[#F7FCF8]",
  },
  OPEN: {
    dot: "bg-[#8B7322]",
    text: "text-[#181B22]",
    box: "border-[#EFE7C8] bg-[#FFFCEB]",
  },
  FROZEN: {
    dot: "bg-[#64748B]",
    text: "text-[#475569]",
    box: "border-[#E2E8F0] bg-[#F8FAFC]",
  },
  EXPIRED: {
    dot: "bg-[#878E9E]",
    text: "text-[#5C6476]",
    box: "border-[#E5E7EB] bg-[#F9FAFB]",
  },
  REVOKED: {
    dot: "bg-[#B91C1C]",
    text: "text-[#B91C1C]",
    box: "border-[#FECACA] bg-[#FEF2F2]",
  },
  DECLINED: {
    dot: "bg-[#B91C1C]",
    text: "text-[#B91C1C]",
    box: "border-[#FECACA] bg-[#FEF2F2]",
  },
};

export function StatusPill({
  status,
  className,
}: {
  status: EditorialStatus;
  className?: string;
}) {
  const s = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em]",
        s.box,
        s.text,
        className
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
      {status}
    </span>
  );
}
