# Glossary and ADR Formats

## `docs/glossary.md`

Create lazily when the first domain term is resolved. Only record project-specific domain concepts — skip general programming terms.

```markdown
# Domain Glossary

**<Canonical Term>**: One or two sentences defining what it is (not how it is implemented).
_Avoid_: <overloaded or deprecated synonyms>
```

Keep definitions tight and opinionated. Group under subheadings only when natural clusters emerge.

## `docs/adr/NNNN-<slug>.md`

Create `docs/adr/` lazily and increment sequentially from the highest existing number (`0001`, `0002`, ...).

```markdown
# <Short decision title>

<1-3 sentences: the context, what was decided, and why.>
```

That is often enough. Add optional sections only when they carry genuine signal:

- **Status** (`proposed | accepted | superseded by ADR-NNNN`) when decisions evolve over time
- **Considered Options** when a rejected alternative is non-obvious and worth remembering
- **Consequences** when downstream constraints must be visible to future sessions

Skip writing an ADR for reversible choices, obvious defaults, or implementation minutiae.
