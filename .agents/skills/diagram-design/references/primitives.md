# SVG Primitives & HTML Wrappers

Exact markup, semantic tokens, connector formulas, and wrappers for `diagram-design`.

## 1. HTML Wrappers (CSP-safe, zero external fonts)

### A. Antigravity Inline Embed (default for in-chat visuals <= 450px tall)

Do not declare `:root` overrides — inherit Antigravity's injected theme tokens directly.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 8px 0;
      background: transparent;
      color: var(--foreground);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .diagram-header { margin: 0 0 10px 0; }
    .eyebrow {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted-foreground);
      margin: 0 0 2px 0;
    }
    .title {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 20px;
      font-weight: 400;
      margin: 0;
      color: var(--foreground);
    }
    .diagram-scroll {
      width: 100%;
      overflow-x: auto;
    }
    svg.diagram {
      display: block;
      height: auto;
    }
  </style>
</head>
<body>
  <div class="diagram-header">
    <p class="eyebrow">ARCHITECTURE</p>
    <h1 class="title">Concise Diagram Title</h1>
  </div>
  <div class="diagram-scroll">
    <svg class="diagram" viewBox="0 0 840 340" style="min-width: 720px; width: 100%;"
         role="img" aria-labelledby="example-title example-desc"
         xmlns="http://www.w3.org/2000/svg">
      <title id="example-title">Concise Diagram Title</title>
      <desc id="example-desc">One sentence describing what the diagram communicates.</desc>
      <!-- defs, zones, arrows, nodes, legend -->
    </svg>
  </div>
</body>
</html>
```

### B. Standalone Offline HTML (only when saving a permanent file into a repo)

Define editorial light/dark fallback variables so the file renders identically in any standalone browser without Antigravity:

```css
:root {
  --background: #f5f5f5;
  --card: #ffffff;
  --foreground: #2d3142;
  --muted-foreground: #4f5d75;
  --border: #bfc0c0;
  --card-border: rgba(45, 49, 66, 0.14);
  --primary: #bf4520;
  --link: #2e5aa8;
}
@media (prefers-color-scheme: dark) {
  :root {
    --background: #222634;
    --card: #2d3142;
    --foreground: #f5f5f5;
    --muted-foreground: #bfc0c0;
    --border: rgba(191, 192, 192, 0.28);
    --card-border: rgba(245, 245, 245, 0.14);
    --primary: #f08a59;
    --link: #739fdf;
  }
}
```

## 2. Font Stacks & Semantic Roles

| Role | Font stack | Size | Weight |
|---|---|---|---|
| `title` | `Georgia, "Times New Roman", serif` | `20px` | `400` |
| `node-name` | `system-ui, -apple-system, sans-serif` | `12px–13px` | `600` |
| `sublabel` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `10px` | `400` |
| `eyebrow` / tag | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `9px–10px` uppercase, tracked `0.10em` | `500` |
| `arrow-label` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `9.5px–10px` uppercase, tracked `0.06em` | `500` |

## 3. Arrow Markers (define in `<defs>`)

```svg
<defs>
  <marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
    <polygon points="0 0, 8 3, 0 6" fill="var(--muted-foreground)" />
  </marker>
  <marker id="arrow-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
    <polygon points="0 0, 8 3, 0 6" fill="var(--primary)" />
  </marker>
  <marker id="arrow-link" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
    <polygon points="0 0, 8 3, 0 6" fill="var(--link)" />
  </marker>
  <marker id="arrow-open" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
    <polyline points="0 0, 8 3, 0 6" fill="none" stroke="var(--muted-foreground)" stroke-width="1.2" />
  </marker>
