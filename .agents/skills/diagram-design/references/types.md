# Curated Engineering Diagram Types

Pick the single dominant axis. Stay within the universal budget (`<= 9` nodes, `<= 12` arrows, `<= 2` focal accents) unless noted.

## 1. Architecture / System Topology
**Use for:** components, boundaries, trust zones, module seams, integration maps.
- Hold one primary direction: left-to-right or top-to-bottom.
- Group by tier or trust boundary with max **3 flat zones** (drawn before arrows). Leave `>= 28px` above the first enclosed node for the zone eyebrow.
- Keep managed PaaS services outside VPC/subnet traffic boxes; show private endpoints inside the traffic zone when network containment matters.
- Use 1–2 focal nodes for the primary seam, coordinator, or core store.

## 2. Architecture Delta
**Use for:** before/after structural changes (migrations, refactors, ADR proposals).
- Two synchronized panels (`BEFORE` and `AFTER`) sharing node positions where components persist, plus a compact changes summary row below.
- Budget: max 8 unique components, 10 relationships. Highlight only added/changed edges or focal nodes with accent; fade removed elements with dashed muted stroke.

## 3. Flowchart
**Use for:** branching decision logic, algorithms, retry/fallback routing.
- Shape carries type, not color: oval (`rx=20`) for start/end, rect (`rx=6`) for step, diamond (`<= 3` exits) for decision, small filled dot (`r=4`) for branch merge.
- Flow top-to-bottom. Label every outgoing decision branch (`YES` / `NO` or explicit condition).
- Accent only the happy path or the single highest-consequence decision.

## 4. Sequence
**Use for:** request/response traces, auth/signing flows, contract-to-indexer-to-UI interactions.
- Max **5 lifelines** across the top, vertical dashed lifelines (`3,3`), activation bars (`w=8`) while an actor holds control. Time strictly flows top-to-bottom (never upward arrows).
- Sync call: solid + filled marker. Return: **dashed** + filled marker. Async/event: dashed + **open** marker (`#arrow-open`). Headline success: solid accent (`<= 1–2`).
- Use a rectangular **combined fragment** frame (`ALT`, `OPT`, `LOOP` in an uppercase mono top-left tab) spanning only participating lifelines when branching occurs (max 1 fragment by default, max 2 `ALT` regions separated by a dashed divider, never nested `ALT`).

## 5. State Machine
**Use for:** order/job/connection/transaction lifecycles, guarded transitions.
- States as rounded rects (`rx=8`); start as filled dot (`r=6`); terminal state as ringed dot (outer `r=8` stroke, inner `r=5` fill).
- Label every transition `event [guard] / action` (omit unused parts). Curve self-loops cleanly above the state.
- Avoid drawing "from any state" spaghetti; use a single clean note (`* -> Failed on timeout`) instead. Accent the key completion or critical error state.

## 6. Data Flow / Pipeline
**Use for:** ETL/indexing pipelines, queues, fan-in bottlenecks, unstructured-to-structured transforms.
- Strictly directional left-to-right stages; show finite queues/buffers explicitly with capacity or backpressure notes.
- Accent the bottleneck stage or canonical output sink.

## 7. ER / Database Schema
**Use for:** domain entities, relational schemas, foreign-key relationships.
- Max 8 entities (ER) or 5 detailed tables (physical schema, max 8 columns shown per table).
- Two-section box: header (`ENTITY`/`TABLE` tag + name) and mono field list (`#` for PK, `->` for FK).
- Place consistent cardinality (`1`, `N`, `0..1`, `1..*`) 10–12px from each connected edge. Accent the aggregate root or central table.

## 8. Layer Stack
**Use for:** layered architectures (e.g., 5-layer frontend pattern, protocol stacks, context hierarchies).
- 4–6 full-width horizontal bands stacked cleanly (`height: 52–68px`), each showing left-to-right: index tag (`L1`), layer name (`sans 600`), and concise responsibility/rule (`mono muted`).
- Place a vertical direction indicator (`abstraction ↑` or `dependencies ↓`) along the left margin outside the stack. Accent one focal layer.

## 9. Deployment / Infrastructure
**Use for:** runtime environments, regions/zones, services, workers, external providers.
- Max 3 zones, 6 compute/storage nodes, 8 paths.
- Clearly distinguish owned runtime zones from external SaaS/RPC/chain providers (`external` dashed treatment).
