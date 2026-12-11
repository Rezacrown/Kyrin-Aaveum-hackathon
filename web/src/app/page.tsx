import type { Metadata } from "next";
import { LandingPage } from "@/modules/landing";

const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
const SITE_URL =
  rawAppUrl && /^https?:\/\//.test(rawAppUrl)
    ? rawAppUrl
    : "https://kyrin.rezacrown.fun";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Kyrin",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description:
    "Virtual cards for humans and AI agents on QDay Aevum (Chain 44005) with pooled non-custodial tUSD8 Treasury, on-chain spend caps, @handle Confirmation of Payee, and gasless HTTP 402 checkout.",
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <LandingPage />
    </>
  );
}
