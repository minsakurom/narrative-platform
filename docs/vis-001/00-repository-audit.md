# VIS-001 — Phase 0 Repository Audit

Date: 2026-12-25 (repository state after PF-003)

## 1. Repository structure

- Root: `narrative-platform/` (a pnpm workspace inside a larger local Git checkout).
- Monorepo tooling: **pnpm 10.12.1** workspaces (`apps/*`, `packages/*`) + **Turborepo 2.11.17**.
- Runtime used for verification: **Node v24.14.0**.
- Applications:
  - `apps/server` — Fastify 5 backend (`@narrative/server`), domain/runtime routes and static system routes.
  - `apps/web` — React 19 + Vite 8 web client (`@narrative/web`).
  - `apps/desktop` — Electron renderer/main/preload shell (`@narrative/desktop`).
  - `apps/mobile` — Expo/React Native client (`@narrative/mobile`).
- Shared packages:
  - `@narrative/contracts` — strict Zod request/response schemas and API route helpers.
  - `@narrative/shared` — framework-agnostic HTTP client (`NarrativeApiClient`), URL helpers, normalized `ApiClientError`.
  - `@narrative/domain` — pure narrative entities, state machines, event registry/contracts.
  - `@narrative/storage` — Drizzle repositories, SQLite + PostgreSQL adapters, migrations.
  - `@narrative/core-runtime`, `@narrative/event-system`, `@narrative/narrative-runtime` — PF-003 runtime.
  - `@narrative/config`, `@narrative/testing`.
- Documentation: `docs/architecture`, `docs/decisions` (ADR-001..016), `docs/specifications`.
- CI: `.github/workflows/ci.yml` (quality matrix, E2E, packaging; remote CI was not executed from this host).

## 2. Existing frontend architecture

### Web (`apps/web`)

- Framework: React 19.3.1 with `react-dom`.
- Build: Vite 8 (`@vitejs/plugin-react`), TypeScript 6 strict configuration.
- Tests: Vitest 5 (`tests/`), Playwright 1.66 (`e2e/`).
- Routing: custom hash hook in `src/hooks/useHashRoute.ts` supporting only `#/overview` (fallback) and `#/system`.
- Entry point: `apps/web/src/main.tsx` → `bootstrapWebApi()` → `<App bootstrap={...} />`.
- Bootstrap/config: `src/api.ts`, `src/config.ts`; resolves `VITE_API_BASE_URL` (defaults to browser origin) and `VITE_API_TIMEOUT_MS`.
- Data access: `NarrativeApiClient` from `@narrative/shared`, currently exposing only `getHealth()` and `getSystemInfo()`.
- Connection state: `useBackendConnection` calls health + system info in parallel, exposes `checking | connected | error`, and `refresh()`.
- Existing views:
  - `OverviewView`: application identity, backend version, backend URL, health status/timestamp, refresh/error.
  - `SystemView`: runtime/environment metadata and capability list with `available`/`planned` pills.
- Existing components: `ConnectionBadge`, `ErrorPanel`.
- Styling: single `src/styles.css` with raw CSS variables and a purple/violet gradient visual language (`#0b0914`, `#b794ff`), rounded cards, glow-like shadows and `@media (max-width: 640px)`.
- No router library, no UI component library, no icon library, no CSS framework, no design-token package, no font assets, no theme preference system, no global state library.
- E2E (`e2e/foundation.spec.ts`) expects on `/`: level-1 heading `Narrative Platform`, `connection-status` = `Connected`, `health-version`, `backend-url`, link `System` → `#/system`, then link `Overview` → `#/overview`, plus an unreachable-backend error state with `Retry connection`.
- Playwright config starts the built server on `127.0.0.1:3100` with `SQLITE_PATH=:memory:` and `vite preview` on `127.0.0.1:4173`.

### Other clients (out of VIS-001 scope)

- Desktop and mobile are separate existing foundation shells with their own local purple styles and `Overview`/`System` screens. VIS-001 targets the web application experience; desktop/mobile are intentionally not refactored to avoid broad, unrelated changes.

## 3. Existing design system

