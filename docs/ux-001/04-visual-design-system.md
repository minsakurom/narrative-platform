# UX-001 — Visual Design System

Date: 2026-12-26
Related: [03-screen-specifications.md](./03-screen-specifications.md), [05-responsive-behavior.md](./05-responsive-behavior.md), [06-interaction-specifications.md](./06-interaction-specifications.md)
Baseline preserved from VIS-001: `docs/vis-001/01-brand-foundation.md`, `02-design-tokens.md`, `03-component-library.md`.

This document evolves the approved visual identity into a **creative studio** system. It keeps the palette, palettes presets, typography families, density model and material restraint, and raises the level of editorial craft, composition discipline and component coverage required for universe workspaces, hybrid editing and (target) conversations. All values are expressed as **semantic tokens**; raw colors live only in token files.

---

## 1. Design principles

1. **Mineral calm, editorial intent.** Obsidian/Graphite planes carry the interface; Ivory text; restrained Bronze action; Sage analytical/success; Terracotta caution/archive. No gradients, glow, glass, particles, texture noise or decorative illustration.
2. **Typography does the expressive work.** Literata gives narrative content editorial presence; Manrope carries control and structure; IBM Plex Mono marks data, identity, versions and payloads. Hierarchy comes from size, weight, family, spacing and rules — not boxes and shadows.
3. **Structure by planes, not cards.** Use surface elevation (sunken rail, base canvas, raised inspector), full-bleed dividers and spacing to group. Cards are reserved for discrete, repeatable objects (universe/world items, providers, proposals) — never as a default wrapper for every block.
4. **One accent at a time.** Bronze is interaction and focus. Sage and Terracotta are semantic, never decorative. Status is always paired with text/icon.
5. **Depth available, not exposed.** Primary surfaces answer the immediate task; advanced data (JSON, IDs, sequences, diffs) appears in inspectors, expandable sections or record details in mono.
6. **Motion explains, never performs.** 120–240ms opacity/position changes only for overlays, drawers, toasts and state transitions. Reduced-motion removes motion. No looping or ambient animation except functional loading indicators.
7. **Calm truthfulness.** Error, empty, dependency-unavailable, partial-data and conflict states use the same typographic discipline as success; no red alarms unless action is required; no flattering fake charts.
8. **Craft at the edges.** Precise alignment, consistent 4px rhythm, restrained radii, optical spacing in editorial headers, clear hover/focus/active/pressed/disabled states, no clipped text, sensible truncation, locale-aware dates.

---

## 2. Brand and identity (preserved)

- **Platform identity:** "Narrative Platform"; provisional Convergence Mark implemented in `BrandMark` (three-stroke geometric index motif, single color, inline SVG, `aria-hidden` when paired with wordmark). No book/brain/sparkle/robot motifs.
- **Workspace vocabulary:** Home (resume), Studio (construct + universe workspace), Observatory (observe), Archive (preserve), Settings (configure). Universe tabs: Overview, Worlds, Characters, Conversations, Locations, Events, Relationships, Configuration.
- **Voice:** precise, evocative but plain; no marketing hype, no "magic AI" language, no anthropomorphic assistant persona in chrome. Empty/error copy states facts and next actions. Action labels are verbs: "New world", "Save changes", "Archive universe", "Open console", "New conversation".
- **Mark placement:** global rail (desktop/web) / top header (mobile); splash/identity on Home uses typographic title rather than oversized decorative marks.
- **Product naming for AI features:** "AI Providers", "Models & Connections", "Conversations", "Apply to canon" (for proposal apply). No invented assistant name.

---

## 3. Color system

### 3.1 Base palette (unchanged)

| Token                | Hex       | Role                                                |
| -------------------- | --------- | --------------------------------------------------- |
| `--color-obsidian`   | `#111210` | App canvas / deepest surface                        |
| `--color-graphite`   | `#1C1D19` | Primary surface, navigation, panels                 |
| `--color-ash`        | `#30312B` | Borders, separators, quiet structure                |
| `--color-ivory`      | `#F0EEE6` | Primary text, high emphasis                         |
| `--color-bronze`     | `#C29A68` | Primary accent, actions, active state, focus family |
| `--color-sage`       | `#899783` | Secondary accent, analytical marks, success         |
| `--color-terracotta` | `#B97870` | Alerts, categories, archive emphasis                |

