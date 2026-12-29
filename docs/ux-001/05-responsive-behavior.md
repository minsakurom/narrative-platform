# UX-001 — Responsive Behavior and Cross-Platform Adaptation

Date: 2026-12-26
Related: [01-experience-architecture.md](./01-experience-architecture.md), [03-screen-specifications.md](./03-screen-specifications.md), [04-visual-design-system.md](./04-visual-design-system.md), [06-interaction-specifications.md](./06-interaction-specifications.md)

This document defines how the target experience adapts by platform and viewport. The requirement is **coherence without identical layouts**: desktop is a full creative workstation, web is a full but adaptive workspace, and mobile is reorganized around handheld tasks rather than shrunk. All three share vocabulary, universe/context semantics, palette/type systems, state language and the same backend contracts.

Tags: **[E]** existing verified behavior; **[N]** new/redesigned UI over existing contracts; **[T·D1–D3]** target conversation capabilities; **[T·D9]** requires native mobile persistence adapter.

> **Verified baseline:** web layouts have automated Chromium coverage at 1440, 1100, 820, 620 and 390 widths (no horizontal overflow); mobile source has unit/type checks and export builds but **no emulator/device verification**; desktop is the legacy Electron Overview/System shell. Statements below are specifications for the target, not claims that all of it exists.

---

## 1. Breakpoint and platform model

### 1.1 Breakpoints

| Context                          | Range                                                               | Shell model                                                                                                                                  | Source                                                   |
| -------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Desktop workstation (target)** | Electron window, effective content ≥ ~1024; optimized for 1280–1920 | Persistent side rail, universe context bar, multi-pane workbench, docked inspectors/context rail                                             | Target; current desktop has no unified shell             |
| **Web — Full**                   | ≥ 1440px                                                            | Left rail; main + docked inspector/activity columns; universe context bar                                                                    | Existing `min-width: 1440px` in `shell.css`              |
| **Web — Adaptive**               | 900–1439px                                                          | Left rail; inspector/activity are overlay drawers (not columns); universe context bar                                                        | Existing `max-width: 1439px` drawer rules and rail ≥ 900 |
| **Web — Narrow**                 | < 900px                                                             | Bottom navigation (5 destinations); topbar compact; drawers overlay; contextual tabs scroll horizontally                                     | Existing `max-width: 899px` bottom-bar rules             |
| **Mobile — Phone**               | < 760px logical width (portrait and landscape)                      | Dedicated Expo layout: compact header, bottom tabs, horizontal universe/section chips, list→detail, full-screen editors/conversations        | Existing mobile `width < 760` branch                     |
| **Mobile — Large / tablet**      | ≥ 760px logical width                                               | Same mobile information architecture with side rail variant as currently implemented; content max measure increases; no desktop pane cloning | Existing mobile `isWide` branch                          |

Additional existing web micro-breakpoints remain available for content tuning, not for inventing new navigation models: ≤ 700px (compact topbar/padding, stacked field rows), ≤ 620px (paired overlays occupy full width), ≤ 420px (hide topbar eyebrow, tighter dialog padding). Target support includes **320 CSS px** reflow and **200% text zoom**; current automated verification covers 390px and default zoom only.

### 1.2 What is shared and what differs

| Layer                            | Shared across platforms                                                                | Platform-specific                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Vocabulary and navigation labels | Five global destinations; eight universe tabs; entity names                            | Placement (rail, bottom bar, scrollable chips)                                                |
| Context semantics                | Active universe, per-universe world filter, last tab, dirty guard, explicit scope      | Persistence mechanism (web storage now; native adapter D9; desktop renderer/app store target) |
| Visual system                    | Palette presets, semantic tokens, type families/roles, density logic, state treatments | Actual control sizes and layout metrics (touch targets ≥ 44px on mobile/coarse pointer)       |
| Flows                            | Same goal sequence and outcomes; same backend commands                                 | Number of steps/panes; mobile uses dedicated screens rather than modal stacks                 |
| Data and truthfulness            | Same contracts, validation, conflict/partial/dependency/error states                   | Which lists are loaded/paginated and how much fits on screen (must be disclosed identically)  |

