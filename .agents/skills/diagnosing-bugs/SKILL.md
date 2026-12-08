---
name: diagnosing-bugs
description: Systematic diagnosis loop for hard bugs and performance regressions built around a tight red-capable feedback loop. Use when debugging stubborn failures, flakes, regressions, or unexplained slowdowns.
---

# Diagnosing Bugs

A disciplined loop for hard bugs and performance regressions. Skip a phase only when explicitly justified.

When exploring the codebase, consult `docs/glossary.md` (if present) and relevant `docs/adr/` files for the area you are touching.

## Redact secrets first

Never print raw tokens, passwords, private keys, or auth headers in commands, logs, or summaries — replace them with `<REDACTED>` and read credentials from environment variables.

## Phase 1: Build a tight feedback loop

This is the core of the skill. Before theorizing about root causes, construct a **tight**, **red-capable** pass/fail command that exercises the real bug path and fails on the user's exact symptom.

Preferred ways to build one, roughly in order:
1. Failing automated test at the closest real seam (unit, integration, e2e)
2. Reproducible HTTP/CLI invocation against a fixture input
3. Headless browser script asserting on DOM/console/network
4. Replaying a captured payload, trace, or event log in isolation
5. Minimal throwaway harness exercising the target code path directly
6. Stress/property loop (for flaky or intermittent bugs, raise reproduction rate until it fails reliably)
7. Automated `git bisect run` harness (when a bug appeared between two known commits)
8. Baseline benchmark / profiler / query plan (for performance regressions)

Tighten the loop until it is **fast** (seconds, not minutes), **deterministic**, and **sharp** (asserts the exact failure symptom).

If you genuinely cannot build a repro loop, stop explicitly, list what you tried, and ask the user for the missing access, redacted artifact, or instrumentation permission. Do not guess without a loop.

## Phase 2: Reproduce and minimize

Run the loop and confirm it reproduces the **exact** user-reported symptom, not a nearby unrelated error. Then shrink inputs, config, and steps one at a time until every remaining piece is load-bearing — removing any one makes the loop go green.

## Phase 3: Hypothesize

Generate **3–5 ranked, falsifiable hypotheses** before testing any single one:

> "If `<X>` is the cause, changing `<Y>` will make the bug disappear (or changing `<Z>` will make it worse)."

Share the ranked list briefly with the user (they often have context that re-ranks immediately), and proceed without blocking if they are away.

## Phase 4: Instrument and isolate

Test one hypothesis at a time. Prefer a debugger/REPL or targeted boundary probes over blanket logging. Tag every temporary debug log with a unique prefix like `[DEBUG-a4f2]` so cleanup is a single search.

For performance regressions, measure before and after every change — never optimize blind.

## Phase 5: Fix and lock down with a regression test

Write the regression test **before** applying the fix whenever a real seam exists (one that reproduces the actual bug pattern, not a shallow mocked substitute). If no clean seam exists, note that architectural gap explicitly.

1. Turn the minimized repro into a failing test at the seam and watch it fail.
2. Apply the fix and watch it pass.
3. Re-run the original (un-minimized) Phase 1 loop to confirm the full symptom is gone.

## Phase 6: Cleanup

Before declaring done:
- Original Phase 1 repro passes cleanly
- Regression test passes (or missing seam is noted)
- All `[DEBUG-...]` logs and throwaway scripts are removed
- Commit or PR summary states the verified root cause so future debuggers learn from it