### 3.2 Derived semantic surfaces (extend existing token set; no raw values in components)

| Role             | Semantic token                                                                                        | Notes                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Canvas           | `--color-bg`                                                                                          | Page background; prose/canvas surfaces use `--color-bg` or subtle sunken with divider |
| Rail / chrome    | `--color-surface-sunken`                                                                              | Global rail, bottom bar, deepest chrome                                               |
| Surface          | `--color-surface`                                                                                     | Topbar, panels, inspector base                                                        |
| Raised           | `--color-surface-raised`                                                                              | Dialogs, popovers, selected cards, context menus                                      |
| Hover / selected | `--color-surface-hover`, `--color-surface-selected`                                                   | Rows, menu items, tab hover                                                           |
| Overlay          | `--color-overlay`, `--color-overlay-soft`                                                             | Modal/drawer backdrops                                                                |
| Text             | `--color-text`, `--color-text-muted`, `--color-text-subtle`                                           | Primary / secondary / tertiary metadata                                               |
| Border           | `--color-border-subtle`, `--color-border`, `--color-border-strong`                                    | Hairline dividers, controls, emphasis                                                 |
| Accent washes    | `--color-accent-soft`, `--color-accent-wash`, `--color-secondary-soft`, `--color-terracotta-soft`     | Selection/highlight regions, active tab indicator background, badges                  |
| Status           | `--color-success` (+soft), `--color-warning` (+soft), `--color-error` (+soft), `--color-info` (+soft) | Text/icon + subtle background/border                                                  |
| Focus            | `--color-focus`, `--focus-ring`, `--focus-offset`                                                     | Bronze-family visible ring                                                            |
| Selection        | `--color-selection-bg`, `--color-selection-text`                                                      | Text selection                                                                        |
| Code/data        | `--color-code-text` on sunken/raised inline code background                                           | JSON viewers, mono                                                                    |

**New surfaces for editorial/studio:**

- **Canvas plane (`--color-canvas`)**: `--color-bg` with a subtle raised hairline top rule for document editing; no “paper” white surface (identity is dark). Use wide margins and Literata measure for editorial calm.
- **Rail plane**: `--color-surface-sunken` with `--color-border-subtle` separation; no glow.
- **Context bar**: `--color-surface` with bottom hairline; active tab uses text color + 2px bronze underline or pill wash (`--color-accent-soft`) — choose one consistent pattern (underline on desktop context tabs; segmented pill on mobile chips).
- **Selection wash for lists**: selected row uses `--color-surface-selected` and a 2px inset bronze edge, not a fully bordered card.

### 3.3 Palette presets (preserved; same semantic tokens)

| Preset                 | Canvas    | Surface   | Text      | Accent    | Secondary | Character                       |
| ---------------------- | --------- | --------- | --------- | --------- | --------- | ------------------------------- |
| **Obsidian** (default) | `#111210` | `#1C1D19` | `#F0EEE6` | `#C29A68` | `#899783` | Mineral neutral, bronze         |
| **Basalt**             | `#101416` | `#1A2023` | `#ECEFF0` | `#C4A878` | `#8AA69C` | Cool basalt, lichen, warm brass |
| **Umber**              | `#14110E` | `#201C17` | `#F2ECE1` | `#CFA76D` | `#98A582` | Warm umber, sand, olive         |
| **Tide**               | `#0E1415` | `#162022` | `#E9EFEC` | `#C9A877` | `#86B0A4` | Petrol, sea-glass, driftwood    |

Rules: presets restyle semantic tokens only; they never change status semantics or information hierarchy. Every preset must pass contrast tests (see §9).

### 3.4 Color usage rules

- **Bronze** — primary buttons, links (or underline/hover bronze; avoid coloring large body text), active tab indicator, focus ring, selected row edge, key numeric accent sparingly.
- **Sage** — analytical eyebrows/labels in Observatory, success toasts/badges, graph secondary marks, confirmed/connected indicators (with icon/text).
- **Terracotta** — archive/immutability badges, destructive confirmation accents (Archive is destructive-ish: read-only forever), error message icons/borders on error surfaces. Errors use `--color-error` text plus icon, not terracotta text on terracotta.
- **Ivory on dark** — body text; muted text for metadata; subtle only for tertiary labels/hints (never for required information).
- **No color-only encoding:** statuses include labels/icons; graph nodes distinguish shape/label/legend; timeline markers have text.

