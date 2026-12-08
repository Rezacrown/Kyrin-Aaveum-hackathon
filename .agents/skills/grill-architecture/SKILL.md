---
name: grill-architecture
description: System-level architecture and domain design interview for a Main Agent session. Use when shaping system boundaries, tech stack trade-offs, cross-cutting conventions, domain terminology, or deciding what belongs in docs/glossary.md and docs/adr/.
---

# Grill Architecture

Run a system-level design interview using the mechanics in the `grilling` skill (design tree, frontier rounds, facts looked up by you, decisions made by the user) while keeping durable system knowledge current across sessions.

For Web3 protocols, smart contract topology, or on-chain vs. off-chain boundaries, combine with `web3-architecture-grill` for chain-specific standards while keeping durable outputs in the layout below.

## Before the first round

Silently check what already exists in the repo: `docs/glossary.md`, `docs/adr/`, key manifests (`package.json`, `Cargo.toml`, `foundry.toml`, etc.), and the high-level module layout. Never ask the user for facts already in the codebase.

## What to explore

Focus on decisions with wide blast radius or high reversal cost:

- System boundaries, data ownership, and communication seams (use `codebase-design` vocabulary when discussing module depth and seams)
- Domain terminology: challenge overloaded or vague words and resolve them into canonical names
- Tech stack choices with real lock-in, non-obvious trade-offs, and external constraints
- Explicit non-goals and deliberate deviations from the default path

Think freely during discussion: challenge existing ADRs whenever a cleaner architecture has emerged.

## Capturing durable knowledge

Consult [references/doc-formats.md](references/doc-formats.md) for the exact lightweight formats. Create directories lazily only when needed:

- **Update `docs/glossary.md` inline** as domain terms crystallize. Keep it strictly domain vocabulary — zero implementation details.
- **Offer an ADR in `docs/adr/NNNN-<slug>.md` sparingly**, only when all three hold: (1) hard to reverse, (2) surprising without context, and (3) the result of a real trade-off. Most ADRs should be one tight paragraph.
- Leave per-feature behavior to `grill-feature` and `to-spec` (`docs/features/`).

## Completion criterion

When the frontier is empty, summarize the agreed architecture, list any glossary/ADR updates written (or proposed), and confirm shared understanding with the user. If the topology or boundaries are easier to verify visually than in prose, render an editorial inline diagram via `diagram-design`.
