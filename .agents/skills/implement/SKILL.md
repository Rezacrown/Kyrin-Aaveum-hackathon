---
name: implement
description: Implement a GitHub Issue, ticket, or scoped feature in a single session while staying aligned with repo docs and stopping to confirm on conflicts. Use when building a single ticket or self-contained change.
---

# Implement

Execute a single GitHub Issue, ticket, or scoped feature cleanly in the current session.

## Before writing code

1. Read the relevant durable context only: the referenced `docs/features/<slug>.md`, any `docs/adr/` affecting the area, `docs/glossary.md` (if present), and the GitHub Issue (`gh issue view <num>`) if working from a ticket.
2. Consult relevant technical skills when touching their domain (`codebase-design` for module/seam shape, `tdd` for test-first slices, `structuring-frontend` for frontend layers, `solidity`/`privy` for Web3).

## While building

- You have full freedom on implementation details inside the agreed contracts and seams.
- **Stop & Confirm Gate:** If existing code, `docs/features/`, `docs/adr/`, or the GitHub Issue contradict each other — or if an unstated ambiguity changes behavior — stop immediately, state the exact conflict, and ask the user how to proceed. Do not silently work around it.
- Prefer `tdd` at the agreed public seams where tests provide real leverage.
- Run typechecking and targeted single-file tests regularly while iterating, then run the full relevant test/build suite once before finishing.

## Closing out

1. Run `code-review` on your diff against the base branch/commit to check both Standards and Spec alignment.
2. Address genuine findings, then commit cleanly on the current branch.
3. If the user confirmed a spec or architecture change during implementation, update the corresponding `docs/features/` or `docs/adr/` file in the same change so future sessions stay in sync.
