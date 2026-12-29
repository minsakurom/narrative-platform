# UX-001 — Experience Architecture

Date: 2026-12-26
Status: Target architecture specification (docs-only). Companion to [00-product-audit.md](./00-product-audit.md).
Related: [02-user-flows.md](./02-user-flows.md), [03-screen-specifications.md](./03-screen-specifications.md), [05-responsive-behavior.md](./05-responsive-behavior.md).

Status tags used throughout UX-001:

- **[Existing]** — backed by current contracts, domain and server. Implemented behavior stays compatible.
- **[Enhanced existing]** — uses only existing contracts but changes or adds UI/UX.
- **[Target · D#]** — requires the named dependency before it can be presented as working. Until then the UI must show an honest dependency-unavailable state or remain feature-flagged.

---

## 1. Experience principles

1. **The universe is the workspace.**
   Home is where work is resumed; Studio is where a universe is inhabited. Selecting a universe should feel like stepping into a place with its own rooms (Overview, Worlds, Characters, Conversations, Locations, Events, Relationships, Configuration), not like selecting a filter in an admin tool.

2. **Resume before navigation.**
   Home answers "what was I doing, and what changed?" before presenting destinations. The shell keeps context (universe, world, entity, conversation, draft, selection) across navigation so users do not re-orient after every move.

3. **Create, observe and inhabit are modes of one workspace.**
   Editing a character, asking them something in conversation, inspecting an event they caused, and reading a relationship are adjacent actions in the same universe context. They may use different layouts (editor, graph, conversation), but they never require "switching applications".

4. **One canonical record, several ways to work with it.**
   Visual/structured editing, document editing and (target) conversational assistance all read and write the same domain records through the same contracts. AI assistance is a proposal workflow with explicit review and commit — never a hidden write.

5. **Truthful by construction.**
   No fabricated records, no simulated conversations, no silent success, no implied capabilities. Loading, empty, partial, conflict, unavailable-dependency and error states are first-class design objects. Derived data is labeled as derived.

6. **Depth without clutter.**
   Power stays available (runtime commands, full JSON, metadata, recovery) but is layered: primary surfaces show what is needed for the current task; inspectors, advanced sections and structured editors reveal depth. No decorative cards, gradients, glow or purposeless controls.

7. **Editorial calm, studio grade.**
   Mineral dark surfaces, editorial typography for narrative content, monospace for data, a single bronze action accent with sage/terracotta semantics. Rich but restrained, precise, never "admin template" or "AI chat toy".

8. **Platform-appropriate, coherent at the core.**
   Desktop is a full workbench; web is full but adaptive; mobile is reorganized for handheld tasks. They share the same universe/context model, wording, palette system and data contracts — not the same layout.

---

## 2. Conceptual model

```mermaid
flowchart TD
  Platform["Narrative Platform (global scope)"]
  Platform --> Home["Home (resume + orientation)"]
  Platform --> Settings["Settings (platform + device preferences, AI/provider config target, storage, data, diagnostics)"]
  Platform --> Observatory["Observatory (cross-universe observation lens)"]
  Platform --> Archive["Archive (cross-universe catalog, event history, sessions/runtime)"]
  Platform --> StudioHub["Studio hub (universe gallery / create)"]

  Universe["Universe (contextual workspace)"]
  StudioHub --> Universe
  Home --> Universe
  Archive --> Universe
  Observatory --> Universe

  Universe --> Tabs["Contextual nav: Overview · Worlds · Characters · Conversations* · Locations · Events · Relationships · Configuration"]
  Universe --> Worlds
  Worlds --> World
  World --> Stories
  World --> Characters
  World --> Locations
  World --> Relationships
  World --> Events
  World --> Sessions["Sessions (runtime instances of stories)"]
  Stories --> Sessions

  Characters --> Conversations["Conversations* (0..N per character) — target"]
  Conversations --> Messages["Messages* — target"]
  Conversations -. "context bindings*" .-> World
  Conversations -. "context bindings*" .-> Locations
  Conversations -. "context bindings*" .-> Events
  Conversations -. "context bindings*" .-> Relationships

  Universe --> Config["Universe Configuration (metadata, worlds' canon/config view, archive; AI bindings*)"]
```

`*` = nonexistent today; see §9 and dependency register in [07-implementation-roadmap.md](./07-implementation-roadmap.md).

### 2.1 Entity hierarchy (actual, current contracts)

- **Universe** → groups worlds. Only `name`, `description`, `metadata`; archive state.
- **World** → belongs to a universe. Owns `canonVersion`, `worldConfiguration`, `metadata`, archive state.
- **World-scoped records**: Characters, Locations, Relationships, Stories, Events, Sessions.
  - Characters reference a same-world `locationId` in `currentState`.
  - Locations form a same-world hierarchy via `parentId` (acyclic).
  - Relationships reference two existing entities in the same world (currently character↔character only per `RELATIONSHIP_TYPE_DEFINITIONS`).
  - Stories are narrative projects in a world; Sessions are runtime executions of a Story and carry `worldId`.
  - Events are immutable occurrences in a world, optionally tied to a session and related entities.
- **Conversations (target)** are proposed as universe-scoped persistent threads associated with one or more characters (primarily one character, multiple conversations per character allowed), with optional world/location/story/session/event/relationship context bindings. They never modify the hierarchy above; they reference it.

### 2.2 Why "universe workspace" is hosted under Studio

The five global destinations are fixed: Home, Studio, Observatory, Archive, Settings. Adding a sixth global "Universes" item would violate the navigation requirement and fragment attention. Instead:

- **Studio** is the creative workstation destination. At platform scope it shows the **Studio hub**: universe gallery, create universe, and entry into existing creation flows.
- Opening a universe enters the **Universe workspace**, which belongs to Studio's workstation role. The global rail marks Studio as active while in the workspace; a small "Universe" context bar appears beneath the topbar with the universe switcher and the eight contextual tabs.
- **Observatory** and **Archive** remain platform-level lenses for cross-universe observation and preservation. They can be scoped to the active universe/world via an explicit scope control, and they reuse the same components as universe Events/Relationships/Sessions. They do not own a second universe navigation.

This preserves all verified cross-universe surfaces (Library, Versions, Event history, Sessions, Analysis, Simulations) while making the universe the daily workspace.

---

## 3. Information architecture

### 3.1 Global destinations

| Destination     | Scope                        | Purpose                          | Primary content                                                                                                                                                    | Preserved capabilities                                                                                                    |
| --------------- | ---------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **Home**        | Platform                     | Resume prior work and orient     | Resume rail, active universes, recent activity (within scope), quick entry                                                                                         | Existing zero state, real data summaries, connection honesty; diagnostics move to Settings                                |
| **Studio**      | Platform → Universe          | Create and inhabit universes     | Studio hub (universe gallery/create) → Universe workspace (8 tabs)                                                                                                 | Universe/world/story/character/location/relationship creation and editing, archive, world configuration, story management |
| **Observatory** | Platform (optionally scoped) | Observe patterns across canon    | Scope switch (All universes / active universe / world); Relationships, Timeline, Events, Analysis, Simulations                                                     | Existing sections, graph, derived analysis disclosure, session list                                                       |
| **Archive**     | Platform (optionally scoped) | Preserve and consult             | Scope switch; Library (incl. archived), Versions, Event history, Sessions + runtime/recovery                                                                       | Existing sections and honest limitations (no revision history, no restore)                                                |
| **Settings**    | Platform + device            | Configure how the platform works | Appearance, Language, Density/Navigation/Workspace/Accessibility, AI Providers*, Models & Connections*, Storage, Data Management, Diagnostics, Component reference | Existing preference controls and live reference                                                                           |

`*` target, see §9.

### 3.2 Universe workspace contextual navigation (8 sections)

| #   | Section           | Job                                                             | Existing capabilities it must contain or link to                                                                                                                                           | Target additions (not current facts)                                                                                                    |
| --- | ----------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Overview**      | "Where is this universe and what's happening?"                  | Universe identity, canon summary, world cards, recent events/activity (universe-scoped), resume items derived from real `modifiedAt`/sessions                                              | Resume last conversation; active conversation summaries (D1/D3)                                                                         |
| 2   | **Worlds**        | Manage worlds and enter a world workspace                       | Create/edit/archive worlds; world metadata, canonVersion, worldConfiguration view/editor; world-scoped stories, sessions, characters/locations/relationships filtered into world workspace | Structured worldConfiguration editor (contract exists); world-level activity                                                            |
| 3   | **Characters**    | Find, build and inhabit characters across the universe's worlds | Create/edit/archive characters; personality/attributes/state; **Character Hub** (profile, relationships, activity); story/relationship placement                                           | Conversations tab in Character Hub (D1–D3); hybrid document/structured editor                                                           |
| 4   | **Conversations** | Persistent, contextual conversations attached to characters     | None today — dependency state                                                                                                                                                              | Conversation index grouped by character/world, filters, new conversation, conversation workspace with context rail and composer (D1–D3) |
| 5   | **Locations**     | Manage places and hierarchy                                     | Create/edit/archive locations; parent hierarchy; validation errors; universe-wide index with world filter                                                                                  | Hierarchy/tree view with accessible sibling list; map is **not** proposed (no geodata contract)                                         |
| 6   | **Events**        | Understand what happened and trace it                           | Universe-scoped Timeline and Log views over immutable events; filters by world, session, event type; event detail with related entities/session                                            | Direct links entity ↔ event; "open session" link; causal chain via `causedByEventId` display                                            |
| 7   | **Relationships** | Build and inspect connections                                   | Universe-wide relationship explorer with world filter; list + graph; create/edit attributes+metadata/archive; type definitions; validation                                                 | Accessible graph navigation, endpoint navigation into characters, list-first fallback on small screens                                  |
| 8   | **Configuration** | Configure the universe, not the platform                        | Universe name/description/metadata edit; archive universe; per-world canon/worldConfiguration overview + edit; explicit limitation notices (no restore, no revision history)               | Context defaults for conversations and AI bindings (D1/D2), never credentials; danger zone                                              |

**Where existing screens go (no functionality removed):**

| Existing location                                                          | Target home                                                                                                                              |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Studio → Worlds (+ New universe / New world, Edit/Archive)                 | Studio hub → Universe gallery/create; within universe: Worlds; world editor in World workspace                                           |
| Studio → Stories                                                           | World workspace (inside a world from Worlds); no longer a top-level universe tab but always reachable from Worlds and World overview     |
| Studio → Characters                                                        | Universe → Characters; Character Hub                                                                                                     |
| Studio → Locations                                                         | Universe → Locations                                                                                                                     |
| Observatory → Relationships                                                | Universe → Relationships; also cross-universe Observatory → Relationships with scope selector                                            |
| Observatory → Timeline, Events                                             | Universe → Events (view switch Timeline / Log); also Observatory scoped views                                                            |
| Observatory → Analysis                                                     | Observatory → Analysis (cross-universe/scope) and compact "insights" block in Universe Overview only if clearly derived                  |
| Observatory → Simulations                                                  | Observatory → Simulations (read-only list) and Archive → Sessions (runtime console); universe Events/Sessions filters link to Archive    |
| Archive → Library, Versions, Event history, Sessions                       | Archive unchanged, with scope selector and deep link from universe views; Sessions runtime console remains the single place for commands |
| Settings → Appearance/Density/Navigation/Workspace/Accessibility/Reference | Preserved in reorganized Settings (§9)                                                                                                   |
| Legacy Overview / System                                                   | Preserved as legacy routes and linked from Settings → Diagnostics                                                                        |

### 3.3 World workspace

Within **Worlds**, selecting a world opens a World workspace (detail page or full route) dedicated to that world:

- **Overview** — identity, canon version, `worldConfiguration` summary, counts from loaded records with disclosure, archive state, recent world events.
- **Stories** — list/create/edit/archive stories; story status; link to sessions for a story. Preserves Story CRUD and status archive semantics.
- **Canon** — quick views/filters of characters, locations, relationships for this world (reusing universe components pre-filtered), without duplicating editors.
- **Sessions / Activity** — sessions in this world (read/list; commands through Archive Sessions or inline when inspector is portaled consistently) and recent world events.
- **Configuration** — world name, description, canonVersion, metadata, `worldConfiguration`; archive world. No unarchive.

The world workspace is also the natural place for world-scoped bulk actions and future world-level AI/context defaults. It must never hide the universe contextual tabs: the universe context bar stays visible and `Worlds` remains active; a breadcrumb shows `Universe / World / Sub-view`.

### 3.4 Entity hubs

- **Character Hub** (`Characters › <character>`): Profile (identity, description, personality, attributes, current state), Conversations (target), Relationships (filtered), Activity (related events + sessions if any), Metadata/Advanced. Inline "Edit profile" opens the hybrid editor. Archived characters show a non-editable archived banner.
- **Event detail**: side inspector on desktop, overlay/drawer on web, full page on mobile; payload JSON, related entities, session link, sequence/schema/causation.
- **Location detail**: parent, children, type, metadata, description, associated characters (via `currentState.locationId`) computed from loaded records and labeled accordingly.
- **Relationship detail**: endpoints, type, direction, attributes, metadata; endpoint links.
- **Story detail**: fields, status, metadata, sessions list (from sessions API filtered by storyId).
- **Conversation workspace** (target): see §8.

### 3.5 Contextual tab availability rules

| Condition                                           | Behavior                                                                                                                                                                         |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No universe selected                                | Studio shows Studio hub. Universe workspace tabs are not rendered.                                                                                                               |
| Universe selected & present in API                  | All 8 tabs render in fixed order. Conversations tab renders normally but content shows dependency state while D1 is absent.                                                      |
| Selected universe archived                          | Workspace is read-only: banner "Archived universe — read-only"; edit/create/archive actions disabled with explanation; child records remain viewable. Backend enforces the same. |
| Deep link to missing universe                       | Workspace shows "Universe not found or unavailable" with actions: Go to Studio hub, Retry. Context entry is not silently substituted.                                            |
| Selected universe belongs to API result but offline | Last-loaded data may be shown only with a clear "Offline/stale" indicator if cached; no writes. (Web today has no offline cache; target only with storage contract.)             |
| Section unknown                                     | Redirect to Overview and leave a note in navigation history; do not crash.                                                                                                       |

---

## 4. Context model

### 4.1 Context layers

```mermaid
flowchart TB
  subgraph Device["Device / client preferences"]
    Pref["Appearance: palette, text scale, motion, focus, language, density, nav style"]
    LocalCtx["Local context: last environment/section, active universeId, last worldId per universe, panel states"]
    Draft["Draft/unsaved state (in-memory; optional local draft target)"]
  end

  subgraph Server["Server state (owned by backend)"]
    Data["Domain records: universes, worlds, characters, locations, relationships, stories, sessions, events"]
    Conv["Conversations & messages — target D1"]
    Runtime["Session runtime state/events"]
  end

  subgraph Ephemeral["Ephemeral navigation context"]
    ActiveU["Active universe"]
    ActiveW["Active world"]
    Selected["Selected entity / conversation / event"]
    Scope["Observatory/Archive scope"]
  end

  Pref --> Shell
  LocalCtx --> Shell
  Ephemeral --> Shell
  Draft --> Shell
  Shell --> Views
  Views --> Data
  Views --> Conv
  Views --> Runtime
```

### 4.2 Rules

1. **Universe is the primary persistent context.** Opening a universe sets `activeUniverseId`; it persists across environments, reloads and (where storage allows) restarts. It is cleared explicitly from the universe switcher or Workspace settings. A universe that no longer exists (deleted? not possible today; archived still exists; API error) is cleared with a notice; no silent fallback to another universe.
2. **World is contextual, not global.** Within a universe, the last visited world is remembered per universe (`lastWorldId`). Views that are universe-wide (Characters, Locations, Relationships, Events, Conversations) default to "All worlds in this universe" with an optional world filter. Selecting a world in Worlds or a world filter sets the filter. The old topbar world `<select>` disappears from global chrome; its function is preserved in the universe context bar (world filter where relevant) and in Workspace settings (clear world defaults).
3. **Environment/section memory remains.** Per-environment last section continues for Observatory, Archive, Settings; universe workspace remembers last contextual tab per universe (default Overview). Workspace setting "Restore last environment on launch" extends in meaning to restore last place (environment + universe + tab) when the launch URL has no explicit route. Explicit URLs always win.
4. **Entity selection follows the page.** Selected character/event/world is encoded in the route (deep-linkable) on mobile and optional on desktop/web; the inspector selection is preserved when switching between universe tabs only if the entity belongs to the new tab's data domain; otherwise it is cleared. No cross-universe selection bleed.
5. **Observatory/Archive scope is explicit.** Scope control values: `All universes` (default, as today), `Active universe` (only when a universe is active), or a specific world via selector when applicable. The scope label is always visible in the page header when not "All universes".
6. **Conversations add context without resetting workplace context (target).** Opening a conversation sets `activeConversationId` and associates it with its character/universe; leaving to a relationship/event tab and returning restores the conversation with scroll position and unsent composer text (in-memory per session; persisted draft optional target). Conversation switching inside the workspace does not change the active world filter unless the user chooses "Follow conversation context".
7. **Draft state survives context switching within a session, not silently across reloads.** When a user has unsaved edits and navigates away within the app (context tab, global destination, universe switch, browser back, or closing the tab), a **leave guard** prompts: Keep editing / Discard changes. Cross-reload draft persistence is not promised without a storage contract; a target "local drafts" option may be added only with explicit storage and privacy rules.
8. **No cross-tab collision assumptions.** Local context keys are per-browser; multiple browser tabs may hold different contexts. Server mutations still use optimistic concurrency; a conflict is surfaced, never overwritten.
9. **Backend is authoritative for existence/validity.** Client context only stores IDs. On view load, referenced universe/world/entities are resolved via API; missing/invalid references produce honest recovery states.
10. **No narrative content or secrets in local context/preferences.** Keys remain limited to IDs, enum preferences and panel/UI state. Credentials never enter localStorage/context (see §9).

### 4.3 Context presentation

- **Topbar** (all platforms, adapted): global destination title + current scope/breadcrumb; connection indicator; primary context actions; refresh; panel toggles where available.
- **Universe context bar** (when universe active): universe switcher (name, archived badge if applicable) + eight contextual tabs. On narrow web/mobile, tabs become horizontally scrollable chips/segmented row with active item scrolled into view; the universe name remains in the header.
- **Breadcrumb** (entity/detail levels): `Universe / Worlds / <World> / Stories`, `Universe / Characters / <Character>`. Breadcrumbs are navigational and accessible (`nav aria-label="Breadcrumb"`).
- **Inspector/context rail**: on desktop holds selected entity details or conversation context; on smaller screens it becomes an overlay drawer or a dedicated page. Activity rail shows recent events scoped to the current context.

---

## 5. Home: resume architecture

### 5.1 Purpose

Home is not a dashboard of metrics or a platform diagnostics page. It is a **resume desk**: the first thing a returning user sees is evidence of their own work, ordered by recency, with one clear way to continue and a calm path into the universe gallery.

### 5.2 Content hierarchy (top to bottom)

1. **Greeting/identity line** — compact editorial header ("Narrative Platform" wordmark/title + short line such as "Pick up where you left off"). No app-id/backend-URL/contracts block in the primary hero.
2. **Resume rail** — cards/rows derived from real data and local context, each labeled with its provenance:
   - **Continue in universe** — active universe (local context): name, last viewed section, updated summaries from real records. Action: "Open universe" → last tab.
   - **Active sessions** (if any in scope) — session status + story/world; action opens runtime console (Archive Sessions with session selected) — real data.
   - **Recently edited** — universes/worlds/characters/stories ordered by `modifiedAt` (available via list endpoints, limited to loaded page unless pagination added), clearly refreshed. Action opens entity/workspace.
   - **Recent conversations** (target D1) — only when conversation contract exists; last activity timestamp + character/world; action reopens conversation at last point. Until then this block is absent (not fake).
   - If context references a missing record, show one honest notice with dismiss/clear.
3. **Active universes** — universe cards/list, recency-ordered by `modifiedAt`, showing name, description (clamped), world count (derived from loaded pages with disclosure if partial), modified time; primary action "Enter"; secondary "New universe". Empty state: guided "Create your first universe" → create universe dialog.
4. **Recent activity** — universe-wide/global recent events feed (real `/events`), with scope link to Observatory/Archive event history; empty state honest.
5. **Destinations footer strip** — quiet links to Studio hub, Observatory, Archive; no large numbered environment cards.
6. **Diagnostics** — not on Home; connection status is in the topbar; details live in Settings → Diagnostics and legacy Overview/System.

### 5.3 Resume rules

- Only display items backed by real API data or documented local context IDs; never synthesize "recent" items from nothing.
- Recency order uses real timestamps: `modifiedAt` for entities, `updatedAt`/last message time for conversations (when D1 defines it), `modifiedAt` for sessions, `recordedAt` for events.
- If counts are derived from a limited first page, show "based on loaded records" or implement pagination; never imply global totals when only a page was fetched.
- Home must render its empty state without error when the backend has no records, and error/retry state when backend is unreachable (existing behavior preserved).
- Language/palette apply to Home like everywhere; no marketing copy that claims features not present.

---

## 6. Hybrid creation architecture

### 6.1 Three creation modes over one canonical record

```mermaid
flowchart LR
  subgraph Surface["Creation surfaces"]
    Quick["Quick create dialog\n(name + required refs + minimal fields)"]
    Doc["Document mode\n(editorial long-form: description, notes)"]
    Struct["Structured mode\n(fields, lists, personality, state, attributes)"]
    AI["AI assist* (target D1–D3)\n(propose text/fields or draft entity)"]
  end

  Schema["Canonical domain DTO (unchanged)\nWorld / Character / Location / Story / Relationship / ..."]
  Patch["Existing contracts\nPOST create / PATCH update with expectedVersion"]
  Server["Fastify + domain invariants + storage (authoritative)"]
  Events["Runtime/event log (existing append-only)"]

  Quick --> Patch
  Doc --> Patch
  Struct --> Patch
  AI -- "explicit review + accept" --> Patch
  Patch --> Server --> Schema
  Server --> Events
```

Modes are views onto the same DTO fields; switching modes never forks the data model.

| Record       | Structured fields (existing)                                                                                                                    | Document surface (existing data, new presentation)                 | Advanced (existing)                    | Target document additions                                                         |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------- |
| Universe     | name                                                                                                                                            | description                                                        | metadata JSON                          | —                                                                                 |
| World        | name, universeId, canonVersion                                                                                                                  | description                                                        | worldConfiguration JSON, metadata JSON | Structured worldConfiguration editor                                              |
| Character    | name, worldId, personality (traits/values/motivations/fears/temperament/custom), attributes, currentState (status/locationId/conditions/custom) | description                                                        | metadata, custom objects               | Document editor for description; attached notes would be new fields (not assumed) |
| Location     | name, worldId, locationType, parentId                                                                                                           | description                                                        | metadata                               | —                                                                                 |
| Relationship | source/target/type/directed (read-only on update), worldId                                                                                      | attributes/metadata (free-form) — no description field in contract | attributes/metadata JSON               | Display-only summary generated from fields; no fake narrative field               |
| Story        | name, worldId, status                                                                                                                           | description                                                        | metadata                               | —                                                                                 |

**Consequence:** the "Document" mode for descriptions edits the existing `description` field (max 10,000 characters) with a proper editorial canvas (Literata, comfortable measure, autosizing, character counter, plain-text/Markdown stored as-is). It must not invent rich-text/block structures the backend cannot store. Structured fields remain the source of truth; if future document schemas are desired, that is an additive contract change.

### 6.2 Editing rules

- **Explicit save** (`Save` / `Cancel`) on full editors, with dirty-state tracking and leave guard. Quick-create dialogs may submit on primary action only.
- **Client hints, server authority:** client shows inline required/format/length hints; backend validation errors are mapped to fields where possible and also shown in a summary; server messages preserved (no swallowing).
- **Optimistic concurrency:** every PATCH carries `expectedVersion` from the record on screen. On `409 CONFLICT`, show a conflict banner/compare view with "Reload latest" (discard local) or "Review latest" — never silently retry over external changes. (Existing dialogs already do the "keep dialog open, show error" behavior; full editor extends this.)
- **Archived/read-only records:** read-only mode with banner; actions disabled and explained. Story archive via status must read "Archived" and respect its distinct semantics.
- **JSON editing:** structured key/value editor for known object fields (`metadata`, `attributes`, `worldConfiguration`, `custom`) plus raw JSON fallback with validation and pretty-printing. Unknown keys preserved (round-trip non-destructive) — never drop user data.
- **Long-form mode** is a presentation/interaction layer over descriptions, not a contract change. Character Hub shows Document view by default for description; Structured form remains one click away.

### 6.3 AI-assisted creation (target, D1–D3 only)

- Triggered from an explicit "Assist" action on an entity editor or from a conversation ("create/propose changes"). The AI produces a **proposal object** shown as a diff (new fields or changed fields vs current record), with provenance: model/provider, context references used (universe/world/characters/events actually sent), timestamp.
- The user can **Apply**, **Edit then apply**, or **Discard**. Apply performs the normal existing PATCH/POST with `expectedVersion`. If the record changed meanwhile, the normal conflict flow wins; proposals never bypass validation or version checks.
- AI never writes narrative records automatically, never fabricates citations, and context inputs are limited to what is displayed in the context panel. There is no "silent memory" claim; context sources are inspectable.

---

## 7. Conversations: target experience architecture

> **Dependency notice:** No conversation/message contract, table, endpoint or domain type exists today. Everything in this section is the target design. Current builds must show `Conversations` as unavailable (`D1 Conversation contracts are not enabled in this build`) or hide the tab behind a feature flag; no fake messages, no local-only pseudo-chat.

### 7.1 Domain concept (proposed, additive)

A **Conversation** is a persistent, universe-scoped thread between the user and one or more characters (primary case: one character; **multiple conversations per character are allowed** — a character can have distinct threads for different scenes, worlds, locations, story sessions or purposes). A conversation never lives "outside" narrative context: it is anchored by explicit bindings.

| Proposed concept | Minimum fields (design target, not current contract)                                                                                                                                                                                               | Notes                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversation     | `id`, `universeId`, `worldId?`, `primaryCharacterId`, `participantCharacterIds?`, `title`, `status` (open/archived), `contextBindings` (locationId?, storyId?, sessionId?, eventIds?, relationshipIds?), `createdAt`, `updatedAt`, `version`       | `universeId` required; world derived or explicit; multiple conversations per character at domain level; optimistic concurrency on metadata changes. |
| Message          | `id`, `conversationId`, `sequence`, `author` (`human` / `character` / `system`), `actorCharacterId?`, `content`, `createdAt`, `contextSnapshot` (references + canon version used), `status` for streamed/failed states, `clientId`/idempotency key | Append-only history; edits/retries are new messages or explicit operations; never rewritten silently.                                               |
| Context pack     | Derived at generation time from actual records: universe, world (`canonVersion`), character profile/state, bound location, recent events, relationships, story/session                                                                             | Provenance shown in UI; no hidden sources. Retrieval/memory implementation belongs to AI track (D3/D4).                                             |

Contract design, validation, authorization and migrations are a backend workstream (roadmap Phase UX-4). UX-001 specifies required UX semantics and safety invariants only.

### 7.2 Principles

1. **Conversations are attached, not isolated.** Every conversation header shows its character (with avatar/monogram if available or initials), world, and context chips (location, story, session, events). A user can open the character, world, location, event or relationship from the context rail.
2. **Multiple threads per character are normal.** Conversation index groups by character → threads (most recent first), with world filter and status filter. Creating a new conversation for a character is a first-class action ("New conversation with …") and can optionally inherit the current world/location/session context.
3. **Context is inspectable and controllable (subject to D3 capability).** The context rail lists what the model will be given (universe/world/canon version, character state, bound entities, recent events) and lets the user toggle optional bindings where supported. Required bindings (universe, character) are always shown. No silently injected "memory".
4. **Works alongside creation.** On desktop, conversation workspace is a two-pane layout: message stream + context rail; it can coexist with character/event side inspector via tabbed right rail. A selected AI proposal or referenced entity opens in the editor/inspector without losing scroll or draft. On web/mobile, "open in workspace" navigates with a clear return path to the conversation.
5. **Honest AI gating and status.** When D2/D3 (provider/gateway) are not configured, conversation persistence/reading may still work if D1 exists, but the composer clearly says generation is unavailable and why, with a link to Settings → AI Providers. If D1 is absent entirely, the tab shows the dependency-unavailable state.
6. **Streaming and failure are explicit.** While generating: message shows streaming state with Stop; on failure: message marked failed with Retry (idempotent client id) or Discard partial, never an empty success. On disconnect mid-stream: mark "interrupted" and reconcile from persisted history on reconnect.

### 7.3 Layouts (conceptual)

```mermaid
flowchart LR
  subgraph Desktop["Desktop (full workbench)"]
    Nav["Global rail + universe context bar"]
    Index["Conversation index\n(grouped by character)"]
    Stream["Conversation workspace\nheader · message stream · composer"]
    Rail["Context rail\nCharacter · World · Location · Canon v · Bound events/session"]
    Editor["Optional editor/inspector\n(character/event/proposal)"]
  end
  Nav --> Index --> Stream --> Rail --> Editor
```

- **Index**: grouped list (character → conversations), search/filter (local for loaded items; server search target), new conversation, archived filter. Each row: character name, title or auto-title (if contract defines), snippet, updated time, world/context marker, unread/streaming indicator.
- **Workspace**: header (character + title editable subject to contract; world and context chips); message stream (chronological, virtualized for long threads; human vs character visually distinct using alignment/label/typography, not color alone; timestamps; system/status messages; context snapshot disclosure on demand); composer (multiline, send, stop while streaming, attachment/reference actions only if contract supports; model selector only if D3 supports and user has a default; disabled state explains why).
- **Context rail**: actual bound entities with links, canon version, "Context used for this reply" disclosure per assistant message, manage bindings (if contract supports), safety note that conversation never writes canon without confirmation.
- **Proposal cards**: when AI suggests creating/updating a record, a compact card shows target record, changed fields diff, Apply/Edit/Discard. Apply uses standard mutation contracts; errors surface inline.

### 7.4 Conversation states

Dependency unavailable (no D1) · empty thread (no messages yet, with suggested context actions but no fake starter text claiming memory) · loading messages · load more/history pagination · generating/streaming · stopped · failed with retry · offline/send pending · archived conversation read-only · provider unavailable (D2/D3) · context entity missing/archived (banner, generation disabled if required binding invalid) · conflict when editing conversation title/bindings.

---

## 8. Settings and security architecture

### 8.1 Scope taxonomy

| Scope                      | Examples                                                                                                   | Storage / authority                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Platform behavior (server) | AI provider availability, configured models, data storage driver, server diagnostics                       | Server/backend config; UI reads status; writes only through new secure contracts (D2)                                                 |
| User/device preferences    | Palette, language, text scale, density, navigation style, motion, focus, restore-last-place, local context | Client storage (`localStorage` web; native adapter needed mobile; renderer store desktop target). Not narrative content, not secrets. |
| Universe configuration     | Universe metadata, archive; worldConfiguration/canon; target context defaults                              | Existing PATCH contracts for universe/world; no credentials ever.                                                                     |
| Credentials (target D2)    | AI provider API keys/tokens                                                                                | Server-side secret vault only; write-only via secured endpoint; never returned to clients; never in prefs/export/logs.                |

### 8.2 Target Settings information architecture

| Section                                                       | Status                                  | Contents                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Appearance**                                                | Existing + enhanced                     | Palette presets (Obsidian default, Basalt, Umber, Tide) with swatches/descriptions, text scale; density for Studio/Observatory/Archive; navigation style; reduced motion; strong focus (density/navigation/accessibility can be grouped as sub-blocks or their own anchors as below) |
| **Language**                                                  | Existing (moved/expanded)               | English / Español; explanation of scope (all audited chrome, dialogs, mobile, desktop target); time/date formatting follows locale where available                                                                                                                                   |
| **Density**, **Navigation**, **Workspace**, **Accessibility** | Existing anchors preserved              | Keep deep links/IDs compatible; can be grouped under Appearance/Workspace in the visual nav                                                                                                                                                                                          |
| **AI Providers**                                              | Target · D2                             | Provider profiles (e.g., local/self-hosted or hosted OpenAI-compatible/Anthropic-style endpoints as adapters are approved), base URL if applicable, API key entry (write-only), model list refresh, connection test, enable/disable default. No key echo. Unavailable state today.   |
| **Models & Connections**                                      | Target · D2/D3                          | Default model per task (conversation, assistant edits, summarization), routing/fallback (only if supported), request timeout, streaming availability; platform backend URL/connection (read-only display now; editable connection is target and security-reviewed)                   |
| **Storage**                                                   | Existing info + target                  | Where preferences/context live (browser localStorage key names, device), server persistence driver (SQLite/PostgreSQL reported by diagnostics, not selectable), target local drafts/cache controls, native mobile storage note                                                       |
| **Data Management**                                           | Target · D6 (+ existing local controls) | Existing: reset preferences, clear selected world/context. Target: export/import universe data (JSON), backups, deletion with confirmation. Export must exclude secrets by construction. No destructive server delete UI until API exists.                                           |
| **Diagnostics**                                               | Existing surfaces consolidated          | Connection status, backend URL, health version, system info capabilities (available/planned), runtime info, request ID copy from errors; links to legacy Overview/System; redacted diagnostics copy (no secrets).                                                                    |
| **Component reference**                                       | Existing (dev/reference)                | Keep live reference reachable (may live under a "Reference" or "Developer" subsection) to preserve tests/documentation.                                                                                                                                                              |

### 8.3 Credential security invariants (target, mandatory before any provider UI ships)

```mermaid
flowchart LR
  UI["Settings UI (web/desktop/mobile)"] -- "write-only secret over TLS/loopback" --> API["Backend secret endpoint"]
  API --> Vault["Server-side secret store / OS keychain / env-managed secret"]
  API -- "metadata only: provider id, label, last4/fingerprint, presence, status, updatedAt" --> UI
  Gateway["AI gateway (server)"] -- "resolve by reference id" --> Vault
  UI -. "never" .-> Logs["Logs / analytics"]
  UI -. "never" .-> Export["Config export / prefs / context / backups"]
  ClientStorage["localStorage / context / preferences"] -. "never" .-> Secrets["API keys"]
```

1. **Never expose secrets after entry.** GET/list endpoints return masked presence metadata only (e.g., `configured: true`, optional last 4 or fingerprint). The UI input is a password-type field that clears after successful save; there is no "show existing key".
2. **Never store on client.** No keys in localStorage/sessionStorage/IndexedDB, mobile storage, Electron renderer store, URLs, query strings, route state, logs, error details, toasts, analytics, or exported configuration. Desktop renderer never handles raw keys; any secret entry is submitted through a validated server API (or main-process-mediated secure channel with same invariant).
3. **Redaction everywhere.** Server logging redacts authorization/secret fields; client diagnostics copy and error panels exclude request bodies/headers that could contain secrets; Sentry/analytics (if ever added) must filter.
4. **Server-side use only.** Model calls resolve secret by reference on the server/gateway; clients never call provider APIs directly with credentials.
5. **Deletion/rotation explicit.** Removing/replacing a credential requires confirmation and is audited (target audit log); test connection uses server-side retrieval and reports only success/failure/capability, never echoes key.
6. **Isolation & transport.** Endpoints enforce authn/authz once D5 exists; loopback/TLS rules documented; provider base URLs validated against unsafe schemes/SSRF rules server-side.
7. **Honest availability.** If D2 does not exist, Settings shows "AI provider configuration is not available in this build" and no form that stores keys insecurely; `system/info` reports capability status honestly.

### 8.4 Data management honesty

- Current backend has no export/import/restore endpoint and archive is one-way. Data Management must not imply such capabilities. Existing local reset/clear context actions remain.
- Target export contract (D6) should produce a versioned, checksummed archive manifest with schema versions, excluding credentials; import validates and reports conflicts.
- Legacy Overview/System remain accessible for diagnostics; no server env values or secrets are displayed.

---

## 9. Cross-platform architecture

```mermaid
flowchart TB
  subgraph Shared["Shared foundations (source of truth)"]
    C["Contracts (@narrative/contracts)"]
    API["API client (@narrative/shared)"]
    Tok["Design tokens + palettes + typography (target shared package)"]
    Copy["i18n catalogs (target shared message IDs)"]
    Model["Universe/context model + navigation semantics"]
  end
  subgraph Web["Web — full adaptive"]
    WShell["Rail → context bar → workbench; drawers <1440; bottom nav <900"]
  end
  subgraph Desktop["Desktop — full workstation (target port)"]
    DShell["Unified Electron shell; persistent rail/context; multi-pane workspace; secure IPC"]
  end
  subgraph Mobile["Mobile — reorganized (target hardening)"]
    MShell["Bottom tabs · universe chips · list→detail · full-screen editors/conversation · context sheet"]
  end
  Shared --> Web & Desktop & Mobile
```

| Concern                  | Desktop                                                             | Web                                                                | Mobile                                                                                            |
| ------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Role                     | Full creative workstation, long sessions, keyboard-heavy            | Full/adaptive browser workspace                                    | Handheld companion for resuming, reading, lightweight edits, conversations                        |
| Navigation               | Persistent side rail + universe context bar + panes                 | Side rail on wide, bottom bar below 900px, scrollable context tabs | Bottom tabs (Home/Studio/Observatory/Archive/Settings) + horizontal universe/section chips        |
| Universe workspace       | Persistent context bar; multi-pane (index/canvas/inspector/context) | Same shell, drawers for inspector/activity below 1440              | Stacked screens; universe overview as entry; tabs as scrollable chips; full-screen detail/editors |
| Editing                  | Full hybrid editor with side inspector                              | Full hybrid editor; drawers                                        | Full-screen forms/document editor; quick create modals; explicit save                             |
| Conversations (target)   | Conversation + editor side-by-side; context rail persistent         | Conversation workspace with collapsible context rail               | Conversation screen with context sheet; composer fixed above safe area                            |
| Runtime/session controls | Full console in inspector/panel                                     | Archive Sessions + inspector                                       | Dedicated runtime screen/sections; advanced JSON collapsible                                      |
| Diagnostics              | Unified Diagnostics + legacy IPC views                              | Settings Diagnostics + legacy routes                               | Settings Diagnostics (limited, readable)                                                          |
| Status today             | Legacy shell only (S/N)                                             | Implemented (I)                                                    | Source implemented, device unverified, persistence gap (S/D)                                      |

Platform coherence comes from identical vocabulary, entity model, palette/type tokens, state language and flow logic — not identical layouts. The target shared package for tokens/catalogs is a roadmap item; until then, changes must update both web and mobile constants/catalogs consistently (enforced by tests).

---

## 10. Architecture decisions and alternatives

| ID     | Decision                                                                                               | Alternatives considered                                       | Consequences                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| UX-D01 | Five global destinations unchanged; universe workspace with 8 contextual tabs hosted under Studio      | Sixth "Universes" global item; per-environment contextual nav | Meets fixed global nav; universe becomes primary context; requires route migration and clear Studio active semantics                |
| UX-D02 | Studio hub at platform scope; Universe workspace at universe scope                                     | Replacing Studio entirely with last universe                  | Users can still browse/create across universes; Home/Studio remain predictable                                                      |
| UX-D03 | Preserve Observatory/Archive as cross-universe lenses with explicit scope control                      | Removing them and folding into universe tabs                  | Preserves existing verified screens/tests and cross-universe catalog; duplicates some components, mitigated by shared components    |
| UX-D04 | Conversations are persistent, character-attached, multi-thread, bound to universe/world/entities       | Single chat per character; global chat unrelated to canon     | Matches product vision; requires new additive contracts and careful context UX                                                      |
| UX-D05 | Show Conversations navigation only with honest dependency state until D1; never local fake chat        | Hide entirely; mock chat in localStorage                      | Keeps target sightline and honesty; requires feature flag/state component                                                           |
| UX-D06 | Explicit save with conflict-aware flow over autosave                                                   | Autosave on blur                                              | Matches existing PATCH/expectedVersion contracts; less data-loss ambiguity; autosave can be added later behind drafts               |
| UX-D07 | Hybrid editing over existing fields; no invented rich-text/story-block schema                          | New document block model now                                  | No contract change needed; document mode is presentation over `description`; richer document model becomes optional future contract |
| UX-D08 | AI assistance is propose → review → apply through existing mutation contracts                          | Direct AI writes / autonomous canon updates                   | Preserves backend authority and auditability; avoids surprising canon changes; depends on D1–D3                                     |
| UX-D09 | Credentials server-side write-only vault; never client-side                                            | User-supplied key in localStorage / desktop settings file     | Meets security requirement; requires backend work (D2) before provider UI                                                           |
| UX-D10 | Home resume-first; diagnostics moved to Settings/Diagnostics & legacy routes                           | Keep hero diagnostics                                         | Better product focus; existing tests asserting Home diagnostics must be updated intentionally                                       |
| UX-D11 | Archive remains one-way; no Restore UI until API exists                                                | Client-side approximation                                     | Truthful; users warned before archiving; roadmap may add restore contract                                                           |
| UX-D12 | Canonical content stays in existing DTOs; context/state client-side only IDs/preferences               | Storing drafts/metadata server-side informally                | Avoids contract drift and extra PII/secret risk; server remains source of truth                                                     |
| UX-D13 | Shared tokens/catalog package as later refactor, not a prerequisite for first UI phases                | Big-bang platform rewrite                                     | Delivers value sooner; interim duplication risk managed by consistency tests                                                        |
| UX-D14 | Mobile reorganized for handheld tasks with native storage adapter required before claiming persistence | Shrunk web layout                                             | Meets adaptability requirement; requires platform-specific verification                                                             |
| UX-D15 | Explicit scope labels for Observatory/Archive; derived counts disclosed                                | Implicit "current world" semantics as today                   | Reduces confusion about what data is shown; requires scope control in components                                                    |

---

## 11. Non-goals and boundaries for UX-001

- No implementation in this documentation task; no contract, schema, route, package or test changes.
- No new narrative domain capabilities (systems, maps/geodata, rich-text block storage, multi-user collaboration, notifications, offline sync, marketplace) unless explicitly listed as a dependency for a later decision.
- No AI generation, provider adapters or credential storage in the current build; only specifications and gating rules.
- No reassignment of backend authority to clients; no client-side simulation of lifecycle, archive or event immutability rules.
- No removal of legacy Overview/System, existing verified sections, palettes, languages or preferences; deep links/preferences migrate without silent loss.

The next document specifies concrete end-to-end flows over this architecture.
