---
name: to-tickets
description: Break a feature spec or plan into vertical tracer-bullet tickets with blocking edges and publish them to GitHub Issues (with local fallback only if no GitHub remote exists). Use when turning docs/features/<slug>.md or a settled plan into actionable tasks.
---

# To Tickets

Break a feature spec, plan, or settled discussion into **vertical tracer-bullet tickets**, each declaring its **blocking edges**, and publish them as **GitHub Issues**.

Durable feature explanations live in `docs/features/<slug>.md`. Tickets stay lean and actionable — link back to the spec and relevant ADRs instead of duplicating their prose.

## Process

### 1. Gather context
Read the referenced spec (`docs/features/<slug>.md`), existing issue/PR, or conversation context. Inspect the codebase enough to spot necessary prefactoring ("make the change easy, then make the easy change") and align terms with `docs/glossary.md` and `docs/adr/`.

### 2. Draft vertical slices
Slice the work into **tracer bullets**:
- Each ticket cuts a narrow, complete path across every needed layer (schema, logic, API, UI, tests) — vertical, not horizontal by layer.
- Each completed slice is independently verifiable or demoable and sized for a single fresh session.
- Any prefactoring comes first as a blocking ticket.
- Declare explicit **Blocked by** edges; tickets with no blockers form the initial **frontier** and can run in parallel.

**Exception — wide refactors:** For mechanical changes with wide blast radius (renaming a column, retyping a shared symbol), sequence as **expand–contract**: (1) expand by adding the new form beside the old, (2) migrate callers in green batches blocked by expand, (3) contract by deleting the old form once all migrate batches finish.

### 3. Confirm breakdown with the user
Present a concise numbered list showing for each ticket: **Title**, **Blocked by**, and **What it delivers**. Ask if the granularity and blocking edges feel right before publishing.

### 4. Publish tickets
Check whether the repo has a GitHub remote (`git remote -v`) and working `gh` CLI:

- **GitHub Issues (default):** Create issues in dependency order (blockers first) via `gh issue create` so downstream tickets can reference real `#<number>` blockers. Use this lean body structure:

```markdown
## Spec & Context
- Feature spec: `docs/features/<slug>.md` (or link to relevant ADR/research)

## What to deliver
End-to-end behavior this slice makes work, from the caller/user perspective.

## Acceptance criteria
- [ ] Verifiable criterion 1
- [ ] Verifiable criterion 2

## Blocked by
- #<number> (or "None — ready to start")
```

- **Local fallback (only when no GitHub remote exists):** Write one file per ticket under `.scratch/<feature-slug>/tickets/<NN>-<slug>.md` in dependency order using the same structure. Keep `.scratch/` out of durable `docs/`.

Do not close or rewrite an existing parent issue. Avoid fragile file paths or speculative code snippets unless quoting a decision-critical type/state shape from a prototype.
