import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { KyrinPrivyProvider } from "@/integrations/privy/KyrinPrivyProvider";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Kyrin — Programmable virtual cards and merchant settlement on QDay",
    template: "%s · Kyrin",
  },
  description:
    "Accept stablecoin payments from humans and AI agents with one Charge API. Fund a non-custodial Treasury, issue scoped virtual cards with on-chain limits, and settle without gas tokens on QDay.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${dmSans.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-white text-[#111318] antialiased selection:bg-[#FFF0CE] selection:text-[#111318]">
        <KyrinPrivyProvider>{children}</KyrinPrivyProvider>
      </body>
    </html>
  );
}
