# UX-001 — Interaction Specifications

Date: 2026-12-26
Related: [02-user-flows.md](./02-user-flows.md), [03-screen-specifications.md](./03-screen-specifications.md), [04-visual-design-system.md](./04-visual-design-system.md), [05-responsive-behavior.md](./05-responsive-behavior.md)

Tags: **[E]** existing behavior to preserve; **[N]** new/redesigned interaction over existing contracts; **[T·D#]** target interaction requiring dependency D# (register in [07-implementation-roadmap.md](./07-implementation-roadmap.md)). Controls never simulate backend capability: when a dependency is absent, the relevant action is replaced by the documented dependency state, not by a disabled-looking fake form.

---

## 1. Interaction principles

1. **Backend confirms; UI reflects.** No toast, navigation or list update claims a write before the server accepts it. Runtime/lifecycle and archive rules are never reimplemented client-side; clients hide or disable only clearly impossible actions and surface backend rejections verbatim in safe, localized framing.
2. **Optimistic concurrency is user-visible.** Every update/transition uses `expectedVersion`. Conflicts keep the user's work and offer explicit recovery.
3. **No surprise loss of work.** Unsaved edits, conversation drafts, filters/scroll/selection survive in-session navigation where specified and are guarded when leaving.
4. **One clear primary action per region.** Secondary/destructive actions are in menus with verbs; destructive or irreversible actions confirm with the exact target and consequence.
5. **State is always explained.** Loading, empty, partial, archived, offline, dependency-unavailable, conflict, validation error and uncertain outcome each have explicit UI; color is never the only carrier.
6. **Keyboard and pointer are peers.** Every interaction is operable by keyboard and touch, with visible focus and accessible names.

---

## 2. Global keyboard and focus conventions

### 2.1 Shortcuts (desktop and web; not required on touch-first mobile)

Shortcuts must not fire while focus is in a text field, textarea, contenteditable, select, JSON editor, or an open modal unless explicitly scoped; `?` inside text never opens help. Shortcut hints use the platform modifier label. Existing browser/OS shortcuts remain intact.

| Keys                            | Action                                                              | Notes                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `Tab` / `Shift+Tab`             | Move focus                                                          | Follows visual/DOM order; no keyboard trap except modal dialogs/drawers                                                          |
| `Enter` / `Space`               | Activate focused control                                            | On links Enter; buttons both                                                                                                     |
| `Escape`                        | Close topmost transient layer                                       | Menu/popover → tooltip → drawer → dialog (dirty dialog routes to leave guard); returns focus to trigger                          |
| `Arrow keys`                    | Navigate within tabs, menus, select/listbox, graph list equivalents | Roving tabindex for tablist/menu                                                                                                 |
| `Home` / `End`                  | First/last option in menus/tabs                                     | Do not hijack when focus is in text editing                                                                                      |
| `Alt+1…5` (target)              | Global destinations Home, Studio, Observatory, Archive, Settings    | Only when no modal/text editor is active and not conflicting with OS/browser; otherwise omit from implementation                 |
| `Alt+U` (target)                | Open universe switcher                                              | If implemented, must be discoverable in the switcher tooltip/help                                                                |
| `Ctrl/Cmd+S`                    | Save current full editor                                            | Prevents browser save default only while editor is active and dirty; triggers same validation/conflict flow as Save button       |
| `Ctrl/Cmd+Enter`                | Submit focused short form?                                          | Only if platform convention does not conflict; optional, must be labelled. Do not use in conversation composer where Enter sends |
| `Enter` (conversation composer) | Send message                                                        | `Shift+Enter` inserts newline; IME composition (`isComposing`) must never trigger send; send only when enabled and not streaming |
| `F6` (optional target)          | Cycle major landmarks                                               | Only if implemented and tested; skip link remains the guaranteed path                                                            |

> Existing components (Dialog, ContextMenu, Tabs, Tooltip, Toast) already implement keyboard handling; UX-001 extends the same conventions rather than replacing them. No shortcut is the sole route to any function.

### 2.2 Focus management

| Event                                          | Initial focus                                                                                                                       | On close/route change                                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Open dialog                                    | First meaningful field or dialog title for confirmations; never the destructive confirm button                                      | Return focus to trigger if still in DOM, else the region/page heading                                   |
| Open drawer/inspector overlay                  | Drawer heading container (`tabindex=-1`)                                                                                            | Return focus to trigger/toggle; if the selected record was removed by an action, focus its list heading |
| Open menu/popover                              | First menu item (or selected item)                                                                                                  | Return focus to trigger                                                                                 |
| Delete/archive confirmation                    | Cancel button is the safe default for focus; destructive action requires deliberate move                                            | On success focus nearest remaining row or section heading; announce result                              |
| Route/navigation change                        | Move focus to main heading or `#main-content` container per skip-link behavior                                                      | Do not trap focus in the old view; browser Back preserves scroll where feasible                         |
| Conflict banner appears                        | Announce via alert/live region; focus stays in editor; first action is "Review latest" or "Keep editing" link-like button in banner | No focus jump to toast                                                                                  |
| Validation error                               | Focus field if single field error; otherwise error summary receives focus and links to fields                                       | Error summary remains at top of form                                                                    |
| Newly added list item (e.g., add property row) | New row's key input                                                                                                                 | Removing a row returns focus to adjacent row or Add button                                              |

Focus indicators: 2px bronze-family outline with 2px offset; "strong focus" preference thickens to 3px plus outer ring. Never remove outline without an equally visible replacement. Skip link "Skip to main content" is the first focusable element and moves focus to `#main-content` on the shell.

### 2.3 Pointer, touch and hover

- Hover may enrich (tooltip, row highlight) but never gates information or actions. Row action menus exist as visible buttons on hover/focus/selected and always as persistent touch targets on coarse pointers.
- Click targets on rows: clicking a row selects/opens; inner buttons stop propagation. Double-click is never required.
- Tooltips appear on hover and keyboard focus after a short delay, dismiss on Escape, and are not used for critical instructions. Touch users get labels/helper text instead.
- Drag-and-drop is not part of the core flows; if added later (e.g., ordering), a keyboard/button alternative must exist. No reordering is implied by current contracts.
- Text inputs on iOS must use ≥16px effective font or accept zoom behavior; no `user-scalable=no`.

---

## 3. Navigation and context interactions

### 3.1 Global navigation

1. Selecting a global destination (rail/bottom tab) navigates immediately; active state is `aria-current="page"`. Leaving a dirty editor triggers the leave guard (§4.4).
2. Home and Studio do **not** clear the active universe context. Studio with an active universe shows the universe workspace (last tab or explicit route); Studio without/with cleared universe shows the hub. A visible "Studio hub"/back link in the universe switcher allows deliberate exit without deselecting context unless the user chooses Clear.
3. Observatory/Archive retain their last section per environment (existing). Their scope control (`All universes` default / `Active universe` / world selector) is explicit and labelled in the page header; scope is in-session state and query string where practical, not a hidden global.
4. Browser/desktop back and forward traverse in-app navigation history. Explicit deep links always win over restore-last-place. Filters and scope SHOULD be query parameters when shareable (world, type, status, scope, selected session); selection of ephemeral panels need not be.
5. Route compatibility: old `#/studio/worlds|stories|characters|locations` resolve to sensible target screens in an active universe (or Studio hub with a notice); `#/overview` and `#/system` stay valid. Unknown routes show a not-found state with Home/Studio actions, never a blank view.

### 3.2 Universe switcher

- Trigger shows current universe name, optional archived badge, chevron; has accessible name including "Switch universe".
- Opening: menu/popover with search (client-side over loaded universes; loads more if needed), recent/active universes first, each showing name, world count/loaded scope note if shown, archived indicator; footer "Studio hub" and optionally "New universe" if creation is allowed.
- Keyboard: ArrowUp/Down moves, Enter selects, Escape closes; type-to-filter if search field present. Selecting switches context: clears entity selection/conversation selection from the previous universe after dirty guard; restores the target universe's last tab and last world filter. No cross-universe entity or conversation remains selected.
- Archived universe selection opens read-only workspace with persistent banner; creation/edits disabled with explanation. Missing/deleted/unavailable universe (API error) is removed from the selector with a notice if it was active; no silent fallback to a different universe.
- If universe context points to a record the API no longer returns (e.g., direct link to missing/unavailable), show "Universe not found or unavailable" with Retry and Go to Studio hub; do not silently load another universe.

### 3.3 Context tabs (8 universe sections)

- Tabs render in fixed order: Overview, Worlds, Characters, Conversations, Locations, Events, Relationships, Configuration. Conversations is always present; when D1 is absent its content is the dependency notice and no composer/records are shown. Feature-flag removal of the tab is allowed only if the flag also removes references and is documented; default target keeps the tab visible with honest state.
- Semantics: `role="tablist"` with tabs (`aria-selected`, `aria-controls`) only if panels are rendered in-place as a tab widget; if navigation changes the route/view, use a `<nav>` with links and `aria-current="page"`. Either way: Left/Right moves between tabs, Home/End to first/last, Enter/Space activates (automatic activation optional but must not break loading guards).
- Preserve universe, world filter and route query parameters where applicable when switching tabs. Remember the last tab per universe in context (default Overview).
- On narrow widths the tab row scrolls horizontally without wrapping into an unusable block; the selected tab is scrolled into view on mount/focus; there is no hidden overflow menu that omits tabs. A visible edge fade/scroll hint plus touch scrolling and keyboard focus movement keeps all 8 reachable.
- Switching tabs with unsaved changes in an editor triggers the leave guard. Read-only/archived banners persist across tabs.

### 3.4 World workspace and entity navigation

- Opening a world sets the active world filter for world-scoped views and opens the World workspace; breadcrumb `Universe / Worlds / <World>` (with current page). Sub-navigation changes do not alter the universe context bar.
- Opening a character/location/event/story/relationship opens its hub/detail via route; breadcrumb carries entity context. Back returns to the source list with its filters/selection/scroll preserved in memory; after reload/direct link, breadcrumb/back link goes to the parent section.
- "Open runtime console" from an event/session/simulation selects the session via `?session=` and opens Archive → Sessions with that session highlighted; Back returns to the source view.
- Clicking an entity reference in event details, relationship endpoints, context chips, or conversation context opens its Hub/detail without changing universe. For target conversations, returning to the conversation restores stream scroll, composer draft, selected proposal and any pending stream (see §6).

---

## 4. Editing interactions (existing contracts)

### 4.1 Edit lifecycle

```mermaid
stateDiagram-v2
  [*] --> Clean
  Clean --> Dirty: change editable field
  Dirty --> Clean: revert to original values OR successful save
  Dirty --> Saving: Save (expectedVersion)
  Saving --> Clean: 200 confirmed (apply response, toast)
  Saving --> Dirty: 400/422 validation error (map fields, keep draft)
  Saving --> Conflict: 409 CONFLICT (keep draft, show banner)
  Saving --> Dirty: network error known-not-applied (error + retry)
  Saving --> Uncertain: timeout/disconnect after send
  Conflict --> Clean: Reload latest (confirm discard local) then edit
  Conflict --> Dirty: Keep editing (local draft retained; reload required before re-save)
  Uncertain --> Clean: refresh latest; reconcile
  Uncertain --> Dirty: cannot reconcile; explain and allow reload/copy
  Dirty --> Leaving: navigate/close
  Leaving --> Dirty: Keep editing
  Leaving --> [*]: Discard changes confirmed
```

Rules:

1. **Dirty tracking** compares current editable values to the loaded record snapshot. Quick dialogs track any non-empty change; full editors preserve values when switching Document/Structured modes and when moving between fields.
2. **Save** (`[N]` full editors) is enabled only when dirty and valid enough to submit; it sends the editable fields the contract accepts plus `expectedVersion` captured from the loaded record. For partial updates, send changed fields (or all editable fields—must not send immutable fields like `worldId`). Never include server-only/derived fields unless contract allows.
3. **Client hints vs server authority:** required marks, maxLength counters and JSON object validation are hints; server 400/422 messages always surface. Map field-level issues to fields when the error shape allows, and show a general summary for non-field errors. Dialog stays open on error with the entered values intact.
4. **Refresh while dirty:** a manual/global refresh does not silently overwrite the editor; if the record's version changed, the next save produces 409 and follows the conflict flow. Background data refreshing of lists must not mutate the editor snapshot.
5. **Cancel/Back with changes:** triggers leave guard (§4.4). Closing a clean editor returns to the hub/list preserving tab/filter.
6. **Success:** update the local record from the server response, clear dirty, show a brief success toast via the existing toast/live-region pattern (e.g., "Character saved"), update related lists/counts; if leaving the editor, return to the hub/previous view. On create, navigate to the new record's hub/detail (or offer "Add another" where specified).

### 4.2 Conflict (`409 CONFLICT`)

- **Never silent overwrite or auto-merge narrative fields.** Keep the user's draft, show a persistent warning banner near the editor header: the record was changed elsewhere; the draft was not saved. Actions: **Reload latest** (discard local and load server values; requires confirmation because local edits are lost) and **Keep editing** (stays; Save is disabled until reload, explaining a newer version must be loaded before saving). Optionally display "changed fields" only if the server returns authoritative diff data; do not fetch-and-diff by overwriting the draft. No "force save" action exists because the contract has no force option.
- After **Reload latest**, clear the conflict, show a brief notice "Loaded latest version", focus the first changed/likely field or the heading. The draft is gone only after explicit confirmation.
- Conflict in short dialogs follows the same wording/actions in the dialog; it never closes on 409.
- Conversation title/binding edits (target D1) use the same conflict interaction.

### 4.3 Network and uncertain outcomes

- Request fails before the server can have processed it (offline/connection refused) → keep draft, show inline network error with Retry; saving again is allowed.
- Request times out/disconnects after sending (outcome unknown) → keep all form values, show warning that the result could not be confirmed; on retry, first fetch the latest record/version to reconcile rather than blindly re-POSTing. For creates, do not duplicate entities: use a client-generated idempotency key if the contract ever supports it; otherwise reconcile by re-listing and asking the user before a second create. Never show success until confirmed.
- Sessions/runtime commands with unknown outcome: invoke recovery refresh as specified in §7.2; never guess.

### 4.4 Leave guard (dirty forms)

- Triggers on: in-app navigation to another tab/destination, switching universe/world selection, browser back/forward, closing a dialog/drawer with dirty state, closing/reloading the browser tab/window (browser confirmation), and leaving an in-progress conversation edit if any. Drafts on initial creation also count.
- Presentation: confirmation dialog `D-09`: title "Discard unsaved changes?", target record/editor name, consequence; primary safe action **Keep editing** (default focus), destructive **Discard changes** (danger styling and wording). Closing via Escape/backdrop = Keep editing.
- Browser reload/tab close uses `beforeunload` only when dirty; it cannot be localized/customized by the app, so it supplements rather than replaces the in-app guard. After confirmed discard, clear the draft and proceed. On successful save, remove the guard.

### 4.5 Archive interactions

- Entry points: overflow menu on records/cards and a clearly separated Archive section in Universe/World Configuration and hub detail. Use the exact verb **Archive** (localized) and record name.
- Confirmation dialog `D-08` explains: target, effect (record becomes read-only, hidden from default active pickers/lists, remains visible in Archive; associated world/universe semantics), and irreversibility: "This cannot be undone here because restore is not supported." For stories, note archival is via status and behaves as archived. No typing-to-confirm unless later policy requires; destructive confirm button label is `Archive <type>` with distinct danger/terracotta styling, default focus on Cancel.
- On submit, call the appropriate archive endpoint (`/archive` for supported entities; story archive endpoint/status per contract) with any required version; while in flight disable both actions. On error keep the dialog open with the server error. On success refresh/update the record from the response, close any detail/editor for it as needed, update lists, show "Archived" badge/toast and remove write actions.
- Archived records are read-only everywhere: editor and create actions disabled with visible explanation; if a stale UI attempts a write and the backend rejects, surface the error and refresh. **No Restore/Unarchive control** exists until a backend contract adds it. Archived relationships/entities referenced by active records show an archived indicator rather than disappearing.

### 4.6 Structured JSON editor interactions `[N]`

Applies to `metadata`, `attributes`, `worldConfiguration`, `personality.custom`, `currentState.custom`, session `config` where editable.

- **Fields:** key (string) and type-appropriate value (string, number, boolean, null, nested object/array shown as JSON value). Changing key/value marks dirty. Add property appends a row and focuses its key input; duplicate keys are flagged as a blocking error; removing a row confirms only if it contains non-empty data (undo via Cancel/discard semantics).
- **Raw mode toggle:** switching to Raw JSON formats pretty-printed JSON of the current object; invalid raw JSON shows an inline error with line/position hint if available, blocks save, and does not destroy the last valid structured state until the user corrects it or switches back with confirmation. Switching back to structured is allowed only when JSON parses to a plain object. Raw syntax errors never silently coerce values.
- **Unknown keys:** preserved on round-trip at every level. Empty objects serialize as `{}`; do not drop empty objects/arrays or coerce types. `null` is preserved; clearing a value is explicit (choose null/remove property).
- **Validation:** the component guarantees JSON-object shape for object fields (matching current `parseJsonObjectInput` semantics); it does not invent domain schemas. Server validation remains authoritative. Copy JSON action available in read-only/raw modes; errors are never only color-coded.
- **Read-only/archived:** renders values as formatted mono JSON with copy; no add/edit/raw editing controls.

### 4.7 Document mode interactions `[N]`

- Applies to existing `description` fields (universes, worlds, characters, stories, locations; not relationships—no description field). Plain text/Markdown-as-text is stored as-is; no blocks/formatting toolbar that implies rich-text persistence. Limits follow contracts (up to 10,000 characters; counter shows remaining/used near the limit; prevent exceeding with clear hint and allow paste handling that tells the user when truncated—do not silently cut off content).
- Typography: Literata editorial body, ~68ch measure, auto-growing textarea (no internal scroll for normal documents) or paginated view on very long content; label and helper always visible. Tab inserts normal focus move (not literal tab) unless an explicit "insert tab" action exists; no keyboard trap.
- Switching Document ↔ Structured keeps the same draft; the description field is the same value in both. On save, trim policy matches server/domain expectations (do not silently alter surrounding whitespace beyond existing normalization; no Markdown-to-HTML conversion). Read-only view preserves line breaks and long unbroken strings wrap.

---

## 5. Lists, filters and pagination

- **Filters/search:** inputs update results after an explicit Apply/search submit or debounce (250–400ms) for text; changing a select/chip applies immediately. Show active filter chips with remove actions and a "Clear filters" action when any are active. Empty state distinguishes "no records yet" from "no matches for these filters" and offers clear/change filters. Filtering over loaded records is labelled where partial (e.g., "Searching loaded characters").
- **Pagination:** where a list can exceed the fetched page, show a **Load more** button at the end with an accessible range/loaded note ("Showing 40 of 120" only if a real total is returned by the contract; otherwise "Showing 40 loaded" / "More records may exist"). Clicking appends the next page without losing scroll or filters, disables while loading, and announces completion/failure; failure leaves existing rows and offers Retry. Do not print internal notes like "first fetched page" in primary UI. Server limits/caps are respected; if no load-more exists yet, never claim the list is complete.
- **Sorting:** clicking a sortable column toggles ascending/descending with `aria-sort`; sorting applies to loaded data and is labelled accordingly unless server sorting exists. Default orders preserve current verified behavior.
- **Selection:** selecting a row updates inspector/detail; selection is visually + programmatically indicated (`aria-selected` or current). Keyboard Up/Down moves selection in a list/table only when focus is in the list; Enter opens detail. Losing the selected record after refresh/archive clears selection safely.
- **Refresh:** refresh reloads the active view's data; while dirty in an editor, it does not overwrite the draft. Existing content may remain with a busy indicator; errors show an inline state with Retry and preserve last-known data only if clearly labelled.

---

## 6. Conversation interactions (target — D1–D3)

> Everything in this section is target-state. Without **D1** no conversation UI exists; the Conversations tab shows the dependency notice. With D1 but without D2/D3, conversations/messages can be read/created as the contract permits, generation is unavailable with explanation, and the composer's Send is disabled with the stated reason linked to Settings → AI Providers.

### 6.1 Index and creation

- Index groups by character; each conversation row opens the workspace. "New conversation" opens `D-13`: character (required; from loaded universe characters; archived characters excluded from new conversations with explanation), world defaults to the character's world, optional title, optional initial context bindings (location/story/session/events/relationships) per contract. Submit disabled while pending; 422 validation stays in dialog; success opens the workspace. Multiple conversations per character are always allowed; no duplicate warning.
- Empty states: no conversations → CTA to start with a character (link to Characters if none); no matches → clear filters. Archived conversations hidden by default, available through Open/Archived filter and read-only when opened.

### 6.2 Message stream

- Messages are a chronological log (`role="log"` or list with day separators); each message exposes sender label, timestamp (full value available), content, and status. Character and human messages are distinguished by sender label + layout/typography/surface, never color alone. System notices (context changed, interrupted, proposal applied/declined) are explicit rows.
- Long history paginates: "Load earlier messages" prepends without jumping the viewport (preserve scroll anchor); loading/error states inline.
- A message being generated shows a streaming indicator and incremental content; only the streaming message is announced via a polite live region, throttled/batched to avoid screen-reader spam. "Stop" is reachable by keyboard at all times during streaming. A stopped message is labelled Stopped (partial retained if backend/contract preserves it). Failure marks that message Failed with Retry (same idempotency key, so no duplicate human message) and optional Discard where the contract supports it. On reconnect, reload persisted history and mark any interrupted stream honestly.
- Per-message "Context used" disclosure lists what was sent (context references, canon version, provider/model, timestamp) as metadata; expandable/collapsible button with `aria-expanded`. No hidden “memory” claims.
- Proposal cards: show target entity type/name (or "New character/location/…"), proposed field changes (old → new) or full proposed fields for creation, context provenance, and buttons Apply / Edit then apply / Discard. Apply calls the standard create/update contract with `expectedVersion` for updates; disabled while in flight; on success mark the proposal Applied and link to the entity; on 409/422/error keep the proposal with the server error and let the user Edit/Retry/Discard. Apply never bypasses validation and never happens automatically. User messages may be visually marked as requests; they never themselves write canon.

### 6.3 Composer

- Multiline auto-growing input with visible label (may be visually hidden but accessible), placeholder optional, helper with keyboard hint. Enter sends unless IME composition is active; Shift+Enter newline; Send button is present for touch/pointer. While a send is in flight, prevent double-send; while streaming, Send is replaced/disabled and Stop is shown. If provider unavailable/offline/archived/required context missing, the composer is disabled with an inline reason and remedy link—no silent no-op.
- Sending shows the human message as Pending with the server-confirmed id after response; if the send fails, the message is Failed with Retry/Discard (per contract). Draft text is cleared only after the send is accepted/pending and restored to the composer if the send fails before acceptance. Never lose unsent text on navigation: in-session draft persists across workspace entity inspection and tab switches within the conversation.
- Attachments/image/model override controls appear only if D1–D3 contracts define them; model choice is only shown when multiple configured models exist and a default applies; otherwise omit.

### 6.4 Context rail and bindings

- Context rail lists the actual context pack for the conversation: universe, world + canon version, character profile/state summary, bound location/story/session/events/relationships with links to their hubs. Each item can be inspected; archived/missing bound items are flagged and, if required, generation is disabled with a clear resolution path (follow link, unbind if contract allows). Removing/changing optional bindings uses a confirmed mutation with version/conflict handling; changes appear in the stream as system notices where the contract defines.
- Creating a conversation from a character hub/location/event presets matching bindings; the user can review/change them in the rail. Context never includes records the user cannot see or secrets; no cross-universe records may be bound (server validates; UI restricts selectors).
- Context changes never rewrite history. If a bound entity is edited before the next message, the next generation's context snapshot reflects the latest state the next turn actually used.

### 6.5 Cross-mode continuity (conversation ↔ entity)

- Clicking a context chip or entity reference opens the entity hub/detail: on desktop it may open alongside the conversation in the editor/inspector; on web/mobile it pushes a view with a visible **Back to conversation** control. The conversation workspace retains in memory: stream scroll position, loaded history, composer text, selected proposal, active pane state. Returning restores all of it; refetch entity data to show current values, not stale cache.
- If the user applies a proposal or edits an entity and returns, the context rail refreshes from the API; the stream may add a system note when the contract does. No automatic message is generated without the user sending one.
- Streaming continues while inspecting an entity if the platform/contract supports background streaming; if navigation would cancel streaming, warn or keep the stream alive in the workspace state—never silently lose partial output. At minimum, returning reconciles with persisted messages/status.

---

## 7. Runtime session interactions (existing)

### 7.1 Session creation and selection

- `D-07` New session: choose world (fixed to scope when opened from world/Archive), story from that world (non-archived stories; server rejects archived story/world with explanation), optional `config` JSON object via structured editor; submit `POST /sessions`; success selects session and opens inspector/console. Empty (no stories/world) guides to create one; no session is created silently.
- Session list by scope/world; selecting displays `SessionInspector`: story/world, status badge, version, timestamps, current state, config, lifecycle actions, interaction console, recovery view.

### 7.2 Lifecycle commands and honest reporting

- Actions shown reflect the known lifecycle: Created → start/archive; Active → continue? (existing command set preserved exactly), pause, finish, archive; Paused → resume, finish, archive; Completed → archive; Archived → none. Existing server runtime is authoritative; if UI state is stale, the backend's 409/error is surfaced and the session refreshed. Do not invent transition commands; helper text/tooltips explain allowed next steps.
- `[N]` While a command is in flight, disable that session's lifecycle/interaction buttons and show inline busy state. Use the record's current `expectedVersion` per command; on 409 refresh session/recovery and explain. On confirmation, update from the response and refresh recovery/events.
- **Outcome display:** show the returned command result and, when applicable, publication report with exact counts (e.g., delivered/failed/pending). If publication failed after commit, show a warning that the change committed but publication did not complete—never plain success. If the request outcome is unknown (timeout/disconnect), warn that the result is unconfirmed, refresh the session and recovery endpoint, and show what the server now reports. If rejected, show the runtime error and refresh state.
- **Interaction console:** preserve as an advanced runtime command entry (e.g., `character.move`); validates that payload is a JSON object client-side, names the command in plain language + mono type, warns it is an advanced action, disables while busy, and surfaces validation/invariant/runtime errors with the server message. Does not fabricate available command lists beyond what the runtime contracts/current console expose; shows success result including events/publication report honestly.
- **Recovery view:** displays backend consistency info (events, sequence, nextSequence, contiguous flag/notes where returned) as diagnostics; loading/error/retry inline. Refresh after commands. No client-side "repair" command is offered unless an endpoint exists.

---

## 8. Settings interactions

### 8.1 Preferences (existing)

- Selecting a palette/language/density/navigation/text scale/reduced motion/strong focus/restore-last-place option applies immediately and persists to the existing preference storage; controls are native radio/select/switch/segmented equivalents with visible labels, and state is not indicated by color alone. No Save button is required for these device preferences.
- If storage write fails (private mode/quota), the selection still applies for the session and a dismissible notice explains preferences may not persist; never claim saved.
- Reset preferences and context clearing require confirmation (existing reset behavior preserved), then reload defaults and clear both keys as specified. Reset returns palette Obsidian, English, balanced density, adaptive navigation, system motion, standard focus, restore-last-place default; it does not affect server narrative data.
- Language switch updates `document.documentElement.lang` and all mounted text immediately; open dialogs re-render in the new language without losing entered values; validation messages already displayed remain safe (server messages may be language-neutral or displayed as returned).

### 8.2 AI provider and credential fields `[T·D2]`

- If D2 is unavailable, the AI Providers and Models sections show a dependency notice (no fields, no buttons that pretend to save). If D2 exists:
- Add/Edit provider uses labelled fields; provider kind options come from server-reported adapters; base URL validates scheme and is server-validated; API key field is `type="password"`, `autocomplete="off"`, `spellcheck="false"`, never prefilled from the server, with helper text that it is stored server-side and never shown again. Optional reveal toggle applies only to the current unsaved input, is a button with pressed state, and resets to masked on blur/dialog reopen; it must never reveal a stored key.
- Test connection runs server-side; while testing disable submit/test and show progress. Success shows safe summary (provider/model count/latency if server-provided); failure shows a sanitized server error, never the key or raw upstream auth headers. Saving sends the secret once; on success clear the field immediately and close/replace the form; the list then shows Configured and metadata (label, last 4/fingerprint if server returns, updated time).
- Replace key opens a dedicated form with an empty password field and confirmation; Remove provider/credential opens `D-12` naming the provider and consequences, and on success updates list/related conversation availability. Never show the old key; editing metadata without changing the key must not require/display it. Audit/security evidence follows doc 01 §8.3.

### 8.3 Diagnostics, storage and data management

- Diagnostics has explicit Refresh and Retry; loading/error states are localized; "Copy diagnostics" copies a redacted plain-text summary and announces success via toast, with clipboard failure fallback (selectable text area). It excludes secrets, auth headers, payload bodies and request headers. Links to legacy Overview/System preserve existing behavior.
- Storage section is informational; no fake driver switch. Data Management shows only implemented local actions plus honest notices; target export/import (`D-14`/`D-15`) validate scope, show progress, checksum/result, report per-record conflicts/successes, never silently overwrite, and require explicit confirmation for destructive operations. No restore/unarchive is implied.

---

## 9. Feedback, loading and error patterns

| Situation                    | Visual + assistive behavior                                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Initial page/section load    | Skeleton or inline loading placeholder matching final layout; region `aria-busy="true"`; screen-reader status "Loading…" once; no fake rows or zero counts shown as final                        |
| Refreshing existing content  | Keep stale/busy indicator subtle; disable conflicting actions while mutation in flight; do not blank the page                                                                                    |
| Success mutation             | Toast/live region polite; update visible record/list from server response; inline state change; no celebratory animation                                                                         |
| Field validation error       | Inline error text associated via `aria-describedby`/`aria-invalid`; error summary focused when multiple; preserve input                                                                          |
| Blocking error (API/runtime) | Inline ErrorState/ErrorPanel with safe message, requestId when available (copyable mono), Retry and Back/alternate action; error live region announces once                                      |
| Network offline              | Connection badge/status + in-view banner where actions need network; drafts kept; retry available; no queued writes unless a sync contract exists                                                |
| Dependency unavailable       | Neutral DependencyNotice (not error-styled unless action failed): what is unavailable, why (not enabled in this build), what still works, link to relevant Settings/feature; no fake inputs/data |
| Partial/derived data         | Inline muted note with info icon adjacent to values ("Based on loaded records", "Derived from current view"); announced in reading order, not color-only                                         |
| Archived/read-only           | Badge + banner near context/header; disabled actions with adjacent explanation/tooltips; content still readable/copyable                                                                         |
| Conflict / uncertain outcome | Warning-styled inline banner/dialog as defined; persistent until resolved; never auto-dismissed like a toast                                                                                     |
| Toast layout                 | Bottom center/right above bottom bars, non-blocking for pointer, pause timer on hover/focus, dismiss button; important errors are never toast-only                                               |

Toasts auto-dismiss after a readable duration for transient success confirmations only (never errors, conflicts, dependency states or security events). Existing Toast live-region behavior is preserved and extended to new message statuses.

---

## 10. Motion and transitions

- Durations: existing tokens (120ms fast state, 180ms standard, 240ms overlay/drawer). Use only opacity/transform-type transitions that explain changes (dialog/drawer/menu enter-exit, toast, accordion/disclosure, hover/focus state). No spring/loop/particle/counter animations, no page-transition wipes, no gratuitous skeleton shimmer (a subtle static skeleton or gentle pulse disabled by reduced-motion is acceptable).
- Loading indicators may animate only functionally (spinner/progress); under `prefers-reduced-motion` or the app preference they become static indicators/text ("Loading…"). Streaming cursor is static under reduced motion.
- Never animate layout properties that reflow content during typing/streaming; message arrival fades/updates without shifting the user's scroll anchor unless they are at the bottom (then follow the stream; if the user scrolled up, do not yank them down—show a "Jump to latest" affordance).
- Reduced-motion and focus preferences apply immediately without reload; all state changes remain understandable without motion.

---

## 11. Manual verification commitments for interactions

Before any UX-001 phase is called complete, the applicable checks must be executed and recorded:

1. Keyboard-only completion of each shipped flow (skip link, navigation, dialogs, forms, JSON editor, menus, tabs, session commands, target conversation/message/proposal interactions).
2. Screen-reader spot checks (NVDA on Windows web/desktop renderer; VoiceOver on macOS/iOS; TalkBack on Android if mobile phase) covering announcements for route changes, toasts, errors, validation, streaming messages and dialogs.
3. Conflict, stale-version, network-offline, timeout/unknown-outcome and dependency-unavailable simulations with evidence no data is lost and no false success is shown.
4. 200% zoom/reflow, 320px width, reduced motion, strong focus, Spanish long-string screens; axe/automated rule check with zero critical/serious violations where feasible (document exceptions honestly instead of hiding them).
5. Secret-handling checks once D2 exists: network responses, DOM after save, localStorage/sessionStorage/IndexedDB, renderer files/logs, diagnostics copy and export contain no secret material; access controls verified once D5 exists.
6. Mobile interactions verified on emulator and at least one physical device per target OS before claims of native parity; desktop verified in the actual Electron shell once ported.

These commitments map to acceptance gates in [08-acceptance-criteria.md](./08-acceptance-criteria.md).