- There is **no formal design system**.
- Existing tokens are a handful of raw CSS custom properties in `apps/web/src/styles.css` (and duplicated in desktop/mobile), consumed directly by classes.
- Existing brand mark: a rounded square with letter `N` in a violet gradient.
- Typography: `"Inter", "Segoe UI", system-ui` (Inter is not bundled) and `Cascadia Code`/`SFMono-Regular` for monospace.
- There are no reusable Button/Tabs/Dialog/Table/Inspector primitives; existing `.button`, `.card`, `.pill`, `.notice`, `.error-panel` are single-use CSS classes.
- Visual identity is generic purple-gradient / rounded-card styling and does not implement Studio, Observatory or Archive concepts.

## 4. Runtime and API integration points

### Backend HTTP routes (confirmed in `apps/server/src/routes/`)

All under `/api/v1`, strict Zod request validation, shared `ApiErrorResponse` envelope with `requestId`:

- Health/system: `GET /health`, `GET /api/v1/system/info`.
- Universes/worlds/characters/locations/relationships/stories: CRUD subset `POST`, `GET` list with `limit`/`offset` (+ entity filters, `includeArchived` where supported), `GET /:id`, `PATCH /:id` (optimistic `expectedVersion`), `POST /:id/archive`.
- Sessions: `POST`, `GET` list (`storyId`, `worldId`, `status`), `GET /:id`, `PATCH /:id`, `POST /:id/transition` (domain transition).
- Events: `POST` (append with registry validation), `GET` list (`worldId`, `sessionId`, `eventType`), `GET /:id`; `PATCH/PUT/DELETE` return `409 IMMUTABLE_RECORD`.
- PF-003 runtime routes:
  - `POST /api/v1/sessions/:id/{start|continue|pause|resume|finish|archive}` with `{ expectedVersion, commandId?, actor?, causedByEventId?, reason?, note? }` → `SessionLifecycleResponse`.
  - `POST /api/v1/sessions/:id/interactions` with `{ type, payload, commandId?, actor?, idempotencyKey?, causedByEventId? }` → `InteractionResponse`.
  - `GET /api/v1/sessions/:id/recovery` → `SessionRecoveryResponse` (session, story, world, events, nextSequence, unsequencedEventCount, sequenceContiguous, consistent, notes).
- Error envelope details: domain errors carry `{ domainCode, details? }`; runtime errors carry `{ runtimeCode, details? }`; `EXECUTION_FAILED` post-commit carries `details.committed = true` with `sessionId`/`eventIds`.
- `/api/v1/system/info` capabilities: `api.rest`, `api.request-tracing`, `api.cors`, `domain.model`, `storage.persistence`, `simulation.runtime` are `available`; `realtime.websocket` is `planned`.

### Existing contracts

`packages/contracts` exports strict schemas/types for health, system info, all domain DTOs, events, runtime lifecycle/interaction/recovery DTOs, actor, execution summary and publication report (`delivered`, `failed`, `pending`), plus route helpers (`sessionLifecycleRoute`, `sessionInteractionsRoute`, `sessionRecoveryRoute`).

### Integration gaps found

- `@narrative/shared` client only wraps health/system info. It must be extended to call existing domain/runtime routes; no new backend endpoints are required for VIS-001.
- There is no server-side search, analytics, revision-history or workspace endpoint. Search/filtering over fetched pages and derived analysis must be client-side and explicitly labelled.
- No authentication: default HTTP actor is `{ kind: "human", id: "http-api" }`; frontend must not claim auth/security guarantees.
- No realtime channel; views must use explicit loading/error/empty states and manual refresh.
- List endpoints are capped at `limit <= 100`; frontend must not imply complete dataset when `hasMore` is true.

## 5. Existing functionality inventory

| Route / feature                                      | State before VIS-001                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| `#/overview` (and fallback)                          | Functional: identity, backend connection, health, system status, error/retry. |
| `#/system`                                           | Functional: runtime/environment/capabilities.                                 |
| Backend health/system contracts                      | Functional and covered by tests.                                              |
| Domain CRUD HTTP API                                 | Functional on backend, **not consumed by web**.                               |
| Runtime lifecycle/interactions/recovery API          | Functional on backend, **not consumed by web**.                               |
| Event history API                                    | Functional on backend, **not consumed by web**.                               |
| Home/Studio/Observatory/Archive/Settings             | Not implemented.                                                              |
| Design tokens / shared components / adaptive layouts | Not implemented.                                                              |
| Preferences persistence                              | Not implemented.                                                              |

Reusable pieces: API bootstrap/config, `NarrativeApiClient`, connection hook semantics, legacy views/test ids, Playwright harness, token/test setup.

## 6. Technical constraints

