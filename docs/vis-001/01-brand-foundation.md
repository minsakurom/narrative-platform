# VIS-001 — Brand Foundation

## Product identity

Narrative Platform is a single editorial-analytical workspace with three perspectives:

- **Studio** — construction: worlds, stories, characters, locations, relationships.
- **Observatory** — observation: relationships, timeline, event history, derived descriptive analysis.
- **Archive** — preservation and consultation: catalog, current version catalog, immutable event history, sessions and recovery state.

The three environments share one shell, one typography system, one palette and one interaction language. They differ in density emphasis, accent usage and content priority, not in underlying product identity.

## Personality

Intelligent, deep, creative, precise, sophisticated, exploratory and structured. The interface should feel like a working instrument for long-lived narrative systems: quiet surfaces, sharp information hierarchy, editorial names and analytical metadata. It must not look like a generic admin dashboard, AI chat product or document editor.

## Visual principles

1. **Obsidian calm.** Dark mineral surfaces (`Obsidian`, `Graphite`, `Ash`) carry the interface; ivory text and restrained bronze/sage accents provide hierarchy.
2. **Editorial plus analytical.** Narrative names and descriptions use Literata; controls and navigation use Manrope; identifiers, versions, sequences and payloads use IBM Plex Mono.
3. **Structure over decoration.** Borders, alignment and spacing define regions. Avoid glow, glassmorphism, floating blobs, decorative gradients, particles and gratuitous charts.
4. **One accent, semantic discipline.** Bronze is the primary interactive accent. Sage signals secondary/state/success; terracotta marks alerts and category emphasis. Status colors are never used as decoration.
5. **Density adapts.** Spacing and control sizes respond to Compact / Balanced / Spacious settings per environment; layout responds to available space through CSS.
6. **Motion explains state only.** Short opacity/translate transitions are reserved for panels, dialogs and toasts. All motion respects reduced-motion preferences.

## Brand hierarchy

1. Platform identity: **Narrative Platform** and the provisional **Convergence Mark** (a geometric three-stroke index mark representing three perspectives sharing one structure; implemented inline as SVG and intentionally replaceable).
2. Environment identity: Studio, Observatory, Archive, Settings.
3. Context: selected world, section and entity.
4. Workspace content: data, editor/canvas, tables and inspectors.

No generic book, brain, pen, sparkle or artificial-intelligence symbol is used for the mark.

## Environment identities

| Environment     | Role                  | Visual behavior                                                                                                                                                    |
| --------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Studio**      | Create and construct  | Warmer bronze emphasis on primary actions and creation; editorial treatment of world/story names; inspector opened on entity selection; comfortable content cards. |
| **Observatory** | Analyze and inspect   | Sage secondary accent used for analytical labels and graph edges; data-dense tables, timeline rails and SVG relationship graph; activity panel most useful here.   |
| **Archive**     | Retrieve and consult  | Sober terracotta category marks for archive/immutability; monospace identifiers and sequence metadata; library/table-first layouts with explicit provenance notes. |
| **Home**        | Entry and orientation | Editorial hero (Literata headline), immediate context (world selector), real recent worlds/sessions/activity, clear entry into the three environments.             |

## Brand mark requirements and provisional implementation

- Must read at 20–32 px, work as a single color and remain recognizable beside the wordmark.
- Must not depend on gradients, glow, bitmap assets or external font glyphs.
- Implemented as `BrandMark` inline SVG (three structural strokes forming a geometric index/convergence motif) with accessible decorative `aria-hidden` when paired with the text wordmark.
- The mark is isolated in one component so a future official asset can replace it without touching shell/layout code. No external brand asset was generated.

## Typography

- **Manrope** — interface/navigation; licensed under SIL Open Font License.
- **Literata** — editorial narrative content; licensed under SIL Open Font License.
- **IBM Plex Mono** — technical identifiers and structured data; licensed under SIL Open Font License.
- No font binaries are bundled in the repository yet. CSS uses `font-family` stacks with local/system fallbacks (`Segoe UI`, `Helvetica Neue`, `Iowan Old Style`, `Palatino Linotype`, `Georgia`, `Cascadia Code`, `Consolas`). No remote font request is required to render or test the application, so font loading cannot block the interface.

## Layout principles

- Shared CSS Grid shell: global rail → contextual navigation → main content → optional inspector → optional activity.
- At intermediate widths the global rail condenses, inspector/activity become drawers, and main content keeps priority.
- At narrow widths global navigation becomes a compact bottom bar, contextual navigation becomes horizontally scrollable tabs, and drawers become accessible full-height overlays.
- No fixed desktop resolution assumptions; no JavaScript breakpoint system. Responsive behavior is CSS (`@media`, `@container`) and grid tracks.
- Avoid horizontal page overflow at every width.

## Motion principles

- Functional transitions only: 120–180 ms opacity/translate for dialogs, drawers and toasts; 120 ms color/border feedback for controls.
- No looping decorative animation. Loading indicators use a calm pulse/rotation only when motion is allowed.
- `prefers-reduced-motion: reduce` and the in-app Accessibility preference (`data-motion="reduced"`) remove transitions/animations.

## Accessibility requirements

- Semantic landmarks (`nav`, `main`, `aside`, `header`, `footer`), one `<h1>` per view, skip-to-content link.
- Visible focus rings via `:focus-visible` with high-contrast bronze focus color and optional enhanced outline preference.
- Full keyboard operation for dialogs, menus, tabs, drawers, forms and search; Escape closes overlays; focus restoration where implemented.
- Accessible names for all icon-only controls; tooltips supplement rather than replace labels.
- Status/error/toast messages exposed through appropriate live regions; icon + text convey meaning, not color alone.
- Minimum 4.5:1 contrast for body/UI text on dark surfaces and 3:1 for non-text focus/control boundaries, validated in unit tests for approved palette pairs.
