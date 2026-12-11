"use client";

import { useState } from "react";

export function BentoShowcaseSection() {
  const [merchantHandle, setMerchantHandle] = useState("rezacrown");
  const cleanHandle = merchantHandle.trim() || "rezacrown";

  return (
    <section
      id="showcase"
      className="border-b border-[#EAECEE] bg-[#FAFAFA] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="max-w-[640px]">
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#878E9E]">
            Product Surfaces
          </p>
          <h2 className="mt-3 font-display text-[32px] font-normal leading-[1.08] tracking-[-0.035em] text-[#111318] sm:text-[44px]">
            Built around clear math, verifiable payees, and readable ledgers.
          </h2>
        </div>

        {/* Asymmetric Full-Light Bento Grid (Zero pastel badges, zero Lucide clutter) */}
        <div
          data-bento-grid
          className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          {/* Tile 1 (Wide 7 cols): Verified Hosted Checkout + Checkout Illustration */}
          <article
            data-bento-tile
            className="flex flex-col justify-between gap-8 overflow-hidden rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8 lg:col-span-7"
          >
            <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                  Hosted Checkout
                </p>
                <h3 className="mt-2 font-display text-[24px] font-normal tracking-[-0.03em] text-[#111318]">
                  Verify the merchant before signing.
                </h3>
                <p className="mt-2.5 text-[15px] leading-[1.6] text-[#4F5666]">
                  Merchant quotes bind recipient, subtotal, and expiry via
                  EIP-712 against MerchantRegistry. Try typing a handle below.
                </p>

                {/* Minimal inline handle preview */}
                <label
                  htmlFor="bento-handle-input"
                  className="mt-4 inline-flex items-center border-b border-[#D5DBE3] pb-1.5 font-mono text-[13px] transition-colors focus-within:border-[#111318]"
                >
                  <span className="text-[#878E9E]">kyrin.rezacrown.fun · @</span>
                  <input
                    id="bento-handle-input"
                    type="text"
                    value={merchantHandle}
                    onChange={(e) =>
                      setMerchantHandle(
                        e.target.value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 18)
                      )
                    }
                    placeholder="rezacrown"
                    aria-label="Preview verified merchant handle"
                    className="w-32 bg-transparent font-mono text-[13px] font-medium text-[#111318] focus:outline-none"
                  />
                </label>
              </div>

              <div
                data-illustration-drift
                className="flex items-center justify-center sm:col-span-5"
              >
                <img
                  src="/brand/illustrations/checkout.png"
                  alt="Editorial isometric illustration of Kyrin checkout terminal and receipt"
                  className="h-36 w-auto object-contain sm:h-40"
                />
              </div>
            </div>

            {/* Clean Hairline Checkout Breakdown Surface */}
            <div className="rounded-[18px] border border-[#EAECEE] bg-[#FAFAFA] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECEE] pb-3">
                <span className="font-mono text-[12px] text-[#111318]">
                  @{cleanHandle} · Verified CoP
                </span>
                <span className="font-mono text-[12px] text-[#878E9E]">
                  /pay/chg_8f2a
                </span>
              </div>
              <dl className="mt-3 space-y-2 text-[14px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#4F5666]">Subtotal</dt>
                  <dd className="font-mono tabular-nums text-[#111318]">
                    10.00 tUSD8
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#4F5666]">Platform fee (0.50%)</dt>
                  <dd className="font-mono tabular-nums text-[#111318]">
                    0.05 tUSD8
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#4F5666]">Network gas</dt>
                  <dd className="font-mono tabular-nums text-[#15803D]">
                    0.00 tQDAY
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-[#EAECEE] pt-2.5 font-medium text-[#111318]">
                  <dt>Total debited</dt>
                  <dd className="font-mono text-[15px] tabular-nums">
                    10.05 tUSD8
                  </dd>
                </div>
              </dl>
            </div>
          </article>

          {/* Tile 2 (5 cols): AI Agent HTTP 402 / x402 */}
          <article
            data-bento-tile
            className="flex flex-col justify-between gap-6 overflow-hidden rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8 lg:col-span-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                Agentic Commerce · HTTP 402
              </p>
              <h3 className="mt-2 font-display text-[24px] font-normal tracking-[-0.03em] text-[#111318]">
                Bounded autonomy for AI agents.
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-[#4F5666]">
                Agents resolve HTTP 402 challenges with a zero-custody{" "}
                <code className="font-mono text-[13px] text-[#111318]">
                  KYRIN_AGENT_KEY
                </code>{" "}
                constrained by on-chain limits.
              </p>
            </div>

            <div
              data-illustration-drift
              className="flex items-center justify-center py-1"
            >
              <img
                src="/brand/illustrations/agent.png"
                alt="Editorial isometric illustration of Kyrin mascot inserting a virtual card into an AI node"
                className="h-40 w-auto object-contain"
              />
            </div>

            <ol className="space-y-2 border-t border-[#EAECEE] pt-4 font-mono text-[12px]">
              <li className="flex items-center justify-between gap-3 text-[#4F5666]">
                <span>1. GET /v1/market-feed</span>
                <span className="text-[#878E9E]">402 Required</span>
              </li>
              <li className="flex items-center justify-between gap-3 text-[#4F5666]">
                <span>2. Sign CardSpendIntent</span>
                <span className="kyrin-paper-highlight-soft font-mono text-[11px]">
                  0.50 tUSD8
                </span>
              </li>
              <li className="flex items-center justify-between gap-3 text-[#111318]">
                <span>3. CardVault.settleCharge</span>
                <span className="text-[#15803D]">200 Settled</span>
              </li>
            </ol>
          </article>

          {/* Tile 3 (5 cols): Non-Custodial Shared Treasury */}
          <article
            data-bento-tile
            className="flex flex-col justify-between gap-6 overflow-hidden rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8 lg:col-span-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                Shared Treasury · CardVault
              </p>
              <h3 className="mt-2 font-display text-[24px] font-normal tracking-[-0.03em] text-[#111318]">
                One pool, zero custody lock-in.
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-[#4F5666]">
                Balances are keyed by owner and token address inside CardVault.
                Cards only define spending rules against your shared balance.
              </p>
            </div>

            <div
              data-illustration-drift
              className="flex items-center justify-center py-1"
            >
              <img
                src="/brand/illustrations/treasury.png"
                alt="Editorial isometric illustration of Kyrin mascot next to a stablecoin Treasury vault"
                className="h-40 w-auto object-contain"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-[#EAECEE] pt-4">
              <div>
                <p className="font-mono text-[11px] text-[#878E9E]">
                  OWNER POOL
                </p>
                <p className="mt-1 font-mono text-[16px] font-medium tabular-nums text-[#111318]">
                  250.00 tUSD8
                </p>
              </div>
              <div className="border-l border-[#EAECEE] pl-4">
                <p className="font-mono text-[11px] text-[#878E9E]">
                  ESCAPE HATCH
                </p>
                <p className="mt-1 font-mono text-[13px] text-[#111318]">
                  withdrawTreasury()
                </p>
              </div>
            </div>
          </article>

          {/* Tile 4 (Wide 7 cols): Money Flow Ledger */}
          <article
            data-bento-tile
            className="flex flex-col justify-between gap-8 overflow-hidden rounded-[24px] border border-[#E8EBEF] bg-white p-6 sm:p-8 lg:col-span-7"
          >
            <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#878E9E]">
                  Money Flow Tracker
                </p>
                <h3 className="mt-2 font-display text-[24px] font-normal tracking-[-0.03em] text-[#111318]">
                  Every settled charge and declined attempt in one ledger.
                </h3>
                <p className="mt-2.5 text-[15px] leading-[1.6] text-[#4F5666]">
                  Track capital from Treasury through Human and Agent cards with
                  human-readable decline reasons instead of raw revert data.
                </p>
              </div>

              <div
                data-illustration-drift
                className="flex items-center justify-center sm:col-span-5"
              >
                <img
                  src="/brand/illustrations/ledger.png"
                  alt="Editorial isometric illustration of Kyrin mascot inspecting a layered financial ledger"
                  className="h-36 w-auto object-contain sm:h-40"
                />
              </div>
            </div>

            {/* Crisp Hairline Ledger Table */}
            <div className="overflow-x-auto rounded-[18px] border border-[#EAECEE] bg-[#FAFAFA]">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#EAECEE] font-mono text-[11px] uppercase tracking-[0.08em] text-[#878E9E]">
                    <th className="px-4 py-3 font-medium">Payee</th>
                    <th className="px-4 py-3 font-medium">Card</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECEE] font-mono text-[12px]">
                  <tr className="bg-white">
                    <td className="whitespace-nowrap px-4 py-3 text-[#111318]">
                      @{cleanHandle}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#4F5666]">
                      Human · 4092
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#15803D]">
                      SETTLED
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[#111318]">
                      -10.05 tUSD8
                    </td>
                  </tr>
                  <tr className="bg-white">
                    <td className="whitespace-nowrap px-4 py-3 text-[#111318]">
                      @{cleanHandle}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#4F5666]">
                      Agent · 2869
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#15803D]">
                      SETTLED
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[#111318]">
                      -0.50 tUSD8
                    </td>
                  </tr>
                  <tr className="bg-[#FAFAFA]">
                    <td className="whitespace-nowrap px-4 py-3 text-[#111318]">
                      @unknown-api
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#4F5666]">
                      Agent · 2869
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#B91C1C]">
                      DECLINED · DailyLimitExceeded
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[#878E9E]">
                      0.00 tUSD8
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
