# Code Smell Baseline (Pragmatic Heuristics)

Two rules govern this baseline:

1. **Repo standards override.** If a documented repo standard or ADR endorses a pattern, suppress the smell.
2. **Judgement calls, not laws.** Flag each item as a pragmatic heuristic ("possible Feature Envy") only when it meaningfully hurts readability or changeability. Skip anything a linter, formatter, or typechecker already catches.

## Heuristics (`what it is` -> `fix`)

- **Mysterious Name:** A symbol whose name hides what it holds or does -> rename it; if no honest name comes, the design is muddy.
- **Duplicated Logic:** The same non-trivial logic shape repeated across hunks/files in the diff -> extract and share.
- **Feature Envy:** A function reaching deep into another module's data more than its own -> move the behavior onto the data it works with.
- **Data Clumps:** The same group of parameters traveling together repeatedly -> bundle them into one cohesive type.
- **Primitive Obsession:** Raw strings/numbers standing in for a constrained domain concept -> wrap in a focused type.
- **Repeated Switches:** Identical branching cascades on the same discriminant across sites -> consolidate via a lookup map or polymorphism.
- **Shotgun Surgery:** One logical change forcing tiny scattered edits across many unrelated files -> co-locate what changes together.
- **Divergent Change:** One module edited for unrelated reasons -> split along responsibilities.
- **Speculative Generality:** Abstractions, hooks, or parameters built for imaginary future needs not in the spec -> delete and inline.
- **Message Chains:** Deep `a.b().c().d()` traversal coupling callers to internal layout -> expose one direct operation on the entry module.
- **Middle Man:** A pass-through wrapper adding indirection without leverage -> call the real target directly.
- **Refused Bequest:** A subtype ignoring or breaking most of its parent contract -> replace inheritance with composition.
