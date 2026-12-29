# UX-001 — Product Audit (Stage A)

Date: 2026-12-26
Status: Audit complete; design specification follows in documents 01–08.
Scope: Whole repository (`apps/web`, `apps/mobile`, `apps/desktop`, `apps/server`, `packages/*`) as it exists today, plus the PF-004 and VIS-001 implementation reports.

This document is the evidence base for UX-001. It separates **what is implemented and verified**, **what exists in source but is unverified or disconnected**, and **what does not exist and must not be presented as available**. UX-001 itself is documentation-only and does not modify code, contracts, data or environment.

---

## 1. Method and evidence

- Repository inspection of all application entry points, navigation, views/screens, components, design tokens, preferences, i18n catalogs, API clients, contracts, domain values/invariants, server routes and storage repositories.
- Review of `docs/pf-004/*` (last functional verification) and `docs/vis-001/*` (visual system and experience baseline), plus `docs/architecture/*` and `docs/specifications/*`.
- No new runtime verification was performed for UX-001. Test results cited here are those recorded by PF-004 on 2026-12-26 (E2E 26/26, web unit 61, shared 15, server 43, storage suites, mobile 14) and VIS-001 reports.
- Known verification limits are carried forward honestly: real PostgreSQL server, native mobile device/emulator, manual screen reader, axe/rule-engine, 200% zoom, Firefox/WebKit and Electron workspace parity are **not verified**.

### Classification legend

| Class                                             | Meaning                                                                                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **I — Implemented**                               | Exists in code, backed by contracts and verified by automated tests as recorded in PF-004/VIS-001.                                                      |
| **S — Implemented, unverified in target runtime** | Source and builds/tests pass, but the platform execution named is not verified (native device, unified desktop, real PostgreSQL).                       |
| **D — Disconnected / partial**                    | A contract or backend capability exists but a surface is missing, read-only, or handled with a workaround; or UI behavior covers only part of the data. |
| **N — Nonexistent**                               | No contract, endpoint or domain model exists. Must not be simulated as real behavior.                                                                   |
| **P — Planned by backend**                        | Explicitly reported as `planned` in `/api/v1/system/info`.                                                                                              |

---

## 2. Product intent versus current product

The target product (as stated in the UX-001 brief and Technical Implementation Specification v1.0) is a **creative studio for building and inhabiting narrative universes**: a single place where a user constructs canon (worlds, characters, locations, relationships, stories), converses with characters inside that canon, explores events and timelines, and preserves/recovers work — without feeling that they changed applications.

What exists today is a **solid, honest, environment-split foundation**:

- Relational domain and APIs for universes, worlds, stories, characters, locations, relationships, sessions and immutable events.
- A runtime core for session lifecycle, interactions (`character.move`), causal event sequencing, post-commit publication reporting and session recovery.
- Three clients: a unified **web** shell (five global environments with world-scoped section navigation), an **Expo mobile** source with analogous but separate screens, and a legacy **Electron desktop** Overview/System shell.
- A restrained editorial visual identity (Obsidian/Graphite/Ivory + Bronze/Sage/Terracotta; Manrope/Literata/IBM Plex Mono), palettes, density, English/Spanish chrome, and real-data-only states.

What it is **not** today:

- There is **no universe-scoped workspace** or contextual navigation. The universe is only a grouping label for worlds; all work is organized environment-first around a selected **world**.
- There are **no conversations, messages, AI providers, models, credentials, memory retrieval or streaming**. These are not in contracts, domain, storage, backend or clients.
- There is **no resume experience beyond "selected world"** (the shell keeps a selected world plus last section per environment).
- Creation is **dialog- and JSON-textarea-driven**, not a hybrid studio with document editing or AI assistance.
- Mobile and desktop are **not coherent expressions** of the web workspace: desktop is a different legacy shell; mobile mirrors environments with stacked cards and has no verified native persistence.

The gap between intent and reality is therefore mostly an **experience-architecture gap over an existing domain**, plus two **hard backend dependency tracks** (conversations/context and AI providers/credentials) and two **platform tracks** (desktop unification, mobile productionization).

---

## 3. Repository and runtime architecture

