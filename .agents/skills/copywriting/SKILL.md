---
name: copywriting
description: Write customer-focused, natural copy for landing pages, heroes, pricing, feature sections, GitHub READMEs, and in-app UI microcopy without AI slop or hype. Use when creating or rewriting user-facing product text.
---

# Copywriting

Write clear, specific, customer-focused copy grounded in how the product actually works — zero marketing buzzwords, zero clickbait hype, zero AI tells.

Adapted from `coreyhaines31/marketingskills` (`copywriting`, MIT) and codebase-grounding patterns from `unslop-seo`.

## 1. Ground in reality first

Before drafting a single line:
- Read `docs/product-context.md` (if present), relevant `docs/features/`, `docs/glossary.md`, and the actual codebase/UI routes so every claim matches real behavior.
- If the target audience, single primary action, or differentiator is still unclear, ask 2–3 crisp questions rather than inventing generic positioning.
- **Claims must be supportable.** Never fabricate numbers, logos, testimonials, or unshipped capabilities. When a requested claim lacks evidence, decline it clearly, offer the closest supportable wording, and name the exact proof that would unlock the original (`[NEED: <evidence>]`).

## 2. Diagnose the input first

Match your scope to what the user gave you:

| Situation | Input | Action |
|---|---|---|
| **A. Blank or slop** | Short prompt or generic buzzword draft | Build the argument from real product facts and customer pain. Latitude on angle, never on facts. |
| **B. Real voice present** | Draft with an authentic opinion, angle, or vocabulary | Preserve the author's voice, priorities, and words; sharpen buried leads, vague lines, and AI tells. |
| **C. Point edit** | "Fix this headline" / "tighten this paragraph" | Edit only what was asked (plus minimal surrounding fit). Leave the rest untouched. |

## 3. Match the surface

- **Landing page / Hero / Pricing / Features:** Lead with the reader's friction and concrete outcome, not the company name. State what the product is, who it is for, and the mechanism that solves the problem, followed by one clear, value-specific CTA (*"Start with 1 API call"*, not *"Get Started"*).
- **GitHub README / Public Docs:** Orient a developer in 10 seconds: what it does, why it exists, how to run it, and how it is structured. Skip promotional padding completely.
- **UI Microcopy (buttons, empty states, errors, onboarding):** Short, active, and literal. Name the next concrete action (*"Add webhook endpoint"*, not *"Begin your journey"*).

## 4. Drafting rules & anti-slop discipline

Consult [references/ai-tells.md](references/ai-tells.md) before delivering. Hold every line to these gates:

1. **Mechanism over adjectives:** Replace feeling words (*blazing-fast, seamless, robust, enterprise-grade, effortless*) with what the code actually does or a real measured number.
2. **Three-question gate:** (a) Can the reader picture it? (b) Is it falsifiable/concrete? (c) Does it fail the **competitor-swap test** (could a rival paste this sentence unchanged)? If a line fails, rewrite from facts or mark `[NEED: ...]`.
3. **Ration the punch:** Keep most lines plain, declarative, and specific. Allow only 1–2 punchy moments per page (typically headline and one key callout); stacked clever lines read as AI.
4. **Customer subject, varied cadence:** Make the user the grammatical subject (`you` / their workflow), keep one canonical noun instead of synonym cycling, and vary short declarative sentences with medium explanations.
5. **Decompose and lock (for full pages):** Draft key units (headline, subhead, primary CTA, section headings) intentionally and offer 2–3 distinct headline/CTA options when the angle is still open.