</defs>
```

| Arrow role | Stroke | Dash | Marker |
|---|---|---|---|
| Default / internal | `var(--muted-foreground)` | solid | `url(#arrow)` |
| Focal / primary path (<= 2) | `var(--primary)` | solid | `url(#arrow-accent)` |
| HTTP / RPC / external call | `var(--link)` | solid | `url(#arrow-link)` |
| Return / optional / passive | `var(--muted-foreground)` | `stroke-dasharray="5,4"` | `url(#arrow)` |
| Async fire-and-forget | `var(--muted-foreground)` | `stroke-dasharray="5,4"` | `url(#arrow-open)` |

## 4. Connector Geometry Formulas

**Two-bend orthogonal elbow (`r=8`)** from `(x1, y1)` right+down to `(x2, y2)` with `mid = (x1 + x2) / 2`:

```svg
<path d="M x1,y1 H mid-8 Q mid,y1 mid,y1+8 V y2-8 Q mid,y2 mid+8,y2 H x2"
      fill="none" stroke="var(--muted-foreground)" stroke-width="1.2" marker-end="url(#arrow)" />
```

*(Flip `+8` / `-8` vertically for right+up.)*

**Single-bend L-path** (exiting a side edge at `(x_right, y_port)` into a bottom edge at `x2, y_dst`):

```svg
<path d="M x_right,y_port H x2-8 Q x2,y_port x2,y_port-8 V y_dst"
      fill="none" stroke="var(--muted-foreground)" stroke-width="1.2" marker-end="url(#arrow)" />
```

**Crossing bridge / hop (`r=8`)** on the less important arrow:

```svg
<!-- Horizontal hop over a vertical line at x=cx -->
<path d="M x1,y H cx-8 a 8,8 0 0,1 16,0 H x2"
      fill="none" stroke="var(--muted-foreground)" stroke-width="1.2" marker-end="url(#arrow)" />
```

**Arrow label with opaque mask and 6–10px clearance above horizontal stroke at `ARROW_Y`:**

```svg
<rect x="MID_X-30" y="ARROW_Y-22" width="60" height="14" rx="2" fill="var(--background)" />
<text x="MID_X" y="ARROW_Y-12" fill="var(--muted-foreground)" font-size="9.5"
      font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
      text-anchor="middle" letter-spacing="0.06em">READ SPEC</text>
```

## 5. Node Box Pattern & Treatments

Always paint an opaque mask rect first so arrows behind nodes never bleed through translucent fills:

```svg
<!-- 1. Opaque mask -->
<rect x="X" y="Y" width="W" height="H" rx="6" fill="var(--background)" />
<!-- 2. Styled node box -->
<rect x="X" y="Y" width="W" height="H" rx="6" fill="var(--card)" stroke="var(--border)" stroke-width="1" />
<!-- 3. Rectangular type tag (rx=2, never a pill) -->
<rect x="X+10" y="Y+8" width="46" height="15" rx="2" fill="none" stroke="var(--card-border)" stroke-width="0.9" />
<text x="X+33" y="Y+19" fill="var(--muted-foreground)" font-size="9"
      font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
      text-anchor="middle" letter-spacing="0.08em">SERVICE</text>
<!-- 4. Node name (sans, >= 12px) -->
<text x="CX" y="Y+42" fill="var(--foreground)" font-size="12.5" font-weight="600"
      font-family="system-ui, -apple-system, sans-serif" text-anchor="middle">Order Engine</text>
<!-- 5. Technical sublabel (mono, >= 10px) -->
<text x="CX" y="Y+58" fill="var(--muted-foreground)" font-size="10"
      font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" text-anchor="middle">POST /orders</text>
```

| Node role | Fill | Stroke |
|---|---|---|
| `focal` (1–2 max) | `color-mix(in srgb, var(--primary) 10%, var(--card))` | `var(--primary)` (`1.2px`) |
| `service` / module | `var(--card)` | `var(--foreground)` or `var(--border)` (`1px`) |
| `store` / state | `color-mix(in srgb, var(--foreground) 5%, var(--background))` | `var(--muted-foreground)` (`1px`) |
| `external` / 3rd-party | `color-mix(in srgb, var(--foreground) 3%, var(--background))` | `var(--border)` dashed `4,3` |
| `security` / trust zone | `color-mix(in srgb, var(--primary) 5%, var(--background))` | `var(--primary)` at `0.55` opacity, dashed `4,4` |

## 6. Zone Grouping & Bottom Legend

**Zone rect** (drawn BEFORE arrows and nodes, leaving `>= 28px` headroom above the first enclosed node):

```svg
<rect x="X" y="Y" width="W" height="H" rx="8"
      fill="color-mix(in srgb, var(--foreground) 3%, transparent)"
      stroke="var(--card-border)" stroke-width="1" />
<rect x="X+12" y="Y+6" width="84" height="15" rx="2" fill="var(--background)" />
<text x="X+54" y="Y+17" fill="var(--muted-foreground)" font-size="9"
      font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
      text-anchor="middle" letter-spacing="0.12em">EXECUTION</text>
```

**Horizontal bottom legend strip** (never floating inside the diagram; reserve ~44px at bottom of `viewBox`):

```svg
<line x1="24" y1="LEGEND_Y-10" x2="VIEWBOX_W-24" y2="LEGEND_Y-10" stroke="var(--card-border)" stroke-width="1" />
<text x="24" y="LEGEND_Y+8" fill="var(--muted-foreground)" font-size="9.5"
      font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" letter-spacing="0.12em">LEGEND</text>
```

## 7. Accessible SVG Contract

1. Put `role="img"` and `aria-labelledby="<slug>-title <slug>-desc"` on `<svg>`.
2. Make `<title id="<slug>-title">` the very first child of `<svg>` (before `<defs>`), followed by `<desc id="<slug>-desc">` describing the content in one plain sentence (never shape-by-shape geometry).
3. Use unique slug-prefixed IDs so multiple inline diagrams in one conversation never collide.