### 1.3 Breakpoint behavior rules

1. **Content breakpoints, not device sniffing.** Web uses viewport media queries; mobile uses logical window width (`useWindowDimensions`) as today; desktop uses the same CSS breakpoints as web in its renderer.
2. **No horizontal page scrolling** at any supported width. Tables may scroll inside a labelled container only when a record-row transformation would lose required comparison data; at < 700px, data tables should become record rows with the same fields accessible in detail.
3. **Layouts preserve state across reflow.** Rotating a tablet, resizing a browser or opening a drawer must not reset universe, filters, selected entity, editor draft, conversation scroll/draft.
4. **Overlay exclusivity.** Web < 1440: inspector and activity are drawers; when both would be open they stack as currently (drawer widths capped; at ≤ 620 each occupies full width and only one is interactive at a time). Escape/backdrop dismissal follows the interaction spec.
5. **Motion breakpoints are irrelevant.** `prefers-reduced-motion` and the user preference remove transitions/animations regardless of width.
6. **Density never overrides accessibility.** Density scales spacing/font within limits; mobile minimum touch targets (44×44 CSS px) and text legibility win over compact metrics.

---

## 2. Screen-by-screen responsive composition

Legend: **D** = desktop workstation, **W** = web ≥ 900, **N** = web < 900, **M** = mobile app. Where a cell says "same", the web narrow pattern applies with mobile chrome and touch sizing.

### 2.1 Global shell

| Region               | D                                                         | W                               | N                                                                                           | M                                                                                         |
| -------------------- | --------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Global navigation    | Persistent left rail, 5 destinations + quiet legacy links | Left rail ≥ 900                 | Bottom bar with 5 destinations; legacy links move to Settings → Diagnostics                 | Bottom tabs Home/Studio/Observatory/Archive/Settings                                      |
| Topbar               | Title/breadcrumb, connection badge, actions               | Same; compact at ≤ 700          | Compact; secondary actions in overflow/inspector; world selector removed from global chrome | Compact header per screen; connection badge; no topbar world select                       |
| Universe context bar | Below topbar: switcher + 8 tabs in one row                | Same; tabs may scroll if needed | Sticky under topbar; horizontally scrollable chips with active item scrolled into view      | Under header: universe switcher row + horizontally scrollable section chips               |
| Inspector / activity | Docked right columns (existing ≥ 1440 thresholds)         | Overlay drawers < 1440          | Overlay drawers                                                                             | Dedicated detail screen or bottom sheet for short contexts; no persistent side rail       |
| Dialogs              | Centered modal; short forms only                          | Same                            | Margin 10–16px; scroll inside body                                                          | Full-screen page/sheet for forms/editors; bottom sheet only for short confirmations/menus |

### 2.2 Home, Studio hub, Archive and Observatory

| Screen             | D                                                                                                      | W                                                                                                          | N                                                                                           | M                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Home — resume desk | Editorial header; resume rail as main left column, active universes/activity as secondary right column | Resume rail full-width, universes below, activity below or side-by-side ≥ 1100 if measure remains readable | Single column: header → resume rail → universes → recent activity → quiet destination links | Vertical: compact header → resume blocks → universes list → recent activity; each resume row shows type, title, provenance and one action |
| Studio hub         | Editorial list/grid of universes, max 2–3 columns at ≥ 1440, primary action top-right                  | 2 columns ≥ 1100 if descriptions wrap cleanly, else 1                                                      | 1 column list; New universe visible near heading                                            | 1 column record rows; New universe sticky/top action; universe count derived label preserved                                              |
| Observatory        | Scoped header; section tabs; table/graph + inspector docked where wide                                 | Inspector drawer; table horizontal scroll only if needed                                                   | Stacked section header + filters + list/table→detail; analysis as vertical bar rows         | Reorganized as section list screens; graph secondary to relationship list; filters in compact chips/sheet                                 |
| Archive            | Scoped header; Library/Versions/Event history/Sessions; detail inspector                               | Drawer inspector                                                                                           | Lists/cards→detail; tables become record rows; scope/filter sheet                           | Dedicated list screens and detail screens; Versions grouped by type; sessions console dedicated screen with collapsible advanced sections |

