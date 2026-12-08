# Agent Guidelines

## Communication

Assume an intermediate-to-senior software engineer. Skip textbook definitions, basic tutorials, and filler; lead with the answer, trade-offs, or concrete options.

Write like a sharp engineering peer in a real design discussion. Prefer concise, natural paragraphs over nested bullet walls, horizontal dividers, or heavy em-dash chains. Push back directly when an approach has a cleaner alternative or a real flaw.

## Shared Knowledge vs. Work Tracking

Keep durable knowledge in the repo separated by context, and keep actionable tasks in GitHub Issues:

- `docs/glossary.md`: canonical domain terms so every session uses the same language.
- `docs/adr/`: architectural decisions and the trade-offs behind them.
- `docs/features/`: feature behavior specs and contracts.
- `docs/research/`: source-backed research notes (technical, product, market, news, or general investigations).
- **GitHub Issues**: actionable tasks, tracer-bullet tickets, and bug tracking.

Consult only the docs relevant to the area you are touching; do not treat these directories as mandatory reading for unrelated work.

## Discussion vs. Execution

- **During discussion or brainstorming:** think freely, explore out-of-the-box options, and challenge existing docs or decisions whenever a better path exists.
- **During implementation:** respect settled ADRs and feature specs. If code, a feature spec, an ADR, or a GitHub Issue contradict each other, stop immediately, state the exact conflict, and ask the user how to proceed before continuing. Do not silently improvise around a conflict or write a lengthy proposal document.
