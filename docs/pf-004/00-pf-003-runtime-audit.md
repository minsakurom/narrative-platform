# PF-004 — PF-003 Runtime Audit Report

Date: 2026-12-26
Scope: PF-003 runtime, contracts, persistence, lifecycle, recovery and HTTP API, audited before and during PF-004 integration.

## 1. Audit approach

The audit inspected the existing implementation rather than replacing it:

- Domain models and invariants: `packages/domain/src/*` (universe, world, story, character, location, relationship, session, event, references, validation).
- Contracts: `packages/contracts` strict Zod request/response schemas and API route helpers.
- Persistence: `packages/storage/src` repositories, migrations, SQLite adapter and PostgreSQL adapter (verified locally through PGlite only).
- Runtime: `packages/core-runtime`, `packages/event-system`, `packages/narrative-runtime` and `apps/server/src/routes/runtime.ts`.
- HTTP API and domain routes: `apps/server/src/app.ts`, `apps/server/src/routes/domain.ts`, `apps/server/src/routes/http.ts`.
- Shared client: `packages/shared/src/api-client.ts` (`NarrativeApiClient`).
- End-to-end integration: real Fastify server with isolated in-memory SQLite and built web preview through Playwright.

## 2. Model, relationship and persistence verification

| Area                                        | Verified behaviour                                                                                                                                                                 | Result                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Universe → World → Story/Character/Location | Foreign keys and cross-entity validation are enforced by domain/storage/API layers; creation, reads, edits with optimistic version checks and archiving persist and survive reload | PASS                   |
| Characters and locations                    | Character current state (status, location link) and location hierarchy/parent validation are enforced; update/archive flows work through the real API                              | PASS                   |
| Relationships                               | Source/target character validation, directed/undirected rules, update and archive work through the API and web UI                                                                  | PASS                   |
| Sessions and lifecycle                      | Creation, domain transitions and runtime commands (`start`, `continue`, `pause`, `resume`, `finish`, `archive`) follow existing contracts; version conflicts are rejected          | PASS                   |
| Interactions                                | Message and `character.move` interactions are executed through the runtime route with validation and persisted effects                                                             | PASS                   |
| Events                                      | Event append validates registered event types/versions, allocates per-aggregate sequences and preserves immutability                                                               | PASS                   |
| Recovery                                    | Session recovery returns session/story/world, events, next sequence, contiguity and consistency metadata without inventing state                                                   | PASS                   |
| SQLite persistence                          | Repository, migration, API and UI flows persist across reloads in isolated SQLite storage                                                                                          | PASS                   |
| PostgreSQL adapter logic                    | Tested against embedded PGlite, including migrations, triggers, CRUD, locking and immutability                                                                                     | PASS (PGlite only)     |
| Real PostgreSQL server                      | No local PostgreSQL server/binaries were available in this environment                                                                                                             | NOT VERIFIED / BLOCKED |

## 3. Contract and API findings

The backend already exposed the contracts needed by PF-004. No new backend routes, runtime rules or storage schemas were invented.

Existing and confirmed routes include:

- `/health`, `/api/v1/system/info`.
- Domain CRUD/list/archive routes for universes, worlds, stories, characters, locations, relationships, sessions and events.
- `PATCH /:id` with `expectedVersion` for optimistic concurrency.
- `POST /:id/archive` for lifecycle archiving.
- Session lifecycle routes, interaction route and recovery route.
- Event writes are immutable; mutation attempts are rejected with `409 IMMUTABLE_RECORD`.

PF-004 integration gaps were in the client layer and were fixed without changing backend contracts:

1. Web UI lacked complete edit/update workflows even though PATCH contracts existed.
2. Web UI lacked complete archive workflows and archive confirmation handling.
3. Archive Library hid archived entities because list requests did not consistently include archived records.
4. Stories use `status: "archived"` rather than an `archivedAt` timestamp; filtering and display had to follow that contract rather than treating stories like worlds/characters/locations.
5. Archived world selection needed to be cleared from workspace context so Studio/Observatory did not retain a stale world.
6. Stale-version writes needed to stay in the dialog, show the real conflict, avoid success toasts and preserve the externally newer record.
7. Shared palette tokens needed root-level selector overrides so semantic CSS aliases resolved per preset.
8. Web Spanish coverage was incomplete; mobile needed matching translations and a raw `character.move` label fix.

All fixes preserve existing contracts and existing tests. See `02-issues-causes-fixes.md`.

## 4. Capabilities intentionally absent in the backend

The audit found no contracts for the following, so the clients do not claim them:

- Revision-history endpoints: Archive → Versions shows current version numbers only and states revision history is unavailable.
- Server-side analytics/search: Observatory counts and filters are derived client-side from loaded records; filtering is local to loaded pages.
- Realtime publication channels: runtime publication reports are shown honestly (`0 delivered, 0 failed, 0 pending`); no realtime channel is claimed.
- Authentication/authorization: requests use the existing HTTP actor; no auth UI or policy engine was invented.
- `Systems` domain: not supported by existing contracts and not exposed in Studio.
- List endpoints are capped at `limit <= 100`; views do not imply a complete dataset where pagination/hasMore applies.

## 5. Recovery and error behaviour verified

- Server validation/domain/conflict errors return structured error envelopes with request IDs and are surfaced by the client.
- Connection failure, workspace failure, section/feed failure, retry and recovery paths are covered by existing E2E tests.
- Mutation outcome classification distinguishes success, committed-with-publication-failure, rejected and unknown outcomes (`apps/web/src/data/outcomes.ts`).
- Session recovery and lifecycle controls are exercised against the real API in E2E.

## 6. Audit conclusion

The PF-003 runtime is coherent and sufficient for the PF-004 web experience when used through its existing contracts. No runtime architecture rewrite was required. Remaining non-web-platform verification (real PostgreSQL server, native mobile runtime, desktop workspace coupling) is recorded in `06-limitations-and-recommendations.md`.
