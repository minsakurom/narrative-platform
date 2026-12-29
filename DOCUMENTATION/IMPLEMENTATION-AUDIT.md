# Narrative Platform 2.0 — Implementation Audit

Date: 2026-12-29
Scope: `apps/web`, `apps/server`, `apps/mobile`, `apps/desktop`, `packages/*`.

This audit is the mandatory starting point for the Narrative Platform 2.0 redesign. It separates what already exists and works from what is partial, absent, or must not be claimed. No feature is described here as available unless it is backed by a real contract, storage, server route and UI path.

## 1. Visual reference

The redesign brief references a mandatory visual reference image. **No reference image was attached to the brief and none exists in the repository** (only unrelated screenshots under sibling projects exist). Implementation therefore follows the written direction: dark default surface, violet accents, lateral navigation, contextual inspector, central canvas and visual cards. This limitation is recorded rather than hidden.

## 2. Working functionality (kept and reused)

| Area                                                       | Status             | Evidence                                                                              |
| ---------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------- |
| Versioned REST API                                         | Implemented        | Fastify routes under `/api/v1`, shared Zod contracts                                  |
| SQLite + PostgreSQL persistence                            | Implemented        | Drizzle schemas + versioned migrations, repositories                                  |
| Universes, worlds, stories, characters, locations          | Implemented        | CRUD endpoints, optimistic `version`, archive flows                                   |
| Relationships, immutable events, sessions runtime          | Implemented        | Domain-validated CRUD, event log, session lifecycle/interaction                       |
| Persistent roleplay conversations                          | Implemented        | Conversations, append-only messages, proposals/replies endpoints                      |
| AI-assisted replies via env configuration                  | Implemented        | Server-side `NARRATIVE_AI_*` OpenAI-compatible provider; API key never sent to client |
| Canon proposals with explicit confirmation                 | Implemented        | Pending/confirmed/rejected, transactional confirm with world canon bump               |
| Narrative graph (SVG)                                      | Partial            | Static SVG relationship graph already present in Observatory; not pannable/zoomable   |
| Archive library, current versions, event history, sessions | Implemented        | Read-only catalog and session recovery console                                        |
| Preferences (theme palette, density, language, a11y)       | Implemented        | localStorage, ES/EN i18n with parity tests                                            |
| Foundation diagnostics (`/overview`, `/system`)            | Implemented legacy | Kept addressable for compatibility                                                    |

## 3. Partial / correction-needed areas

1. **Visual system**: current tokens are the VIS-001 mineral palette (obsidian/bronze/sage/ivory) with editorial serif typography. The 2.0 brief requires a dark default system with violet accents, stronger depth/composition and card-based surfaces. The palette presets existed but the default was not violet.
2. **Navigation**: global rail exposes Inicio, Estudio, Observatorio, Archivo, Configuración. There is **no first-class Personajes** environment; characters and chat live as Studio sections. 2.0 requires six top-level entries: Inicio, Estudio, Personajes, Observatorio, Archivo, Configuración.
3. **Characters**: Studio shows a table with no portrait, no visual card catalog and no direct chat entry point. Character data has no dedicated portrait field; `metadata` is a free-form persisted JSON object already exposed in create/update contracts, so an optional portrait URL can be stored there without a schema rewrite (documented convention).
4. **Estudio**: CRUD tables and inspectors work, but there is no canvas-style visual creation overview with world/universe cards and quick entry points.
5. **Observatorio**: relationship graph is static (no selection, zoom or pan); timeline is a table, not a navigable visual timeline; graph only plots characters/locations (stories are not graph nodes because relationships are only allowed between characters/locations in the domain model — this is not invented).
6. **Archivo**: functional catalog/versions/events/sessions. Version utility is limited to current versions because the backend does **not** expose revision history or diffs; sessions utility is the runtime recovery console. Export utility is not present.
7. **Chat UX**: conversation workspace is functional (multiple conversations per character, manual messages, AI status, canon review) but embedded in Studio and does not auto-default to a selected character nor support starting a conversation directly from a character card.
8. **AI provider configuration**: environment-only (`NARRATIVE_AI_API_KEY`, `NARRATIVE_AI_BASE_URL`, `NARRATIVE_AI_MODEL`). There is **no persisted provider catalog, no UI to add/test/switch providers, no model discovery and no local/Ollama configuration path**. 2.0 requires these as real features, not simulated forms.
9. **Documentation**: `README.md` exists; 2.0 mandates `DOCUMENTATION/AI-PROVIDERS.md`, `SETUP.md`, `IMPLEMENTATION-AUDIT.md`.
10. **Mobile/desktop**: mobile has parallel screens; desktop shell wraps web. 2.0 work targets the web app shared by both.