```mermaid
flowchart TD
  subgraph Clients
    Web["apps/web — React 19 + Vite 8"]
    Mobile["apps/mobile — Expo / React Native"]
    Desktop["apps/desktop — Electron (legacy shell)"]
  end

  SharedPkg["packages/shared — NarrativeApiClient + errors"]
  Contracts["packages/contracts — strict Zod DTOs, routes, error envelopes"]
  DomainValues["@narrative/domain/values — pure enums/limits"]

  subgraph Server["apps/server — Fastify 5"]
    Routes["routes/domain.ts + runtime.ts"]
    Runtime["@narrative/narrative-runtime + core-runtime + event-system"]
  end

  Storage["@narrative/storage — SQLite + PostgreSQL adapters"]
  Domain["@narrative/domain — pure entities & invariants"]

  Web --> SharedPkg
  Web --> Contracts
  Mobile --> SharedPkg
  Mobile --> Contracts
  Desktop -- "narrow IPC (main process)" --> SharedPkg
  Desktop --> Contracts
  SharedPkg --> Contracts
  Contracts --> DomainValues
  Routes --> Contracts
  Routes --> Runtime
  Routes --> Storage
  Runtime --> Storage
  Runtime --> Domain
  Storage --> Domain
  Server --> Contracts
```

Key facts (verified in source):

- **Single backend** exposes `/health` and `/api/v1/*`. There is no separate auth service, AI service or realtime channel.
- **Clients never import server code.** `@narrative/shared` uses only standard `fetch`/`AbortController`/`URL`, so the same client runs in browser, Electron main and React Native.
- **Storage** offers SQLite (default, in-memory for tests) and a PostgreSQL adapter tested only via embedded PGlite. `worldConfiguration`, `metadata`, `attributes`, `personality.custom`, `currentState.custom`, `config`, `currentState`, and event `payload` are free-form validated JSON objects stored with entities.
- **Desktop privilege boundary**: renderer has no Node integration and accesses only three allow-listed IPC channels (`appInfo`, `backendHealth`, `backendSystemInfo`) through `window.narrativeDesktop`.
- **Web config** resolves `VITE_API_BASE_URL`/`VITE_API_TIMEOUT_MS` at build time, falling back to the browser origin. Backend URL is not runtime-editable from Settings.

---

## 4. Surface inventory by platform

### 4.1 Web application (`apps/web`)

Routes: `#/home` (default), `#/studio/:section`, `#/observatory/:section`, `#/archive/:section`, `#/settings/:section`, plus legacy `#/overview` and `#/system`.

| Environment  | Sections (current)                                                               | Implemented behavior                                                                                                                                                                                                                                                                                                                                              | Class                  |
| ------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Global shell | —                                                                                | Side rail (Home, Studio, Observatory, Archive, Settings + legacy Overview/System footer links); topbar with environment title, section subtitle, world selector, connection badge, refresh, inspector and activity toggles; contextual section nav; skip link; responsive bottom bar < 900px; density/text-scale/motion/focus attributes                          | I                      |
| Home         | —                                                                                | Identity hero (app name, backend URL, backend version, contract version), connection status/error with retry, three environment entry cards, "Continue working in selected world" block when a world is selected, recent worlds, recent events feed, recent sessions, honest zero/error states                                                                    | I                      |
| Studio       | `worlds`, `stories`, `characters`, `locations`                                   | World-scoped world list, stories list, characters list, locations list; create/edit/archive through dialogs using real endpoints; optimistic concurrency surfaced; honest no-world state; activity side panel                                                                                                                                                     | I                      |
| Observatory  | `relationships`, `timeline`, `events`, `analysis`, `simulations`                 | Relationship list + SVG graph + inspector + create/edit/archive; timeline of events; events table + payload viewer; descriptive analysis computed from loaded records; read-only session list linking to Archive Sessions                                                                                                                                         | I                      |
| Archive      | `library`, `versions`, `events`, `sessions`                                      | Global catalog across universes/worlds/stories/characters/locations (includes archived where supported); current version table only with explicit "no revision history endpoint" notice; global event history; sessions with create, lifecycle commands, interaction console, recovery view and honest publication reporting                                      | I (revision history N) |
| Settings     | `appearance`, `density`, `navigation`, `workspace`, `accessibility`, `reference` | Palette presets (Obsidian/Basalt/Umber/Tide), language (English/Spanish), text scale, per-environment density (Studio/Observatory/Archive), nav style, workspace world/restore/reset controls, reduced motion, strong focus, live component reference. All persisted in browser `localStorage` (`narrative.vis001.preferences.v1`, `narrative.vis001.context.v1`) | I                      |
| Legacy       | `overview`, `system`                                                             | Original foundation diagnostics views preserved in the unified shell                                                                                                                                                                                                                                                                                              | I                      |

Capabilities exposed in web only as partial/raw data:

- `worldConfiguration` and arbitrary `metadata` are editable only as raw JSON textareas (or displayed read-only); no structured editors.
- Pagination: lists fetch a single first page (limits typically ≤ 100). UI prints notes such as "first fetched page"; there is no "load more" control. D
- `title`/`startTransition`/`useDeferredValue` not used; no search/filter across lists beyond selecting world and section. D
- Language coverage is a large English-key → Spanish phrase table; any new English string without an entry leaks English. English keys are source phrases, not stable IDs. D (works, but fragile as product grows).