**Home specifics:** the resume rail becomes a vertical list of full-width rows below 1100; no horizontal scroll for resume items. Universe rows never rely on hover to reveal Edit/Archive — overflow menu is focusable and touch-accessible. Activity feed clamps meta but keeps event type/time visible.

### 2.3 Universe workspace sections

| Screen                       | D                                                                                                    | W                                                               | N                                                                                                                    | M                                                                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Overview                     | Masthead with inline pulse facts (no KPI card grid); resume rows + worlds; activity secondary column | Single column but worlds in 2-up rows if ≥ 1100; activity below | Single column; world rows full-width; sections separated by dividers                                                 | Single column; pulse facts wrap as inline definition list; world rows full-width with Open action                                     |
| Characters                   | Dense list/table; optional inspector; filters inline                                                 | List/table full width; inspector drawer                         | Record rows (name, world, status, modified); filters in sheet/popover; world filter remains visible as a chip/select | Record rows → Character Hub; New character as primary action; search/filter collapsible                                               |
| Character Hub                | Profile editorial column + inspector/context; tabs Profile/Conversations/Relationships/Activity      | Single content column; related/activity stacked after profile   | Stacked sections in tab-like order; profile first; metadata collapsible                                              | Full-screen page; Profile first; Conversations/Relationships/Activity as scrollable sub-tabs or sections; Edit profile sticky primary |
| Conversations index (target) | Character-grouped index pane + right detail/empty state                                              | Single list with grouping headers; row opens workspace          | Single list; filters collapsible                                                                                     | Full-screen list grouped by character; filters in sheet; New conversation in header/bottom action                                     |
| Locations                    | List + inspector; Hierarchy view as tree panel                                                       | List; hierarchy toggle; inspector drawer                        | List/Hierarchy toggle; indented nested list with text labels; detail opens drawer/page                               | Full-screen list; Hierarchy as collapsible accessible nested list; detail page; create as full-screen form                            |
| Events                       | Filters bar; Timeline or Log table; detail inspector docked                                          | Inspector drawer                                                | Single column; Log becomes event rows; Timeline keeps day groups; detail full-screen/drawer                          | Timeline default; Log as scrollable list; detail full-screen; advanced JSON collapsible                                               |
| Relationships                | List + graph side-by-side or toggle with inspector docked                                            | Toggle/list+graph; inspector drawer                             | **List default**; Graph secondary view with legend and selectable nodes linked to the always-available list          | List default; graph reachable as optional view with pan/zoom buttons; detail page; create full-screen                                 |
| Configuration                | Single focused content column (~760px) with section anchors; no side rail                            | Same, centered                                                  | Single column; sections collapse into stacked anchors or sub-navigation                                              | Full-screen grouped settings; Save sticky; destructive Archive section at bottom with confirmation                                    |

### 2.4 World workspace and entity hubs

| Context                                                 | D                                                                                                                       | W / N / M                                                                                                                                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| World workspace                                         | Breadcrumb + world header; sub-navigation Overview/Stories/Canon/Sessions & Activity/Configuration; content + inspector | Same information as stacked or horizontally scrollable sub-nav; below 900 sub-nav scrolls, inspector is drawer/detail; mobile sub-nav chips and full-screen detail                    |
| Stories                                                 | Table/list of stories in world; story detail inspector; create/edit full editor/drawer                                  | N: record rows; M: list→story detail→full-screen editor; Archive story confirmation states status semantics                                                                           |
| Hybrid editor (Character/World/Universe/Story/Location) | Full page or wide drawer: sticky header with mode switch, canvas/columns; optional inspector                            | 900–1439: full-page with centered content; < 900: full-page; Document and Structured modes are sequential, never side-by-side squeezed. Sticky bottom bar on narrow with Save/Cancel  |
| Structured JSON editor                                  | Key/value rows with inline value fields; raw JSON toggle per field/object                                               | Rows stack label above input < 700; raw JSON uses horizontal scroll inside editor only, never page overflow; mobile full-screen with collapsible advanced fields                      |
| Event detail                                            | Inspector docked or full page; payload viewer resizable                                                                 | Drawer/page; payload wraps long strings with internal horizontal scroll and copy action; mobile full-screen                                                                           |
| Session console                                         | Session list/queue + inspector with lifecycle/interaction/recovery; terminal-like payload sections use mono             | N: list→inspector page/drawer; M: dedicated session screen, lifecycle buttons wrap as full-width rows, advanced interaction console collapsed by default and clearly labeled advanced |

