"use client";

import { KyrinCheckPlainIcon } from "@/components/icons/KyrinUiIcons";
import { cn } from "@/lib/cn";

export interface StepDefinition {
  step: 1 | 2 | 3;
  num: string;
  title: string;
}

export const ISSUE_CARD_STEPS: StepDefinition[] = [
  { step: 1, num: "01", title: "Card & Signer" },
  { step: 2, num: "02", title: "Spending Limits" },
  { step: 3, num: "03", title: "Rules & Review" },
];

export function IssueCardStepperHeader({
  currentStep,
  onSelectStep,
}: {
  currentStep: 1 | 2 | 3;
  onSelectStep: (step: 1 | 2 | 3) => void;
}) {
  const progressPct =
    currentStep === 1 ? 33.33 : currentStep === 2 ? 66.66 : 100;

  return (
    <div className="mb-6 space-y-3">
      <div className="flex items-center justify-between gap-4">
        <nav aria-label="Card setup progress" className="flex items-center gap-5">
          {ISSUE_CARD_STEPS.map((item) => {
            const isCompleted = currentStep > item.step;
            const isActive = currentStep === item.step;
            const canClick = isCompleted;

            return (
              <button
                key={item.step}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && onSelectStep(item.step)}
                className={cn(
                  "inline-flex items-center gap-1.5 text-[12.5px] transition-colors",
                  isActive
                    ? "font-medium text-[#111318]"
                    : isCompleted
                      ? "cursor-pointer text-[#4F5666] hover:text-[#111318]"
                      : "cursor-default text-[#9CA3B4]"
                )}
              >
                {isCompleted ? (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#EAF7EE] text-[#15803D]">
                    <KyrinCheckPlainIcon size={10} />
                  </span>
                ) : (
                  <span
                    className={cn(
                      "font-mono text-[11px]",
                      isActive ? "font-semibold text-[#181B22]" : "text-[#B0B7C3]"
                    )}
                  >
                    {item.num}
                  </span>
                )}
                <span className="hidden sm:inline">{item.title}</span>
              </button>
            );
          })}
        </nav>

        <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#878E9E]">
          Step {currentStep} / 3
        </span>
      </div>

      {/* Ultra-clean continuous hairline progress track */}
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F0F2F5]">
        <div
          className="h-full rounded-full bg-[#181B22] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
