---
name: grill-feature
description: Feature-level development interview to clarify direction, flows, architectural fit, contracts, edge cases, and scope before implementation. Use when shaping a specific feature or change before writing a spec or code.
---

# Grill Feature

Sharpen the direction of a specific feature before development begins, using the interview mechanics in `grilling` (design tree, frontier rounds, concrete recommendations, and creative alternatives).

This skill stays purely in **clarification mode**. It does not write spec files or tickets mid-interview — once understanding is shared, hand off to `to-spec` (for a durable spec in `docs/features/`) or go straight to `implement` for small, self-contained work.

## Before the first round

Silently ground yourself in existing repo context so you never ask redundant questions:

- Check `docs/glossary.md` for canonical terms
- Scan relevant `docs/adr/` decisions and related files in `docs/features/` or `docs/research/`
- Inspect the code paths and seams this feature will touch

## Dimensions to probe (skip what does not apply)

Only ask about dimensions that carry genuine uncertainty for this feature:

1. **Intent and user flow:** Who triggers it, what the happy path looks like end-to-end, and what happens in non-happy states (loading, empty, failure, retry).
2. **Architectural fit:** Which existing modules or seams it touches, and whether anything conflicts with a settled ADR. If a tension exists, call it out explicitly so the user decides whether to work within the ADR or revisit it.
3. **Contracts and state:** Inputs, outputs, data/API/event shapes, state transitions, permissions, and invariants that must never break.
4. **Edge cases and failure modes:** Concurrency, partial failures, idempotency, permissions, or tricky boundary inputs.
5. **Non-goals (out of scope):** What is deliberately excluded so execution sessions do not overbuild or drift.
6. **Verification seams:** How to prove the feature works through public interfaces (highest clean seam).

If a question about state transitions or UI feel cannot be settled reliably on paper, suggest a quick detour through `prototype`.

## Completion criterion

The session is done when the frontier is empty and nothing load-bearing is left assumed. Present a crisp recap of the settled feature direction (including any ADR tensions resolved and explicit non-goals), render an inline visual via `diagram-design` when a flow, sequence, or state diagram clarifies it better than prose, confirm shared understanding with the user, and ask whether to capture it in `docs/features/` via `to-spec` or move directly to `implement`.