---

## 4. Typography

### 4.1 Families (preserved)

| Role      | Family stack                                                                           | Use                                                                                                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Interface | `"Manrope", "Segoe UI", "Helvetica Neue", Arial, system-ui, -apple-system, sans-serif` | Navigation, buttons, forms, tables, metadata, labels                                                                                                                                                         |
| Editorial | `"Literata", "Iowan Old Style", "Palatino Linotype", Georgia, serif`                   | Universe/world/character/story names (headings), narrative descriptions, long-form editor canvas, conversation message content for character replies (optional character voice), empty-state titles optional |
| Mono      | `"IBM Plex Mono", "Cascadia Code", "SFMono-Regular", Consolas, monospace`              | IDs, versions, event types/sequences, JSON, timestamps where precise, keyboard hints, diagnostics                                                                                                            |

Font loading: approved families listed first, local fallbacks; no remote fetch by default. Roadmap: bundle licensed binaries (SIL OFL) self-hosted, with `font-display: swap`. Typography tests/visual QA must tolerate fallback metrics.

### 4.2 Type scale (semantic roles)

| Role                | Size / line-height                                 | Family / weight                                                    | Usage                                                                                                                                        |
| ------------------- | -------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Display / page hero | `clamp(30px, 3.6vw, 44px)` / 1.12                  | Literata 500–600                                                   | Home title, major empty-state title (restrained; not giant billboards)                                                                       |
| Page title (h1)     | 28–32px / 1.18                                     | Literata 600                                                       | Universe/world/character names, Settings titles? (Settings may use Manrope for utility)                                                      |
| Section title (h2)  | 20–22px / 1.25                                     | Literata 600 for narrative sections; Manrope 650 for tool sections | Tab section headings, inspector section?                                                                                                     |
| Subsection (h3)     | 15–16px / 1.35                                     | Manrope 650                                                        | Field groups, panels                                                                                                                         |
| Body                | `var(--font-size-body)` 13/14/15 by density / 1.55 | Manrope 400                                                        | UI copy, tables, forms                                                                                                                       |
| Editorial body      | 16–18px / 1.68                                     | Literata 400                                                       | Document mode, long descriptions, character messages                                                                                         |
| Small / metadata    | 12–13px / 1.45                                     | Manrope 500                                                        | Secondary text                                                                                                                               |
| Label / eyebrow     | 10–12px / 1.2, uppercase, tracking 0.08–0.13em     | Manrope 700                                                        | **Restraint:** use one eyebrow per page header at most; avoid re-eyebrowing every sub-block; prefer sentence-case labels for fields/sections |
| Mono / data         | 12–13px / 1.5                                      | IBM Plex Mono 400–500                                              | IDs, JSON, versions, sequence, event types                                                                                                   |
| Badge               | 11–12px                                            | Manrope 700                                                        | Status/category with optional dot/icon                                                                                                       |

**Editorial hierarchy discipline (anti-clutter):**

- Page header pattern: optional small eyebrow (destination/context), Literata title, one-line description if helpful, actions right. Not every panel repeats an eyebrow; use code-like labels sparingly.
- Avoid numbered environment cards ("01", "02", "03") and ornamental index numerals unless they carry real ordering meaning.
- Keep UI labels sentence case; reserve uppercase tracking for short eyebrows and table column headers where density allows, never long phrases.
- Measure: prose 60–75ch; UI card copy ≤ 2–3 lines; descriptions clamp with accessible expansion where needed.

### 4.3 Number/date formatting

- Locale-aware timestamps via `Intl.DateTimeFormat` for active language where already supported; relative times only when precise value available in title/tooltip. Mono for sequence/version/IDs; proportional for counts with locale separators.

---

## 5. Space, density, layout metrics

### 5.1 Spacing scale (existing): 4, 8, 12, 16, 20, 24, 32, 40, 56px (`--space-1..9`). Use 4px rhythm; generous section separation via `--section-gap`; avoid arbitrary margins.

### 5.2 Density (existing per-environment model expanded)