- Strict TypeScript 6: `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, no explicit `any` (ESLint).
- ESLint requires `consistent-type-imports`; React hooks rules enabled.
- Packages consume built `dist`; `pnpm build:packages` / turbo `^build` must run before web typecheck/test after shared package edits.
- Web tests run in Node (Vitest default environment) without jsdom or React Testing Library; interactive behavior is verified with Playwright against real server + built preview.
- No new dependency is necessary: native React/CSS/SVG/HTML and existing contracts suffice.
- Existing E2E assertions and legacy routes must keep working.
- Do not fabricate backend capabilities; no direct storage access from browser; frontend must not replicate runtime business rules.
- Fonts Manrope/Literata/IBM Plex Mono are not currently bundled; no network font fetch should block rendering (documented local fallback stacks, licensing noted).

## 7. Baseline verification (executed before changes)

| Check                            | Command                                                 | Outcome                                                                                   |
| -------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Format                           | `pnpm format:check`                                     | **PASS** — all matched files use Prettier style                                           |
| Lint + typecheck + tests + build | `pnpm exec turbo run lint typecheck test build --force` | **PASS** — 51/51 tasks successful                                                         |
| Workspace tests (baseline)       | included above                                          | 28 files / 221 tests passed (same breakdown as PF-003 report)                             |
| Real PostgreSQL server           | local check from PF-003                                 | **BLOCKED** — no server on `127.0.0.1:5432`, no PostgreSQL binaries; embedded PGlite only |

No pre-existing failures were observed at baseline. All changes from PF-003 are present in the working tree (uncommitted).

## 8. Proposed implementation approach

1. **Shared API client** (`packages/shared`): extend `NarrativeApiClient` with typed list/get/create helpers for existing domain routes and runtime lifecycle/interaction/recovery calls, reusing contract schemas and route helpers; add unit tests. No backend package changes planned.
2. **Design foundation** (`apps/web/src/styles` + `src/design`): semantic CSS tokens based on approved palette, typography stacks with local fallbacks, motion/reduced-motion, z-index, radii, shadows, spacing, status colors, and density token sets.
3. **Component system** (`apps/web/src/components`): Button, IconButton, Tooltip, Badge, Tabs, SearchField, ContextMenu, Dialog, Toast, Breadcrumbs, DataTable, Empty/Loading/Error states, InspectorPanel, ActivityPanel — one implementation, keyboard/focus/ARIA states.
4. **Navigation + state**: hash route model with global environments (Home/Studio/Observatory/Archive/Settings), contextual sections, legacy `overview`/`system` routes, preference persistence, world/session context preservation in `localStorage`.
5. **Application shell**: shared CSS Grid shell with global rail, topbar/workspace world selector, contextual nav, main region, optional inspector/activity panels, responsive drawer/bottom-nav behavior via CSS media/container queries (no JS breakpoint system).
6. **Views**: functional Home, Studio (worlds/stories/characters/locations; list + create + inspector), Observatory (relationships graph, timeline, events, derived analysis), Archive (library, current version catalog, event history, sessions with real runtime lifecycle/interaction/recovery), Settings (appearance, density, navigation, workspace, accessibility, live component reference). Unsupported items (Systems, Simulations, revision history) omitted or clearly marked.
7. **Tests/docs**: Vitest for tokens/contrast, navigation, preferences/context, runtime error mapping, component markup; Playwright for full UI workflows, responsive behavior, persistence, real backend integration and legacy regression; update docs `docs/vis-001/00..09`.

## 9. Risks and unresolved questions

- **Large UI surface vs. scope**: implementing every specialized view without duplicating runtime rules is substantial; keep operations to real endpoints and explicit empty/error states.
- **No server-side analytics/search/history**: those views derive from fetched pages; must show limitations and avoid implying full-dataset analytics or version history.
- **Playwright shared state**: e2e server uses one in-memory SQLite DB across tests; serial workflow or unique test-created data is needed for reliable assertions.
- **Fonts**: preferred families are not bundled; verify fallbacks and document licensing/loading decision rather than fetching remote fonts at runtime.
- **Accessibility**: no axe dependency; perform automated keyboard/focus/contrast/ARIA checks in tests and document that a formal manual screen-reader audit is not executed.
- **Unresolved product question**: exact future brand-mark asset/logo workflow is not in repository; implement a revisable inline provisional mark meeting documented requirements.
- **Local PostgreSQL blocked** remains an inherited backend verification gap, not specific to VIS-001.
