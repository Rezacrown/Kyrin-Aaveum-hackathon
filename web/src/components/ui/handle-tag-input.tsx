"use client";

import * as React from "react";
import { KyrinCloseIcon } from "@/components/icons/KyrinUiIcons";
import { cn } from "@/lib/cn";

interface HandleTagInputProps {
  id?: string;
  handles: string[];
  onChange: (nextHandles: string[]) => void;
  placeholder?: string;
  hasError?: boolean;
}

const VALID_HANDLE_RE = /^@[a-z0-9][a-z0-9-]{1,31}$/;

/**
 * Fintech badge-tag input for verified MerchantRegistry @handles.
 * - Requires an explicit "@" prefix (e.g. @acmesaas)
 * - Enter adds the handle as a removable badge without submitting the parent form
 */
export function HandleTagInput({
  id,
  handles,
  onChange,
  placeholder = "@acmesaas",
  hasError = false,
}: HandleTagInputProps) {
  const [draft, setDraft] = React.useState("");
  const [localError, setLocalError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const commitDraft = () => {
    const raw = draft.trim().toLowerCase();
    if (!raw) return;

    if (!raw.startsWith("@")) {
      setLocalError('Handle must start with "@" (example: @acmesaas).');
      return;
    }

    if (!VALID_HANDLE_RE.test(raw)) {
      setLocalError("Use 2–32 lowercase letters, numbers, or hyphens after @.");
      return;
    }

    const normalized = raw.slice(1);
    if (handles.includes(normalized)) {
      setLocalError(`${raw} is already in this allowlist.`);
      return;
    }

    onChange([...handles, normalized]);
    setDraft("");
    setLocalError(null);
  };

  const removeHandle = (target: string) => {
    onChange(handles.filter((h) => h !== target));
    setLocalError(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      // Strictly prevent parent <form> submission on Enter
      e.preventDefault();
      e.stopPropagation();
      commitDraft();
      return;
    }
    if (e.key === "Backspace" && draft === "" && handles.length > 0) {
      e.preventDefault();
      onChange(handles.slice(0, -1));
      setLocalError(null);
    }
  };

  return (
    <div className="space-y-1.5">
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border bg-white px-2.5 py-2 transition-colors focus-within:ring-2 focus-within:ring-[#181B22]/12",
          hasError || localError
            ? "border-[#FCA5A5] focus-within:border-[#B91C1C]"
            : "border-[#E5E7EB] hover:border-[#CFD5DF] focus-within:border-[#181B22]"
        )}
      >
        {handles.map((handle) => (
          <span
            key={handle}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAE0B8] bg-[#FFFCEB] py-0.5 pl-2.5 pr-1.5 font-mono text-[12px] font-medium text-[#181B22]"
          >
            <span>@{handle}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeHandle(handle);
              }}
              aria-label={`Remove @${handle}`}
              className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-md text-[#6B644C] transition-colors hover:bg-[#181B22]/10 hover:text-[#181B22]"
            >
              <KyrinCloseIcon size={11} />
            </button>
          </span>
        ))}

        <div className="flex min-w-[140px] flex-1 items-center gap-1.5">
          <input
            ref={inputRef}
            id={id}
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (localError) setLocalError(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder={handles.length === 0 ? placeholder : "Add another @handle..."}
            autoComplete="off"
            spellCheck={false}
            className="h-7 min-w-0 flex-1 bg-transparent px-1 font-mono text-[13px] text-[#111318] placeholder:text-[#9CA3B4] focus:outline-none"
          />

          {draft.trim().length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                commitDraft();
              }}
              className="shrink-0 cursor-pointer rounded-lg bg-[#181B22] px-2.5 py-1 font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#2A2F3B]"
            >
              Add
            </button>
          )}
        </div>
      </div>

      {localError ? (
        <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
          {localError}
        </p>
      ) : (
        <p className="text-[11.5px] text-[#878E9E]">
          Prefix handles with <code className="font-mono text-[#4F5666]">@</code> (e.g.{" "}
          <code className="font-mono text-[#4F5666]">@acmesaas</code>) and press{" "}
          <kbd className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-1 py-0.5 font-mono text-[10px] text-[#4F5666]">
            Enter
          </kbd>{" "}
          to add.
        </p>
      )}
    </div>
  );
}
