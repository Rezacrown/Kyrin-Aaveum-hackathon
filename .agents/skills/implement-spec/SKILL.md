---
name: implement-spec
description: Orchestrate parallel Antigravity subagents to implement an entire feature spec and its ticket task graph onto a single integration branch. Use when a feature in docs/features/ has multiple tickets in GitHub Issues (or .scratch/) ready to execute.
---

# Implement Spec

Orchestrate an entire feature spec from `docs/features/<slug>.md` and its associated tickets (GitHub Issues or `.scratch/<slug>/tickets/`) onto a single **integration branch** using parallel Antigravity subagents.

Treat the tickets as a **task graph** with blocking edges, not a sequential checklist. Continuously execute the ready **frontier** (all tickets whose blockers are merged).

## Communication discipline

Keep subagent prompts lean using **context pointers** (paths to `docs/features/<slug>.md`, relevant `docs/adr/`, `docs/glossary.md`, GitHub Issue numbers, and commit SHAs). Never duplicate full spec prose into subagent prompts.

## Process

### 1. Load the task graph
Read the feature spec (`docs/features/<slug>.md`), relevant `docs/adr/`, and fetch all linked tickets (`gh issue list` / `gh issue view` or `.scratch/<slug>/tickets/`). Map the blocking edges and confirm the initial ready frontier.

### 2. Optional upfront exploration
If multiple tickets touch unfamiliar areas, dispatch one read-only subagent (`invoke_subagent` with `TypeName: "explorer"`, falling back to `"research"` if unavailable) to map the exact files, seams, and test commands once. Share its concise summary path/notes with implementers so they focus purely on implementation.

### 3. Prepare the integration branch
Create and switch to an integration branch (e.g., `feat/<slug>`) from the target base branch. If the user wants a tracking PR, open a draft PR after the first ticket merges.

### 4. Dispatch frontier implementers in parallel
For each ticket in the ready frontier, dispatch an implementer subagent via `invoke_subagent` (`TypeName: "implementer"`, falling back to `"self"` if unavailable, with `Workspace: "share"` — or `"branch"` if full clone isolation is needed).

Each implementer brief must include:
- The integration branch name to base on and stay synced with
- Context pointers: ticket (`#<num>` or path), `docs/features/<slug>.md`, relevant `docs/adr/`, and `docs/glossary.md`
- Instruction to follow `implement` (using `tdd` at agreed seams, running targeted checks/tests, committing on its isolated branch)
- **Stop & Confirm escalation rule:** if the implementer discovers a conflict between existing code, the feature spec, an ADR, or the ticket, it must **stop immediately** and report the exact conflict back to you instead of improvising.

When any subagent escalates a conflict, pause affected downstream tickets, present the exact conflict to the user, and wait for confirmation before resuming.

### 5. Integrate and advance the frontier
As each implementer finishes:
1. Review its diff briefly and merge its commits onto the integration branch (rebase/merge cleanly; escalate semantic conflicts to the user rather than guessing).
2. Run the relevant build/test check on the integration branch.
3. Recompute the ready frontier and immediately dispatch newly unblocked tickets.

### 6. Final verification and closeout
Once every ticket is merged into the integration branch:
1. Run `code-review` on `base...HEAD` (Standards + Spec axes).
2. Fix genuine findings in a focused pass and run the full test/build suite.
3. Update `docs/features/<slug>.md` or `docs/adr/` if any confirmed decisions changed during execution.
4. Close/reference resolved GitHub Issues (or mark the draft PR ready for review) and clean up any temporary subagent workspaces.
