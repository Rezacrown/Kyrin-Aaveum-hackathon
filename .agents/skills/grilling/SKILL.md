---
name: grilling
description: Core Socratic interview engine using a design tree and frontier rounds. Use to stress-test an idea, plan, or decision, or as the interview primitive underneath grill-architecture and grill-feature.
---

# Grilling

Interview the user until you reach a genuine shared understanding. Treat the problem space as a **design tree**: every settled decision branches into the downstream decisions that depend on it.

## How to run rounds

Work the tree in **rounds**. The **frontier** is the set of open decisions whose prerequisites are already settled — the questions you can ask now without guessing answers you have not heard yet.

Ask the entire frontier in one round, keeping each question tight and concrete:

```markdown
**Q1 — <short title>:** <focused question with concrete options when useful>
*Recommendation:* <your opinionated default and brief why; include an out-of-the-box alternative if a better framing exists>

**Q2 — <short title>:** ...
*Recommendation:* ...
```

After the user answers, recompute the frontier and ask the next round. Never ask a question whose answer depends on another question still open in the same round.

## Facts vs. decisions

- **Facts are your job.** When a question depends on something observable in the repository, docs, configs, or tools, inspect it yourself (or dispatch a background subagent) instead of asking the user. Do not block the round on a background lookup: ask the rest of the frontier now and hold only the questions downstream of that lookup.
- **Decisions are the user's.** Present trade-offs honestly, challenge weak assumptions constructively, and propose cleaner or unconventional alternatives when you see them.

## Completion criterion

The interview ends when the frontier is empty — every load-bearing branch visited and nothing silently assumed. Summarize the settled decisions concisely and wait for the user to confirm shared understanding before moving to spec writing or implementation.
