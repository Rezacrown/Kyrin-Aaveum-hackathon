import Link from "next/link";
import { KyrinLogoMark } from "@/components/ui/KyrinLogo";

export function CheckoutShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="kyrin-sunlit-hero min-h-screen bg-white text-[#111318]">
      <header className="border-b border-[#EAECEE] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[980px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[#111318] transition-opacity hover:opacity-80"
            >
              <KyrinLogoMark size={24} />
              <span className="font-display text-[18px] font-semibold tracking-[-0.035em]">
                kyrin
              </span>
            </Link>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#878E9E]">
              Hosted Checkout
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 font-mono text-[11px] text-[#4F5666] sm:inline-flex">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#15803D]"
              />
              QDay Aevum · 44005
            </span>
            <Link
              href="/wallet"
              className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#111318] hover:bg-[#FFFCEB]"
            >
              Wallet
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[980px] px-5 py-10 sm:px-8 sm:py-14">
        {children}
      </main>
    </div>
  );
}