## 4. Not present (must not be presented as available)

- AI-generated images, character art generation, or bundled portraits. Portraits will be real user-provided URLs stored in character metadata, with a generated initials/monogram fallback when absent.
- Revision diffs, rollback/restore of previous record versions (backend only stores optimistic current version + immutable events).
- Streaming AI replies (non-streaming `chat/completions` only).
- Knowledge-graph edges for stories (domain restricts relationships to characters/locations).
- Real provider credentials in the browser: credentials stay server-side and write-only from the client.

## 5. Implementation plan for 2.0

1. **Contracts/domain/storage/server**: persisted AI provider registry (`ai_providers` table in SQLite + PostgreSQL with migration), provider CRUD/activate/test/model-discovery routes, dynamic active-provider resolution with environment fallback, credentials never returned. Provider types: `openai`, `openai-compatible`, `ollama` (Ollama through its OpenAI-compatible `/v1` endpoints, verified by connection test/model discovery).
2. **Visual system**: dark violet default tokens, refined panels/cards/timeline/graph styling, Spanish-first copy via i18n.
3. **Navigation**: add Personajes environment; Settings gains IA section; legacy routes preserved.
4. **Personajes**: visual character card catalog (portrait URL or monogram, name, summary, status, world, context) with direct chat workspace; selecting a character opens conversation interaction; starting a conversation from the card saves title/scene/character binding through the real API.
5. **Estudio**: canvas overview with world cards/universe context plus existing managed tables and dialogs, portrait URL field in character forms.
6. **Observatorio**: interactive graph (select node, inspect, zoom/pan controls, edit relation entry points) and navigable visual timeline from stored events; existing tables kept.
7. **Archivo**: preservation dashboard with real counts, export of the loaded version/current catalog as JSON (client-side from real loaded records), clearer session utility copy.
8. **Configuración**: real AI provider management UI (add/edit/delete, type, base URL, optional secret, model discovery, manual model, temperature/max tokens, connection test with sanitized errors, activate provider).
9. **Docs**: `AI-PROVIDERS.md` (real behavior, env fallback, security, limitations), `SETUP.md` (install, DB, run, tests, env vars), update audit to final implemented/partial/planned state.
10. **Verification**: typecheck, lint, unit/API/storage tests, build, live smoke test of navigation, persistence, character selection/chat, provider config validation and console/server responses.

## 6. Final status

Updated after implementation — see section 7 below.

## 7. Final implementation status (after 2.0 work)

Updated 2026-12-29 after implementation and verification.

### Implemented