### 4.2 Mobile application (`apps/mobile`)

- Separate Expo/React Native app with `HomeScreen`, `StudioScreen`, `ObservatoryScreen`, `ArchiveScreen`, `SettingsScreen`, plus legacy `OverviewScreen`/`SystemScreen` (not routed from main state).
- Uses the same shared client and contracts, real endpoints, English/Spanish strings (separate catalog), four palettes, three densities, and local preferences/context.
- Navigation: header with environment title + connection badge; horizontal world chip bar; bottom tab bar under 760px, side rail above 760px; each environment renders stacked bordered cards (`MobileUi`: Card, SectionHeader, ChipButton, ActionButton, FormModal, EmptyNotice).
- Sections covered: Studio (worlds/stories/characters/locations), Observatory (relationships/events/analysis), Archive (library/events/sessions), Settings (preferences/diagnostics). Basic create/edit/archive and session controls exist in source.
- **No universe concept and no resume continuity** beyond selected world; Home has "Selected world" resume box, quick access cards, recent worlds/events.
- **Persistence risk (S/D):** `defaultMobileStorage()` uses `localStorage` when present and otherwise an in-memory `Map`. Native React Native does not guarantee `localStorage`, so preferences/context may not survive app restart. This is documented in PF-004 and not yet fixed.
- **Runtime not verified:** no emulator/device interaction or device E2E has been executed. Typecheck, lint, unit tests (14) and Expo export builds pass.

### 4.3 Desktop application (`apps/desktop`)

- Electron + electron-vite renderer implements only **Overview** and **System** startup diagnostics with a custom legacy visual language (`#0b0914` window background, own styles).
- Main process owns backend access via `NarrativeApiClient` and three IPC handlers; renderer receives validated results through preload bridge.
- It does **not** expose the unified web shell, universes/worlds/entities, palette/language/density preferences, i18n or workspaces. This is the single largest cross-platform coherence gap.
- Builds/launch work for the legacy shell; unified desktop experience is `N`.

### 4.4 Backend and contracts (`apps/server`, `packages/*`)

Existing domain entities and DTOs:

| Entity       | Key fields (DTO)                                                                                                                                                                                                                 | Rules / notes                                                                                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Universe     | `id, name, description, metadata, createdAt, modifiedAt, archivedAt, version`                                                                                                                                                    | Archivable; archived universe rejects edits/new worlds. No direct world collection.                                                                                                          |
| World        | `id, universeId, name, description, canonVersion, worldConfiguration, metadata, createdAt, modifiedAt, archivedAt, version`                                                                                                      | Archivable; requires active universe; `worldConfiguration` free-form JSON.                                                                                                                   |
| Story        | `id, worldId, name, description, status (draft/in_progress/completed/archived), metadata, createdAt, modifiedAt, version`                                                                                                        | Archive endpoint sets `status: "archived"` (no `archivedAt`); no `includeArchived` list flag — filter by status. Archived stories reject edits/new sessions.                                 |
| Character    | `id, worldId, name, description, personality {traits, values, motivations, fears, temperament, custom}, attributes, currentState {status, locationId, conditions, custom}, metadata, createdAt, modifiedAt, archivedAt, version` | Archivable; `currentState.locationId` must be same world; list accepts `worldId` + `includeArchived`.                                                                                        |
| Location     | `id, worldId, name, description, locationType (region/settlement/building/room/landmark/other), parentId, metadata, createdAt, modifiedAt, archivedAt, version`                                                                  | Archivable; hierarchy validation (same world, no cycles).                                                                                                                                    |
| Relationship | `id, worldId, sourceEntityType/Id, targetEntityType/Id, relationshipType (ally/rival/family/mentor/knows/self), directed, attributes, metadata, createdAt, modifiedAt, archivedAt, version`                                      | Archivable; endpoints must exist in same world; definitions currently allow character↔character only (polymorphic columns ready for more). Update patch only allows `attributes`/`metadata`. |
| Session      | `id, storyId, worldId, status (Created/Active/Paused/Completed/Archived), config, currentState, createdAt, startedAt, modifiedAt, version`                                                                                       | Lifecycle via runtime commands `start/continue/pause/resume/finish/archive`; invalid transitions 409; optimistic version.                                                                    |
| Event        | `id, worldId, eventType, payload, occurredAt, recordedAt, relatedEntities, sessionId, schemaVersion, sequence, causedByEventId`                                                                                                  | Append-only immutable (PATCH/PUT/DELETE rejected); registered event types only; list filters worldId/sessionId/eventType.                                                                    |

