---
name: product-context
description: Build and maintain docs/product-context.md capturing target audience (ICP), customer pains, positioning, differentiation, customer language, brand voice, and verified proof points. Use before writing landing pages, marketing copy, README positioning, or SEO audits when customer context is not yet documented.
---

# Product Context

Create and maintain a single shared customer and positioning reference at `docs/product-context.md` so `copywriting`, `copy-editing`, and `seo` stay grounded in real users instead of generic marketing assumptions.

Adapted from `coreyhaines31/marketingskills` (`product-marketing`, MIT).

## Workflow

1. **Check existing context:** If `docs/product-context.md` already exists, read it, summarize what is captured, and ask which sections need updating.
2. **If missing, default to codebase-first drafting:** Inspect `README.md`, `docs/features/`, `docs/glossary.md`, landing pages, and `package.json` to draft a grounded V1 first. Present the draft and ask the user what needs correcting or filling in (much faster than interviewing from scratch). Only run a conversational interview section-by-section if there is no codebase yet.
3. **Verify claims strictly:** Never invent user counts, metrics, testimonials, or unshipped capabilities. Mark missing evidence as `[NEED: <what>]` so future copy never fabricates proof.

## Sections to capture (`docs/product-context.md`)

Include only what genuinely applies to the product; skip irrelevant sections:

1. **Product Overview:** One-liner, 2–3 sentence explanation of what it actually does, product category (how buyers search for it), and pricing/business model.
2. **Target Audience & Jobs to Be Done:** Who specifically uses or buys this, their primary scenario, and the concrete job they hire the product to do.
3. **Problems & Switching Friction:** What frustrates them today, what they currently use instead (direct or manual workarounds), and what holds them back from switching (habit, migration risk, anxiety).
4. **Differentiation:** Specific capabilities or architectural choices alternatives lack — stated as concrete mechanisms, not adjectives.
5. **Objections & Anti-Personas:** Top 2–3 reasons a skeptical buyer hesitates, honest answers to each, and who this product is explicitly *not* built for.
6. **Customer Language:** Verbatim phrases users use to describe their problem and desired outcome, plus canonical terms to use (aligned with `docs/glossary.md`) and buzzwords to avoid.
7. **Brand Voice:** 3–4 concrete voice traits, each defined with *what it means*, *what it does not mean*, and a real sample line — plus brief tone shifts across landing pages, README/docs, and in-app errors.
8. **Verified Proof Points:** Real benchmarks, shipped metrics, named testimonials, or technical guarantees that copy is allowed to cite.