- **Visual system**: dark default surface with violet accents, semantic tokens under `apps/web/src/styles/tokens.css` with compatibility names kept; presets `obsidian` (default), `basalt`, `umber`, `tide`; Spanish-first copy (`es` default) with accented translations, forms/cards/timeline/graph styling using tokens only.
- **Navigation**: six top-level environments — Inicio, Estudio, Personajes, Observatorio, Archivo, Configuración — with per-environment sections and preserved legacy routes.
- **Personajes**: visual character catalog cards (portrait via `metadata.portraitUrl` or monogram fallback, name, summary, status, world, context) and direct chat entry. Selecting a character opens the conversation workspace; the new-conversation dialog stays open while editing fields and saves title, character, story and scene through the real API. Chat messages persist and recover after reload; manual messages, AI reply generation, and canon proposals that require explicit confirmation before applying.
- **Estudio**: canvas-style world/universe overview with quick entries plus existing managed CRUD tables and dialogs; portrait URL field in character forms.
- **Observatorio**: interactive SVG relationship graph with selection, zoom in/out/reset, drag pan, context inspector, relationship edit and archive dialogs (characters and locations only, as constrained by the domain); visual timeline with previous/next navigation and focus over real stored events.
- **Archivo**: preservation dashboard with real loaded/total counts and honest partial-page badge; client-side JSON export of the records actually loaded by the view (with `hasMore` flags and explicit not-a-backup note); Versions view shows current record versions and states that no revision-history endpoint exists; events, sessions and runtime recovery preserved.
- **Configuración · IA**: server-side provider registry persisted in SQLite and PostgreSQL migrations (`ai_providers`, migration v5); routes to list/create/update/delete providers, activate, test connection and discover models against OpenAI-compatible `/models`; provider types `openai`, `openai-compatible`, `ollama` (Ollama only via its OpenAI-compatible `/v1` endpoints). Active provider is exclusive and resolved per request with environment fallback; deleting the active provider leaves AI unconfigured. API keys are write-only, redacted from DTOs/UI/logs/exports/errors. UI supports validation, loading states, model discovery, manual model entry, temperature/max tokens, connection testing with sanitized failures, activation and deletion. Provider form validation is covered by pure unit tests.
- **Documentation**: `DOCUMENTATION/AI-PROVIDERS.md`, `DOCUMENTATION/SETUP.md`, updated audit and `.env.example` fallback guidance.

### Verification performed

- `pnpm build:packages`, `pnpm typecheck`, `pnpm lint`: passed.
- `pnpm test`: passed — web 8 files / 70 tests, server 7 files / 63 tests, storage 7 files / 40 tests, plus package tests.
- `pnpm test:api`: passed — 2 files / 8 tests.
- `pnpm --filter @narrative/storage test:db`: passed — 7 files / 40 tests (SQLite and embedded PGlite PostgreSQL-dialect migrations/repository conformance).
- `pnpm build`: passed for all workspaces, including desktop.
- Live headless Playwright smoke against Vite dev server + built backend + temporary SQLite database + local mock OpenAI-compatible server: verified Spanish six-environment navigation, character cards with portrait/monogram, direct chat dialog stability while typing/selecting, manual message creation and reload persistence, AI button disabled while unconfigured, provider validation, create/edit/keep-key/clear-key/discover-model/test-connection/activate/delete flows, sanitized failure for an unreachable provider, no API key in DOM or API responses, AI reply through the active stored provider, canon proposal confirmation before persistence, graph node/edge selection, zoom/reset, drag pan, relationship edit (version 2), archive dialog cancel, timeline previous/next over real runtime events, Archive preservation stats and downloaded JSON bundle (counts, `hasMore`, no secret), Versions no-revision-history notice, and zero console errors, page errors, non-abort failed requests or HTTP ≥ 400 responses.
- A real translation bug was found and fixed during smoke verification: the graph edge "Archive" action and session lifecycle "Archive" command now use the verb key ("Archivar") instead of the environment noun ("Archivo").

### Preserved limitations (honest)

- The visual reference image is absent from the workspace; the implementation follows the written dark/violet direction and makes no pixel-matching claim.
- No revision-history, diff or rollback API exists. Archive → Versions lists current record versions only and says so; immutable events remain a separate log.
- AI replies are non-streaming (`chat/completions` only); no server-side image or character-art generation exists.
- Relationship graph nodes are characters and locations only; stories are not graph nodes because the domain forbids relationship endpoints of other types.
- Archive export is a client-side snapshot of records loaded on the first fetched page per collection (max 100 each); collections with more records are flagged with `hasMore` and are not claimed complete. It is not a database backup.
- Real external AI providers (OpenAI, a real Ollama instance) were not contacted during verification. Server tests use a mocked transport and the live smoke used a local mock OpenAI-compatible server; Ollama support is limited to its OpenAI-compatible `/v1` endpoints.
- No external PostgreSQL server or native mobile/desktop runtime was exercised. Persistence was verified with SQLite and embedded PGlite (PostgreSQL dialect); desktop and mobile were compiled/typechecked as part of the workspace build.
- Environment fallback via `NARRATIVE_AI_API_KEY` / `NARRATIVE_AI_BASE_URL` / `NARRATIVE_AI_MODEL` still works when no stored provider is active and remains read-only in the UI (shown as environment configuration in AI status).