Existing endpoints (all under `/api/v1`): CRUD + `/archive` for universes, worlds, characters, locations, relationships, stories; sessions CRUD (no archive route; lifecycle instead); events create/list/get + immutable rejections; runtime routes `POST /sessions/:id/{start,continue,pause,resume,finish,archive}`, `POST /sessions/:id/interactions`, `GET /sessions/:id/recovery`; `/health`, `/system/info`.

System capabilities reported today: `api.rest` available, `api.request-tracing` available, `api.cors` available, `domain.model` available, `storage.persistence` available, `simulation.runtime` available, `realtime.websocket` **planned**.

---

## 5. Capability classification (the central audit)

| Capability                                                    | Class                                    | Evidence / current state                                                                                                          | UX-001 implication                                                                                                                                          |
| ------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Universe/world/story/character/location/relationship CRUD     | I                                        | Contracts, domain, storage, server routes, web/mobile dialogs, E2E                                                                | Reuse as-is; do not change DTOs/invariants.                                                                                                                 |
| Archive flows (one-way)                                       | I                                        | `/archive` endpoints and UI confirmations; archived shown via `includeArchived`/status; **no unarchive/restore endpoint**         | Spec must say "Archive" is not reversible today; do not show Restore. Archived semantics differ for Story vs others — display honestly.                     |
| Optimistic concurrency & stale-write rejection                | I                                        | `expectedVersion` required on PATCH/transition; 409 `CONFLICT`; web keeps dialog open and preserves newer external state          | Carry conflict UX into new editors and conversations.                                                                                                       |
| Immutable event log & runtime recovery                        | I                                        | Event immutability checks; recovery route; publication counts shown honestly                                                      | Preserve; expose in universe Events and Archive/Sessions.                                                                                                   |
| Session creation + lifecycle + interaction (`character.move`) | I                                        | Archive Sessions + SessionInspector; simulation.runtime available                                                                 | Keep runtime depth; nest entry points in universe/World workspace without removing Archive Sessions.                                                        |
| World configuration editing                                   | D                                        | Contract supports `worldConfiguration` on create/update; web inspect only shows JSON read-only and dialogs do not edit it         | Target Configuration editor with JSON validation; no contract change needed.                                                                                |
| Structured attributes/metadata editing                        | D                                        | Edited as raw JSON textareas via `prettyJson`/`parseJsonObjectInput`; no field-level validation help beyond object shape          | Target structured/JSON dual editor; keep raw JSON escape hatch.                                                                                             |
| Document-style narrative editing                              | D                                        | Descriptions are plain textareas (max 10,000 chars) inside dialogs; no persistent document canvas                                 | Target hybrid "Document" / "Structured" modes over the same fields; no new format invented.                                                                 |
| Data beyond first page                                        | D                                        | List views fetch a single page (`limit` ≤ 100; some 50/25/10/8/4); UI adds "first fetched page" notes; no load-more               | Target pagination and/or clear scope; server pagination exists (`limit/offset`) so "Load more" is feasible without backend change.                          |
| Server search / analytics                                     | N                                        | No search/analytics endpoints; analysis computed client-side from loaded page only                                                | Keep derived-analysis disclosure; do not imply full-dataset analytics. Search target gated on contracts or limited to loaded/local scope.                   |
| Revision history / diffs                                      | N                                        | No endpoint/contract; Versions shows current version only                                                                         | Preserve honest notice; roadmap dependency.                                                                                                                 |
| Realtime / streaming channel                                  | P (`realtime.websocket`)                 | Not configured; lifecycle publication reports 0 delivered, 0 pending                                                              | Conversation streaming must be gated on this or another defined transport contract.                                                                         |
| Conversations & messages                                      | N                                        | No entities, contracts, tables, routes or UI                                                                                      | Target-state only; navigation entry must show dependency-unavailable state or be feature-flagged until contracts exist.                                     |
| Multiple conversations per character                          | N                                        | Depends on conversation contract; none exists                                                                                     | Design assumes allowed cardinality (character 1—N conversations) with zero-or-many at domain level, but explicitly as proposed contract, not fact.          |
| Narrative context binding for conversations                   | N                                        | Universe/world/character/location/event data exist, but no conversation-context contract                                          | Target: context assembly via existing entities + explicit context provenance; contract dependency.                                                          |
| AI providers / models                                         | N                                        | No contracts, adapters, credentials, env vars or UI                                                                               | Settings AI Providers / Models sections are target-state with security rules; current UI must show unavailable, not fake forms saving keys locally.         |
| Secure credential vault                                       | N                                        | No backend secret storage; localStorage used only for prefs/context                                                               | Security architecture defined in UX-001; implementation gated on backend. Never store API keys in web/mobile/desktop client storage.                        |
| Auth / users / RBAC                                           | N                                        | Backend uses `http-api` actor; no auth endpoints/UI                                                                               | Single-user assumption documented; credential ownership/multi-user gated on auth.                                                                           |
| Export / import / backup                                      | N                                        | No endpoints                                                                                                                      | Data management target gated; local preference reset/clear exists.                                                                                          |
| Systems domain (e.g., "Systems" resource)                     | N                                        | Not in contracts; Studio intentionally omits it                                                                                   | Keep omitted; do not add to IA.                                                                                                                             |
| Unified desktop workspace                                     | S/N                                      | Source is legacy Overview/System shell only                                                                                       | Roadmap track; design must not assume desktop has these features today.                                                                                     |
| Native mobile persistent storage                              | D                                        | `localStorage` if available, else in-memory; unverified on device                                                                 | Roadmap prerequisite for mobile preferences/context continuity.                                                                                             |
| Spanish/English UI                                            | I (web/mobile), N (desktop)              | Phrase-table i18n; desktop legacy English only                                                                                    | Extend catalog with new strings; move toward shared catalog/IDs as roadmap improvement. Any key missing Spanish must be caught by test (existing approach). |
| Responsive web layouts                                        | I                                        | Verified 1440/1100/820/620/390 Chromium; no overflow; drawers at <1440; bottom nav <900                                           | Preserve thresholds as baseline; add universe/conversation layouts and re-verify.                                                                           |
| Accessibility behavior                                        | I (automated subset) / unverified manual | Skip link, focus-visible, dialogs, Escape, tabs, tooltips, reduced motion tested; screen reader/axe/200%/forced-colors unverified | UX-001 adds acceptance gates for these.                                                                                                                     |

