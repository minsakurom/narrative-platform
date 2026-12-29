# UX-001 — Implementation Roadmap

Date: 2026-12-26
Related: [01-experience-architecture.md](./01-experience-architecture.md), [03-screen-specifications.md](./03-screen-specifications.md), [08-acceptance-criteria.md](./08-acceptance-criteria.md)

Status: planning only. UX-001 authorizes no implementation. Each phase below is separately commissioned, scoped and verified. No phase may claim capability that its dependencies do not provide.

Tags: **[E]** existing verified capability; **[N]** new/redesigned UI over existing contracts; **[T·D#]** blocked by dependency D#.

---

## 1. Dependency register

Backend/domain dependencies are additive; none may break or repurpose current contracts, DTO fields, validation or routes. Each requires its own design review, migration plan and contract tests before UI work marked T·D# can ship.

| ID     | Dependency                                                        | Current state                                                                                                                                | Minimum scope for UX-001                                                                                                                                                                                                                                                                                                                                                                                                                 | Blocks                                                                                                       |
| ------ | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **D1** | Conversation & Message persistence                                | **Nonexistent** — no contracts, domain, tables, routes or UI                                                                                 | Universe-scoped Conversation with primary character (multiple conversations per character), optional participants, world/context bindings; Message append-only log with sequence, author/actor, content, status, `clientId`/idempotency, context snapshot reference; list/get/create/update title or bindings (versioned) / archive; message history pagination; storage adapters (SQLite + PostgreSQL parity) and contract/domain tests | Conversations UI, message persistence, Character Hub Conversations, Home conversation resume                 |
| **D2** | AI provider configuration, model registry, credential vault       | **Nonexistent** — no provider adapters, credential endpoints, UI or secure storage                                                           | Server-side provider profiles and model metadata; write-only credential submit; secret store (OS keychain or env-managed secret store—not a client store); masked metadata only on read; test-connection and model discovery; replace/remove credential; SSRF/scheme/base-URL validation; redacted logging; capability flags in `/api/v1/system/info`; migration and audit expectations                                                  | Settings → AI Providers / Models & Connections, any content generation                                       |
| **D3** | AI gateway, context assembly, proposals, streaming transport      | **Nonexistent**; `realtime.websocket` is `planned`                                                                                           | Server-side generation using provider by reference; explicit context pack assembly from existing records with provenance snapshot; idempotent message handling; streaming transport (WebSocket/SSE contract) with stop/interrupt/reconnect semantics; structured proposal format plus validation hook; capability reporting. Context assembly must only read existing narrative records and must not let clients inject secrets          | Composer generation, streaming states, Context rail "used" disclosure, Proposal cards / AI-assisted creation |
| **D4** | Retrieval, memory & larger context expansion                      | **Nonexistent** (optional after D3)                                                                                                          | Summarization/retrieval/long-term memory with explicit, inspectable sources; privacy/storage rules for any derived summaries; opt-in controls                                                                                                                                                                                                                                                                                            | Advanced context beyond explicitly bound records; not required for first conversation release                |
| **D5** | Authentication, authorization, multi-user isolation               | **Nonexistent** (single actor today)                                                                                                         | Authenticated users/roles if multi-user deployment is approved; credential ownership/isolation and audit trail; API authorization for secrets, data management and destructive operations. Until then, deployments are single-user/trusted-network and must be documented as such                                                                                                                                                        | Multi-user safe credential vault, shared deployments, permission-dependent UI                                |
| **D6** | Data export/import/backup/restore                                 | **Nonexistent**                                                                                                                              | Versioned export manifest with schema versions/checksum; streaming JSON archive excluding credentials; import validation and explicit conflict report; optional backup/restore and server-side delete only if separately approved. No unarchive/restore of archived records is implied unless explicitly included                                                                                                                        | Settings → Data Management export/import; full backup/restore                                                |
| **D7** | Revision history and diffs                                        | **Nonexistent** — `Versions` must show current version only                                                                                  | Immutable/per-entity revision history or snapshots with diff queries, retention rules, authorization; migration/backfill policy for existing rows                                                                                                                                                                                                                                                                                        | Real revision history UI, historical restore (not in scope today)                                            |
| **D8** | Server-side search, counts, cross-universe aggregation, analytics | **Nonexistent** — list APIs are world-scoped and page-limited; analysis is client-derived                                                    | Query/count contracts or endpoints for universe-wide views (records across an universe's worlds), text search, and truthful server analytics if product approves them. Until then clients aggregate per world over loaded pages and disclose scope                                                                                                                                                                                       | Global/universe search, accurate full-universe totals, real analytics (as opposed to derived counts)         |
| **D9** | Native mobile persistence adapter + device verification harness   | **Not implemented** — `defaultMobileStorage()` falls back to in-memory when `localStorage` is absent; no device/emulator automation executed | Persistent key-value adapter for preferences/context on iOS/Android (e.g., platform storage library with migration/versioning); must never store credentials; cold-start persistence tests; emulator/device test pipeline                                                                                                                                                                                                                | Trustworthy mobile preference/context persistence and mobile parity claims                                   |

**Platform tracks (not backend dependencies):**

- **P1 — Unified desktop workspace port:** make Electron renderer host the unified shell, tokens, i18n and views without weakening the existing sandbox/narrow IPC boundary; verify on Windows (current environment) and document macOS/Linux status.
- **P2 — Mobile reorganized UI:** align Expo screens to the universe-first IA, list→detail, full-screen editors, settings coverage and touch rules, then verify on devices/emulators. Depends on D9 for persistence claims and D1–D3 for conversations.
- **P3 — Shared design system/i18n package(s):** optional consolidation of tokens, component patterns and message catalogs between web/desktop/mobile. Not required for early delivery; interim duplication must be guarded by consistency tests.

**Open product decisions before relevant phases:** D4 scope (whether memory beyond explicit context is wanted at all); D5 deployment model (single-user local vs multi-user); provider kinds/model routing supported under D2/D3; data-retention policy for conversations and derived summaries; whether revision history (D7) is a real product goal. These are deliberately not assumed by mock UI.

---

## 2. Phase overview

| Phase    | Title                                                        | Dependencies                                     | Primary outcome                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------ | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UX-0** | Foundations and safety net                                   | None                                             | Token/IA decisions encoded in tests; baseline routes/state documented; no user-visible regression                                                                                                     |
| **UX-1** | Universe-first structure and resume                          | None (existing contracts)                        | Studio hub, 8-tab universe workspace, contextual world workspace, Home resume desk, Settings/Dialog diagnostics reorganization, route compatibility, context model                                    |
| **UX-2** | Hybrid creation and entity hubs                              | None (existing contracts); D8 optional for scale | Full editors (Document/Structured), structured JSON editor, Character/Location/Event/Story/Relationship hubs, World workspace configuration, load-more pagination, scoped Observatory/Archive refresh |
| **UX-3** | Cross-platform coherence, accessibility and mobile hardening | D9 for native persistence; P1, P2                | Unified desktop workspace port; mobile reorganized screens and native persistence; manual accessibility, i18n and responsive verification                                                             |
| **UX-4** | Conversations persistence (no generation yet)                | D1                                               | Conversation contracts/API/UI index/workspace reading/persisting messages, Character Hub tab, Home resume; provider-unavailable composer state until D2/D3                                            |
| **UX-5** | AI providers, generation and assisted creation               | D2, D3 (D4 optional later; D5 if multi-user)     | Secure provider/model settings; server-side generation/streaming; context rail; proposal review/apply via existing contracts; honest unavailable/error states                                         |
| **UX-6** | Data, scale and optional depth                               | D6; D7/D8/D4 as approved; D5 where needed        | Export/import, optional revision history/search/analytics/memory; shared package consolidation                                                                                                        |

Phases UX-0→UX-3 deliver the target workspace over today's backend. UX-4 can begin backend contract work in parallel with UX-2/3 after its design review, but its UI stays behind a disabled capability flag until D1 is complete. UX-5 UI ships only after D2 and D3 are verified—no partial "demo mode" with client-stored keys or fake replies.

---

## 3. Phase details

### UX-0 — Foundations and safety net [N, mostly internal]

**Work**

- Freeze contract/domain guardrails: no changes to existing DTO fields, enum values, archive semantics (including story status archive vs `archivedAt`), lifecycle transitions or expectedVersion behavior. Add characterization tests where coverage is thin before refactoring UI.
- Add semantic token slots required by doc 04 (canvas, selected row, dependency/conflict/partial states, context bar, message surfaces) in all four palette presets; extend token/no-gradient/contrast tests. Decide whether new tokens stay in existing `tokens.css` or move to shared package later (P3 not required).
- Define i18n coverage test for every new UI string (Spanish catalog) and route/deep-link test fixtures.
- Establish feature-flag/gating mechanism for dependency-unavailable surfaces (Conversations tab, AI sections, Data export) with default honest states. `system/info` capabilities remain the source for server capability status; client flags may hide target UI but must never fabricate availability.
- Document test migrations required by intentional UX changes: existing Home E2E asserting `backend-url`/`health-version` moves those assertions to Settings → Diagnostics/legacy; `foundation.spec.ts` stays intact on legacy routes; palette/localization/preferences tests get counterparts in new screens.

**Exit gate:** all current tests remain green after refactors; new token/i18n/gating tests pass; no behavior change released to users yet (or only hidden behind flags). No raw visual values in new components.

### UX-1 — Universe-first structure and resume [N over E]

**Work**

1. Context model: extend stored context additively (keep existing `narrative.vis001.context.v1` / preferences key readable; migrate without loss) with `activeUniverseId`, `lastTabByUniverse`, `lastWorldIdByUniverse`; update `restoreLastEnvironment` semantics to restore last place; explicit URL wins. Active universe/world validation against API with stale-context notices and no silent fallback.
2. Routes: `#/studio` hub, `#/studio/u/:universeId/:section`, World workspace and entity-hub routes; compatibility redirects/resolution for old `#/studio/:oldSection` and unknown sections; keep Observatory/Archive/Settings routes/anchors and legacy `#/overview`, `#/system`.
3. Global shell: remove world `<select>` from global chrome; add universe context bar with UniverseSwitcher and ContextTabs (8 tabs, Conversations dependency state), scope controls on Observatory/Archive, mounted archived read-only banner; preserve existing topbar connection/refresh/inspector/activity patterns where still relevant.
4. Home: resume-desk redesign (header, resume rail from real active universe/sessions/recent `modifiedAt` records, universe list/create, recent events, quiet destinations); move app/backend/contract metadata out of hero into Settings → Diagnostics and keep legacy views; retain zero/connection/error states.
5. Studio hub and universe sections: Overview, Worlds, Characters, Locations, Events, Relationships, Configuration shells over existing APIs with honest loaded-scope disclosures and pagination notes; world filter defaulting to All worlds; preserve all existing create/edit/archive quick actions by moving them to universe/world/entity contexts.
6. Settings: add Language, Storage, Data Management (existing local actions + honest not-available notices), Diagnostics, and anchor links; preserve old anchors/toggles; group navigation visually per doc 03; keep Component reference.
7. Observatory/Archive: add scope control and re-home shared components; preserve all five/four sections, honest derived analysis and version limitations.
8. E2E/unit: route/context, Home resume, create universe/world, archive/conflict regressions, palette/language persistence, desktop-width and baseline responsive checks. Update intentional Home diagnostics specs.

**Exit gate:** AC-IA-_, AC-HOME-_ (except D1 conversation block), AC-CONTEXT-01–05/09, AC-NAV-* (except conversation return), AC-STATE-01/02/09/10 applicable, AC-RSP-01–04, AC-SET-01–06/08/10, AC-I18N current-surface checks pass; all previously verified sections remain reachable via tests; no API/contract changes.

**Key risks:** route migration deep links; existing E2E assumptions (intentional updates tracked); duplicate universe-wide fetching/performance (use per-world fetching + load more/memoization; D8 later for scale); loss of context if migration mishandled. **Rollback:** old routes remain functional; new shells can be flag-gated per destination if necessary.

### UX-2 — Hybrid creation, hubs and canon depth [N over E]

**Work**

1. Components: DocumentCanvas, StructuredJsonEditor, HybridEditorHeader, DirtyGuardDialog, ConflictBanner, Breadcrumbs, RecordRow/EntityList, PropertyList/DetailRow extensions, LoadMore/RangeNote, DataTable→row transformation, accessible relationship graph, event detail, derived-analysis presentation, DependencyNotice.
2. Full editors and dialogs for Universe, World, Character, Story, Location, Relationship with exact contract mappings, dirty tracking, expectedVersion saves, 409/422/network handling, archived read-only, leave guard and `Ctrl/Cmd+S`.
3. Character Hub (Profile, Relationships, Activity from truthful relatedEntities; Conversations placeholder/anchor per flag), World workspace (Overview, Stories, Canon, Sessions & Activity, Configuration), Event detail, Location hierarchy, Relationship list/graph/details, Configuration page (`worldConfiguration`/metadata/canonVersion editing; archive-universe confirmation and limits).
4. Lists: load-more pagination over existing `limit/offset`; filters/empty-vs-no-match states; world/universe scoping; replace technical notes in primary UI; preserve Archive Library inclusion of archived records and story status handling.
5. Runtime/Archive refresh: session console deep links/selected session, lifecycle in-flight handling, publication/unknown outcome messaging, recovery/event refresh; Archive Versions notice preserved; no restore UI.
6. Tests: unit/component for editor state machine (dirty/conflict/validation/JSON round-trip/unknown keys), character/location/relationship validations surfaced, archive flows, load-more, keyboard and responsive checks at target viewports.

**Exit gate:** AC-STUDIO-01–14, AC-ARCHIVE-01–05, AC-STATE-03/04/08, AC-DATA-02/04/05/06/07, AC-CONTEXT-06? (entity return only; conversation-specific deferred), AC-RSP-05/08, AC-A11Y-01–09 for new components; no contract modifications. **Dependencies:** D8 only if full-universe totals/search are required earlier; otherwise delivery uses loaded-scope disclosures and load-more.

**Key risks:** JSON round-trip data loss (must test unknown keys/all types); editor complexity and test brittleness; partial counts being mistaken for totals (copy/disclosure tests); modal-only quick edits retained for parity but full editors needed for long content; location cycle hints must never replace backend validation.

### UX-3 — Cross-platform coherence, mobile and accessibility hardening [D9, P1, P2]

**Work**

1. **P1 Desktop:** port unified shell/routes/tokens/i18n/components into Electron renderer; keep sandbox, no Node integration in renderer, narrow validated IPC or shared HTTP client; ensure no credentials in renderer store; replace legacy styles for workspace views while preserving Overview/System diagnostics (styled consistently or linked inside Diagnostics). Verify at 1440×900, 1280×800, 1024×768 and keyboard-only.
2. **P2/D9 Mobile:** implement native persistent storage adapter for preferences/context (versioned, migration-safe, failure-noticed), refactor App/screens to universe-first IA: bottom tabs, Studio hub/universe tabs, resume-first Home, list→detail, full-screen editors + JSON editor, Settings sections (Language, Appearance, Data/Storage, Diagnostics), accessible relationships/events, archive/conflict/one-way messaging. Never store credentials on device. Verify on emulator + at least one physical device per targeted OS; report status honestly if only one OS verified.
3. **Accessibility:** manual screen-reader passes (NVDA on Windows web/Electron; VoiceOver iOS/macOS and/or TalkBack Android if mobile), axe/rule-engine run, 200% zoom, 320px reflow, reduced motion, strong focus, forced-colors check, Firefox/WebKit smoke of core flows; fix findings and document any remaining limitations.
4. **i18n:** complete Spanish coverage for all new/mobile/desktop strings (tests), locale timestamps, long-string responsive checks. Optional P3 shared catalog/tokens consolidation if scheduled.
5. **Mobile/desktop test infrastructure:** device/emulator harness, screenshot/visual checks at target viewports/palettes, cold-start persistence test, desktop shell smoke tests.

**Exit gate:** AC-MOB-01–08, AC-RSP-06/07/09/10, AC-A11Y-* manual gates, AC-I18N-01–05, AC-NAV-06/07; unified desktop and mobile results recorded with exact runtime/device/version; unverified OS/browser combinations stated in report. **Note:** Conversations on mobile remain dependency-gated until UX-4/5.

**Key risks:** platform divergence and duplicated constants (add consistency tests; P3 later); native storage/device build constraints; Electron security regressions (review IPC, CSP, no remote content); forced-colors visual issues with custom controls.

### UX-4 — Conversations persistence [T·D1]

**Backend first:** D1 contract/domain/storage/routes/migrations with tests: conversation lifecycle (open/archive), multiple threads per character, context binding validation to same universe/world, message sequencing/idempotency, pagination, archive/read-only rules, versioned metadata edits, capability reporting. No AI generation in this phase.

**Frontend when D1 enabled:** Conversations tab/index with character grouping, filters, empty/dependency states; New conversation flow; workspace reading/persisting messages (no generation; composer disabled with provider-not-configured reason until D2/D3); message states pending/failed/retry based on real endpoints; Character Hub Conversations tab and Home recent conversations; context rail listing bindings; entity links/back continuity; guards for archived/missing bindings; deep link routes and not-found states.

**Exit gate:** AC-CHAT-01–05/09–13 that don't require generation; AC-STATE-05; AC-CONTEXT-03/06–09 (state preservation verified with non-streaming messages); persistence survives web reload and (after D9) mobile cold start; contract tests SQLite + PostgreSQL parity; no client-side mock conversations ever merged.

**Key risks:** context-binding invariants (entity removal doesn't exist today but archived states do); message idempotency and ordering; over-fetching across character conversations; UI accidentally implying AI replies exist—composer/provider copy must be explicit.

### UX-5 — AI providers, generation and assisted creation [T·D2, T·D3; D4/D5 conditional]

**Backend first:** D2 secure provider/vault/model discovery and test endpoints, SSRF/redaction hardening, capability flags; D3 gateway/context assembly/streaming/proposal schema/validation. Do not ship UI before D2/D3 security tests pass.

**Frontend:**

1. Settings → AI Providers: unavailable state already in place; add provider list/add/edit/test/replace/remove flows using write-only secret fields and server metadata; Models & Connections defaults/timeouts/streaming availability.
2. Conversation workspace generation: streaming, Stop, failed/interrupted Retry, context-used disclosure, composer state machine, provider gating. Home recent conversations remain.
3. Proposal cards: Apply/Edit/Discard using existing mutation contracts and expectedVersion conflict flow; inline errors; proposal provenance.
4. Entity-side AI assistance entry points only where D3 supports: explicit "Assist" in full editors opens proposal/diff with context list; never auto-applies; no AI UI in legacy desktop until port.
5. Security verification (doc 01 §8.3, doc 06 §11.5): automated secret-redaction and storage scans, endpoint authorization checks, network/DOM/diagnostics/export evidence.

**Exit gate:** AC-CHAT-06–09/11–12, AC-SEC-01–09, AC-SET-09/10, AC-STATE-06/07, proposal conflict/validation/apply paths; D2/D3 security review signed off; manual accessibility checks for streaming/announcements; if D5 absent, single-user deployment limitation documented and enforced (e.g., loopback/trusted network).

**Key risks:** credential leakage (block release on any finding); provider-specific behavior leaking into UI; streaming reconnect duplication/loss; prompt/context over-sharing or hidden sources; proposals creating invalid records—must always go through server validation and explicit Apply.

### UX-6 — Data, scale and optional depth [T·D6; D7/D8/D4/D5 if approved]

- **Data Management (D6):** export scope/format selection, server-generated manifest/checksum excluding credentials; import validation preview/conflict report/explicit confirmation; only include backup/restore/delete if contract defines them; tests prove no secret material in exports and no silent overwrites.
- **Optional depth (only by product decision):** D7 real revision history/version diffs (Versions UI can then move beyond current only); D8 server search/counts/cross-universe aggregation/analytics (replace per-world client aggregation and derived-only analytics); D4 opt-in memory/retrieval with inspectable sources; D5 multi-user auth/RBAC and credential isolation if multi-user is approved.
- **P3 consolidation:** move tokens/catalogs/primitives into shared package(s) if duplication cost justifies; keep visual/i18n tests.
- **Exit gate:** phase-specific acceptance added at design time using the AC-* scheme; no capability shown until its contract/capability flag reports available; export/backup evidence includes redaction test results.

---

## 4. Sequencing, dependencies and parallelization

```mermaid
flowchart LR
  UX0["UX-0 Foundations"] --> UX1["UX-1 Universe IA + Resume"]
  UX1 --> UX2["UX-2 Hybrid Editing + Hubs"]
  UX1 --> UX3["UX-3 Desktop/Mobile/A11y"]
  UX2 --> UX3
  D1["D1 Conversations backend"] --> UX4["UX-4 Conversations UI (no generation)"]
  UX1 --> UX4
  D2["D2 Providers + Vault"] --> UX5["UX-5 AI Settings + Generation"]
  D3["D3 Gateway + Proposals"] --> UX5
  UX4 --> UX5
  D9["D9 Mobile persistence"] --> UX3
  P1["P1 Desktop port"] --> UX3
  P2["P2 Mobile redesign"] --> UX3
  UX2 --> UX6["UX-6 Data/Scale (D6,D7,D8,D4,D5)"]
  UX5 --> UX6
```

- UX-1 and UX-2 are the highest-value sequence because they need **no new backend** and deliver the core product shift. UX-0 precedes them.
- D1/D2/D3 design/backend work can run in parallel from the start, but UI for each waits on its dependency and honest flags. UX-4 UI can follow UX-1/2/3 as capacity allows; UX-5 requires D2+D3 and preferably UX-4.
- UX-3's desktop/mobile tracks can run in parallel with UX-2 only after shared shell/context/components stabilize, to avoid porting moving targets. D9 can start earlier.
- Each phase ends with a written verification report (commands/tests, viewports/devices/browsers, pass/fail, limitations). Reports must distinguish automated vs manual evidence.

---

## 5. Contract, data and preference change policy

1. **Additive only:** existing endpoints, DTO fields, enum values, error codes/statuses and invariants stay compatible. New backend dependencies add contracts/routes/capabilities; they do not repurpose `archivedAt`, story `status`, `version`, `expectedVersion`, event immutability, relationship endpoints/types, session lifecycle, or list filters.
2. **Capability reporting:** any feature depending on D1–D9 is reflected in `/api/v1/system/info` capabilities and only shown as interactive when both server capability and client flag agree. Planned/absent features are not presented as implemented. Conversation tab remains visible with honest dependency state per doc 01.
3. **Client state:** preferences/context schema changes are versioned and migrate existing `narrative.vis001.*` values; never silently reset. Local context stores IDs/enums/UI state only. No narrative content or secrets in localStorage/sessionStorage/IndexedDB except a future explicitly designed local-draft feature with privacy rules; no credentials ever (doc 01 §8.3).
4. **Migrations:** D1/D2/D3/D6/D7/D8 require forward migrations for SQLite and PostgreSQL adapters with rollback/restore notes; conversation/message tables are append-only where required, with versioned conversation metadata. PostgreSQL verification must use a real PostgreSQL server—PGlite is not sufficient evidence for that adapter.
5. **No unarchive/restore/delete:** none of the phases add restore/unarchive or server-side delete UI unless a dependency explicitly defines and the product approves it. Archive remains one-way and explained.
6. **Intentional acceptance updates:** Home no longer displays backend URL/version/contracts; those assertions move to Settings → Diagnostics/legacy routes. Route changes are covered by redirect tests. Any other changed expectation requires an explicit note in the phase report and updated acceptance mapping.

---

## 6. Definition of done (every phase)

A phase is done only when:

- All phase acceptance criteria in doc 08 (and any phase-specific additions) pass with recorded evidence; dependency-gated criteria are either verified (dependency present) or explicitly listed as not applicable/pending with the dependency state visible in the UI.
- Contract/server/shared/storage tests pass; UI typecheck/lint/unit pass; E2E for affected flows pass at required viewports; format checks pass.
- Manual checks listed in doc 06 §11 applicable to the phase are executed and reported, including honest limitations (unverified device/OS/browser/assistive tech).
- Existing verified behaviors from doc 00 §10 remain reachable, preferences/palettes/languages/context migrate without loss, and no fabricated data or false success states exist in normal, empty, error, conflict, archived or dependency-unavailable conditions.
- Token/no-decorative-effect/contrast/i18n guards pass; Spanish coverage checked; no raw visual values added in components.
- Documentation (this folder + architecture/contracts docs for new dependencies) and operational notes (env vars, secret storage, migration commands, capability flags) are updated. Secrets never appear in docs, logs, screenshots or sample config files.

---

## 7. Top risks and mitigations

| Risk                                                      | Impact                                          | Mitigation                                                                                                                                  |
| --------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope creep turns UX-001 into a rewrite                   | Delays core IA work; destabilizes contracts     | Phase gates; UX-1/2 need no backend; dependency register explicit; optional depth deferred to UX-6                                          |
| Contract drift / changed semantics during UI work         | Broken clients, data loss, lost trust           | UX-0 characterization tests; additive policy; contract review required for D1–D9; no repurposing existing fields                            |
| Secret exposure in D2/D3 UI                               | Critical security incident                      | Server-side vault only, write-only fields, automated redaction/storage scans, security review blocks release, no client-side provider calls |
| Fake capability from placeholders                         | Misleads users, violates honesty                | Capability flags + DependencyNotice; no mock chat/provider forms; acceptance checks assert absence states                                   |
| Context migration loses users' selected world/preferences | User disorientation/trust loss                  | Additive context schema, read old keys, migration tests, no silent fallback to another universe                                             |
| Per-world aggregation/performance in universe-wide views  | Slow screens, wrong implied totals              | Load-more/pagination, memoized per-world queries, loaded-scope disclosures; D8 for true server aggregation                                  |
| Mobile/desktop declared done without runtime verification | Platform parity claims false                    | Dedicated verification gates/device harness; reports list exact evidence and gaps; no claim without execution                               |
| Accessibility regressions in new custom components        | Unusable for keyboard/SR users; compliance risk | Design tokens/patterns include focus/labels from start; automated + manual gates per phase; list equivalents for visualizations             |
| E2E brittleness from intentional UI change                | Pipeline blockage or silent loss of coverage    | Pre-identify Home/foundation assertions in UX-0; move rather than delete assertions; add equivalent diagnostics tests                       |
| Data loss in structured editor/conflict flow              | Corrupt metadata/config or lost edits           | Round-trip tests for JSON types/unknown keys; dirty/leave guard; keep draft on errors/conflicts; no silent merge                            |
