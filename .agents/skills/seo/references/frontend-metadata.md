# Frontend Metadata & SEO Implementation Patterns

Concrete framework patterns so SEO recommendations turn straight into clean production code.

## 1. Next.js App Router (Recommended Defaults)

### Root layout (`app/layout.tsx`)
Always set `metadataBase` so relative OpenGraph/Twitter image paths resolve to absolute URLs (Next.js requires this for social crawlers).

```tsx
import type { Metadata } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://example.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Product Name — Clear 5-second positioning",
    template: "%s | Product Name",
  },
  description: "Specific description of what the product does and for whom (140-160 chars).",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Product Name",
    title: "Product Name — Clear 5-second positioning",
    description: "Specific description for link previews.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Product Name preview" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Product Name — Clear 5-second positioning",
    description: "Specific description for X/Twitter link previews.",
    images: ["/og.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};
```

### Dynamic routes (`app/<route>/[slug]/page.tsx`)
Use `generateMetadata` and share data fetching via React `cache()` so page render and metadata do not double-fetch:

```tsx
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getItem(slug);
  if (!item) return { robots: { index: false, follow: false } };

  return {
    title: item.title,
    description: item.summary,
    alternates: { canonical: `/items/${slug}` },
    openGraph: {
      title: item.title,
      description: item.summary,
      url: `/items/${slug}`,
    },
  };
}
```

### Built-in App Router metadata files
- **`app/robots.ts`**: return `{ rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard/"] }, sitemap: `${SITE_URL}/sitemap.xml` }`.
- **`app/sitemap.ts`**: return `MetadataRoute.Sitemap` listing canonical public URLs with real `lastModified` dates (exclude private/auth routes and `noindex` pages).
- **`app/opengraph-image.tsx`** (optional): dynamic `ImageResponse` (1200×630) when per-page OG cards add value; otherwise a crisp static `public/og.png` (`1200x630`) is simpler and faster.
- **Noindex staging/preview environments:** check `process.env.VERCEL_ENV !== "production"` (or equivalent) to return `robots: { index: false, follow: false }` on preview deployments.

### Safe JSON-LD in Next.js / React
Escape `<` characters (`\u003c`) to prevent `</script>` XSS injection when serializing dynamic data:

```tsx
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Product Name",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description: "Concise factual description matching visible page copy.",
};

<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{
    __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
  }}
/>
```

## 2. Other Frontend Frameworks

- **Astro:** Centralize a `<BaseHead title description canonical ogImage />` component inside your root layout, emit `canonical` from `new URL(Astro.url.pathname, Astro.site)`, configure `site` in `astro.config.*`, and add `@astrojs/sitemap`.
- **Remix / React Router v7:** Export a route `meta` function returning `{ title }`, `{ name: "description", content }`, `{ property: "og:*", content }`, and `{ tagName: "link", rel: "canonical", href }`.
- **SvelteKit:** Render `<svelte:head>` per route with reactive `<title>`, `<meta name="description">`, `<link rel="canonical">`, and OG/Twitter tags using SSR load data.
- **Vite / Pure CSR SPA (React/Vue without SSR):**
  - Static tags in `index.html` cover the root route for crawlers and social unfurlers (Slack/X/Discord/Telegram bots rarely execute client JS for OG tags).
  - If the site has multiple public landing/marketing routes that need search indexing or per-route OG previews, flag this early and recommend prerendering (e.g., Vite SSG/prerender, Astro, or Next.js) rather than relying solely on client-side `document.title` updates.

## 3. Common Metadata Bugs to Catch

- Missing `metadataBase` in Next.js (causes relative `/og.png` to resolve to `localhost:3000` or fail social unfurls).
- Duplicate or missing `<h1>` across layout + page components.
- Staging/preview subdomains accidentally indexed by Google (missing `noindex` guard).
- Marketing pages marked `"use client"` at the page root when only one interactive widget needs client state — keep page shells as Server Components so initial HTML carries full copy and metadata.
- OG image missing, broken path, or wrong aspect ratio (standard is `1200x630`, < 1MB PNG/WebP/JPEG).
