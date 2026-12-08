---
name: research
description: Investigate any topic — technical, news, market, product, or general — in a background subagent using primary and high-trust sources, clearly separating verified facts from opinions and surrounding context. Use whenever the user wants a topic researched or reading legwork delegated.
---

# Research

Delegate information gathering and synthesis on any topic (technical, news, industry, product, regulatory, or general) to a background subagent so you and the user can keep working while it investigates.

## Choosing the subagent in Antigravity

- **Codebase-only investigation** (no external sources needed): dispatch `invoke_subagent` with `TypeName: "explorer"` (falling back to `"research"`).
- **External sources** (web, news, official announcements, docs, specs, papers, public discussions): dispatch `invoke_subagent` with `TypeName: "researcher"` (falling back to `"self"`, since the built-in `research` subagent has no network access).

## Research discipline

Instruct the subagent to:

1. **Prioritize primary and high-trust sources.** Trace claims back to their origin (official announcements, primary reporting, original filings/papers, documentation, source code, first-party data) rather than relying on recycled secondary summaries.
2. **Separate facts from opinions explicitly.**
   - **Facts:** verifiable claims backed by direct citations and publication/as-of dates (especially important for news and fast-moving topics).
   - **Opinions & perspectives:** analyst views, community sentiment, commentary, or disputed interpretations — always attributed to who holds them, never blended into settled fact.
   - **Context & gaps:** relevant background, competing viewpoints, and anything that remains unconfirmed or contested.
3. **Keep it concise and decision-useful.** Lead with key takeaways, then organized findings with inline source links.

## Where the output goes

- **Project-relevant or durable research** (inside a repo): save to `docs/research/<slug>.md` (creating `docs/research/` lazily if needed, or matching the repo's existing convention) so future sessions can read it on demand.
- **One-off or general queries** (e.g., quick news check outside project context): report the cited summary directly in chat unless the user asks to save a file.

Once complete, give the user the headline takeaways and point to `docs/research/<slug>.md` if saved.
