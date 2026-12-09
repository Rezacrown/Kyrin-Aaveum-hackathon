"use client";

import { KyrinCheckPlainIcon } from "@/components/icons/KyrinUiIcons";
import { cn } from "@/lib/cn";

export interface StepDefinition {
  step: 1 | 2 | 3;
  title: string;
  subtitle: string;
}

export const ISSUE_CARD_STEPS: StepDefinition[] = [
  { step: 1, title: "Card & Signer", subtitle: "Type and owner" },
  { step: 2, title: "Spending Limits", subtitle: "Caps and expiry" },
  { step: 3, title: "Rules & Review", subtitle: "Allowlist and issue" },
];

export function IssueCardStepperHeader({
  currentStep,
  onSelectStep,
}: {
  currentStep: 1 | 2 | 3;
  onSelectStep: (step: 1 | 2 | 3) => void;
}) {
  return (
    <nav aria-label="Card setup progress" className="mb-6">
      <ol className="grid grid-cols-3 gap-2">
        {ISSUE_CARD_STEPS.map((item) => {
          const isCompleted = currentStep > item.step;
          const isActive = currentStep === item.step;
          const canClick = isCompleted;

          return (
            <li key={item.step}>
              <button
                type="button"
                disabled={!canClick}
                onClick={() => canClick && onSelectStep(item.step)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all",
                  isActive
                    ? "border-[#181B22] bg-[#FFFCEB]/80"
                    : isCompleted
                      ? "cursor-pointer border-[#EAECEE] bg-[#FAFAFA] hover:border-[#D5DBE3]"
                      : "cursor-default border-[#F0F2F5] bg-white opacity-60"
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium",
                    isActive
                      ? "bg-[#181B22] text-white"
                      : isCompleted
                        ? "bg-[#EAF7EE] text-[#15803D]"
                        : "border border-[#E5E7EB] bg-white text-[#878E9E]"
                  )}
                >
                  {isCompleted ? <KyrinCheckPlainIcon size={12} /> : item.step}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-medium text-[#111318]">
                    {item.title}
                  </span>
                  <span className="hidden truncate text-[10.5px] text-[#878E9E] sm:block">
                    {item.subtitle}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
