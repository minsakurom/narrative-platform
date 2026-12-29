# UX-001 — Screen Specifications

Date: 2026-12-26
Related: [01-experience-architecture.md](./01-experience-architecture.md), [02-user-flows.md](./02-user-flows.md), [04-visual-design-system.md](./04-visual-design-system.md), [05-responsive-behavior.md](./05-responsive-behavior.md)

Legend: **[E]** existing contract/behavior · **[N]** new/redesigned UI over existing contracts · **[T·D#]** target, blocked by dependency D#. Every screen uses semantic tokens, real API data, honest states and localized copy. "Desktop / Web / Mobile" notes assume the platform rules in doc 05.

---

## 0. Route map (conceptual, implementation-ready)

Hash routing remains (no server routing requirement). Proposed canonical routes:

| Route                                                                   | Screen                     | Notes                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#/home` (and empty hash/root)                                          | Home                       | Existing default                                                                                                                                                                                                                                                                    |
| `#/studio`                                                              | Studio hub                 | Universe gallery + create                                                                                                                                                                                                                                                           |
| `#/studio/u/:universeId/:section` (`overview` default)                  | Universe workspace section | `section` ∈ `overview`, `worlds`, `characters`, `conversations`, `locations`, `events`, `relationships`, `configuration`                                                                                                                                                            |
| `#/studio/u/:universeId/worlds/:worldId`                                | World workspace            | Sub-view query/segment for `overview`, `stories`, `canon`, `activity`, `configuration`                                                                                                                                                                                              |
| `#/studio/u/:universeId/characters/:characterId`                        | Character Hub              | Optional segment `conversations` etc.                                                                                                                                                                                                                                               |
| `#/studio/u/:universeId/conversations`                                  | Conversations index        | D1                                                                                                                                                                                                                                                                                  |
| `#/studio/u/:universeId/conversations/:conversationId`                  | Conversation workspace     | D1–D3                                                                                                                                                                                                                                                                               |
| `#/observatory/:section`                                                | Observatory global/scoped  | Sections preserved: `relationships`, `timeline`, `events`, `analysis`, `simulations`                                                                                                                                                                                                |
| `#/archive/:section`                                                    | Archive global/scoped      | Sections preserved: `library`, `versions`, `events`, `sessions`; optional session selection `?session=`                                                                                                                                                                             |
| `#/settings/:section`                                                   | Settings                   | Existing + new sections; old `accessibility`, `density`, `navigation`, `workspace`, `reference`, `appearance` remain valid                                                                                                                                                          |
| `#/overview`, `#/system`                                                | Legacy diagnostics         | Preserved                                                                                                                                                                                                                                                                           |
| `#/studio/:oldSection` (`worlds`, `stories`, `characters`, `locations`) | Compatibility redirect     | Redirect to Studio hub (or last universe workspace when an active universe exists and section maps: `characters` → `characters`, etc.); never 404. `stories` → active/last universe chosen first world? If no world context, Studio hub with notice; document in roadmap migration. |
| Unknown hash                                                            | Home                       | Existing behavior; optional notice                                                                                                                                                                                                                                                  |

Route parameters for filters (e.g., `?world=`, `?scope=universe|all`, `?type=`) are optional enhancements; if not encoded, preserve in session memory. Deep-link targets must resolve against API and show not-found states.

---

## 1. Global shell

### SH-01 Global shell `[E + N]`

**Purpose:** Stable frame providing navigation, context, status and truthful connection state across every screen.

| Region                                                            | Content                                                                                                                                                  | Behavior                                                                                                                                                                                |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skip link                                                         | "Skip to main content"                                                                                                                                   | Existing; focuses `#main-content`                                                                                                                                                       |
| Global rail (left, ≥900px)                                        | Brand mark; destinations Home, Studio, Observatory, Archive, Settings; quiet footer links Overview, System (legacy)                                      | Active destination via `aria-current="page"`; compact rail style supported; bottom bar below 900px with 5 destinations (legacy links move into Settings → Diagnostics on narrow widths) |
| Topbar                                                            | Destination context title/breadcrumb; optional scope control; connection badge; refresh workspace/connection; inspector/activity toggles when applicable | No world `<select>` in global chrome (replaced by universe context, doc 01 §4)                                                                                                          |
| Universe context bar (when universe active, inside/around Studio) | Universe switcher (current universe name + archived badge + menu of recent/all universes + "Studio hub"), 8 contextual tabs with icons                   | Horizontally scrollable on narrow widths; persists active tab; disabled write context reflected if archived; switcher shows archived marker                                             |
| Main                                                              | Routed screen                                                                                                                                            | `#main-content` focus target; page scroll region; content max-width appropriate per archetype (workbench full width, editor prose measure ~65–75ch)                                     |
| Inspector / context rail                                          | Right panel: entity detail or conversation context (target)                                                                                              | Desktop: docked grid column ≥1440; web <1440: overlay drawer; Escape closes; state persists per context; focus management                                                               |
| Activity rail                                                     | Contextual recent events                                                                                                                                 | Existing on Studio/Observatory/Archive; desktop docked, narrower overlay drawer; optional on universe screens via toggle                                                                |
| Toasts                                                            | Success/warning/error notifications                                                                                                                      | `aria-live` polite (assertive only errors per existing pattern); auto-dismiss with pause on hover/focus as current                                                                      |
| Status line / hidden test hooks                                   | contract/version info for diagnostics                                                                                                                    | Keep out of primary visual hierarchy; retain sr-only/version in Diagnostics/legacy                                                                                                      |

**States:** checking/connected/error connection; workspace loading/error; archived universe; dependency-unavailable; global leave-guard dialog when dirty.

**Responsive:** Desktop/wide web: persistent rail + context bar; web ≤1439: inspector/activity as drawers; web/mobile <900: bottom navigation, context tabs horizontally scrollable, header compact; mobile adds safe-area handling.

**Dependencies:** existing; D1 for conversation context rail.

---

## 2. Home

### H-01 Home (resume desk) `[E + N]`

**Purpose:** Resume prior work; orient to active universes; surface real recent activity. No developer metadata hero.

**Regions**

1. **Header** — editorial "Narrative Platform" title (existing identity preserved as wordmark/title) + short orientation sentence; connection state is in shell badge; optional inline retry only when disconnected.
2. **Resume rail** — visible when any resume source exists (see doc 01 §5):
   - Active universe item (local context + real universe record): name, world count (loaded scope), last tab, "Open universe".
   - Active/paused sessions: status badge, story/world names when resolved, modified time, "Open runtime console".
   - Recently edited records: up to N (e.g., 5) newest across loaded universes/worlds/characters/stories (labels tell provenance: type + name + modified timestamp); clicking opens its workspace/hub.
   - Recent conversations (only D1): character, snippet/title, last activity, world; clicking opens conversation.
     Each item is a list row/editorial block, not a stat card. If local context points to missing record: single dismissible notice + clear action.
3. **Universes** — heading + "New universe"; cards/list rows showing name, description excerpt, world count (loaded scope disclosed), modified time, archived badge (active list excludes archived; archived viewable via Archive/Studio archive filter target), actions Enter / (menu) Edit, Archive. Empty state: illustration-free editorial prompt + create button.
4. **Recent activity** — EventFeed (existing compact) with "View all events"; honest empty/error. When active universe set, optionally show universe-scoped events with label; else global.
5. **Destinations** — quiet inline links: Studio hub, Observatory, Archive. No numbered environment cards.
6. **Connection/error** — connection error panel with Retry (existing); workspace list error with per-block retry; zero state never misleading.

**Data:** `listUniverses`, `listWorlds`, `listEvents`, `listSessions`; local context keys (activeUniverseId, lastTab, lastLocation); conversation list D1. No fabricated metric totals.

**Actions:** Enter universe (sets context → `#/studio/u/:id/:lastTab`), New universe (dialog), Edit/Archive universe (if permitted; `[N]` over existing contracts; archive confirmation), Open session, Open record, View all events, Retry.

**States:** checking/loading skeletons per block; empty (first-run); partial block errors; backend-down error panel; stale context notice; archived-active-universe fallback notice.

**Responsive:** Desktop/wide: resume rail as prominent list + universes in two-column or editorial split; Web: single column stacked, rail items as rows; Mobile: compact header, resume blocks first, horizontal universe cards if needed but prefer vertical list rows; bottom tabs.

**Preservation:** zero-state, real data, neutral error/retry, identity title retained. Diagnostics (backend URL/version/contracts) move to Settings → Diagnostics (and remain in legacy Overview/System).

---

## 3. Studio hub

### ST-01 Studio hub `[N]`

**Purpose:** Platform-level front door to creation: browse universes, create one, enter its workspace. Hosts the Universe workspace routes conceptually.

**Regions**

- Page header: eyebrow "Studio", title "Your universes" (localized), primary action "New universe".
- Search/filter: client-side over loaded universes; sort by modified/name (client-side; pagination target "Load more" over existing limit/offset).
- Universe list: editorial rows or restrained cards: name (Literata), description, world count/derived labels, modified time, archived state (if shown); primary "Enter", secondary menu "Edit details", "Archive".
- Empty state: "No universes yet" + create CTA + brief explanation of what a universe contains (worlds, characters, stories, canon).
- Footer note: "Studio is where you build canon. Observatory and Archive remain available across all universes."
- Existing global section capabilities remain reachable: Worlds index across universes is superseded by universe workspace but a "Browse worlds" secondary tab may show all worlds with universe filter for power users (`[N]` optional; preserve existing cross-world browsing desire). If omitted, document route compatibility from `#/studio/worlds`.

**States:** loading, empty, error/retry, pagination/load-more (if total > page), dependency-free.
**Actions:** New universe (dialog `D-01`), Enter, Edit, Archive (confirmation).
**Responsive:** desktop grid max 2–3 columns or editorial list; web single column list; mobile stack rows; primary action accessible at top.

---

## 4. Universe workspace

### UW-00 Contextual frame `[N]`

Shared by all 8 tabs:

- **Context bar:** universe switcher; 8 tabs in fixed order with icons: Overview, Worlds, Characters, Conversations, Locations, Events, Relationships, Configuration.
- **Universe header strip** (compact, inside pages where useful): universe name (Literata), archived badge if archived, quick actions contextual to tab. Avoid repeating full identity card on every tab; use page header per section.
- **Archived universe banner:** "This universe is archived. Records are read-only." (read-only mode disables primary write buttons with tooltip/short explanation).
- **Dependency state** for Conversations when D1 absent: friendly factual notice inside the tab (and empty state copy). No composer, no fake records.
- **Global tabs behavior:** switching tabs preserves universe and world filter; dirty edit guard triggers if leaving an editor with unsaved changes.

### UW-01 Overview `[N]`

**Purpose:** "Where is this universe and what's happening?" Entry after selecting/creating a universe.

**Regions**

1. **Universe masthead**: universe name (h1, Literata), description (or edit prompt), metadata summary (modified, created, version, archived state); actions: "Edit universe", overflow (Archive).
2. **Universe pulse (inline facts, not stat-card grid)**: counts derived from loaded records — Worlds (N), Characters (N loaded), Stories (N loaded), Events (N loaded) — each with a disclosure tooltip if page-limited; link to sections. If counts exceed loaded page, label "N+ shown from loaded records" or implement load-more; never lie.
3. **Continue in this universe**: resume rows if local context for this universe: last world/character/section, active session in this universe (real sessions across worlds), latest conversation (D1). "Open" actions.
4. **Worlds**: world cards/rows (name, canon version, description excerpt, characters/records counts only if loaded), open World workspace; primary "New world"; empty state.
5. **World configuration summary**: selected world or list? Keep table/list in Worlds/Configuration; Overview shows a short "Canon" line: latest world modified, canon versions — avoid duplicating full config.
6. **Recent activity in universe**: events scoped to universe's worlds (with loaded-scope disclosure if needed), link to Events; empty/error states.
7. **Dependency-aware section**: if D1 exists, "Recent conversations" block; otherwise omitted.

**Actions:** Edit universe, New world, Enter world, Create character/story, View events, Open session; all with real contracts.
**States:** empty universe (no worlds) onboarding; archived (read-only); errors per block; no fake activity.

### UW-02 Worlds `[N]`

**Regions**

- Page header "Worlds" + count + "New world".
- World list (editorial rows or restrained cards): name (Literata), description excerpt, `canonVersion`, modified, archived badge; actions: Open, Edit, Archive, plus "View stories/characters".
- Empty state: create world in this universe (universe fixed).
- Paginated "Load more" (existing `limit/offset`).

**World dialog (`D-02`):** universe fixed display (not editable), name, description, canonVersion (integer ≥1), worldConfiguration (structured JSON editor with raw fallback), metadata (structured/raw); validation hints; on submit `POST`/`PATCH`; conflict handling.

**World workspace (`WS-01`)** — reached via `#/studio/u/:universeId/worlds/:worldId`:

- Breadcrumb: Universe / Worlds / World name.
- Header: world name, universe, canon version, archived state; actions Edit, Archive, New story, New character.
- Sub-navigation (within world, not replacing universe context): Overview, Stories, Canon, Sessions & Activity, Configuration.
  - _Overview_: description (document/editorial), configuration summary, counts with scope label, recent events filtered by worldId, linked sessions.
  - _Stories_: list/create/edit/archive stories (status: draft/in_progress/completed; archived via archive action or status edit allowed by contract — show archived badge clearly), story columns name/status/version/modified; detail includes sessions for story (via `listSessions({storyId})`). Preserves Story CRUD and status-based archive semantics.
  - _Canon_: characters/locations/relationships filtered world; link to universe-wide sections; quick add.
  - _Sessions & Activity_: sessions for world, events for world; links to Archive Sessions runtime console.
  - _Configuration_: world name/description/canonVersion/worldConfiguration/metadata edit; archive world. No unarchive.
- States: loading/error/empty/archived read-only; missing world → not found + back to Worlds.

### UW-03 Characters `[N]`

**Regions**

- Page header "Characters" + count (loaded scope) + "New character"; world filter ("All worlds in this universe" + each world); optional client-side name/status filter over loaded items.
- List/table: name (Literata link to Character Hub), world, current status/ location (if resolved), traits summary or conditions, modified, archived badge; row actions Open/Edit/Archive. On narrow: editorial list rows with name/world/status.
- Empty state (no characters): CTA New character; if no worlds, explain world prerequisite + create world.
- Pagination: "Load more" over existing `limit/offset`, scope note when more exist.
- Archived records excluded by default; optional "Show archived" toggle maps to `includeArchived` (existing query support) — consistent with Archive.

**Dialogs:** New character (`D-03`) minimal; Edit profile uses full Hybrid Editor (below).

### CH-01 Character Hub `[N]`

**Purpose:** Home for a character: read, edit, converse (target), relate, trace activity.
**Regions**

- Breadcrumb `Universe / Characters / Name`; header: name (h1 Literata), world link, archived/status badges, primary "Edit profile", "New conversation" (D1; disabled with reason if provider absent? creation can exist if D1; generation depends D2/D3), overflow Archive.
- Tabs: **Profile**, **Conversations** (D1), **Relationships**, **Activity**; on desktop these may be left in-page anchors or sub-tabs; state preserved in route segment where practical.
- **Profile**:
  - Editorial description block (Literata; show "No description yet" + Edit).
  - Structured summary panel: Personality (traits/values/motivations/fears as tag lists; temperament), Current state (status, location link by id if resolvable + name, conditions list), Attributes & custom data (rendered as compact key/value; JSON view toggle), Metadata (collapsible, raw/structured).
  - IDs and version details in a collapsible "Record details" area (mono).
- **Conversations** (D1): list of conversations for this character (status, title/snippet, updated time, context chips); "New conversation"; empty state explains conversations persist with context; if D1 absent tab shows dependency notice or is hidden until enabled (consistent with flag rules; requirement says contextual nav includes Conversations — inside Character Hub show notices, don't fabricate).
- **Relationships**: relationships where character is source or target (fetched from universe/world relationship lists); grouped by world/type; endpoint links; "Add relationship" opens dialog with world/character preset; edit only attributes/metadata; archive.
- **Activity**: events whose `relatedEntities` include this character OR otherwise linked by existing data? Only show what can be truthfully derived from `relatedEntities` (payload/related entities contract). If events don't reference character, note "No events reference this character yet." Do not guess from names. Load universe/world events and filter by relatedEntities match (client-side, label loaded scope). Sessions: none directly linked in contracts except via events' sessionId; show sessions when events link or omit.
- **Hybrid Editor** (`ED-CHAR`, described in §10).
- **States:** loading; not found; archived read-only banner; partial fetch errors per panel with retry; event/list partial disclosure.

### UW-04 Conversations index `[N / T·D1]` — target

**Regions**

- Page header "Conversations" + description ("Ongoing conversations with characters in this universe, each bound to its narrative context."); primary "New conversation".
- Filters: character (searchable from loaded characters), world ("All worlds"/specific), status (Open/Archived), optional sort (recent activity); search within loaded threads.
- Content: grouped by character: character name (link to Hub) + threads list: title or first-line auto-title, snippet, last activity time, world/context marker, status/streaming indicator; row opens Conversation workspace. If character archived, badge.
- Side/empty panel (desktop): guidance on context and persistence; "Start from a character" list maybe. Empty state (no conversations): "No conversations yet" + "Start with a character" selector or link to Characters; if no characters: link to create a character.
- Dependency state (D1 absent): factual notice that conversation persistence and AI provider contracts are not enabled in this build; no fake list; reference to roadmap? For end users keep concise: "Conversations aren't available in this build yet. You can still build canon, events and sessions." (localized).
- Pagination/load-more when contract provides list pagination.

**Dependencies:** D1 (domain, API, list pagination); D2/D3 for generation state indicators.

### CV-01 Conversation workspace `[T·D1–D3]` — target

**Regions (desktop)**

1. **Header:** back to Conversations; character name + link to Character Hub; conversation title (editable if contract supports; small); status; world + context chips; actions (archive conversation if supported, overflow).
2. **Message stream** (main): chronological messages; human vs character distinct via alignment + label + typography + subtle surface difference (not color alone); timestamps; system notices (context changes, interrupted); per-assistant-message "Context used" disclosure (expandable list of context refs/canon version); streaming cursor/state; failed message with Retry/Discard; "Load earlier" when paginated.
3. **Composer** (bottom, sticky): multiline auto-grow textarea, keyboard hint/shortcut (e.g. Enter sends / Shift+Enter newline, localized), Send; while streaming Send becomes Stop; disabled state with explicit reason (provider not configured, missing required context, archived conversation, offline, permission). Character counter only if contract limit defined; no fake "typing" beyond real streaming.
4. **Context rail** (right; collapsible): Context header; World + canonVersion; Character state summary; bound entities list with links and remove/manage if contract supports; "Context sources are shared with the model" note; provider/model indicator if configured; link to Settings AI Providers when unconfigured.
5. **Proposal cards** inline in stream (optional D3): target entity type/name, field diffs, Apply / Edit / Discard; applying uses existing APIs; results inline.

**Regions (mobile):** header with back to conversations/character; stream full-screen; composer fixed above safe area; context accessible via header button opening a bottom sheet/drawer; proposal cards expandable; no side rail. **Web:** context rail collapsible drawer below 1440.

**States:** dependency unavailable (D1 missing) at route level; no messages yet (empty thread with context summary—no fake welcome message from character); loading history; loading earlier; sending; streaming; stopped; failed with retry; provider unavailable; offline/queued; archived read-only; missing/archived bound entity banner; conversation not found.

### UW-05 Locations `[N]`

- Header "Locations" + count (loaded) + "New location"; world filter; view toggle List / Hierarchy (tree per world); optional type filter (region/settlement/building/room/landmark/other).
- List rows/cards: name, type badge, world, parent name (resolved if loaded) or "Top level", modified, archived badge; actions Open/Edit/Archive.
- Hierarchy: accessible nested list showing parent-child indentation; expand/collapse with keyboard support; selecting opens detail inspector/page: description, type, world, parent link, child links, characters currently here (derived from loaded characters `currentState.locationId`; label scope), metadata, version.
- Empty state with world prerequisite; archived locations excluded by default with show-archived option (existing `includeArchived`).
- Dialog `D-04`: world (fixed when filtered), name, description, locationType (required enum), parentId optional filtered to same-world locations and excluding self/descendants (hint), metadata. Backend validation errors surfaced (cycle, cross-world, archived world).

### UW-06 Events `[N]`

- Header "Events" + description (immutable log); filters: world (All / specific), view mode Timeline | Log, event type (from loaded values or filter input), session filter (optional via loaded sessions).
- **Timeline:** grouped by day (localized date headings); items: time, event type label (monospace namespace), summary of related entity links (resolved when loaded), session marker; keyboard focusable list items; click opens Event detail.
- **Log:** DataTable columns: eventType, world, occurredAt, sessionId (short/empty), related entities count, sequence; sort default newest first by occurredAt; row select updates inspector.
- **Event detail:** event type, occurredAt/recordedAt, sequence (mono), schemaVersion, world link, sessionId link to Archive Sessions (`?session=`), causedByEventId link (fetch if needed; 404 handled inline), relatedEntities links (character/location/relationship/story/session/world if resolvable; unresolved shows type+id mono), payload JSON viewer with copy + expandable raw/collapsible; "Immutable event — events cannot be edited or deleted" notice. Refresh action.
- **Empty state:** no events recorded yet with explanation that runtime/domain operations produce events; link to Archive Sessions/legacy? no fabricated events.
- **Pagination/limits:** fetch per-world or via `eventType`/`sessionId` filters; "Load more" with limit/offset; label scope when merged across worlds ("Showing events from X worlds, loaded N of M") — be precise; never claim full-universe totals from partial pages.
- **Actions:** read-only (no create/edit/delete event UI); filters, select, refresh, copy payload, navigate related.

### UW-07 Relationships `[N]`

- Header "Relationships" + count (loaded) + "New relationship"; filters: world, type (ally/rival/family/mentor/knows/self), maybe directed/undirected indicator.
- **List tab** (default on mobile/narrow): DataTable or list rows: source character name (or id), relation type + arrow direction, target character, world, attributes summary, modified, archived; row selects detail. Accessible table semantics.
- **Graph tab**: SVG graph with nodes (characters) and edges (relationships), legend using text + shapes (not color alone); selecting a node/edge highlights and updates detail; keyboard navigation: nodes/edges reachable via list or focusable elements — at minimum the list remains present/parallel and graph is not the only way to access edits; no mouse-only interactions. Graph only shows loaded records with scope label; disconnected/other-world nodes handled.
- **New relationship dialog (`D-05`):** world select (required; determines eligible characters); source character; relationship type (with definition/directedness hint); target character (allows same as source only for `self` type — backend enforces too); attributes/metadata JSON object editors optional; submit POST; errors stay in dialog.
- **Detail/Edit:** endpoint links to Character Hub; type/source/target read-only (contract update fields limited to attributes/metadata); attributes/metadata editable; Archive action with confirmation; version shown.
- **Empty state:** no relationships in loaded worlds; CTA new relationship (disabled with explanation if no characters/world).
- **Archived endpoints:** show archived badge on endpoint link if record includes archived info (may require fetch); do not pretend missing.

### UW-08 Configuration `[N]`

Distinct from platform Settings. Scope: selected universe (+ its worlds).

**Regions**

1. **Universe identity**: name, description, metadata (structured/raw) edit inline/full editor; Save PATCH `expectedVersion`; conflict flow. IDs, created/modified, version in Record details.
2. **Worlds configuration**: list of worlds with canonVersion, description summary, worldConfiguration availability; per-world "Edit configuration" (same structured editor as world dialog); links to World workspace configuration. Note: `worldConfiguration` schema is free-form; UI only ensures valid JSON object, preserving unknown keys.
3. **Narrative context defaults [T·D1/D3]**: default conversation context bindings (e.g., include world canon/events, default world/location per conversation) and AI binding (which provider/model profile is used) — only when contracts exist; credentials are never here; link to Settings → AI Providers/Models. Hidden/unavailable state before then.
4. **Archive**: current archive state; Archive universe button with confirmation explaining effect: "Archived universes become read-only; their worlds, records and events remain visible in Archive and cannot be edited. Archiving cannot be undone in this version because restore is not supported." On success, UI switches to read-only; no Restore button. (Existing archive endpoint.)
5. **Limits notice**: revision history not available; derived counts/disclosure; no Systems/maps features exposed.
6. **Danger zone**: archive only; no delete because no delete endpoint exists. Never show non-functional controls.

**States:** loading, error/retry, conflict, archived read-only, dependency notices.

---

## 5. Observatory (global/scoped)

### OB-01 Observatory `[E + N]`

**Purpose:** Cross-universe observation lens; preserve existing five sections and honest analysis limitations, add explicit scope.

**Header/Scope:** title "Observatory"; scope control: `All universes` (default) / `Active universe: <name>` (when universe context exists) / world selector within scope. One-line disclosure of what scope means and that counts/analysis derive from loaded records.

| Section       | Preserved behavior                                   | UX-001 changes                                                                                                                                                                                                                                              |
| ------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Relationships | List + SVG graph + inspector + create/edit/archive   | Reuse universe Relationships components with scope filter; explicit "All universes" grouping by world (relationships are world-scoped, so list includes world column); graph per selected world or clearly separated clusters; no cross-world edge creation |
| Timeline      | Events ordered by occurrence                         | Reuse Events timeline component with scope filter; pagination/load-more; related entity links                                                                                                                                                               |
| Events        | Immutable table + payload viewer                     | Reuse Event detail; link to Archive Sessions; keep immutable notice                                                                                                                                                                                         |
| Analysis      | Descriptive counts derived from loaded records       | Keep disclosure prominent ("derived from records loaded in this view; not a server-wide analytics endpoint"); identical visual bar semantics with accessible values; never label global totals                                                              |
| Simulations   | Read-only session list with link to Archive Sessions | Keep; world/scope filter; links open Archive Sessions with session selected                                                                                                                                                                                 |

**States:** no records, errors/retry per section, scope unavailable (active universe removed → fallback to All universes with notice), loading. Existing environment E2E coverage remains conceptually mapped.

---

## 6. Archive (global/scoped)

### AR-01 Archive `[E + N]`

**Purpose:** Preservation and consultation across universes; preserve all four sections and honest limitations.

- Shell-level scope control as Observatory (`All universes` default; Active universe optional). For sessions, world selector still applies within scope.
- **Library:** loads catalog across universes/worlds/stories/characters/locations including archived (`includeArchived: true` for universes/worlds/characters/locations; stories fetch via statuses including archived as needed). Filter by record type, universe/world, archived state, text search over loaded items; scope note. Selection opens detail inspector/page with all fields, pretty JSON for metadata/attributes/config, version, archived state; actions: "Open in workspace" when not archived/where possible, no edit on archived. Empty and error states. Pagination/load-more per type or grouped (define honest counts).
- **Versions:** table of record types/current versions (loaded scope), explicit notice "Current versions only — revision history is not available from the backend" (preserve wording intent); no historical rows. Explanation of what a version means (optimistic concurrency counter, not narrative revision history).
- **Event history:** global/scoped immutable events with world filter, pagination, event detail; same as Events Log.
- **Sessions:** runtime console. Preserve create session (story from selected world), lifecycle commands, interaction console, recovery panel, honest publication reporting. Changes: session list filtered by scope/world; deep-link `?session=` selects; session detail shows story/world names when resolved; `SessionInspector` stays authoritative interaction surface; disable actions while busy; publication/unknown outcome messaging preserved. No realtime success claims.
- **Mobile:** Library becomes type-grouped list; Versions grouped list; Sessions list + session screen with lifecycle controls and recovery; Event history list.

**States:** all existing plus dependency states not relevant; archived empty vs no records distinguished; error/retry per section.

---

## 7. Settings

### SET-01 Settings shell `[E + N]`

**Structure:** Settings retains its environment with sub-navigation. Proposed groups (old anchors remain valid):

1. **Appearance** — palette presets (swatches, label, description), text scale, density per Studio/Observatory/Archive, navigation style, plus accessibility controls (reduced motion, strong focus). Or keep Density/Navigation/Accessibility as distinct anchors in the sidebar while landing Appearance covers palette/text scale. **Decision:** keep existing anchor routes (`appearance`, `density`, `navigation`, `workspace`, `accessibility`, `reference`) valid, and add `language`, `ai-providers`, `models`, `storage`, `data`, `diagnostics`. Sidebar visual grouping: _Look & feel_ (Appearance, Density, Navigation, Accessibility), _Language_, _Intelligence_ (AI Providers, Models & Connections), _Data_ (Storage, Data Management), _System_ (Diagnostics, Workspace), _Reference_ (Component reference). Deep links unaffected.
2. **Language** — English/Español segmented control with immediate application; note scope and that new strings are covered by tests.
3. **AI Providers [T·D2]** — see SET-04.
4. **Models & Connections [T·D2/D3]** — see SET-05.
5. **Storage** — see SET-06.
6. **Data Management** — see SET-07.
7. **Diagnostics** — see SET-08.
8. **Workspace** — existing restore-last-environment (now last place), selected universe/world clearing, reset preferences. (Move current world-specific copy to universe-aware copy; migration preserves key.)
9. **Component reference** — existing live reference; keep reachable; may be labeled "Reference (development)".

**States:** preference write failure notice (non-blocking); unchanged reset confirmation; dependency states for AI sections.

### SET-02 Appearance / density / navigation / accessibility `[E]`

Preserve all controls and test ids: palette choice group (4 presets), language selector (if surfaced here previously—also in Language section), text scale, per-environment density, nav style, reduced motion, strong focus. Immediately apply via document/root data attributes and persist. Show palette descriptions/tokens roles; do not show raw token editor (not supported). All values localized.

### SET-03 Language `[E/N]`

English/Español radio/segmented control; applies immediately (`lang`, `I18nProvider`). Explanation: interface language applies to platform chrome, dialogs, errors; user-authored content is never translated. Optionally note date formatting locale follows chosen language where implemented (format.ts uses locale-aware formatting? describe as "dates are formatted for the selected language where supported" to stay accurate). Persist in preferences; missing Spanish key falls back to English (existing behavior) but tests enforce coverage for all catalog keys.

### SET-04 AI Providers `[T·D2]`

**If D2 unavailable (current reality):** dependency notice card: "AI provider configuration isn't available in this build." No inputs that collect secrets; explain that keys will be stored server-side and never shown again once enabled; no fake buttons.

**When D2 available:**

- Provider list: label, kind, base URL (if applicable), status (Configured / Not configured / Connection error), last tested timestamp, model count if discovered; actions: Test, Edit metadata, Replace key, Remove.
- Add/Edit provider form (`D-10`): provider kind (from server-supported adapters), label, base URL (validated server-side; hint about local/self-hosted endpoints), API key field (password, `autocomplete="off"`, `spellcheck=false`, never prefilled; helper "Stored securely on the server and never shown again"), optional organization/project fields only if adapter needs them (server-defined). Submit disabled while testing/saving.
- Test connection: server-side only; shows success/failure with safe message and available model count; no secret echo, no raw upstream error bodies if they may leak headers (server sanitizes).
- Remove/Replace confirmations; removal impacts noted.
- Page explains security model briefly (server-side vault; never in browser storage, exports, logs or URL).

### SET-05 Models & Connections `[T·D2/D3]`

- **Backend connection (current):** read-only display of API base URL, health status/version, environment, contract version; Retry connection. Editing backend URL at runtime is target, requires configuration contract/security review — until then show read-only with note "Configured at build/environment time".
- **Model defaults (target):** default model for conversation, for assistant edits/proposals, optional utility/summarization model; choices populated from providers' discovered models; streaming availability indicator from backend capabilities; request timeout (within documented bounds) if contract supports; test/save send to backend; no secrets here. If no provider: disabled with guidance to configure one.

### SET-06 Storage `[E/N + T]`

- Preferences storage explanation: stored locally in this browser (`narrative.vis001.preferences.v1`, `narrative.vis001.context.v1`); not synced; clearing browser storage resets; mobile native storage requires adapter (state honestly on mobile).
- Server persistence: read-only display from system info/diagnostics (driver reported if available; do not invent). Do not offer switching SQLite/PostgreSQL from UI unless a backend config contract explicitly exists (currently none).
- Target controls: local drafts/cache toggles only if implemented; export excludes preferences? (preferences export maybe via data management local export target—decide export covers narrative only; local preference reset already in Workspace). Never store credentials.

### SET-07 Data Management `[E/N + T·D6]`

- **Existing local controls:** Reset preferences (confirmation) and Clear workspace context (existing).
- **Archive-related guidance:** Archive is one-way; archived records are viewable in Archive; no restore API.
- **Target D6 (only shown when contract exists):** Export data — choose scope (active universe / all universes) and target format version; generate server-side export excluding credentials/secrets, with manifest/schema versions/checksum; download action; status/progress/error. Import — file picker, validation preview (counts, conflicts), explicit confirm, result report. Backup/restore/delete shown only if endpoints exist; destructive actions require typed confirmation.
- **Unavailable notice today:** "Export, import and restore are not available in this build." No dead buttons.

### SET-08 Diagnostics `[E + N]`

Consolidates diagnostics from Home/legacy:

- Connection block: status, API base URL, health endpoint result (status/application/version/timestamp), Retry.
- System info: application, version, runtime version, environment, contract version; capability list with status badges Available / Planned and honest description (e.g., `realtime.websocket` planned); refresh.
- Legacy views: links to `#/overview`, `#/system` (preserved).
- Recent errors: optional client-side last error summary with requestId (from ApiClientError) and timestamp; copy diagnostics (redacted plain text); no secrets/payloads guaranteed by construction.
- Error state if backend unreachable with retry; loading.

### SET-09 Workspace `[E/N]`

- Restore last place on launch toggle (migrates `restoreLastEnvironment`).
- Active universe context display + clear (new); selected world display + clear (existing semantics migrated); explanatory note that context stores only IDs in localStorage.
- Reset preferences button with confirmation.
- Existing behavior: any explicit URL hash wins over restore.

### SET-10 Component reference `[E]`

Preserve live component reference at existing route; update to include new components as they ship; no API writes. May be grouped under Reference.

---

## 8. Legacy diagnostics

### LG-01 Overview / System `[E]`

Preserved unchanged in function: foundation diagnostics from connection/health/system info with Retry. Remains reachable via `#/overview` and `#/system`, and from Settings → Diagnostics. Styling may later align with unified tokens (roadmap) but no functional change during UX-001 phases 1–3. E2E `foundation.spec.ts` expectations preserved.

---

## 9. Dialog and overlay specifications

All dialogs reuse existing Dialog/FormDialog behaviors: focus trap, Escape closes when not busy (or confirms discard for dirty forms), initial focus on first field/title appropriately, validated submit, error summary, return focus to trigger. On mobile, full-screen sheets for long forms; bottom sheets only for short menus/confirmations.

| ID   | Dialog                     | Trigger                           | Fields / content                                                                                                                                         | Submit / outcome                                                                                     | Contracts  |
| ---- | -------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------- |
| D-01 | Create/Edit universe       | Studio hub / Home / menu          | name (req, ≤200), description (≤10k, editorial textarea or doc editor if opened from full editor), metadata structured/raw optional                      | POST/PATCH universe; validation/conflict shown inline; on create → select context and enter Overview | Existing   |
| D-02 | Create/Edit world          | Studio/Worlds/World settings      | universe fixed display (on create from universe), name req, description, canonVersion int ≥1 default 1, worldConfiguration JSON object, metadata         | POST/PATCH world; conflict/validation inline                                                         | Existing   |
| D-03 | New character (quick)      | Characters/Overview               | world select req, name req, description optional                                                                                                         | POST character; on success open Character Hub or "add another"                                       | Existing   |
| D-04 | Create/Edit location       | Locations                         | world select, name, description, locationType enum, parentId select (same world, exclude self/descendants as hint), metadata                             | POST/PATCH; cycle/cross-world errors surfaced                                                        | Existing   |
| D-05 | New relationship           | Relationships                     | world, source character, type (definition hint), target character (self only for `self`), attributes/metadata optional                                   | POST; validation errors inline                                                                       | Existing   |
| D-06 | Create story               | World → Stories                   | world fixed, name, description, status (draft/in_progress/completed; archived not allowed on create), metadata                                           | POST; on success open story detail                                                                   | Existing   |
| D-07 | New session                | Archive Sessions / World sessions | world select (fixed if scoped), story select (stories of world; archived stories not allowed by backend), config optional JSON object                    | POST session; on success select session + open inspector/console                                     | Existing   |
| D-08 | Archive confirmation       | Entity/world/universe menus       | Record name/type; consequence text (read-only; viewable in Archive; no restore available); irreversible wording for archive action                       | Confirm calls `/archive`; on error keep dialog/open toast; on success close and refresh              | Existing   |
| D-09 | Leave with unsaved changes | Navigation away from dirty editor | "Keep editing" / "Discard changes" (danger); summary of what changes                                                                                     | Escape/close = keep editing; discard confirms and proceeds                                           | N (client) |
| D-10 | Add/Edit AI provider       | Settings AI Providers             | provider kind, label, base URL, API key (password), optional adapter fields                                                                              | Target D2; secret never returned/prefilled                                                           | T·D2       |
| D-11 | Replace credential         | Provider list                     | new API key password field + confirmation; no existing key shown                                                                                         | Target D2; server updates; metadata only returned                                                    | T·D2       |
| D-12 | Remove provider/credential | Provider list                     | confirmation naming provider and impact ("conversations will be unable to generate until another provider is configured")                                | Target D2                                                                                            | T·D2       |
| D-13 | New conversation           | Conversations index/Character Hub | character (fixed or select), world default (character.worldId), optional title, optional initial context (location, story, session, events) if supported | Target D1; POST conversation; open workspace                                                         | T·D1       |
| D-14 | Export data                | Data Management                   | scope, format version; generate/download with progress and checksum                                                                                      | Target D6; excludes credentials                                                                      | T·D6       |
| D-15 | Import data                | Data Management                   | file, validation preview (counts/conflicts), confirmation                                                                                                | Target D6; never overwrites silently                                                                 | T·D6       |

**Confirmation pattern:** destructive/irreversible actions (archive, remove credential, reset preferences, discard changes) require confirmation dialog naming the exact target and consequence; never use confirmation for reversible preference toggles.

---

## 10. Full editors (hybrid)

### ED-CHAR Character editor `[N]` (existing contract)

- Layout: page or large drawer (not cramped modal) with sticky header: breadcrumb/back, title `Edit <name>`, mode switcher **Document | Structured**, Save/Cancel; dirty indicator.
- **Document mode:** editorial canvas for description (Literata, comfortable width, auto-growing, plain text stored; character count x/10,000; localized helper). No unsupported rich-text features that would be lost on save.
- **Structured mode:** Identity (name; world read-only; archived indicator); Personality fields: traits, values, motivations, fears (list editors with add/remove, duplicate prevention and length hints matching contract, max items); temperament (single line, nullable); Current state: status (string ≤64), location (select from same-world locations, preserves existing locationId; show "None"), conditions list; Attributes/metadata/custom JSON editors (structured key/value + raw JSON toggle, unknown keys preserved).
- **Save:** sends changed fields via PATCH (full patch of editable fields or diff; must include `expectedVersion`); server validation mapped; conflict flow as F-04; network uncertainty: do not resend blindly — refresh record and reconcile; if 404/archived, show read-only notice.
- **Cancel:** if dirty, confirm discard; else return to Character Hub preserving tab.

### ED-WORLD / ED-UNIVERSE / ED-STORY / ED-LOCATION / ED-RELATIONSHIP `[N]`

Similar full-editor or large-dialog patterns mapping exactly to existing editable fields:

- World: identity, canonVersion, description (document), worldConfiguration (structured JSON editor with schema-less tree/rows + raw JSON), metadata.
- Universe: name, description (document), metadata.
- Story: name, description (document), status (draft/in_progress/completed/archived — archive via archive action preferred; status edit must respect contract), metadata; world read-only.
- Location: identity, type, parent, description (document), metadata; world read-only.
- Relationship: endpoints/type read-only; attributes/metadata structured/raw.
- All include record details (id, version, timestamps, archived state) collapsible.

**Structured JSON editor component spec:**

- Shows object entries as editable rows (key, type-appropriate value editor, delete) plus "Add property"; nested objects/arrays editing may fall back to raw JSON for that value; raw JSON mode shows formatted text, validates parse as object, highlights invalid state, preserves unknown keys; switching modes keeps valid state; invalid raw JSON blocks save with inline message.
- Used for `metadata`, `attributes`, `worldConfiguration`, `custom`, and session `config` (where exposed).

---

## 11. Cross-screen state specification

Every data-driven screen must define and render:

| State                        | Presentation requirement                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Initial loading              | Calm skeleton/inline loading (existing LoadingState/LoadingRows pattern), layout stable, no fake data      |
| Refreshing                   | Existing content stays with subtle busy indicator; controls prevent duplicate writes                       |
| Success with data            | Content + optional "based on loaded records" disclosures                                                   |
| Empty (no records)           | Distinct, factual empty state with next step; distinguishes "no records" from "filter/world hides records" |
| Error                        | ErrorState/ErrorPanel with title, safe message, requestId if available, Retry; block-level where partial   |
| Archived                     | Read-only banner; write actions disabled/explained; view still complete                                    |
| Dependency unavailable (D1+) | Factual notice, capability name, no fake input/data; back/alternate paths offered                          |
| Conflict                     | Inline conflict panel/dialog preserving local edit; Reload latest / keep editing; no silent overwrite      |
| Validation error             | Field-level hints + summary; focus moves to first invalid field or summary                                 |
| Uncertain outcome            | Warning banner; reconcile via re-fetch/recovery; no success claim                                          |
| Not found                    | Explanation + safe navigation (Studio hub/Back)                                                            |

---

## 12. Data source map per screen (summary)

| Screen                                 | Primary APIs (current)                                                                                                 | Local context                      | Target APIs (D#)                                                      |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------- |
| Home                                   | listUniverses, listWorlds, listEvents, listSessions, health                                                            | activeUniverse, last place, panels | listConversations (D1)                                                |
| Studio hub                             | listUniverses (+create/edit/archive)                                                                                   | activeUniverse                     | —                                                                     |
| Universe Overview                      | get/list per universe (universes, worlds, per-world records/events/sessions), events                                   | activeUniverse, lastWorld          | conversations (D1)                                                    |
| Worlds / World workspace               | worlds CRUD/archive, stories CRUD/archive, sessions list, events                                                       | world context/filter               | —                                                                     |
| Characters / Character Hub             | characters CRUD/archive, relationships, locations, events                                                              | selection                          | conversations (D1)                                                    |
| Conversations / Conversation workspace | —                                                                                                                      | conversation state                 | D1 conversation/message endpoints; D2/D3 generation/streaming; D6? no |
| Locations                              | locations CRUD/archive, characters for occupancy (derived)                                                             | filter                             | —                                                                     |
| Events                                 | events list/get (per world/session/type)                                                                               | filters                            | —                                                                     |
| Relationships                          | relationships CRUD/archive, characters for endpoints                                                                   | filters                            | —                                                                     |
| Configuration                          | universes update/archive, worlds update, get universe/world                                                            | —                                  | context defaults (D1/D2)                                              |
| Observatory                            | relationships, events, sessions, records for counts                                                                    | scope                              | —                                                                     |
| Archive                                | universes/worlds/characters/locations/relationships/stories lists incl archived; events; sessions + runtime + recovery | scope/world                        | —                                                                     |
| Settings                               | health, system info; local prefs/context                                                                               | all prefs/context                  | D2 providers/models, D6 export/import                                 |
| Legacy                                 | health, system info                                                                                                    | —                                  | —                                                                     |

Notes: Universe-wide views need per-world fetches because list endpoints are world-scoped (relationships, characters, locations, stories, sessions, events) and only worlds accept `universeId`. Screens must account for pagination and avoid claiming totals beyond loaded data until load-more/count contracts exist. This is documented as a roadmap optimization (optional server filters) without changing existing contracts in early phases.
