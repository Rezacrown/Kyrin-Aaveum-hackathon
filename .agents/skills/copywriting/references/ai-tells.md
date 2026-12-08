# AI Tells Blacklist & Rewrite Rules

Patterns that signal machine-generated copy. Buyers and developers spot these immediately and stop trusting the claims around them.

## Structural Patterns (Hard Bans)

1. **Contrast reveals ("It's not X, it's Y").**
   Variants: *"Not just X, but Y"*, *"Not because X. Because Y."*, *"This isn't X. This is Y."*, *"Less X, more Y."*, *"X? Think again."*
   -> **Fix:** State Y directly with the concrete reason or mechanism.
2. **Negation lists ("No X, no Y, no Z").**
   Variants: *"No X. No Y. Just Z."*, *"Without X, without Y."*, *"Zero X, zero Y."*
   -> **Fix:** Describe what *does* happen in concrete order. State one genuine absence once near a CTA if it removes real friction (*"No credit card required"*).
3. **Trailing pile-ons.**
   A complete claim followed by tacked-on clauses (*"...syncs automatically, ensuring nothing slips through the cracks, streamlining collaboration"*).
   -> **Fix:** End the sentence at the main claim. Give a second fact its own short sentence.
4. **Self-answered rhetorical questions & colon reveals.**
   *"The result? 3x faster."* *"The catch? There isn't one."* *"The best part: it learns."*
   -> **Fix:** Delete the setup and state the fact directly. (Real FAQ questions and reader-voice questions like *"Need to share a trace?"* are fine.)
5. **Stock openers & fake-profound closers.**
   Ban: *"In today's fast-paced world"*, *"Whether you're a solo founder or Fortune 500"*, *"Here's the thing:"*, *"Say goodbye to"*, *"Unlock the power of"*, *"X, reimagined"*, *"In this guide, we'll explore"*, *"Let's dive in"*, *"Because growth shouldn't wait."*
   -> **Fix:** Start directly with the reader's problem or concrete behavior; end on the final concrete point or CTA.
6. **Em dashes in short copy.**
   Zero em dashes (`—`) in headlines, subheads, CTAs, UI microcopy, or social hooks. Use a period, comma, or colon. Keep rare even in long copy.

## Frequency Caps & Vocabulary Cleanup

- **Fragment drumbeat (cap: 1 per section):** Cut *"Simple. Fast. Done."* chains into one concrete sentence.
- **Reflexive triplets (cap: 1 per section):** Don't pad two real points into three (*"fast, secure, and scalable"*). State the concrete truth instead.
- **Puffery & AI vocabulary (replace with mechanism or plain word):**
  - Cut: `delve`, `pivotal`, `tapestry`, `landscape`, `testament`, `underscore`, `foster`, `interplay`, `intricate`, `vibrant`, `showcase`, `paradigm`, `bedrock`, `substrate`, `flywheel`, `nexus`, `blazing-fast`, `groundbreaking`, `game-changing`, `cutting-edge`, `revolutionary`, `world-class`, `next-generation`, `seamless`, `robust`, `effortless`, `streamline`, `empower`.
  - Plain verbs: `utilize` / `leverage` -> `use`; `facilitate` -> `help`; `commence` -> `start`; `serves as` / `boasts` -> `is` / `has` or an active verb; `in order to` -> `to`; `due to the fact that` -> `because`.
- **No synonym cycling:** Pick one clear noun (`the CLI`, `the workspace`) and reuse it instead of rotating four aliases on the same page.
- **No false ranges:** Cut *"from startups to enterprises"* unless describing a real continuum; name the actual audience.
- **No exclamation points** in product/developer copy and no decorative emojis in headings or bullet labels.

## Quick Self-Check Before Delivering

1. Scan for banned structural patterns (contrast reveals, negation triplets, trailing `-ing` clauses, stock openers, em dashes in short copy).
2. Read every sentence over 20 words — split or tighten anything trying to make two points at once.
3. Run the competitor-swap test on the hero and each section heading.
4. Check every number or claim against the codebase or `docs/product-context.md`; flag missing proof with `[NEED: ...]`.
