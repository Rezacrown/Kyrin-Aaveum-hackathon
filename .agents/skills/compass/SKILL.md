---
name: compass
description: Lightweight skill router showing which skill fits the current situation across Standard, Workflow, and Technical categories.
disable-model-invocation: true
---

# Compass

Orientation map over the skills in this suite. Every skill is **opt-in and composable** — jump directly to what helps now, and skip anything that adds ceremony without value.

Before describing a skill's exact procedure or advising to skip a step, read that skill's `SKILL.md`.

## Natural flow (idea -> shipped)

1. **System shape & shared terms** -> `grill-architecture`
   Main Agent session for boundaries, stack trade-offs, `docs/glossary.md`, and sparing `docs/adr/` entries. Combine with `web3-architecture-grill` for Web3 protocols.
2. **Feature direction** -> `grill-feature`
   Clarify user flows, architectural fit, contracts/state, edge cases, non-goals, and verification seams before coding. Pure discussion — never rushes into writing files.
3. **Need a runnable answer or deeper information?**
   - Throwaway logic/UI experiment -> `prototype`
   - Background research on any topic (facts, opinions, context) -> `research` (saves to `docs/research/<slug>.md` when project-relevant)
4. **Record durable feature knowledge** -> `to-spec`
   Synthesizes settled discussion into `docs/features/<slug>.md` (no new interview).
5. **Break into actionable work** -> `to-tickets`
   Vertical tracer-bullet slices with blocking edges published to **GitHub Issues** (each linking back to `docs/features/`).
6. **Build**
   - Single ticket or small change -> `implement`
   - Multi-ticket feature task graph in parallel -> `implement-spec`
   Both follow the **Stop & Confirm Gate** on any spec/ADR/code/issue conflict, and draw on `tdd` and `codebase-design` where useful.
7. **Review** -> `code-review`
   Parallel two-axis diff review: Standards & Craft alongside Spec & Architecture alignment.

## Standalone & on-ramps

- **Explain a system, flow, sequence, or state visually** -> `diagram-design` (renders editorial HTML+SVG inline in Antigravity)
- **Stress-test any plan or decision** -> `grilling`
- **Hard bug, flake, or perf regression** -> `diagnosing-bugs`
- **Switch sessions mid-flight** -> `handoff` (ephemeral pointers only, never duplicates `docs/`)

## Technical skills (plug in by domain)

- **Engineering craft:** `codebase-design` (deep modules & seams), `diagram-design` (editorial HTML+SVG visuals), `tdd` (vertical red-green slices), `prototype`
- **Frontend:** `structuring-frontend` (5-layer modular architecture)
- **Marketing & Copy:** `product-context` (`docs/product-context.md`), `copywriting` (landing/README/UI copy, zero AI slop), `copy-editing` (tighten & de-slop), `seo` (CRO, technical/AI SEO, Next.js & frontend metadata)
- **Web3:** `web3-architecture-grill`, `solidity`, `privy`

## Composable core agents (`agents/core/`)

Workflow-agnostic specialists you can combine in any order (e.g., UI-first mock -> gap check -> production integration):

- **Recon & research:** `explorer` (read-only codebase map), `researcher` (web + URL/repo primary-source research)
- **UI-first & alignment:** `ui-builder` (clickable mock UI behind clean adapter seams), `gap-checker` (read-only diff between UI mock vs. spec/ADR or issues vs. code)
- **Production & quality:** `implementer` (scoped production code & integration, dynamically adopts domain skills from the brief), `reviewer` (read-only diff audit), `debugger` (red-loop root-cause isolation)

## Standard & meta

- **Bootstrap a repo (local or remote agent)** -> `project-init`
- **Create or refine a skill / `AGENTS.md`** -> `skill-craft`
