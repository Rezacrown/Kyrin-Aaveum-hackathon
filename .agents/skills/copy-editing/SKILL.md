---
name: copy-editing
description: Edit, tighten, proofread, and remove AI slop from existing landing pages, READMEs, documentation, or UI copy without rewriting from scratch or erasing the author's voice. Use when polishing or auditing existing user-facing text.
---

# Copy Editing

Tighten and de-slop existing user-facing copy (landing pages, READMEs, docs, UI strings) through focused passes while preserving the author's real intent and voice.

Adapted from `coreyhaines31/marketingskills` (`copy-editing`, MIT) and `unslop-seo`.

## 1. Pick the edit mode first

Read `docs/product-context.md` (if present) and verify product facts against the codebase before changing wording. Then classify the request:

- **Point edit** (e.g., *"fix this headline"*, *"tighten this paragraph"*): skip the full sweeps. Change only the requested lines plus minimal surrounding fit, explain why briefly, and return the rest untouched.
- **Voice-preserving polish** (existing draft has real opinions or tone): run the sweeps below while keeping the author's vocabulary and argument intact. Apply the **leave-it-alone test**: revert any edit that is merely different rather than measurably clearer.
- **Full de-slop pass** (AI-generated or generic buzzword draft): ground every claim in the codebase first, then run all sweeps.

## 2. Focused editing sweeps

Run each lens cleanly so one dimension does not hide another:

1. **Fact & Codebase Grounding:** Check every product claim, feature name, pricing note, or metric against actual code/docs. Replace vague adjectives (*"seamless", "blazing-fast"*) with concrete mechanisms. Delete or flag unsupported claims with `[NEED: <evidence>]` (inside HTML/MDX comments if the file deploys directly).
2. **Clarity & Structure:** Cut throat-clearing intros, split sentences trying to make two points, convert passive voice to active voice naming the actor, and make sure headings are concrete and sentence-case (no restated bullet labels like `"**Speed:** Speed is fast because..."`).
3. **Customer Focus ("So What?"):** For every feature statement, ask *"so what does that change for the reader?"* Connect capabilities to real user outcomes and keep the reader (`you`) as the subject.
4. **Proof & Competitor-Swap Test:** Delete or rewrite any sentence a competitor could paste onto their site unchanged. Replace vague social proof (*"trusted by teams"*) with concrete specifics or flag what proof is missing.
5. **Plain English & Voice Consistency:** Keep one consistent register and one canonical term per concept (no synonym cycling). Swap pompous phrasing for plain English (`utilize`/`leverage` -> `use`, `facilitate` -> `help`, `in order to` -> `to`, `additional` -> `more`, `commence` -> `start`, `serves as`/`boasts` -> `is`/`has`, `numerous` -> `many`, `currently` -> `now`).
6. **AI-Tells Cleanup:** Strip contrast reveals (*"It's not X, it's Y"*), negation lists (*"No X, no Y, no Z"*), trailing `-ing` pile-ons, self-answered questions (*"The result? ..."*), stock openers, exclamation points, decorative heading emojis, and em dashes in short copy. Vary sentence length so cadence reads naturally. (Consult `copywriting`'s `references/ai-tells.md` for the full pattern list.)

## Output

Edit target files in place when asked to clean up repo files, and return a short summary of what was tightened (grounded claims, slop removed, and any open `[NEED: ...]` items).
