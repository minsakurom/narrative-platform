# UX-001 — User Flows

Date: 2026-12-26
Related: [01-experience-architecture.md](./01-experience-architecture.md), [03-screen-specifications.md](./03-screen-specifications.md), [06-interaction-specifications.md](./06-interaction-specifications.md)

Each flow is written against the target experience architecture and tagged per step:

- **[E]** existing contract/runtime capability
- **[N]** new UI over existing contracts (no backend change)
- **[T·D#]** target, requires dependency D# (see dependency register in [07-implementation-roadmap.md](./07-implementation-roadmap.md))

All flows assume a single user (no auth/RBAC yet). The backend remains authoritative for validation, transitions and concurrency. Flows do not invent server capabilities.

---

## 0. Notation and shared rules

```mermaid
flowchart LR
  Start(["Entry"]) --> Step["Step [tag]"]
  Step --> Decision{"Backend result"}
  Decision -- success --> Next["Continue"]
  Decision -- conflict/validation/network --> Error["Inline error / conflict state"]
  Error --> Retry["Fix, retry, reload latest or cancel"]
  Retry --> Step
```

Shared rules across all flows:

1. **Context continuity:** active universe, world filter, selected entity, conversation, and section are preserved when moving between views unless the user changes them or follows an explicit "Open in…" action. Drafts are guarded on leave.
2. **Honest outcomes:** no success UI before backend confirmation (existing `classifyMutationSuccess` behavior); conflicts never overwrite external changes; publication counts shown truthfully.
3. **No dead ends:** every error state offers Retry/Back, inline correction, or an explicit explanation when the capability is unavailable (dependency state).
4. **Loading:** skeleton/inline loading for panel and list loads; primary actions disable while in flight; no blocking spinners over already usable content.
5. **Localization:** all flow copy is localized (English/Spanish) and follows active palette/density; status is conveyed by text + icon, not color alone.

---

## F-01 First run in an empty workspace

**Goal:** A new user understands what the product is for, sees an empty but intentional space, and creates the first universe without a wall of platform internals.
**Precondition:** Backend reachable; no universes/worlds/records.
**Screens:** Home (empty), Create universe dialog, Studio hub → Universe Overview.

```mermaid
flowchart TD
  A["Open app [E]"] --> B{"Connection?"}
  B -- error --> E1["Connection error panel + Retry [E]"]
  E1 -- retry --> A
  B -- connected --> C["Home: editorial header + empty resume state [N]"]
  C --> D["Empty universes block: 'Create your first universe' [N]"]
  D --> F["Click create → Universe dialog (name, description) [E/N]"]
  F --> G{"POST /universes result"}
  G -- validation --> F
  G -- error --> E2["Keep dialog open, show error [E]"]
  E2 --> F
  G -- 201 --> H["Universe workspace Overview [N]"]
  H --> I["Empty worlds prompt: 'Create a world in this universe' [N]"]
  I --> J["World dialog → POST /worlds [E]"]
  J --> K["Overview now shows world + next steps (character, story) [N]"]
```

**Steps**

| #   | Actor  | Action                                | System response                                                                                                                                                                                                                      | Tag |
| --- | ------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| 1   | User   | Opens app root / `#/home`             | Loads health/connection and workspace lists; shows checking state                                                                                                                                                                    | E   |
| 2   | System | Connection succeeds with zero records | Home shows compact editorial header, no app-id/backend metadata block; Resume area shows a calm "Nothing in progress yet" explanation; universes block shows zero state with create action; recent activity shows honest empty state | N   |
| 3   | User   | Chooses "Create universe"             | Universe dialog: name (required), description, metadata (optional structured/JSON). Inline hints; submit disabled while saving                                                                                                       | E/N |
| 4   | System | `POST /api/v1/universes`              | On success (201) selects new universe as active context, closes dialog, navigates to `Universe › Overview` with a success toast; on validation/error keeps dialog open with the server error                                         | E   |
| 5   | System | Universe Overview (empty)             | Shows universe identity, zero worlds; primary next step "Create a world"; secondary "Add description/edit". No fabricated stats, no cards claiming activity                                                                          | N   |
| 6   | User   | Creates a world                       | World dialog requires name; universe is fixed to active universe (not a free-form selector; avoids mismatch). `POST /worlds`                                                                                                         | E   |
| 7   | System | World created                         | Overview updates count/card from fresh data; offers next actions: open World, create character, create story                                                                                                                         | N   |

**Branches/errors:** backend unreachable at start (ErrorPanel + Retry, existing); empty inputs blocked client-side and by backend; archived universe cannot be selected for new world (backend 422/409 surfaced).

**Context preserved:** active universe after creation; refresh does not lose it (persisted as ID in context storage).
**Acceptance mapping:** AC-IA-01, AC-HOME-01/02, AC-DATA-01, AC-STATE-01.

---

## F-02 Create/enter a universe and explore its workspace

**Goal:** Enter an existing universe, move across the 8 contextual sections without losing universe/world context, and return to where you were.
**Precondition:** At least one universe and world exist.
**Screens:** Studio hub, Universe workspace tabs, entity detail.

```mermaid
flowchart LR
  Home["Home / Studio hub [N]"] --> Gallery["Universe gallery sorted by modifiedAt [N]"]
  Gallery --> Enter["Select universe [E]"]
  Enter --> Overview["Overview [N]"]
  Overview --> Worlds["Worlds"]
  Overview --> Chars["Characters"]
  Overview --> Locs["Locations"]
  Overview --> Ev["Events"]
  Overview --> Rels["Relationships"]
  Overview --> Conv["Conversations (dependency state if D1 absent) [T·D1]"]
  Overview --> Cfg["Configuration [N]"]
  Worlds --> WorldWS["World workspace: Stories / Canon / Activity / Config [N]"]
  Chars --> CharHub["Character Hub [N]"]
  CharHub -. "Conversations tab (target)" .-> Conv
  Ev -. "related entity link" .-> CharHub
  Rels -. "endpoint link" .-> CharHub
```

**Steps**

1. User opens Studio (global) → Studio hub lists universes (name, description, worlds count from loaded records, modified time). `[N]`
2. Selecting a universe sets `activeUniverseId`, enters `#/studio/u/<universeId>/overview`. Topbar shows universe context bar with switcher and 8 tabs. `[N]`
3. Switching tabs calls the corresponding API lists scoped by `worldId` where available (characters, locations, relationships, stories, events, sessions). Universe-wide tabs aggregate records from that universe's worlds: implementations must fetch worlds of the universe and query per-world (or use added server filters when available); when aggregation is partial, show loaded-scope disclosure. `[N]` (existing APIs support `worldId` filters; universe-wide aggregation is a client orchestration concern).
4. Selecting a world card opens World workspace with breadcrumb `Universe / Worlds / <World>`. `[N]`
5. Selecting a character opens Character Hub; breadcrumb `Universe / Characters / <Character>`. Back returns to the character list preserving scroll/filter if feasible. `[N]`
6. Refresh or return later: active universe and last tab restore when workspace restore preference is enabled or when deep-link hash is explicit. `[N]`
7. Changing universe via switcher asks to guard unsaved edits if any; otherwise switches context immediately and loads that universe's last tab. `[N]`

**Branches/errors:** missing/unavailable universe ID → not-found state with Studio hub/Retry; archived universe → read-only banner and disabled write actions; API error on list → in-page error with Retry, context bar stays stable. `[E/N]`

**Acceptance:** AC-IA-02..08, AC-CONTEXT-01..05, AC-DATA-05.

---

## F-03 Resume prior work from Home

**Goal:** Returning user immediately finds the universe/record/session (and later conversation) they were last working on.
**Precondition:** Existing records with real timestamps; optional local context from previous visit.

```mermaid
flowchart TD
  Open["Open app / Home [E]"] --> Load["Load real data: universes, worlds, recent events, sessions [E]"]
  Load --> Ctx{"Local active universe exists and is valid?"}
  Ctx -- yes --> ResumeU["'Continue in universe' card: last tab [N]"]
  Ctx -- missing/stale --> Clear["One-time notice: previous context unavailable + dismiss [N]"]
  Load --> Recent["Recently edited list from real modifiedAt [N]"]
  Load --> Sess{"Sessions present?"}
  Sess -- yes --> SessCard["Active/paused sessions → open runtime console at session [N]"]
  Load --> Conv{"Conversations contract present?"}
  Conv -- yes --> ConvCard["Recent conversations → open conversation [T·D1]"]
  Conv -- no --> NoConv["Block omitted, not faked"]
  ResumeU --> Go["Open universe at last tab [N]"]
  Recent --> Go2["Open entity/workspace [N]"]
  SessCard --> Go3["Archive → Sessions with session selected [E/N]"]
```

**Steps**

1. Home loads data in parallel: universes (include archived? default active only), worlds, recent events, recent sessions. `[E]`
2. **Resume rail** renders only if at least one source exists:
   - Active universe (local context) with last tab and real summary.
   - Active/paused sessions (from sessions API; latest modified first), each showing status, story/world (resolved from loaded records; if not loaded, fetch by id or show id-only honestly), and "Open console".
   - Recently edited records: a small curated list from loaded universes/worlds/characters/stories sorted by `modifiedAt` (may require loading per-world lists; show only records actually fetched or indicate loading/partial).
   - Recent conversations only after D1 (with real `updatedAt`).
3. If the stored active universe/entity no longer resolves (e.g., removed/inaccessible), clear that reference and show a dismissible notice; do not silently replace with another universe.
4. User clicks a resume item → navigates directly to the target screen in the correct universe context; the context bar appears. `[N]`
5. Returning to Home (global Home link) does not clear active universe context; Home still shows resume based on it. `[N]`

**Branches/errors:** backend unreachable → error panel with retry; partial list failures → per-block error with retry (not a blank page); zero data → F-01 empty state.

**Acceptance:** AC-HOME-03..08, AC-STATE-02, AC-DATA-03.

---

## F-04 Hybrid character creation and editing

**Goal:** Create a character quickly, then develop them in a full Character Hub using structured fields and editorial document mode, with conflict-safe saves.
**Screens:** Characters list; New Character dialog; Character Hub (Profile/Document/Structured); Edit mode.

```mermaid
flowchart TD
  L["Characters list [N]"] --> NC["New character dialog: name, world (required), role/status optional [E]"]
  NC --> P{"POST /characters"}
  P -- validation/error --> NC
  P -- 201 --> Hub["Character Hub [N]"]
  Hub --> Prof["Profile view: editorial description + structured summary [N]"]
  Prof --> Edit["Edit profile [N]"]
  Edit --> Mode{"Mode switch"}
  Mode -- Document --> Doc["Editorial canvas for description (10k max counter) [N]"]
  Mode -- Structured --> Struct["Fields: personality lists, temperament, attributes, currentState, metadata [N]"]
  Mode -- Conversations --> Conv["Character · Conversations tab [T·D1]"]
  Doc --> Save["Save → PATCH with expectedVersion [E]"]
  Struct --> Save
  Save --> R{"Server result"}
  R -- 200 --> Done["Update hub + toast; dirty cleared [E/N]"]
  R -- 409 conflict --> Conflict["Conflict banner: reload latest / keep editing / discard [N]"]
  R -- 422/400 --> Err["Field + summary errors; stay in editor [E]"]
  R -- network unknown --> Unknown["Uncertain outcome: retry fetch latest, no duplicate PATCH [N]"]
  Conflict --> Reload["Reload latest into editor or cancel [N]"]
```

**Steps**

1. Universe → Characters: header with count (loaded scope), world filter, "New character". Empty state explains a world is required and links to create one if none. `[N]`
2. "New character": choose world (default current world filter), name required; optional description; submit `POST /characters` with minimal payload. `[E]`
3. Success opens Character Hub for the new record (or quick-create "Add another"). `[N]`
4. Character Hub **Profile** presents: name, world, status/archived badge; editorial description (Literata) or "No description yet"; structured summary (personality traits/values/motivations/fears, temperament, current state status/location/conditions, attributes/metadata counts). Related relationships list (filtered universe-wide relationships where endpoint is this character) and Activity (related events). `[N]`
5. **Edit profile** opens full editor (page/drawer) with Document & Structured views over the same draft; switching modes preserves unsaved values; validation hints (required name, list item constraints, JSON object shape); character count approaching 10,000. `[N]`
6. **Save** sends PATCH with all changed editable fields and `expectedVersion` captured at edit start. Existing API supports partial updates; client sends normalized payload; does not send `worldId` (immutable). `[E]`
7. On 409 conflict: keep local draft, show conflict notice; user chooses Reload latest (replace draft, confirm) or continue editing after viewing latest (not supported by PATCH without latest version; so user must reload before re-saving — state clearly). `[N]`
8. On archive: from Character Hub/Character list with confirmation explaining archived records remain viewable in Archive and are not restorable. `[E/N]` (no Restore UI).

**Conversations (target):** Character Hub gets a Conversations tab listing persistent threads for the character with "New conversation"; selecting one opens Conversation workspace; new conversation prefills context (universe, world, character). `[T·D1–D3]`

**Acceptance:** AC-STUDIO-01..06, AC-DATA-02/04, AC-STATE-03/04, AC-CHAT-01.

---

## F-05 Persistent conversation with a character (target)

**Goal:** Hold an ongoing, context-aware conversation with a character; it persists, appears in conversations index and Character Hub, knows the narrative context shown to the user, can have multiple threads, and can propose canon changes without silently writing them.
**Precondition:** D1 (conversation/message persistence) implemented; D2/D3 for generation. Without D2/D3: can read existing messages and see provider-unavailable explanation, composer disabled with reason.
**Screens:** Conversations index, Conversation workspace, Context rail, Proposal card, Settings → AI Providers/Models (dependency).

```mermaid
sequenceDiagram
  actor User
  participant Client
  participant API as Narrative API
  participant GW as AI gateway (server)
  participant Store as Storage

  User->>Client: New conversation with Character (in Universe/World context)
  Client->>API: POST /conversations {universeId, worldId?, primaryCharacterId, bindings}
  API->>Store: persist conversation
  API-->>Client: 201 conversation
  User->>Client: Type message + Send
  Client->>Client: optimistic pending message (explicit pending state)
  Client->>API: POST message {content, clientId/idempotencyKey}
  API->>Store: append human message
  API->>GW: generate reply with explicit context pack
  GW-->>API: stream tokens / final message
  API-->>Client: stream or poll/websocket events
  Client->>Client: render streaming -> final; store server message id
  GW-->>API: proposed canon change (optional, structured)
  API-->>Client: proposal payload (not applied)
  User->>Client: Review proposal → Apply / Edit / Discard
  Client->>API: existing PATCH/POST with expectedVersion on Apply
  API-->>Client: updated record + confirmation
```

**Steps**

1. **Enter:** From Universe → Conversations (index grouped by character), or Character Hub → Conversations → "New conversation". Creation options: character (required), world (defaults to character's world), optional context bindings (location, story, session, recent event) if contract supports; title optional (auto-title rule defined by contract, e.g., first message excerpt). Multiple conversations for the same character are allowed; no uniqueness constraint. `[T·D1]`
2. **Index:** rows grouped by character with title/snippet, updated time, world and context markers; filters: All worlds/current world, Open/Archived; search within loaded list (server search later). Empty state explains no conversations yet + CTA to pick a character or open one from Character Hub. `[T·D1]`
3. **Workspace:** header shows character (link to Character Hub), conversation title (edit inline if supported with version conflict handling), world/context chips; message stream shows history (paginated "Load earlier" if long), human vs character messages distinguished by label/layout/typography; system notices (e.g., "Context changed: canon v3", "Reply interrupted") are explicit system rows. `[T·D1]`
4. **Context rail:** lists exactly the context pack: universe, world + canonVersion, character state summary, bound location/story/session/events/relationships. Each item links to its view; missing/archived bound entity shows warning and disables generation until resolved or unbound. If D3 supports user-adjustable context, toggles are available with clear "included/excluded"; otherwise read-only. `[T·D1/D3]`
5. **Compose & send:** multiline composer; Send inserts pending message immediately with pending indicator; server assigns persisted order. While streaming, Stop is available (cancels generation; partial retained as interrupted or explicit state per contract). On provider/network failure: message marked failed with Retry (idempotent; no duplicate human message) or Discard. On reconnect, history reconciles from server. `[T·D2/D3]`
6. **Persistence and navigation:** leaving the workspace and returning restores message history from server and in-session scroll/draft; the conversation appears in Character Hub Conversations and index ordered by real `updatedAt`; reopening after app restart relies on server persistence (not local storage). `[T·D1]`
7. **Proposal to canon:** assistant may return structured proposal(s) (e.g., create location, update character state/location, add event note). UI shows a proposal card with target record, diff of proposed fields, and context used. Actions:
   - **Apply**: executes existing create/PATCH endpoint with `expectedVersion`; backend invariants apply; success updates entity and shows link; failure (validation/conflict/archived world) shown inline without losing conversation. `[T·D3]` + `[E]`
   - **Edit then apply**: opens the hybrid editor prefilled with proposal draft; normal save flow. `[T·D3]` + `[E]`
   - **Discard**: removes/declines proposal.
     Under no circumstances is canon modified without explicit user Apply.
8. **Archive/delete conversation (if contract provides):** archive hides from open list (read-only access if archived view exists); no destructive deletion unless contract supports with confirmation. `[T·D1]`
9. **No provider configured:** workspace shows persistent notice "No AI provider configured — replies are unavailable. Configure in Settings → AI Providers." Composer disabled with link; existing history remains readable. `[T·D2]`

**Branches/errors:** D1 absent entirely → Conversations tab/screen shows "Conversations are not available in this build" with explanation that narrative data remains editable; no input composer rendered. `[N]` Missing character → handled at creation (selector only existing characters; archived characters cannot start new conversations but existing ones remain readable with archived badge, generation rules per contract). Cross-world binding invalid → server validation, client keeps dialog with error.

**Acceptance:** AC-CHAT-01..13, AC-SEC-05..07, AC-STATE-05..07, AC-DATA-02.

---

## F-06 Cross-mode continuity: conversation → inspect → edit → return

**Goal:** Without "changing applications", move from a conversation to an entity it mentions (relationship/event/location), inspect it, make an edit, and return to the conversation with context, scroll and draft preserved.
**Precondition:** F-05 available; editor flows existing.

```mermaid
flowchart LR
  Conv["Conversation workspace\n(stream + draft + scroll)"] --> Mention["Click context chip / entity reference\n(character, location, event, relationship)"]
  Mention --> Inspect["Entity detail opens:\ndesktop: side inspector/editor pane\nweb: overlay drawer\nmobile: full-screen page with Back"]
  Inspect --> Edit["Edit entity in hybrid editor"]
  Edit --> Save{"Save (PATCH expectedVersion)"}
  Save -- ok --> Updated["Entity updated; conversation context chip reflects latest when returned"]
  Save -- conflict --> Conflict["Resolve conflict; conversation state untouched"]
  Updated --> Return["Return to conversation:\nscroll, unsent composer text, open thread intact"]
  Return --> Note["If context changed, system note in stream / context rail updates\n(no silent fake model memory)"]
```

**Rules**

- Conversation workspace state (scroll position, unsent composer text, selected proposal, stream status) is retained in-session across in-app navigation; browser/app back returns to the same thread. `[T·D1]`
- On desktop, entity editor can open alongside the conversation (tabbed right rail or split) so the conversation remains visible. On web/mobile, navigation uses an explicit Back to conversation affordance and preserves state in memory. `[N]`
- After an edit, the context rail re-reads the record so context reflects current values. If generation uses updated canon, the next message's context snapshot records the version used (provenance). `[T·D3]`
- Existing runtime sessions link the same way: Event detail → session → Archive Sessions runtime console (selected session), then back restores the event view. `[E/N]`

**Acceptance:** AC-CONTEXT-06..09, AC-CHAT-08, AC-NAV-04.

---

## F-07 Build world canon: world configuration, locations and relationships

**Goal:** Shape a world's structure and connections with structured editing and clear validation.
**Screens:** Universe → Configuration / Worlds / World workspace; Locations; Relationships.

### F-07a World configuration & canon version `[N]` (existing contract)

1. Universe → Configuration (or World workspace → Configuration) shows universe metadata editor and each world's name, canonVersion, description, metadata, worldConfiguration. `[E/N]`
2. Edit opens hybrid/structured editor: schema-less JSON object represented as tree/key-value rows for simple values plus raw JSON fallback; unknown keys preserved; invalid JSON blocks save with helper message. `[N]`
3. Save sends `PATCH /worlds/:id` with changed fields + `expectedVersion`; conflicts shown as in F-04. Changing `canonVersion` is explicit (integer ≥1). `[E]`
4. Note shown: worldConfiguration semantics are defined by the narrative domain; the UI validates JSON shape only (object), not domain-specific meaning. `[N]`

### F-07b Locations hierarchy `[N]` (existing contract)

1. Universe → Locations lists all locations across the universe's worlds with world filter; create requires world (fixed if filtered) and type; parent optional (same world).
2. Hierarchy view renders parent→child tree indentation with accessible nested list; selecting opens detail with parent/children links and characters currently at location (derived from loaded characters; label "based on loaded characters" if partial).
3. Cycle/self-parent attempts are rejected by backend (`422 INVARIANT_VIOLATION`); dialog/inline editor remains open and shows the message; UI additionally filters impossible parent choices (same location and descendants) as a hint. `[E/N]`
4. Archive location confirmation; archived shown in Archive Library and filtered out by default in pickers. `[E/N]`

### F-07c Relationships `[N]` (existing contract)

1. Universe → Relationships (or Observatory → Relationships scope=active universe): list + graph; filter by world/type/entity. Endpoint types follow `RELATIONSHIP_TYPE_DEFINITIONS` (currently character–character; directed flag from definition). `[E/N]`
2. New relationship: choose world first, then source/target from characters in that world (selectors searchable within loaded set; clear labels). Type selection shows definition/directedness. Backend rejects disallowed endpoints/self-reference; UI keeps dialog open and shows error. `[E]`
3. Edit: only attributes/metadata editable per contract; summary of endpoints/type read-only. Save PATCH with version; archive available. `[E/N]`
4. Graph: selecting a node highlights edges and opens the relationship inspector/list filter; list/table equivalent is always present and keyboard-accessible; zoom/pan optional with keyboard/buttons fallback (no mouse-only requirement); on mobile default to list, graph optional secondary. `[N]`
5. After archiving endpoint character (allowed for characters), relationships remain and display archived endpoint indicator; creating new relationships involving archived endpoints is blocked by backend where enforced; surface error honestly. `[E/N]`

**Acceptance:** AC-STUDIO-07..10, AC-A11Y-06, AC-DATA-05.

---

## F-08 Observe: events, timeline and runtime sessions

**Goal:** Understand what happened in a universe/world and connect events to entities and runtime sessions; run a session when needed.
**Screens:** Universe → Events (Timeline/Log), Observatory (global/scoped), Archive → Sessions, SessionInspector.

```mermaid
flowchart TD
  Ev["Universe → Events [N]"] --> View{"View"}
  View -- Timeline --> TL["Chronological timeline items [E]"]
  View -- Log --> LG["Event table [E]"]
  TL --> Detail["Event detail: payload, related entities, session link, causedByEventId, seq/version [E/N]"]
  LG --> Detail
  Detail --> Rel{"Related entity"}
  Rel -- character --> Char["Character Hub"]
  Rel -- location --> Loc["Location detail"]
  Rel -- event --> Cause["Caused/compensating event"]
  Detail --> Sess{"sessionId?"}
  Sess -- yes --> Console["Archive → Sessions, session selected [E/N]"]
  Console --> Cmd["Lifecycle command / interaction / recovery [E]"]
  Cmd --> Outcome{"Outcome"}
  Outcome -- success --> Toast["Success + event count + publication report (honest) [E]"]
  Outcome -- committed publication failure --> Warn["Committed with publication failure banner [E]"]
  Outcome -- unknown --> Rec["Outcome unknown → refresh recovery [E]"]
  Outcome -- rejected --> Err["Show runtime error; state refreshed [E]"]
```

**Steps**

1. Universe → Events loads events scoped to the universe. Because `GET /events` supports `worldId`/`sessionId`/`eventType` but not `universeId`, the client fetches events per world in the universe (or for the selected world filter) and merges/sorts by `occurredAt`; when results exceed fetched page caps, show "based on loaded events" disclosure and a Load more control wired to the existing `limit/offset` pagination. `[N]`
2. Filters: world (All worlds / specific), session, event type (from loaded values or text filter); filter state reflected in URL query/hash so back/refresh preserves it. `[N]`
3. Timeline groups by day using localized date formatting; items show event type, timestamp, related entity chips, session marker, sequence. `[E/N]`
4. Event detail shows pretty JSON payload (structured viewer/raw toggle), schemaVersion, occurredAt/recordedAt, sequence, causedByEventId link (fetch event if not loaded; 404 handled), session link, related entity links, and a clear "Immutable event — cannot be edited or deleted" notice. `[E/N]`
5. Session runtime console (Archive → Sessions, or deep link from event/world): user selects session created for a story in a world. Create session dialog lists stories of the selected world (from stories API, excluding archived as the backend allows); lifecycle actions only show valid transitions (backend still authoritative): Created→start/archive; Active→pause/finish/archive; Paused→resume/finish/archive; Completed→archive; Archived→none. `[E/N]`
6. Interaction console stays for extensibility but is clearly labeled as advanced/runtime command; it validates JSON payload object before sending and shows backend rejection honestly. `[E]`
7. Recovery view shows backend consistency notes, events, nextSequence, sequenceContiguous, consistent and notes; rendered as diagnostics, not hidden. `[E/N]`
8. After each command: update session from response, refresh list/recovery; publication report displayed with exact delivered/failed/pending counts. If post-commit publication failed, show warning "committed with publication failure"; if outcome unknown, show warning and refresh recovery instead of claiming success/failure. `[E]`

**Branches/errors:** missing story/world; archived world blocks session creation/commands per backend; 409 conflict on lifecycle (stale version) → refresh session; network failure uncertain commit → recovery path.

**Acceptance:** AC-STUDIO-11..14, AC-DATA-06/07, AC-STATE-08, AC-NAV-05.

---

## F-09 Consult the Archive

**Goal:** Find any record (including archived), understand what version metadata exists, review event history, and manage sessions.
**Screens:** Archive → Library, Versions, Event history, Sessions; scope control.

1. Global Archive shows scope label ("All universes" default; can switch to active universe/world). Library loads universes, worlds, stories, characters, locations with `includeArchived: true` where supported (stories: fetch statuses; stories have no includeArchived flag, so archived stories require status-filtered requests). Filters by type, world, universe, name search (client-side over loaded pages; label scope). `[E/N]`
2. Selecting a library record opens detail inspector with full record fields, version, archived state; buttons to "Open in workspace" when applicable, and no edit actions that would fail on archived records. `[N]`
3. Versions shows current version numbers per record type; banner: "Revision history is not available from the backend — only current versions are shown." No historical rows invented. `[E/N]`
4. Event history: global events with world filter and pagination (Load more), immutable; select shows event detail. `[E/N]`
5. Sessions section (F-08) remains the runtime console; deep link from Event/World selects the session. `[E/N]`
6. Mobile Archive presents Library/Event history/Sessions as list screens; Versions grouped; no wide tables.

**Acceptance:** AC-ARCHIVE-01..05, AC-STATE-09, AC-RSP-08.

---

## F-10 Personalization and Settings

### F-10a Language, appearance, density, accessibility `[E/N]`

1. Settings → Language: choose English/Español. Selection applies immediately to all chrome, dialogs, empty/error states, and persists. Document `lang` attribute and persisted key updated. No reload required. `[E]`
2. Settings → Appearance: palette presets with swatches and descriptions; selecting applies immediately across all views/dialogs via `data-palette`; text scale; density per environment; navigation style; reduced motion; strong focus. Persistence to existing keys; failure to write storage (private mode/quota) falls back gracefully, surfaced as non-blocking notice if needed. `[E]`
3. Workspace: restore-last-environment toggle; clear selected world; reset preferences (confirmation). Existing selected world semantics migrate into universe context (`activeUniverseId`, `lastWorldId`). `[E/N]`
4. All changes are reversible by choosing previous option or Reset; reset returns to defaults (Obsidian, English, balanced, adaptive, motion system, focus standard) and must clear both preference and context keys after confirmation. `[E/N]`

### F-10b AI provider setup (target, D2) `[T·D2]`

```mermaid
flowchart TD
  S["Settings → AI Providers"] --> D{"D2 available?"}
  D -- no --> U["Dependency unavailable notice\n(no form, no key storage) [N]"]
  D -- yes --> L["List provider profiles (metadata only: label, kind, base URL, configured?, status)"]
  L --> Add["Add provider: kind, label, base URL (if supported), API key (password field)"]
  Add --> Test["Test connection (server-side) → success/failure + model discovery"]
  Test --> Save["Save → server vault stores secret; UI receives metadata only"]
  Save --> List2["List shows 'Configured' + fingerprint/last-4 only; key never shown again"]
  List2 --> Replace["Replace key: enter new secret → confirm → metadata updated"]
  List2 --> Del["Remove provider: confirm → credential deleted; dependent features show unavailable"]
```

**Steps**

1. Settings → AI Providers. If D2 absent: clear dependency notice, link to roadmap/help text, nothing stored. `[N]`
2. If present: list of provider profiles from server (never includes secret). "Add provider": choose supported provider kind from server-reported adapters, label, endpoint/base URL where applicable, API key (password-type; paste allowed, no autocomplete; never echoed in DOM after save). `[T·D2]`
3. "Test connection" calls server endpoint using stored/entered secret server-side; shows latency/status/model count only. Failure messages never include the key or raw upstream auth headers. `[T·D2]`
4. Save: client sends secret once over HTTPS/loopback; backend stores in vault; response metadata only. UI clears the field and shows configured state. `[T·D2]`
5. Models & Connections: choose default model per task (conversation, assistant edits) from server-reported models available to configured providers; request timeout; streaming availability from capabilities. If no provider configured, fields disabled with guidance. `[T·D2/D3]`
6. Removing/replacing credentials requires confirmation; effects on conversations explained (e.g., generation unavailable until configured).

**Security checks:** inspect network responses (no secret), DOM (no value after save), logs (redacted), exports/prefs/localStorage (no secret), diagnostics copy (no secret). `[T·D2 + AC-SEC]`

### F-10c Storage and data management

1. Settings → Storage shows: preference storage location (browser localStorage keys; device note for mobile), backend persistence driver/environment from system info (read-only), and target controls only if contracts exist. `[E/N]`
2. Data Management currently offers: Reset local preferences, Clear selected universe/world context (existing workspace controls). Export/import/delete server data shown only when D6 is implemented; until then the section explains the limitation and links to Archive for per-record archiving. No "Export" button that does nothing. `[N]`
3. Target D6 export: choose scope (universe or all), format version; server returns JSON archive excluding credentials and server secrets; client downloads with checksum; import validates schema/version and reports per-record conflicts/successes; never overwrites silently. `[T·D6]`

### F-10d Diagnostics `[E/N]`

1. Settings → Diagnostics shows connection status, backend URL, health version, system info (application, version, runtime version, environment, capabilities with available/planned), and links to legacy Overview/System.
2. "Copy diagnostics" copies redacted text (versions, URL, capability statuses, recent error requestId if present) — no auth headers, keys or payloads. `[N]`
3. Retry connection action present. Errors elsewhere can link to Diagnostics with requestId visible.

**Acceptance:** AC-SET-01..10, AC-SEC-01..09, AC-I18N-01..05.

---

## F-11 Mobile: resume and continue on a phone (target hardening)

**Goal:** Mobile is reorganized for handheld work, not a shrunken desktop: quick resume, universe entry, list→detail, lightweight editing and (target) conversations.
**Screens:** Mobile Home, Studio/universe tabs, detail/editor, conversation, Settings.

```mermaid
flowchart TD
  MHome["Mobile Home: compact header [N]"] --> Resume["Resume blocks: active universe, recent records, active session, conversations (target) [N]"]
  Resume --> U["Universe workspace: header + universe switcher [N]"]
  U --> Tabs["Horizontally scrollable contextual tabs (8) [N]"]
  Tabs --> List["List screen (search/filter chips, FAB/New button) [N]"]
  List --> Detail["Full-screen detail (Character Hub etc.) [N]"]
  Detail --> Edit["Full-screen editor (Document/Structured) with sticky Save [N]"]
  Detail --> Chat["Conversation screen: stream + composer + context sheet [T·D1–D3]"]
  Chat --> Sheet["Context sheet lists bindings + links [T]"]
  MHome --> Bottom["Bottom tabs: Home · Studio · Observatory · Archive · Settings"]
```

**Rules:** bottom navigation for global destinations; Studio contains universe hub/workspace; universe context tabs replace old environment-scoped section chips when inside a universe; old mobile Observatory/Archive remain accessible as global lenses with scope selector; touch targets ≥44px; sticky primary actions safe-area aware; full-screen editors avoid nested scrolling; tables become record lists with key fields; advanced JSON collapsible; back preserves list scroll/filter; preferences/context persist only after native storage adapter (D9) is implemented.

**Acceptance:** AC-MOB-01..08, AC-RSP-09.

---

## F-12 Deep links, reload, offline and error recovery

1. **Deep link** to universe/tab/entity/conversation resolves by API; if universe context wasn't stored, it is established from URL; missing targets show not-found states with safe routes. `[N]`
2. **Reload** restores explicit hash route always; if no hash and "Restore last place" enabled, restores last environment/universe/tab (legacy preference key migration preserves choice). `[N]`
3. **Back/forward** browser navigation reflects UI navigation (filters/scope in route/query where practical) and does not lose unsaved drafts silently (leave guard). `[N]`
4. **Backend unreachable:** global connection indicator shows unavailable; views keep last rendered content if still in memory with a clear stale/unavailable banner; actions disabled or fail with error; retry re-fetches. No fake cached writes. `[N]`
5. **Contract mismatch** (client receives invalid payload): ErrorState explaining the response could not be validated, request ID if available, retry; no partial silent parsing. `[E]`
6. **Archived / read-only contexts:** banner and disabled primary actions; backend errors still surfaced if attempted via stale UI. `[N]`
7. **Session command uncertain outcome:** never assume; refresh recovery as F-08. `[E]`

**Acceptance:** AC-STATE-01..10, AC-DATA-08.

---

## Flow-to-screen matrix

| Flow                        | Primary screens                                                       | Contract dependencies                                               |
| --------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| F-01 First run              | Home (empty), Create universe dialog, Universe Overview, World dialog | Existing only                                                       |
| F-02 Enter/explore universe | Studio hub, Universe tabs, World workspace, Character Hub             | Existing only                                                       |
| F-03 Resume                 | Home resume rail, target views                                        | Existing; conversations block D1                                    |
| F-04 Hybrid character       | Characters, Character Hub, Hybrid editor                              | Existing; conversations D1                                          |
| F-05 Conversation           | Conversations index, Conversation workspace, Proposals, Settings AI   | D1 (persistence), D2 (providers/secrets), D3 (generation/streaming) |
| F-06 Cross-mode continuity  | Conversation workspace + inspector/editor pages                       | D1–D3 + existing edits                                              |
| F-07 Canon building         | Configuration, Locations, Relationships, World workspace              | Existing only                                                       |
| F-08 Observe/runtime        | Events, Observatory, Archive Sessions/SessionInspector                | Existing only                                                       |
| F-09 Archive                | Archive Library/Versions/Event history/Sessions                       | Existing only                                                       |
| F-10 Settings               | Settings sections                                                     | Existing; AI D2/D3; export D6                                       |
| F-11 Mobile                 | Mobile screens                                                        | Existing; D1–D3 for conversations; D9 for persistence               |
| F-12 Deep links/errors      | Shell + all views                                                     | Existing; D1 for conversation deep links                            |
