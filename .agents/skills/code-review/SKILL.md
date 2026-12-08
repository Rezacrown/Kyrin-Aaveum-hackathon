---
name: code-review
description: Two-axis parallel review of changes since a fixed point (commit, branch, tag, or merge-base) checking Standards & Craft alongside Spec & Architecture alignment. Use when reviewing a branch, PR, or completed work.
---

# Code Review

Review the diff between `HEAD` and a fixed point along two separate axes so neither masks the other:

- **Standards & Craft:** Conformance to repo coding conventions plus pragmatic code-smell judgement calls.
- **Spec & Architecture:** Fidelity to the originating feature spec (`docs/features/`), relevant ADRs (`docs/adr/`), and GitHub Issue.

Run both axes in **parallel read-only subagents** (`invoke_subagent` with `TypeName: "reviewer"`, falling back to `"research"` if unavailable) so their contexts stay clean, then present their reports side by side.

## Process

### 1. Pin the fixed point
Use the ref the user provided (branch, commit SHA, tag, `main`, `HEAD~N`). If omitted and not obvious from the current feature branch against `main`/`master`, ask.

Verify the ref resolves (`git rev-parse <ref>`) and that `git diff <ref>...HEAD` is non-empty before spawning subagents. Also capture `git log <ref>..HEAD --oneline`.

### 2. Locate spec and architecture context
Check in order:
1. Issue references in commits/branch or passed by the user (`gh issue view <num>` if available).
2. Matching spec in `docs/features/` and any `docs/adr/` touching the changed area.
3. `docs/glossary.md` for domain vocabulary.

If no spec or issue exists, skip the Spec subagent and note "No spec or issue found" in the final report.

### 3. Locate standards sources
Collect any repo coding standard docs (`AGENTS.md`, `CONTRIBUTING.md`, `CODING_STANDARDS.md`, or relevant technical skills like `structuring-frontend` / `solidity` if applicable). Combine them with [references/smell-baseline.md](references/smell-baseline.md) (repo standards always override baseline smells; skip anything linters or typecheckers already enforce).

### 4. Spawn both reviewers in parallel
Dispatch two `invoke_subagent` calls (`TypeName: "reviewer"`, or `"research"` fallback):

- **Standards & Craft Reviewer:** Provide the diff command (`git diff <ref>...HEAD`), commit log, paths to repo standard docs, and the path to [references/smell-baseline.md](references/smell-baseline.md). Ask for a concise report (under 400 words) per file/hunk distinguishing hard standard violations (citing file + rule) from pragmatic smell judgement calls, skipping linter-enforced nitpicks.
- **Spec & Architecture Reviewer:** (If spec/issue/ADR exists) Provide the diff command, commit log, and exact paths/issue contents. Ask for a concise report (under 400 words) covering: (a) missing or partial requirements, (b) unrequested scope creep, and (c) behavior or ADR mismatches — quoting the exact spec/ADR line for each finding.

### 5. Report side by side
Present both findings under `## Standards & Craft` and `## Spec & Architecture` without merging or reranking across axes. End with a one-line tally per axis noting the highest-severity issue in each (if any).
