---
name: handoff
description: Summarize ephemeral session state into a concise, portable handoff note for another session or agent. Use when switching sessions, handing off mid-task, or forking a side exploration without cluttering durable docs/.
---

# Handoff

Compress the current session's working context so a fresh session can pick up seamlessly without re-discovering what you already learned.

## Rules

- **Use pointers, never copies.** Do not repeat content that already lives in `docs/glossary.md`, `docs/adr/`, `docs/features/`, `docs/research/`, GitHub Issues, or git commits — reference them by path, `#number`, or commit SHA.
- **Stay out of durable `docs/`.** Return the handoff note directly in chat (for quick copy-paste into another session) or write to an OS temp / `.scratch/` path if the user asks for a file. Never commit ephemeral handoffs into `docs/`.
- **Redact sensitive values** (keys, tokens, credentials, PII).

## Structure

Keep it tight and scannable:

1. **Goal for next session:** One or two sentences tailored to what the next session will do (using any hint the user gave).
2. **Relevant pointers:** Exact paths (`docs/features/...`, `docs/adr/...`), GitHub Issue numbers, branch name, and latest commit SHA.
3. **Settled in this session (not yet in docs):** Brief bullets of verified findings, dead ends ruled out, or temporary decisions.
4. **Open threads / next step:** The exact starting point and any unresolved questions awaiting user confirmation.
5. **Suggested skills:** Names of skills the next session should consult (e.g., `implement`, `grill-feature`, `diagnosing-bugs`).