| Token                              | Compact      | Balanced     | Spacious     |
| ---------------------------------- | ------------ | ------------ | ------------ |
| pad / pad-sm                       | 12 / 8       | 18 / 12      | 24 / 16      |
| gap / gap-sm                       | 10 / 7       | 16 / 10      | 22 / 14      |
| control height / sm                | 30 / 26      | 36 / 30      | 42 / 34      |
| control padding-x / sm             | 10 / 8       | 14 / 10      | 18 / 12      |
| body / small / label font          | 13 / 11 / 10 | 14 / 12 / 11 | 15 / 13 / 12 |
| table cell pad y / x               | 6 / 9        | 10 / 12      | 14 / 16      |
| panel pad / section gap / card pad | 14 / 18 / 14 | 20 / 26 / 20 | 26 / 34 / 26 |

Extend application to new environments/planes:

- **Universe workspace**: default density from Studio (since hosted under Studio); table/list views use density; document editor margins stay generous but scale moderately.
- **Conversations**: message vertical rhythm uses density (compact 8px, balanced 12px, spacious 16px gaps); message font uses editorial size independent of density except compact can drop 1–2px, with line-height ≥1.55.
- **Mobile**: density setting scales spacing/font mildly; minimum touch target 44×44px overrides compact control heights for interactive elements.
- Text scale `large` overrides density-derived font sizes (existing behavior); layouts must not clip at 200% zoom.

### 5.3 Radii, borders, elevation

- Radii: `3px` (inputs/small tags), `5px` (buttons/cards/tabs), `8px` (dialogs/drawers/modals/editor containers). Pills only for badges/status/count chips and mobile filter chips. No large rounded bubbly containers.
- Borders: 1px hairlines (`--color-border-subtle` for internal separators; `--color-border` for controls/sections; `--color-border-strong` hover/focus-adjacent). Use dividers and surface shift before adding a border.
- Shadows: only overlays: popover/menu `--shadow-2`, drawer `--shadow-drawer`, dialog `--shadow-dialog`; static surfaces use no shadow. No glow.
- Dividers: full-bleed inside content width for section breaks; avoid lines that stop arbitrarily.

---

## 6. Iconography

- Existing inline SVG icon set (`Icon.tsx`) with consistent 1.5–1.75px stroke, rounded joins, 16/20/24px sizes. Add icons needed for Conversations (message), Settings sections (language, key/shield for providers only as a security concept—avoid sparkle/AI cliché; use plug or sliders/cpu-neutral shapes), events timeline, archive box, hierarchy.
- Icons are always decorative when paired with text (`aria-hidden`) and have accessible names on icon-only controls.
- No emoji in product chrome. Status uses icon + text + color.

---

## 7. Component system

### 7.1 Existing primitives (preserved; restyle as needed within tokens)

Button (primary/secondary/ghost/danger/quiet, sizes, loading, icon), IconButton (required label, active/loading, tooltip), Tooltip (hover+focus, `aria-describedby`), Badge (tones bronze/sage/terracotta/neutral/warning/success; optional dot), Tabs (keyboard roving focus as implemented), SearchField, ContextMenu (keyboard navigable), Dialog/FormDialog (focus trap, Escape), Toast (live region), Breadcrumbs, DataTable (sortable/selectable as implemented), EmptyState, ErrorState/ErrorPanel, LoadingState, Panels, ConnectionBadge, BrandMark/Icon.

Additions/upgrades required by UX-001 (design specs below):