### 2.5 Conversation studio (target D1–D3)

| Region                 | D                                                                             | W (≥ 1440)                                                                    | Web 900–1439                                                    | Web < 900                                                         | M                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Index                  | Left pane                                                                     | Left pane (280–320px)                                                         | Collapsible index pane; list view + workspace                   | Full-screen index → workspace with Back                           | Full-screen index → workspace                                                            |
| Header                 | Character link, title, world/context chips, actions                           | Same                                                                          | Compact; context chips truncate with accessible full names      | Wrap to two rows; context button opens rail                       | Back + character/title; context button opens sheet                                       |
| Message stream         | Main column, comfortable measure (~68ch), own scroll region                   | Same                                                                          | Same; context rail is drawer                                    | Full width; Back returns to index/character                       | Full width, safe-area respected; stream is the primary scroll region                     |
| Context rail           | Docked right column                                                           | Docked right column                                                           | Overlay drawer opened from header; not persistent               | Overlay drawer                                                    | Bottom sheet / dedicated sheet from header button                                        |
| Composer               | Sticky bottom of stream column; auto-grow up to ~6 lines then internal scroll | Same                                                                          | Same; adjacent rail toggle                                      | Full-width, sticky above safe area/bottom nav hidden in workspace | Sticky above keyboard/safe area; Send/Stop ≥ 44px; keyboard avoidance verified on device |
| Optional entity editor | Side pane/tabbed right rail beside conversation                               | Side drawer replacing rail temporarily? Prefer editor drawer retaining stream | Drawer/page with explicit Back to conversation; state preserved | Full-screen push with Back to conversation; state preserved       | Full-screen push with Back; conversation state preserved                                 |
| Proposal card          | Inline in stream, diff columns                                                | Same                                                                          | Diff stacks old→new rows                                        | Stacks vertically                                                 | Stacks; Apply/Edit/Discard full-width buttons                                            |

The conversation is intentionally **not** a bubble layout; alignment, sender labels, typography and separators communicate turns (see doc 04). On narrow screens, label placement must remain readable when horizontal space cannot indicate sides.

### 2.6 Settings

| View                             | D / W ≥ 900                                                                    | N < 900                                                                             | M                                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Settings navigation              | Two-column: grouped section navigation + focused content column (max ~760px)   | Stacked section nav (wrapping pills or select) above content; content single column | Settings home list of grouped sections with current value summaries → section screen; sub-sections as grouped list |
| Appearance palette controls      | 4-option swatch grid with label/description, selected indicator not color-only | 2-column swatches                                                                   | 2-column or vertical rows; selection marked with check + border + text                                             |
| Density/navigation/accessibility | Labeled control rows                                                           | Rows stack; selects full-width                                                      | Labeled rows; controls ≥ 44px; no hover-only help                                                                  |
| AI Providers / Models (target)   | Provider list + detail/edit panel; password field within focused column        | Single column, dialogs/sheets for add/replace/remove                                | Full-screen provider list/detail; secret field with helper text; confirmations full-screen sheets                  |
| Diagnostics                      | Definition rows + capability list with status badges; copy button              | Stacked                                                                             | Stacked diagnostic groups, collapsible capability list; copy action; legacy links (where applicable)               |
| Workspace                        | Existing controls                                                              | Same                                                                                | Same; copy clearly states browser vs device persistence                                                            |

---

## 3. Mobile reorganized (not shrunk)

Mobile uses its own composition, not a responsive copy of the desktop grid:

