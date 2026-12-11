"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { DEVELOPER_CODE_TABS, FEE_BREAKDOWN_ROWS } from "../constants";

export function DevelopersAndFeesSection() {
  const [activeTabId, setActiveTabId] =
    useState<(typeof DEVELOPER_CODE_TABS)[number]["id"]>("typescript");
  const [railMode, setRailMode] = useState<"human" | "agent">("human");
  const [copied, setCopied] = useState(false);

  const activeTab =
    DEVELOPER_CODE_TABS.find((t) => t.id === activeTabId) ??
    DEVELOPER_CODE_TABS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeTab.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      {/* Developers Split Block (Full Light Editorial) */}
      <section
        id="developers"
        data-dev-section
        className="border-b border-[#EAECEE] bg-[#FAFAFA] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
          <div data-dev-reveal className="max-w-[620px]">
            <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
              For Developers
            </p>
            <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[44px]">
              One Charge endpoint for browsers and autonomous agents.
            </h2>
          </div>

          <div
            data-dev-reveal
            className="mt-10 grid grid-cols-1 overflow-hidden rounded-[24px] border border-[#E8EBEF] bg-white lg:grid-cols-12"
          >
            {/* Left: Multi-tab clean light code viewer */}
            <div className="flex flex-col border-b border-[#EAECEE] lg:col-span-7 lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-[#EAECEE] bg-[#FAFAFA] px-4 py-3 sm:px-6">
                <div role="tablist" aria-label="Code language" className="flex shrink-0 items-center gap-1">
                  {DEVELOPER_CODE_TABS.map((tab) => {
                    const selected = tab.id === activeTabId;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveTabId(tab.id)}
                        className={cn(
                          "cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-[11px] transition-colors sm:px-3.5 sm:text-[12px]",
                          selected
                            ? "bg-[#181B22] text-white"
                            : "text-[#4F5666] hover:text-[#111318]"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="shrink-0 cursor-pointer whitespace-nowrap pl-2 font-mono text-[11px] text-[#4F5666] transition-colors hover:text-[#111318] sm:text-[12px]"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="flex-1 overflow-x-auto bg-white p-5 sm:p-6">
                <p className="mb-3 font-mono text-[11px] text-[#878E9E]">
                  {activeTab.filename}
                </p>
                <pre className="font-mono text-[12.5px] leading-[1.7] text-[#111318]">
                  <code>{activeTab.code}</code>
                </pre>
              </div>
            </div>

            {/* Right: Live Dual-Rail Response Preview on subtle dotted grid */}
            <div className="kyrin-dot-grid flex flex-col justify-between bg-[#FAFAFA] p-6 sm:p-8 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                  Same Charge Output
                </span>
                <div className="inline-flex shrink-0 rounded-full border border-[#E5E7EB] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setRailMode("human")}
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11px] transition-colors",
                      railMode === "human"
                        ? "bg-[#181B22] text-white"
                        : "text-[#4F5666]"
                    )}
                  >
                    Human
                  </button>
                  <button
                    type="button"
                    onClick={() => setRailMode("agent")}
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11px] transition-colors",
                      railMode === "agent"
                        ? "bg-[#181B22] text-white"
                        : "text-[#4F5666]"
                    )}
                  >
                    HTTP 402
                  </button>
                </div>
              </div>

              <div className="my-6 rounded-[20px] border border-[#E8EBEF] bg-white p-5">
                {railMode === "human" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#EAECEE] pb-3">
                      <span className="font-medium text-[#111318]">
                        @rezacrown
                      </span>
                      <span className="font-mono text-[12px] text-[#878E9E]">
                        Hosted Checkout
                      </span>
                    </div>
                    <p className="font-mono text-[26px] font-medium tabular-nums tracking-[-0.03em] text-[#111318]">
                      10.05 tUSD8
                    </p>
                    <p className="text-[13px] text-[#4F5666]">
                      Includes 0.05 tUSD8 platform fee. 0 tQDAY gas required.
                    </p>
                    <div className="border-t border-[#EAECEE] pt-3 font-mono text-[11px] text-[#878E9E]">
                      https://kyrin.rezacrown.fun/pay/0x8f2a...9c
                    </div>
                  </div>
                ) : (
                  <pre className="overflow-x-auto font-mono text-[11.5px] leading-[1.65] text-[#111318]">
{`HTTP/1.1 402 Payment Required
PAYMENT-REQUIRED: <base64-json>

{
  "scheme": "kyrin-vault-eip712-v1",
  "network": "eip155:44005",
  "merchantHandle": "rezacrown",
  "subtotal": "10000000",
  "platformFee": "50000",
  "settlement": "CardVault"
}`}
                  </pre>
                )}
              </div>

              <p className="font-mono text-[11px] text-[#878E9E]">
                Both flows emit identical signed HMAC-SHA256 settlement webhooks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Fee Breakdown (Full Light Editorial) */}
      <section
        id="fees"
        className="border-b border-[#EAECEE] bg-white py-20 sm:py-28"
      >
        <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
          <div
            data-fee-card
            className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-16"
          >
            <div className="lg:col-span-5">
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
                Transparent Fee Protocol
              </p>
              <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[44px]">
                <span className="kyrin-paper-highlight">0.50% flat,</span> shown
                before you sign.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.65] text-[#4F5666]">
                Merchants receive 100% of their subtotal. The additive platform
                fee sponsors QDay gas across deposits, card rules, and
                settlement, and is capped on-chain at 500 bps.
              </p>
            </div>

            <div className="rounded-[24px] border border-[#EFE9D2] bg-gradient-to-b from-[#FFFCEB]/75 via-[#FAFAFA] to-[#FAFAFA] p-6 sm:p-8 lg:col-span-7">
              <div className="flex items-baseline justify-between border-b border-[#EAECEE] pb-5">
                <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#878E9E]">
                  Example Settlement Breakdown
                </span>
                <span className="font-mono text-[12px] text-[#111318]">
                  tUSD8 · QDay Aevum
                </span>
              </div>

              <dl className="divide-y divide-[#EAECEE]">
                {FEE_BREAKDOWN_ROWS.map((row) => (
                  <div
                    key={row.label}
                    data-fee-row
                    className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <dt
                        className={cn(
                          "text-[15px]",
                          row.emphasis
                            ? "font-medium text-[#111318]"
                            : "text-[#111318]"
                        )}
                      >
                        {row.label}
                      </dt>
                      <p className="text-[13px] text-[#878E9E]">{row.note}</p>
                    </div>
                    <dd
                      className={cn(
                        "shrink-0 whitespace-nowrap font-mono tabular-nums",
                        row.emphasis
                          ? "text-[18px] font-medium text-[#111318]"
                          : "text-[15px] text-[#4F5666]"
                      )}
                    >
                      {row.amount}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
