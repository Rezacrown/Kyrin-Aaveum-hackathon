---
name: project-init
description: Initialize a target repository with the appropriate skill groups, AGENTS.md guidelines, optional SessionStart radar hook, and docs/ vs GitHub Issues conventions. Use when bootstrapping a new project or setting up a repo for remote agents.
disable-model-invocation: true
---

# Project Init

Bootstrap a repository so local and remote Antigravity sessions share one clean setup without manual ceremony.

## Process

### 1. Inspect the target repo
Check what already exists before changing anything:
- Tech stack signals (`package.json`, `next.config.*`, `foundry.toml`, `hardhat.config.*`, `Cargo.toml`, `pyproject.toml`, etc.)
- Git state & remote (`git rev-parse --show-toplevel`, `git remote -v`, and whether `gh auth status` succeeds)
- Existing `AGENTS.md`, `.agents/skills/`, `.agents/hooks.json`, and `docs/` folders

### 2. Recommend setup and confirm
Present a brief summary of what was detected and propose:
- **Skill groups to include:** Always include `standard`, `workflow`, and `engineering`; add `frontend` if UI/React/Next/web frontend is detected; add `marketing` if the project ships a public landing page, README positioning, or SEO metadata; add `web3` if smart contracts, Solidity, Privy, or blockchain deps are detected.
- **Specialist agents:** Install `core` composable subagents (`explorer`, `researcher`, `ui-builder`, `gap-checker`, `implementer`, `reviewer`, `debugger`) into `.agents/plugins/agentic-specialists/` by default (skip with `--no-agents` if not wanted).
- **Hooks:** Install the passive `SessionStart` radar hook (`.agents/hooks.json` + `.agents/scripts/session-radar.mjs`) unless the user prefers without it.
- **`AGENTS.md`:** Install directly if missing; if an `AGENTS.md` already exists, propose merging only the missing sections (Communication, Shared Knowledge vs. Work Tracking, Discussion vs. Execution) without clobbering existing project rules.
- **Knowledge & work tracking:** Confirm durable knowledge goes lazily under `docs/` (`glossary.md`, `adr/`, `features/`, `research/`) and actionable tickets go to GitHub Issues (or `.scratch/` fallback if there is no GitHub remote). Do not create empty placeholder files under `docs/`.

Wait for the user's quick confirmation before writing.

### 3. Apply and verify
- Run `scripts/bootstrap.mjs <target-repo> --groups <selected>` (if bootstrapping from a clone of `agentic-skills`) or copy the selected skill folders directly into `.agents/skills/<skill-name>/` as regular files (never symlinks).
- Verify each installed skill has `.agents/skills/<skill-name>/SKILL.md` and that `node .agents/scripts/session-radar.mjs` returns valid JSON (`{}` or `injectSteps`).
- If preparing for a remote agent, stage and commit `.agents/` and `AGENTS.md` (only commit after confirming with the user if other uncommitted files exist).
