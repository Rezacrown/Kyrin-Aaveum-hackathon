---
name: skill-craft
description: Authoring standard for Antigravity skills, AGENTS.md rules, and context pointers. Use when creating, refactoring, or auditing a skill or AGENTS.md in this repo or a bootstrapped project.
---

# Skill Craft

Standard for writing high-leverage, low-friction instructions for Antigravity agents. Aim for **compass, not handcuffs**: anchor intent, boundaries, and completion criteria while leaving room for creative engineering judgement.

## Core writing levers

1. **Context pointers do the triggering.** A skill's `description` and a line in `AGENTS.md` are always-loaded context pointers. Front-load the action/topic, state one trigger per distinct branch, and cut redundant synonyms.
2. **Respect the two budgets.**
   - **Context load** (model's window): every always-on rule and model-invoked skill description costs attention on every turn.
   - **Cognitive load** (human's memory): `disable-model-invocation: true` saves context load at the cost of the user remembering the skill exists (mitigated by `compass`).
   - Make a skill model-invoked when agents should reach it autonomously or another skill references it; mark purely manual entrypoints with `disable-model-invocation: true`.
3. **Progressive disclosure.** Keep `SKILL.md` concise and actionable. Push bulky format examples, checklists, or secondary branches into `references/*.md` linked by relative path.
4. **Clear completion criteria.** End phases on observable done states so the agent neither rushes prematurely nor loops indefinitely. Split a sequence into two skills (like `grill-feature` -> `to-spec`) when visible downstream output steps tempt the agent to rush upstream thinking.
5. **Positive steering.** State the target behavior directly ("lead with trade-offs in plain paragraphs") rather than stacking prohibitions that drag unwanted habits into attention.
6. **Single source of truth & pruning.** Never duplicate another skill's job, `AGENTS.md` rules, or facts the agent can inspect in one command (`package.json`, git state). Delete no-op sentences that merely restate default model behavior.

## Antigravity harness conventions

- **Skill layout:** `<group>/<skill-name>/SKILL.md` with YAML frontmatter (`name`, `description`, optional `disable-model-invocation: true`), plus optional `references/` or `scripts/`.
- **Grouped discovery:** Register grouped folders in `.agents/skills.json` (`entries` are scanned one level deep), or copy skills flat into `.agents/skills/<skill-name>/` when bootstrapping target repos.
- **Passive hooks:** Use `.agents/hooks.json` (`SessionStart`) for deterministic orientation (like `session-radar.mjs`), keeping hooks fast, fail-safe, and non-blocking.
- **Composable agents:** Keep specialist agents thin (`agents/<group>/<name>.md`, ~25–35 lines) with explicit `tools:`, `subagent: true`, and `mainAgent: false`. Define role, tool boundary, skill pointers, and I/O contract without hardcoding workflow pipelines or duplicating skill prose. Bootstrap installs them natively under `.agents/plugins/agentic-specialists/agents/`.
- **Subagent selection:** Prefer installed specialists (`explorer`, `researcher`, `ui-builder`, `gap-checker`, `implementer`, `reviewer`, `debugger`) when available; fall back to built-in `"research"` (codebase-only read-only) or `"self"` (network/writes/isolated workspaces).
- **Language:** Write all skills and `AGENTS.md` rules in crisp English.
