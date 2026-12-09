"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { KyrinCloseIcon } from "@/components/icons/KyrinUiIcons";
import { cn } from "@/lib/cn";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = "max-w-[520px]",
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (panelRef.current && !prefersReducedMotion) {
      gsap.fromTo(
        panelRef.current,
        { y: 12, scale: 0.985, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.24, ease: "power3.out" }
      );
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kyrin-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#111318]/28 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        className={cn(
          "relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-[24px] border border-[#E8EBEF] bg-white shadow-[0_24px_60px_-15px_rgba(17,19,24,0.18)]",
          maxWidthClass
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAECEE] px-6 py-5">
          <div>
            <h2
              id="kyrin-dialog-title"
              className="font-display text-[20px] font-medium tracking-[-0.025em] text-[#111318]"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-[13px] leading-[1.5] text-[#4F5666]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#4F5666] transition-colors hover:bg-[#FFFCEB] hover:text-[#111318]"
          >
            <KyrinCloseIcon size={15} />
          </button>
        </div>

        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