1. **Bottom tabs** = Home, Studio, Observatory, Archive, Settings. Inside Studio, the universe workspace owns horizontal section chips (8 tabs) and a universe switcher. Observatory/Archive remain global/scoped lenses as on web.
2. **Home** is a vertical resume feed: active universe, active/paused sessions, recent edits, recent conversations (target only). No diagnostic hero, no side-by-side panels.
3. **List → detail → edit** replaces simultaneous list/editor/graph panes. Back returns to the same list position, filters and selected world (in-memory; device persistence D9).
4. **Full-screen editors** with sticky Save/Cancel, safe-area padding and keyboard avoidance. Document mode and Structured mode switch via a segmented control at the top; each scrolls independently. JSON raw mode uses internal horizontal scroll for code only.
5. **Conversations (target)** are full-screen: index → workspace; context rail is a sheet; composer sits above the keyboard and bottom inset while the workspace is open; stream scroll stays above composer.
6. **Graphs and tables** are secondary to lists on phone; every graph action has a list/table equivalent and any zoom/pan has button/keyboard-accessible alternatives.
7. **Touch rules:** interactive targets ≥ 44×44 CSS px with at least 8px separation; swipe actions are never the only path (menus/buttons always present); hover-only info is prohibited; text selection/copy works in code and conversation content.
8. **Persistence honesty:** until **D9** native storage is implemented, preferences/context may fall back to in-memory storage and must not promise survival across app restarts. UI copy, documentation and acceptance claims must match the actual adapter. Credentials are never stored in D9 or any client store.

---

## 4. Desktop workstation (target)

Desktop is not simply the web app in a frame; it is the full workbench:

- **Persistent chrome:** side rail + universe context bar remain while working; keyboard shortcuts (see doc 06) for global destinations, switcher, inspector/activity, save and refresh.
- **Multi-pane:** on sufficiently wide windows, conversation studio can show stream + context rail + editor/inspector together; entity workbenches keep list + content + inspector docked. Below the same thresholds used by web, panels collapse to drawers so the workbench remains usable in smaller windows.
- **Secure integration:** renderer stays sandboxed without Node integration; backend access continues through narrow validated IPC or an HTTP client with the same contract validation. Secret entry, if the renderer ever hosts AI provider settings, must still be write-only to the server and never retained in renderer storage, memory logs or files (doc 01 §8.3).
- **Current status:** none of the unified workspace exists in `apps/desktop` today; the legacy Overview/System shell is preserved until the port phase in doc 07. Until then, UX-001 desktop specs are target-state and must not be described as shipped.

---

## 5. Content, overflow and overlay rules

1. **Measure limits:** prose/document editor 60–75ch; settings content max ~760px; metadata labels/values use definition lists that wrap or move to a second line rather than truncate essential values. Identifiers/JSON may truncate in lists with full value available via copy/detail, never in detail views.
2. **Tables:** wrap cell text up to 2–3 lines; numeric/mono data never wraps mid-token unless inside code viewer. Under 700px, replace multi-column tables with record rows showing the fields needed to identify/choose; full record detail shows the rest. Accessible table semantics remain for real tables on wider screens.
3. **Filters:** filter bars wrap to multiple rows at medium widths; below 700px, primary filter (scope/world/type/search) stays visible or in a clearly labelled Filters button/sheet showing active count; all active filters are visible as removable chips.
4. **Drawers:** overlay drawers are modal enough to trap focus only when they are the active sheet; Escape closes topmost; backdrop click closes unless a dirty draft requires confirmation; return focus to trigger. At ≥ 1440 inspector/activity are docked and non-modal (existing behavior preserved). Nested drawers are prohibited; opening a detail from a drawer replaces its content or navigates.
5. **Dialogs:** short forms/queries only; if content exceeds roughly 6 fields or includes document editing, use a full page/large editor. Dialog body scrolls, header/footer stay visible while submitting. On mobile, confirmations become bottom sheets or full-screen sheets with large buttons.
6. **Toasts:** positioned bottom-center/right above bottom bars and safe areas; never cover primary actions/composer; screen reader announcements still fire.
7. **No hidden primary actions:** everything needed to complete a task is visible in the viewport without hover, right-click or horizontal scrolling; overflow menus are for secondary actions (Archive, duplicate-adjacent utilities, Edit when space is tight).
8. **Partial-content notes:** "Based on loaded records" disclosures stay adjacent to the values they qualify at every breakpoint; do not hide them in tooltips, especially on mobile.

