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

const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
const SITE_URL =
  rawAppUrl && /^https?:\/\//.test(rawAppUrl)
    ? rawAppUrl
    : "https://kyrin.rezacrown.fun";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Kyrin — Virtual Cards for Humans & AI Agents on QDay Aevum",
    template: "%s · Kyrin",
  },
  description:
    "Pool tUSD8 in a non-custodial Treasury, issue capped virtual cards for humans and AI agents, verify merchant @handles, and settle gaslessly on QDay Aevum.",
  applicationName: "Kyrin",
  keywords: [
    "Kyrin",
    "QDay Aevum",
    "Chain 44005",
    "virtual cards",
    "AI agent payments",
    "HTTP 402",
    "x402",
    "Confirmation of Payee",
    "gasless payments",
    "EIP-3009",
    "EIP-712",
    "tUSD8",
  ],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/icon.svg",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Kyrin",
    title: "Kyrin — Virtual Cards for Humans & AI Agents on QDay Aevum",
    description:
      "One shared non-custodial tUSD8 Treasury, scoped Human & Agent virtual cards, @handle Confirmation of Payee, and 0 tQDAY gas settlement live on QDay Aevum (44005).",
    images: [
      {
        url: "/brand/kyrin-mascot.png",
        alt: "Kyrin mascot holding a programmable virtual card",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kyrin — Virtual Cards for Humans & AI Agents on QDay Aevum",
    description:
      "Pooled tUSD8 Treasury, on-chain card limits, @handle CoP, and gasless Hosted Checkout + HTTP 402 on QDay Aevum (Chain 44005).",
    images: ["/brand/kyrin-mascot.png"],
  },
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