| Component                                                    | Status                        | Purpose / anatomy / states                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UniverseSwitcher**                                         | New                           | Trigger in context bar showing universe name + archive badge; menu with search/filter, recent/active universes, "Studio hub"; keyboard menu semantics; archived marker; loading/error states; disabled when no universes                                                                                                      |
| **ContextTabs**                                              | New                           | Horizontal tab nav for 8 universe sections; active underline (desktop/web), pill chips scrollable with edge fade cue (mobile); icons + labels; `aria-current="page"`; overflow handled without hiding items; preserves focus                                                                                                  |
| **PageHeader (enhanced)**                                    | Existing upgraded             | Eyebrow (optional), Literata title, description, actions slot, optional scope control; consistent top/bottom spacing; wrap on narrow; no decorative numerals                                                                                                                                                                  |
| **Breadcrumb (enhanced)**                                    | Existing                      | `Universe / Worlds / World / Stories` with proper `<nav aria-label>` and current page `aria-current`                                                                                                                                                                                                                          |
| **WorkbenchLayout**                                          | New layout primitive          | CSS grid archetype: index/list pane (resizable optional), main canvas, inspector/context rail; collapses per breakpoints; used by Universe sections, Characters, Relationships, Conversation; guarantees single scroll owners                                                                                                 |
| **ResumeItem / ResumeRail**                                  | New                           | Compact editorial rows: eyebrow (type/time), title (Literata for narrative names), meta, action; hover/selected/focus states; no boxed stat cards                                                                                                                                                                             |
| **RecordRow / EntityList**                                   | New pattern                   | Dense editorial list alternative to tables for narrative objects: name, key meta, status badge, overflow menu; used mobile and optionally desktop index panes                                                                                                                                                                 |
| **PropertyList / DetailRow (enhanced)**                      | Existing `DetailRow` extended | Label/value pairs with mono option, copy action for IDs, wrapping JSON values; sectioned with hairlines                                                                                                                                                                                                                       |
| **StructuredJsonEditor**                                     | New                           | Key/value rows + type-appropriate inputs + "Add property" + Raw JSON toggle; validation error display; preserves unknown keys; read-only mode                                                                                                                                                                                 |
| **DocumentCanvas**                                           | New                           | Literata editor/viewer for description fields; plain-text/Markdown-as-text; auto-grow textarea or contenteditable with careful a11y (prefer styled textarea for reliability); character count; read-only editorial mode                                                                                                       |
| **HybridEditorHeader**                                       | New                           | Sticky header with title, Document/Structured segmented control, dirty indicator ("Unsaved changes"), Save/Cancel; disabled states while saving; conflict entry                                                                                                                                                               |
| **DirtyGuardDialog / ConflictBanner**                        | New                           | Leave guard and 409 conflict resolution UI; calm tone for conflict (warning bronze), explicit reload/keep-editing actions                                                                                                                                                                                                     |
| **DependencyNotice**                                         | New                           | Calm informational panel for contract-unavailable capabilities (Conversations, AI Providers, Data export): title, one-paragraph explanation, optional link to Settings/related available action; no disabled fake form fields                                                                                                 |
| **MessageStream / MessageItem**                              | New (target)                  | Conversation list with grouped day/time; human vs character message styling (alignment, label, subtle surface, Literata body for character, Manrope for human or both Literata with labels); system notes; streaming indicator; failed retry row; context disclosure toggle; virtualization for long threads; keyboard scroll |
| **Composer**                                                 | New (target)                  | Multiline auto-grow input, Send/Stop button with icon+label accessible, shortcut hint, disabled reason text adjacent, optional model badge, error inline; sticky bottom with safe area                                                                                                                                        |
| **ContextRail / ContextChip**                                | New (target)                  | Persistent context panel listing bindings (linked entities) with remove/manage affordances when supported; chips show entity type icon + name, archived/missing warning; expandable per-message "Context used"                                                                                                                |
| **ProposalCard**                                             | New (target)                  | Diff-style card for AI-proposed entity create/update: target record, changed fields (old→new), context provenance, Apply / Edit / Discard buttons, apply-in-progress/error/conflict states                                                                                                                                    |
| **SecretField**                                              | New (target)                  | Password-type credential input with paste allowed, autocomplete off, no reveal of stored values, helper text about server-side storage; never prefilled after save; show/hide toggle only for current typing (optional; default masked)                                                                                       |
| **ScopeControl**                                             | New                           | Segmented or select control for All universes / Active universe / world; always shows current scope label next to filter                                                                                                                                                                                                      |
| **LoadMoreButton / RangeNote**                               | New                           | "Load more" control and plain-language count/range ("Showing 40 of 120 records from this page" / "Loaded records"); replaces developer phrasing "first fetched page" in primary UI                                                                                                                                            |
| **StatusStrip / CapabilityBadge**                            | New                           | Available/Planned capability badges for Diagnostics; planned uses neutral/warning tone + text, never success styling                                                                                                                                                                                                          |
| **DetailDrawer / InspectorPanel (existing Panels enhanced)** | Existing upgraded             | Consistent drawer anatomy: header (title, close icon button), scrollable content, sticky footer actions; Escape/backdrop close guarded when dirty; focus trap in overlay mode                                                                                                                                                 |

### 7.2 State presentations (global visual)