---

## 6. Current information architecture and navigation

```mermaid
flowchart LR
  Global["Global rail (5 + legacy 2)"] --> Home["Home"]
  Global --> Studio["Studio"]
  Global --> Observatory["Observatory"]
  Global --> Archive["Archive"]
  Global --> Settings["Settings"]
  Global -.-> Legacy["Overview / System (legacy)"]

  WorldSel["Topbar world selector (shared by Studio / Observatory / Archive)"]

  Studio --> SW["Worlds"] & SS["Stories"] & SC["Characters"] & SL["Locations"]
  Observatory --> OR["Relationships"] & OT["Timeline"] & OE["Events"] & OA["Analysis"] & OSim["Simulations"]
  Archive --> AL["Library"] & AV["Versions"] & AE["Event history"] & AS["Sessions"]
  Settings --> SA["Appearance (palette, language, text scale)"] & SD["Density"] & SN["Navigation"] & SWk["Workspace"] & SX["Accessibility"] & SR["Component reference"]
  WorldSel -. scopes .-> Studio
  WorldSel -. scopes .-> Observatory
```

Observations:

1. **Universe is not a navigable context.** Web/mobile list worlds globally; universe appears only as a column/field and as prerequisite when creating worlds. There is no workspace, home, settings, events, or characters "inside" a universe.
2. **World is the de-facto workspace key**, selected via topbar `<select>` (web) or horizontal chips (mobile). Cross-cutting views (Archive Library, Versions, Event history) are global; Archive Sessions scopes by selected world. Some lists ignore the selected world (Home recent events/sessions; Archive global catalog).
3. **Capabilities are split by environment rather than by task.** To go from a character to its relationships, events or timeline, a user switches Studio → Observatory and keeps/re-selects the world. To check session recovery they switch to Archive. Conversations would have no home in the current IA at all.
4. **Context persistence is narrow:** only selected world, last environment/section per environment, panel open state, appearance/accessibility/density/nav preferences. No universe, entity, conversation, draft or scroll state.
5. **Mobile flattens the same environments** into bottom-tab destinations with section chips and stacked cards. It is a parallel implementation, not a reorganization of the universe-first model introduced by UX-001.

---

## 7. Current user flows (as-is) and friction

