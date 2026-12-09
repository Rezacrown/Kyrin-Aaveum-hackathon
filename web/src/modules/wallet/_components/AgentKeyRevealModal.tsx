"use client";

import { useState } from "react";
import { KyrinKeyIcon } from "@/components/icons/KyrinIcons";
import { KyrinCheckIcon, KyrinCopyIcon } from "@/components/icons/KyrinUiIcons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { EphemeralAgentSecret } from "@/store/useKyrinStore";

interface AgentKeyRevealModalProps {
  secret: EphemeralAgentSecret | null;
  onDismiss: () => void;
}

export function AgentKeyRevealModal({
  secret,
  onDismiss,
}: AgentKeyRevealModalProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!secret) return null;

  const envSnippet = `KYRIN_AGENT_KEY=${secret.privateKey}\nKYRIN_CARD_ID=${secret.cardId}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(envSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmSaved = () => {
    setRevealed(false);
    setCopied(false);
    onDismiss();
  };

  return (
    <Dialog
      open={Boolean(secret)}
      onClose={handleConfirmSaved}
      title="Save KYRIN_AGENT_KEY (Shown Once)"
      description={`Bound on-chain to ${secret.cardLabel}. Never sent to or stored on Kyrin servers.`}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-[#EFE7C8] bg-[#FFFCEB] p-4 text-[13px] leading-[1.55] text-[#4F5666]">
          <KyrinKeyIcon size={20} className="mt-0.5" />
          <p>
            This key holds <strong className="text-[#111318]">0 tUSD8</strong>{" "}
            and <strong className="text-[#111318]">0 tQDAY</strong>. It can only
            sign <code className="font-mono text-[#111318]">CardSpendIntent</code>{" "}
            within your card caps. Once dismissed, it is wiped from browser memory.
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-[#EAECEE] bg-[#FAFAFA] p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#878E9E]">
              Agent Signer Address
            </span>
            <span className="font-mono text-[12px] text-[#111318]">
              {secret.address}
            </span>
          </div>

          <div className="border-t border-[#EAECEE] pt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#878E9E]">
                .env Configuration
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setRevealed((r) => !r)}
                  className="cursor-pointer font-mono text-[11px] text-[#4F5666] underline underline-offset-2 hover:text-[#111318]"
                >
                  {revealed ? "Mask secret" : "Reveal secret"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-medium text-[#111318]"
                >
                  {copied ? (
                    <>
                      <KyrinCheckIcon size={13} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <KyrinCopyIcon size={13} />
                      <span>Copy .env</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white p-3 font-mono text-[11.5px] leading-[1.6] text-[#111318]">
              {revealed
                ? envSnippet
                : `KYRIN_AGENT_KEY=0x••••••••••••••••••••••••••••••••••••••••••••••••\nKYRIN_CARD_ID=${secret.cardId}`}
            </pre>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="button" variant="charcoal" onClick={handleConfirmSaved}>
            I saved KYRIN_AGENT_KEY — continue
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