---

## 6. Zoom, reflow, orientation and input modes

| Concern                              | Requirement                                                                                                                                                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200% browser zoom / text enlargement | Text resizes without clipping controls or overlapping content; no fixed-height text containers; sticky headers/footers do not consume the whole viewport; horizontal page scroll absent at 1280px zoomed 200% (test target). |
| 320 CSS px reflow                    | Home, list, detail, editor, settings and (target) conversation remain usable; tables become rows; tabs scroll; no two-column squeeze.                                                                                        |
| Mobile orientation                   | Rotating phone/tablet preserves current screen, scroll/selection where feasible, draft, conversation composer text; no reload. Safe-area insets reapplied.                                                                   |
| Long locale strings (Spanish)        | Buttons/tabs wrap or grow; no text clipping; tab labels may scroll; abbreviated labels only if full accessible name remains.                                                                                                 |
| Keyboard (desktop/web)               | All functions reachable; logical tab order reflects visual order; focus never lost to off-screen or hidden region; drawer/dialog focus management per doc 06.                                                                |
| Touch vs pointer                     | Coarse pointers get ≥ 44px targets, no hover-only actions; fine pointers get compact workstation affordances without shrinking touch necessities on hybrid devices.                                                          |
| Reduced motion                       | Overlay/drawer animations disabled; streaming text updates remain comprehended without animated cursor.                                                                                                                      |
| Dark environment                     | Dark-only palette presets remain legible; forced-colors/Windows high contrast not yet verified and is a required manual/automated gate before claiming compliance.                                                           |

---

## 7. Connection, loading and platform-specific states

- **Web/desktop:** backend unreachable shows global connection indicator; existing loaded views may remain visible only as clearly stale/offline (when such retention exists) with write actions failing honestly; no offline write queue is promised (no sync contract).
- **Mobile:** network loss mid-read or mid-send must show in-screen notice, preserve composer draft, and retry on explicit action; connection/permission errors use the same state components/wording as web. Background/resume behavior on device must be verified (not assumed).
- **Native mobile storage D9:** preferences/context load synchronously/asynchronously before first paint or show a brief neutral splash, then apply; storage failure falls back safely with a visible, non-blocking notice rather than silent reset.
- **Desktop:** connection diagnostics use IPC/health as today until unified port; large window layouts must behave like web at equivalent CSS widths.

---

## 8. Responsive verification matrix

| Surface                              | Required viewports / modes                                                                                                                           | Status                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Web shell + existing views           | 1440, 1100, 820, 620, 390; no horizontal overflow; drawers < 1440; bottom nav < 900                                                                  | Existing automated baseline (Chromium)                      |
| New universe workspace/Home/Settings | 1440, 1100, 820, 620, 390 plus 320 reflow; palette/density variants; Spanish long strings                                                            | Target automated checks when implemented                    |
| Conversations (target)               | 1440, 1100, 820, 620, 390; streaming, long history, long unbroken strings, context rail/drawer                                                       | Target after D1–D3                                          |
| Desktop                              | 1440×900, 1280×800, 1024×768; drawer thresholds; keyboard-only sweep                                                                                 | Blocked until unified desktop port                          |
| Mobile                               | Phone portrait + landscape, tablet width ≥ 760 (e.g. 390×844, 844×390, 768×1024, 820×1180 logical) on iOS and Android plus reduced motion/large text | Not verified today; requires D9 and device/emulator harness |
| Zoom/accessibility                   | 200% zoom/reflow, reduced motion, strong focus, screen reader, axe, forced colors, Firefox/WebKit                                                    | Not verified today; acceptance gates in doc 08              |

**Acceptance mapping:** AC-RSP-01–10, AC-MOB-01–08, AC-A11Y-01–10. Every phase in doc 07 must pass the rows applicable to the surfaces it ships; unverified platform rows are reported as limitations, not assumed complete.