| Flow                      | As-is path                                                                                                                                                               | Friction / gap                                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Return to work            | Open app → Home shows identity hero + environment cards + recent worlds/events/sessions → select world in topbar → Studio                                                | Home does not answer "where was I?"; selected world is the only resume state; last environment restore is opt-in. No conversation/created-entity recent list.                                                            |
| Create universe + world   | Studio → Worlds → "New universe" dialog → "New world" dialog (select universe)                                                                                           | Works; universe feels like a prerequisite form field rather than a workspace. No direct "create universe and start building" flow.                                                                                       |
| Create/edit character     | Studio → Characters → dialog (name, world, description, personality traits/values/motivations/fears/temperament, location, conditions, status, attributes/metadata JSON) | Long-form narrative content edited in modal textarea; attributes/metadata only JSON; no document view; no peripheral context (other characters, relations, events).                                                      |
| Create relationship       | Observatory → Relationships → dialog with source/target/type (character endpoints in selected world) → graph/list inspector                                              | Requires switching to Observatory and having a world selected; endpoints constrained to characters (contract reality).                                                                                                   |
| Inspect events / timeline | Observatory → Timeline / Events, or Archive → Event history                                                                                                              | Duplicated concepts across environments with different scopes; event detail is inspector-only; transitions to related entities/sessions not direct.                                                                      |
| Run a session             | Archive → Sessions → "New session" (choose story in selected world) → inspector lifecycle/interaction → recovery view                                                    | Powerful but buried; requires world/selected story; publication counts are honest zeros.                                                                                                                                 |
| Consult archived records  | Archive → Library (includes archived) → filter records; Versions notice                                                                                                  | No restore/unarchive; story archive is status-based while others use `archivedAt`; archive confirmation wording matters.                                                                                                 |
| Configure personalization | Settings → Appearance (palette, language, text scale), Density, Navigation, Workspace, Accessibility                                                                     | Functional and tested; navigation model/menus are feature-oriented, not user-task-oriented; no AI/storage/data/diagnostics grouping in the unified Settings environment (diagnostics live in legacy System + Home hero). |
| Native mobile equivalent  | Bottom tab → section chip → card list → modal form                                                                                                                       | No universe workspace, no resume-first home, card-heavy, preferences may not persist without `localStorage`.                                                                                                             |

---

## 8. Visual and usability findings

These are design observations from source and prior reports, not claims of new runtime failures.

| #    | Finding                                                                                                               | Severity   | Evidence                                                                                                       | Direction for UX-001                                                                                                                                                                             |
| ---- | --------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| V-01 | Universe has no identity in the workspace; world selection is a compact topbar control                                | High       | `AppShell.tsx` world `<select>`; no universe state in preferences                                              | Make universe a persistent, visible workspace context with switcher and 8-tab contextual nav.                                                                                                    |
| V-02 | Home foregrounds developer/platform metadata (app id, backend URL, version, contracts) and numbered environment cards | Medium     | `HomeView.tsx` hero meta + "01/02/03" environment cards                                                        | Foreground resume + active universes; move diagnostics to Settings → Diagnostics and keep only an unobtrusive connection indicator.                                                              |
| V-03 | Resume is shallow                                                                                                     | High       | Only `selectedWorld` continuation; recent lists capped (4/7/4) and not tied to recency of edits                | Resume rail built from real `modifiedAt` records, active sessions and (target) conversations; state provenance visible.                                                                          |
| V-04 | Modal + JSON-textarea editing for narrative content and metadata                                                      | High       | `ManageDialogs.tsx` metadata `textarea.mono`; `StudioView.tsx` dialog forms                                    | Hybrid editing: full-page Document/Structured editor for characters/worlds/stories; inline quick-create remains; structured metadata editor with JSON fallback.                                  |
| V-05 | Fragmented cross-entity work                                                                                          | High       | Character/relationship/events/sessions live in different environments; world selection must persist            | Universe workspace contextual nav; entity hubs with cross-links; conversation side-by-side with context.                                                                                         |
| V-06 | Card/box repetition and stacked containers, especially mobile                                                         | Medium     | `.environment-grid`, `.world-cards`, `.settings-card`, `MobileUi.tsx` `Card` used for every block              | Reduce nested borders/cards; use planes, editorial headers, dividers, lists; cards only for genuinely discrete objects.                                                                          |
| V-07 | "First fetched page" technical notes and caps in lists                                                                | Medium     | Home events/worlds notes; list limits                                                                          | Prefer "Load more" with real pagination (server supports limit/offset) or clear range counts in plain language; do not expose implementation terms like "first fetched page" in primary content. |
| V-08 | Duplicated observation concepts with unclear scope                                                                    | Medium     | `Timeline` vs `Events` vs `Event history`; `Relationships` in Observatory; `Simulations` vs Archive `Sessions` | Keep one Events experience with scope + view modes (Timeline / Log) inside universe; keep global Archive event history clearly labeled cross-universe; clarify Sessions as runtime console.      |
| V-09 | Settings not organized around user goals; no language/storage/data/AI sections                                        | High       | `SETTINGS_SECTIONS` only appearance/density/navigation/workspace/accessibility/reference                       | Reorganize Settings into Appearance, Language, AI Providers, Models & Connections, Storage, Data Management, Diagnostics (+ preserved navigation/workspace/accessibility/density/reference).     |
| V-10 | Desktop looks and behaves like a different product                                                                    | High       | `apps/desktop/src/renderer/src/App.tsx` legacy dark-purple styles; only Overview/System                        | Roadmap: port unified shell/tokens/i18n; keep IPC narrow.                                                                                                                                        |
| V-11 | Mobile is a parallel, card-heavy adaptation without device verification                                               | High       | `apps/mobile/src/screens/*`, `preferences.ts` in-memory fallback                                               | Reorganize mobile around resume, universe tabs, list→detail, bottom composer, native storage adapter; verify on device.                                                                          |
| V-12 | Typography identity depends on local fonts (not bundled)                                                              | Low/Medium | `tokens.css` stacks; VIS-001 notes                                                                             | Preserve stacks; roadmap to bundle licensed Manrope/Literata/IBM Plex Mono.                                                                                                                      |
| V-13 | Graph relies on SVG `role="img"` + side list; analysis visual rows are aria-hidden                                    | Medium     | `ObservatoryView.tsx` `RelationshipGraph`, analysis `distribution-row__track` aria-hidden                      | Ensure every visual has an equivalent accessible list/table and keyboard selection; verify with manual pass.                                                                                     |
| V-14 | Empty/error/loading states are present and honest                                                                     | Positive   | Components `EmptyState`, `ErrorState`, `ErrorPanel`, `LoadingState`, `useApiResource`, `outcomes.ts`           | Preserve and extend to new screens; no fabricated data or optimistic success.                                                                                                                    |
| V-15 | i18n uses English source sentences as keys; no locale formatting layer documented beyond timestamps                   | Medium     | `apps/web/src/i18n/index.tsx`, `es.ts`, `format.ts`                                                            | Keep approach for continuity but add coverage tests; centralize shared catalog in roadmap.                                                                                                       |
| V-16 | No runtime-editable backend connection; config is build-time                                                          | Low        | `apps/web/src/config.ts` uses Vite env, fallback origin                                                        | Settings Diagnostics displays actual backend URL; editing connection is target contract-dependent.                                                                                               |

