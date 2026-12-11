"use client";

import { useEffect, useState } from "react";
import { shortenHex } from "@/utils/currency";

export interface TxProgressState {
  action: string;
  stage: string;
  message: string;
  txHash?: string;
  explorerUrl?: string;
}

export function TxProgressBanner({
  active,
  actions,
}: {
  active: boolean;
  actions: string[];
}) {
  const [progress, setProgress] = useState<TxProgressState | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const actionKey = actions.join("|");

  useEffect(() => {
    const allowed = new Set(actions);
    const onProgress = (e: Event) => {
      const detail = (e as CustomEvent<Partial<TxProgressState>>).detail;
      if (!detail?.action || !detail.message) return;
      const matched =
        allowed.has(detail.action) ||
        actions.some(
          (prefix) =>
            prefix.endsWith(":") && detail.action!.startsWith(prefix),
        );
      if (matched) {
        setProgress({
          action: detail.action,
          stage: detail.stage ?? "working",
          message: detail.message,
          txHash: detail.txHash,
          explorerUrl: detail.explorerUrl,
        });
      }
    };
    window.addEventListener("kyrin:tx-progress", onProgress);
    return () => window.removeEventListener("kyrin:tx-progress", onProgress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionKey]);

  useEffect(() => {
    if (!active) {
      setElapsedSec(0);
      setProgress(null);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  if (!active || !progress) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-[12.5px] text-[#334155]"
    >
      <span className="flex items-center gap-2">
        <span className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#16A34A]" />
        <span>{progress.message}</span>
      </span>
      <span className="flex items-center gap-2 font-mono text-[11.5px] text-[#64748B]">
        {progress.txHash &&
          (progress.explorerUrl ? (
            <a
              href={progress.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-dotted hover:text-[#111318]"
            >
              {shortenHex(progress.txHash, 6)}
            </a>
          ) : (
            <span>{shortenHex(progress.txHash, 6)}</span>
          ))}
        <span>{elapsedSec}s</span>
      </span>
    </div>
  );
}