| State                  | Visual treatment                                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                | Skeleton blocks at final layout dimensions (surface-raised with subtle pulse allowed under motion preferences) or existing LoadingState; no layout jump; `aria-busy` on region      |
| Empty                  | Open editorial composition rather than boxed card: small icon optional, Literata title (20–22px), 1–2 sentence guidance, one primary action; centered within content measure        |
| Error                  | Inline panel with left terracotta/error rule or border, title, safe message, request ID in mono disclosure, Retry primary/secondary. Full-page error for connection uses ErrorPanel |
| Dependency unavailable | Neutral surface with thin border, info icon, title, explanation, optional link. Not danger-colored (nothing failed); not disabled inputs                                            |
| Archived               | Header/subheader badge (terracotta soft) + read-only banner; disabled actions with tooltip/short inline explanation; content appears normal/readable                                |
| Partial/derived data   | Inline meta note with info icon in muted text ("Based on loaded records" / "Derived from records loaded in this view"); never styled as warning                                     |
| Conflict               | Warning-toned banner (bronze/warning) with explicit actions; local draft visibly marked                                                                                             |
| Success                | Toast + inline confirmation near action; state changes reflected in content immediately; no confetti/celebration                                                                    |

### 7.3 Data display components

- **DataTable**: keep density/sort/selection; add sticky header inside scroll container, row hover, selected row inset accent, empty slot, accessible caption/label; on narrow widths transform into record rows (don't squeeze columns until unreadable).
- **JSON viewer**: mono, syntax-neutral (color only for structural keys? Prefer restrained subtle color or plain ivory/muted with careful contrast; avoid rainbow), collapsible nested objects, copy button, wrap long strings with horizontal scroll for raw payloads.
- **RelationshipGraph**: nodes as labeled circles/rounded rects with name initials; edges differentiated by line style/label (directed arrows, undirected lines) not color alone; selected/hover emphasis via size/stroke; legend uses text + glyph; focusable/selectable via paired list panel; empty/partial explanation; no animation loops.
- **Timeline**: vertical hairline rail with markers, date group headings, event item as editorial row; accessible list markup.
- **Derived analysis bars**: horizontal bars with value labels always visible in text (not only width/color); note "derived from loaded records"; no fake precision beyond counts.

---

## 8. Layout archetypes and composition rules

### 8.1 Archetypes

1. **Resume desk (Home)** — editorial header, resume rail/list, universe collection, secondary activity column on desktop; asymmetric, spacious, few containers.
2. **Catalog / Index (Studio hub, Characters, Locations, Worlds, Archive Library)** — PageHeader (title/description/actions) + filter bar + list/table + optional inspector. Content itself carries hierarchy; no nested cards.
3. **Workbench (World workspace, Character Hub, Relationships, Configuration)** — sub-navigation or breadcrumb + main content column + inspector/detail rail on desktop; on narrow converts to list→detail.
4. **Document studio (editors, description view)** — centered max-width column (~680–760px) or split canvas/inspector; Literata long-form; a quiet toolbar; no boxes around paragraphs; save controls in sticky header/footer.
5. **Conversation studio (target)** — header (character/context + actions), message stream column, composer, context rail; on desktop optional split with editor. Stream background uses canvas/sunken tone; messages are not chat bubbles in rounded gradients — use typographic blocks separated by spacing/hairlines, with subtle raised surface for character messages and right/left or indentation cues plus labels. Avoid generic messenger look; this is an editorial narrative studio.
6. **Observatory / Archive** — data-dense lens: scope header, section tabs, tables/timelines/graphs + inspector; density-aware; calm analytical labels (sage restrained).
7. **Settings** — two-column: section navigation list + single focused content column (max ~760px) using groups separated by hairlines, not a grid of bordered cards; controls aligned in labeled rows; previews (palette swatches) as options.
8. **Dialog / sheet** — short tasks only; long forms move to full editor pages.

### 8.2 Anti-clutter rules (explicit)

- Never wrap every block in a bordered card. At most one level of card border inside a content column; nested cards are prohibited except when a card contains an item list with row separators (not sub-cards).
- No grid of KPI/stat cards on Home or Overview. Facts are shown inline, as editorial meta lines, or in compact definition lists.
- No repeated eyebrow + title + description stacks for every block; one hierarchy per screen region.
- No decorative numbering, oversized hero numerals, ornamental glyphs, gradients, noise textures, glass blur, neon glow, animated counters.
- No decorative charts or percentages without a defined data source; analysis bars only for real derived counts.
- No tooltips as sole access to critical info; no icon-only primary actions without accessible labels; no hover-only actions on touch.
- Avoid visual "AI sparkle" motifs and assistant avatars that imply capabilities not present; when conversations are available, characters are represented by their names and simple monogram initials derived from name (no generated portraits unless user-supplied media contract exists).
- Buttons use action verbs, avoid ambiguous "Submit"/"OK" (use "Create universe", "Save changes", "Archive world", "Apply to canon").
- Empty space is intentional; don't fill it with placeholder widgets or disabled controls lacking purpose. Disabled controls appear only where the action exists but current state forbids it, with an accessible explanation.

---

## 9. Accessibility visual requirements

- **Contrast:** body/UI text ≥ 4.5:1 on its actual surface for all four palettes; large display text ≥ 3:1; non-text interactive boundaries/icons ≥ 3:1; focus indicator ≥ 3:1 against adjacent colors. Maintain computed contrast tests for base palette; extend to any new semantic colors introduced.
- **Focus:** visible `:focus-visible` outline (2px bronze-family, offset 2px; strong focus 3px + ring) on every interactive element, including custom list rows, context tabs, graph nodes/list, message composer, secret fields. Never `outline: none` without replacement.
- **Color independence:** statuses, graph legends, timeline markers, analysis bars, diffs (+/-) always have text/icon/shape encoding.
- **Typography:** respect browser/user text zoom to 200%; no fixed-height text containers that clip; no justified prose; line length ≤ 75ch; text spacing support (no fixed height on controls with text).
- **Motion:** reduced-motion pref and `prefers-reduced-motion` remove animations/transitions; no auto-playing motion; streaming cursor static when reduced.
- **Targets:** minimum 44×44 CSS px touch targets on mobile/coarse pointers (visual control may be smaller with expanded hit area); adequate spacing between adjacent actions.
- **Editor & conversation semantics:** DocumentCanvas textarea has visible label, helper, count; message stream is a semantic log/list with sender labels and timestamps; streaming announces politely via `aria-live` without re-announcing whole history; typing stops/streams in batches to avoid screen reader spam; "Stop" always reachable by keyboard; error rows announced.
- **Secrets:** masked fields have clear labels; helper text not placeholder-only; reveal toggle (while typing only) has accessible pressed state and does not expose stored values.
- **Manual verification required** before claiming WCAG compliance: screen reader (NVDA/VoiceOver), axe/rule engine, forced-colors, 200% zoom, keyboard-only sweeps, Firefox/WebKit.

---

## 10. Visual QA and token governance

1. **Tokens only:** raw hex/rgba confined to `tokens.css` (and palette constants in `design/tokens.ts` used for swatches/tests). All components use semantic `var(--color-*)`/spacing/type tokens.
2. **No prohibited effects:** tests assert absence of `linear-gradient`, `radial-gradient`, `backdrop-filter`, `text-shadow`, glow shadows, looping keyframe animations (except functional loading); reduced-motion rules present.
3. **Palette coverage:** computed-style tests for all four palettes on representative surfaces (canvas, surface, selected, focus, badges, editor, context bar, conversation messages) and contrast ratios for text/actions/status.
4. **Component gallery:** Settings → Component reference updated with every new component and state (loading/empty/error/dependency/conflict) in all palettes? At minimum default + one alternate, plus responsive containers.
5. **Visual regression screenshots (recommended):** key screens at 1440, 1024, 768, 390 widths and palettes, light not applicable (dark-only product; no light theme unless future scope).
6. **Editorial proofreading:** copy is localized, concise, free of implementation jargon in primary surfaces ("first fetched page", "PENDING_…", raw IDs) except where mono data is genuinely useful (inspectors/details/diagnostics).
7. **Anti-clutter checklist per screen:** one h1; no nested cards; no decorative gradients/glows; no redundant eyebrow stacks; one primary action; clear empty/error/dependency states; sensible line lengths; consistent spacing rhythm.

### Definition of visual done for a screen

- Token-only styling and approved palette/type in all four presets.
- Responsive at 1440/1024/768/390 without horizontal page overflow; density variants honored.
- All meaningful states designed (loading, empty, error, dependency/partial, archived/read-only, conflict where relevant).
- Keyboard focus visible and logical; reduced motion respected; contrast verified; screen reader labels present for new components.
- Component reference updated; automated token/contrast/no-decorative-effect guards pass (when code phase begins).