---

## 9. Current visual system (what must be preserved)

The existing VIS-001 system is a strength and forms the base of UX-001's visual language. It must be evolved, not replaced.

- **Base palette:** Obsidian `#111210`, Graphite `#1C1D19`, Ash `#30312B`, Ivory `#F0EEE6`, Bronze `#C29A68`, Sage `#899783`, Terracotta `#B97870`.
- **Presets:** `obsidian` (default), `basalt`, `umber`, `tide` — same semantic token roles, all applied via `:root[data-palette]`/`[data-palette]`.
- **Typography:** Manrope (interface/navigation), Literata (editorial names/long-form), IBM Plex Mono (identifiers, JSON, versions, sequences). No remote font requests; font binaries not yet bundled.
- **Density tokens:** compact / balanced / spacious per Studio, Observatory, Archive (control height, padding, font size, table rhythm, panel padding).
- **Material rules:** no gradients, glows, glassmorphism or text shadows; restrained radii (3/5/8px; pill only for badges/tags); calm shadows only for overlays/dialogs.
- **Motion:** 120/180/240ms state transitions only; reduced-motion preference and `prefers-reduced-motion`.
- **Components:** Button, IconButton, Tooltip, Badge, Tabs, SearchField, ContextMenu, Dialog, Toast, Breadcrumbs, DataTable, EmptyState, ErrorState/ErrorPanel, LoadingState, Panels, ConnectionBadge, FormDialog, Icon/BrandMark. Live reference at Settings → Component reference.
- **Accessibility mechanics:** semantic landmarks, skip link, visible focus rings, keyboard-tested dialogs/menus/tabs, live-region status patterns, 4.5:1 text contrast tested for base palette pairs (VIS-001 docs).
- **Visual QA enforcement:** raw color literals confined to token files; no gradients/glow/backdrop-filter/text-shadow asserted by tests.

Preservation requirement: UX-001 keeps this palette, typography system, preset mechanism, density concept, material restraint and core components. New patterns must consume semantic tokens only and pass the same guards.

---

## 10. What must be preserved (preservation contract)

1. **Backend as sole owner of narrative rules.** Clients must not compute lifecycle legality, reference validity, archive rules or concurrency outcomes; they send commands with `expectedVersion` and surface backend results.
2. **All existing contracts and routes stay compatible.** UX-001 proposes additive contracts only where labeled as dependencies. Existing DTO field names/semantics (including `status`-based story archive and `archivedAt` on others) must not be repurposed.
3. **Every existing verified behavior remains reachable** after re-organization:
   - Universe/world/story/character/location/relationship CRUD + archive; stale conflict handling.
   - Studio/Archive/Observatory sections: worlds, stories, characters, locations, relationships (list + graph), timeline, events, analysis, simulations; Archive library, versions, event history, sessions/runtime/recovery.
   - Home zero state, connection/error/retry, diagnostics (legacy Overview/System), Settings palette/language/density/navigation/workspace/accessibility/component reference.
   - Honest limits: no revision history, no realtime channels, derived-only analysis, no Systems.
