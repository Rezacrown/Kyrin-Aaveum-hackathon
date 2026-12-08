---
name: diagram-design
description: Render clean, editorial HTML + inline SVG diagrams natively in Antigravity (inline via <agent-embed> or as standalone artifacts) instead of Mermaid. Use whenever visualizing system architecture, before/after deltas, flowcharts, sequence flows, state machines, data pipelines, ER/DB schemas, layer stacks, or deployment boundaries — especially when clarifying a design or feature discussion visually.
---

# Diagram Design

Create crisp, editorial diagrams as self-contained HTML + inline SVG that render natively in Antigravity — zero shadows, zero Mermaid slop, zero external CDN dependencies.

Adapted for Antigravity from `cathrynlavery/diagram-design` (MIT).

## Restraint first

**The highest-quality move is usually deletion.** Only draw when a visual clarifies topology, flow, or state faster than prose or a table.

- **Complexity budget:** max **9 nodes**, max **12 arrows**, max **2 focal accents** per diagram. Above that, split into overview + detail.
- **Hierarchy without noise:** no `box-shadow`, no neon glows, no pill bloat (`rx=6` boxes, `rx=2` rectangular type tags), no identical boxes for every role.
- **Focal discipline:** reserve the accent color for 1–2 focal nodes or headline paths. Highlighting 5 things highlights nothing.
- **Structural grid:** place node origins, widths, heights, and gaps on a **4px grid**. Keep label text readable (`>= 12px` for node names, `>= 10px` for technical sublabels/tags in compact inline embeds).

## Native Antigravity delivery

Skip onboarding pauses or style-guide gates — pick the clearest diagram type and render directly.

1. **In-chat visual (default):** Create a self-contained `.html` file in the conversation artifact directory with `UserFacing: true` and `RequestFeedback: false`.
   - **Compact (`<= 450px` tall):** embed flush inline in the chat using `<agent-embed src="file:///<artifact_path>/<slug>.html"></agent-embed>`. Keep `<body style="margin:0;padding:0;background:transparent;">` with no outer card chrome.
   - **Large or multi-panel (`> 450px` tall):** deliver as a standalone side-pane artifact (no `<agent-embed>`, link the artifact file in your reply) with a clean page surface.
   - **CSP & Live Theme:** Never load Google Fonts or external CDNs (blocked by Antigravity CSP). Use system font stacks and Antigravity's injected semantic CSS tokens (`--background`, `--card`, `--foreground`, `--muted-foreground`, `--border`, `--card-border`, `--primary`, `--link`) so diagrams adapt automatically to light and dark modes. Never redefine `:root` color overrides in Antigravity embeds.
2. **Saved repo diagram (only when explicitly requested, e.g., `docs/diagrams/<slug>.html`):** Use the standalone offline HTML wrapper in [references/primitives.md](references/primitives.md) with fallback editorial palette tokens so the file renders identically when opened directly in any browser.

## Curated engineering types (9)

Choose the single dominant axis, then consult [references/types.md](references/types.md) for its layout grammar:

| Showing... | Diagram type |
|---|---|
| Components, boundaries, trust zones, integrations | **Architecture** |
| Structural before/after topology change + changes ledger | **Architecture Delta** |
| Decision logic, branches, retry paths | **Flowchart** |
| Time-ordered actor calls, async replies, `alt`/`opt`/`loop` | **Sequence** |
| Finite states, events, guards, terminal outcomes | **State Machine** |
| Ordered pipeline stages, queues, bottlenecks, fan-in/out | **Data Flow** |
| Entities/tables, PK/FK fields, cardinality | **ER / DB Schema** |
| Stacked abstraction layers or modular hierarchy | **Layer Stack** |
| Runtime zones, hosts, replicas, managed endpoints | **Deployment** |

## Six non-negotiable connector rules

Load [references/primitives.md](references/primitives.md) for exact SVG markup, elbow/hop formulas, node treatments, and HTML wrappers:

1. **Orthogonal only:** rounded right-angle elbows (`r=8`, min `r=6`); plain straight `<line>` only when both endpoints share x or y. Zero diagonals. Leave and enter boxes perpendicular to the edge, at least 8px from corners.
2. **Label gap:** arrow labels (`<= 14` chars, uppercase mono) sit on an opaque background mask rect with a **6–10px visible gap** from the connector stroke — never directly on top of the line, never vertical `writing-mode`.
3. **No overlapping paths:** offset parallel routes by `>= 12px`; when two orthogonal connectors must cross, draw an `r=8` bridge/hop arc on the less important arrow.
4. **Fan attach points:** when N connectors share one box edge of length L, space ports at `L * k / (N + 1)` (`>= 12px` apart).
5. **No transit behind non-endpoint boxes:** reroute around intervening boxes. Only if geometrically unavoidable, dash the stroke (`4,3`) with no marker on the intervening box.
6. **Z-order & masks:** paint in order `background -> zones -> arrows -> nodes -> legend`. Label masks must never collide with a node painted after them.

## Quick taste check before emitting

- Does every node and arrow earn its place (remove test)?
- Are `<= 2` focal accents used, zero `box-shadow`, and zero diagonal lines?
- Are arrows painted before boxes, arrow labels masked with 6–10px clearance, and `<svg>` wrapped in `overflow-x: auto` with `role="img"`, `<title>`, and `<desc>`?
- For inline embeds, does the figure fit comfortably under `450px` height with zero `100vh`/`height: 100%` traps?
