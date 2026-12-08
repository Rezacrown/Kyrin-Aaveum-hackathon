---
name: to-spec
description: Synthesize a settled discussion into a durable feature specification in docs/features/<slug>.md. Use after grill-feature or a design discussion when the feature direction is clear and ready to be recorded for future sessions.
---

# To Spec

Synthesize the current conversation and codebase understanding into a durable feature spec at `docs/features/<slug>.md`. Do **not** run a new interview — synthesize what is already settled, and flag only genuine gaps if any remain.

This skill owns **durable feature knowledge** (`docs/features/`). Actionable task breakdown belongs to `to-tickets` (GitHub Issues).

## Process

1. **Align with repo knowledge:** Verify terminology against `docs/glossary.md` and ensure the spec respects relevant ADRs in `docs/adr/` (reference them by path when relevant).
2. **Confirm testing seams:** Identify the highest, cleanest seams at which the feature will be verified (preferring existing seams over new ones; consult `codebase-design` vocabulary if seam placement is subtle). Quickly confirm these seams with the user if not already agreed.
3. **Write `docs/features/<slug>.md`:** Create `docs/features/` lazily if missing. Include only the sections that carry real signal for this feature — omit boilerplate sections that add nothing.

## Spec shape (`docs/features/<slug>.md`)

```markdown
# <Feature Name>

## Context & Goal
What problem this solves and the intended behavior from the user's perspective. Link related ADRs (`docs/adr/...`) or research (`docs/research/...`) if relevant.

## Behavior & Flows
Concrete end-to-end scenarios, key user/system flows, and important non-happy states (errors, empty, retries, edge cases).

## Contracts & Decisions
Settled behavioral and technical decisions: affected modules and interfaces, schemas/API/event contracts, state transitions, invariants.
Avoid brittle file paths or implementation snippets — exception: inline a trimmed prototype snippet (state machine, schema, type shape) when prose would lose precision.

## Verification Seams
What makes a good test for this feature (external behavior at public seams), which seams are tested, and any prior art in the codebase.

## Out of Scope
Explicit non-goals so execution sessions do not overbuild.
```

## Updating an existing spec

If `docs/features/<slug>.md` already exists and a new decision supersedes part of it, update it cleanly in place so every future session reads one accurate source of truth.