4. **Identity:** approved palette, presets, Manrope/Literata/IBM Plex Mono roles, restrained material/motion language.
5. **User preference continuity:** existing keys `narrative.vis001.preferences.v1`, `narrative.vis001.context.v1` must migrate (not silently reset) if schema changes.
6. **Truthfulness:** no placeholder narrative records, no simulated AI replies, no invented "saved" states, no seed demo content in production views.

---

## 11. Key decisions and alternatives surfaced by the audit

| Decision                                   | Choice                                                                                                                                 | Alternative considered                                           | Rationale                                                                                                                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Navigation backbone                        | Keep five global destinations; add **Universe workspace** with 8 contextual tabs as the primary working context                        | Add Universe as a sixth global rail item                         | Global rail requirement is fixed at five; universe is a context, not a sibling of Settings/Home. Universe workspace hosted under Studio avoids a sixth mode and matches "creative studio". |
| Existing environment sections              | Re-home creation/analysis under universe tabs; keep Observatory (global cross-universe lens) and Archive (global catalog/preservation) | Delete Observatory/Archive environments                          | Removing them would violate preservation and lose cross-universe catalog/runtime surfaces.                                                                                                 |
| Conversations when no contract exists      | Navigation exposes the destination with an explicit dependency-unavailable state (or feature flag), never a fake chat                  | Omit conversations until built; or build local-storage mock chat | Omit hides the product direction; mock chat would fabricate capability and risk insecure credential handling. Flagged/unavailable is honest and testable.                                  |
| AI provider settings before backend exists | Specify target screens + security invariants; current build shows unavailable notice; keys never in client storage                     | Store API keys in localStorage/desktop prefs now                 | Security requirement forbids exposing credentials; client storage is neither secure nor export-safe.                                                                                       |
| Home diagnostics                           | Move detailed platform metadata to Settings → Diagnostics / legacy System; keep a subtle connection badge on Home                      | Keep hero metadata because existing E2E asserts it               | Preserves diagnostics while making Home resume-first. E2E must be updated with intentional acceptance changes (documented in roadmap).                                                     |
| Editing model                              | Explicit save with dirty-state guard and optimistic concurrency                                                                        | Autosave every change                                            | Current contracts require `expectedVersion` per PATCH; explicit save gives conflict handling, clearer errors, no partial saves; autosave can be layered later without changing contracts.  |
| Archive semantics                          | Keep one-way Archive; no Restore UI until API supports it; explain irreversibility in confirmation                                     | Add client-side "restore" by PATCHing archivedAt (not allowed)   | Archiving is server-owned; PATCH contracts do not accept `archivedAt`.                                                                                                                     |
| Mobile adaptation                          | Reorganize around mobile tasks (resume, universe tabs, list→detail, full-screen editors/conversation), shared tokens/contracts         | Pixel-shrink the desktop rail/workbench                          | Requirement explicitly asks reorganization, not shrinking.                                                                                                                                 |

---

## 12. Audit conclusions and implications for UX-001

1. **The domain foundation is sufficient to build a universe-first workspace now** for all non-AI capabilities: universe overview, worlds, characters, locations, events, relationships, configuration, stories, sessions and archive — with **zero contract changes** (except optional worldConfiguration editing, which contracts already support).
2. **Conversations and AI are genuine greenfield dependencies.** UX-001 must specify the target experience richly (persistent contextual conversations, multiple per character, context bindings, provider/model settings, secure credentials) while marking every such element with its dependency and forbidding simulated behavior.
3. **The biggest immediate UX win is structural:** make the universe the workspace, replace environment switching with 8 contextual tabs, make Home resume-first, and unify entity hubs and editing. This requires no new backend.
4. **The biggest immediate safety constraints are:** do not alter existing contracts/invariants; do not add unarchive; do not store secrets client-side; do not present derived analysis as global truth; do not invent first-page data; handle conflicts and publication outcomes honestly.
5. **Visual evolution should be additive:** keep palette/type/tokens; reduce card clutter and developer chrome; add workbench/editor/conversation patterns with editorial craft; enforce token discipline and accessibility gates.
6. **Platform coherence requires separate tracks:** desktop must adopt the unified shell; mobile must add native persistence and reorganized navigation; both need their own real-runtime verification before being called complete.

The next document translates these conclusions into the target experience architecture.
