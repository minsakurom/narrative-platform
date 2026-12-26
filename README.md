# Narrative Platform

Narrative Platform is a modular narrative creation and simulation platform. This repository currently implements **PF-001 (Project Foundation)**, **PF-002 (Narrative Domain Model & Storage Foundation)** and **PF-003 (Narrative Engine & Simulation Runtime Core)**: a buildable, testable TypeScript monorepo with a pure narrative domain model, relational persistence (SQLite default + PostgreSQL adapter), an independent Fastify backend, a modular event-driven runtime for sessions/interactions/control modes/events/recovery, shared contracts, and web, desktop and mobile clients connected to that backend.

AI autonomy beyond registered control-mode extension points, multi-agent orchestration, memory retrieval, vector storage, durable notification outboxes, realtime WebSockets, synchronization and user authentication are deliberately excluded until later phases.

## What is included

| Area              | Technology                                                                          | Workspace                    |
| ----------------- | ----------------------------------------------------------------------------------- | ---------------------------- |
| Backend API       | Node.js, Fastify 5, Zod 4, TypeScript                                               | `apps/server`                |
| Web client        | React 19, Vite 8, TypeScript                                                        | `apps/web`                   |
| Desktop client    | Electron 45, electron-vite, React 19                                                | `apps/desktop`               |
| Mobile client     | Expo SDK 58, React Native 0.88, React 19                                            | `apps/mobile`                |
| Domain model      | Pure TypeScript entities, invariants, lifecycle & errors                            | `packages/domain`            |
| Storage layer     | Drizzle ORM, versioned migrations, SQLite & PostgreSQL                              | `packages/storage`           |
| Contracts         | Shared TypeScript types + Zod schemas                                               | `packages/contracts`         |
| Shared runtime    | Framework-agnostic API client, errors, URL utils                                    | `packages/shared`            |
| Configuration     | Shared strict tsconfig presets, ESLint, Prettier                                    | `packages/config`            |
| Test support      | Contract-valid test fixtures                                                        | `packages/testing`           |
| Core runtime      | Generic kernel: errors, validation, context, tracker, staged pipeline, services     | `packages/core-runtime`      |
| Event system      | Transactional event recorder, publisher port/in-memory publisher, history helpers   | `packages/event-system`      |
| Narrative runtime | Session lifecycle, interaction pipeline (`character.move`), control modes, recovery | `packages/narrative-runtime` |

Monorepo tooling: **pnpm workspaces** + **Turborepo**, **TypeScript 6** with strict compiler options, **ESLint 10** flat config, **Prettier 3**, **Vitest 5**, **Playwright**, **electron-builder** and **GitHub Actions**.

## Requirements

- **Node.js >= 22.12.0** (verified locally with Node 24.14.0; CI uses Node 24).
- **pnpm 10.12.1** via Corepack: `corepack enable pnpm` (or `corepack prepare pnpm@10.12.1 --activate`). The exact package manager version is pinned in `package.json`.
- Git.
- Platform-specific optional tooling:
  - **Desktop development/packaging:** no extra SDK is needed to run `electron-vite dev` or to package with electron-builder. `pnpm install` runs the root `postinstall`, which downloads the Electron runtime binary (cached by Electron's download helper); keep network access available for the first install. Building installers for a platform is best done on that platform; macOS DMG creation and signing require macOS.
  - **Mobile native builds:** Android Studio + Android SDK for Android device/emulator builds; Xcode + CocoaPods on macOS for iOS. JavaScript bundling/export (`expo export`) and unit tests run without those SDKs.

## Quick start

Run all commands from the repository root (the folder containing this README):

```bash
pnpm install
pnpm build
pnpm test

# Terminal 1 – backend on http://127.0.0.1:3000
pnpm dev:server

# Terminal 2 – one or more clients
pnpm dev:web      # http://127.0.0.1:5173 (proxies /health and /api to the backend)
pnpm dev:desktop  # Electron window (main process calls the backend directly)
pnpm dev:mobile   # Expo dev server (press "a" for Android, "i" for iOS, or scan QR)
```

`pnpm dev` builds the shared packages and then starts every workspace `dev` script in parallel (server, web, desktop and Expo). For focused work prefer the individual scripts above.

After `pnpm dev:server`, verify the backend directly:

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/v1/system/info
```

## Root commands

| Command                    | Purpose                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm install`             | Install all workspace dependencies from `pnpm-lock.yaml`                                    |
| `pnpm lint`                | Run ESLint in every workspace                                                               |
| `pnpm typecheck`           | Run strict TypeScript checks (builds dependent packages first)                              |
| `pnpm test`                | Run Vitest unit and integration tests (builds dependent packages first)                     |
| `pnpm build`               | Build all packages, server, web, desktop bundles and export mobile JS bundles               |
| `pnpm dev`                 | Build shared packages, then run all `dev` tasks in parallel                                 |
| `pnpm dev:server`          | Build shared packages, then start Fastify with `tsx watch` on port 3000                     |
| `pnpm dev:web`             | Build shared packages, then start Vite dev server on port 5173                              |
| `pnpm dev:desktop`         | Build shared packages, then start Electron + Vite dev mode                                  |
| `pnpm dev:mobile`          | Build shared packages, then start `expo start`                                              |
| `pnpm build:packages`      | Build only `packages/*`                                                                     |
| `pnpm test:db`             | Run `@narrative/storage` SQLite, migration and embedded PGlite tests                        |
| `pnpm test:postgres`       | Run `@narrative/storage` PostgreSQL migration and repository tests (embedded PGlite)        |
| `pnpm test:api`            | Run `@narrative/server` domain API and socket integration tests                             |
| `pnpm test:integration`    | Run server integration tests (real TCP socket + shared API client)                          |
| `pnpm test:e2e`            | Build server/web, then run Playwright against the production web build and built server     |
| `pnpm smoke:server`        | Spawn the built server on a free port and verify health, system info and 404 error contract |
| `pnpm package:desktop:dir` | Build the desktop app and produce an unpacked Electron bundle in `apps/desktop/release`     |
| `pnpm format`              | Format the repository with Prettier                                                         |
| `pnpm format:check`        | Verify Prettier formatting without writing files                                            |
| `pnpm clean`               | Remove build outputs and caches across workspaces                                           |

## API endpoints

Base URL defaults to `http://127.0.0.1:3000`. Every response carries an `x-request-id` header; a valid caller-supplied `x-request-id` (`[A-Za-z0-9._:-]{1,128}`) is echoed, otherwise a UUID is generated.

### `GET /health`

```json
{
  "status": "ok",
  "application": "narrative-platform",
  "version": "0.1.0",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

### `GET /api/v1/system/info`

```json
{
  "application": "narrative-platform",
  "version": "0.1.0",
  "runtimeVersion": "v24.14.0",
  "environment": "development",
  "capabilities": [
    {
      "id": "api.rest",
      "name": "Versioned REST API",
      "status": "available",
      "description": "HTTP JSON endpoints under /api/v1 validated with shared Zod contracts."
    }
  ]
}
```

Capabilities marked `"planned"` are honest markers for future phases. `simulation.runtime` is `available` in PF-003 (session lifecycle, interaction pipeline, control modes, causal event recording and post-commit publication); `realtime.websocket` remains `planned`. System info never includes secrets or raw environment variables.

### Runtime sessions (PF-003)

- `POST /api/v1/sessions/:id/{start|continue|pause|resume|finish|archive}` with `{ expectedVersion, actor?, commandId?, causedByEventId?, reason?, note? }` drives the session lifecycle through `@narrative/narrative-runtime` and returns `SessionLifecycleResponse`.
- `POST /api/v1/sessions/:id/interactions` with `{ type, payload, actor?, commandId?, idempotencyKey?, causedByEventId? }` executes a registered interaction (built-in `character.move` payload `{ characterId, locationId, expectedVersion? }`) and returns `InteractionResponse` (`replayed` indicates idempotent replay).
- `GET /api/v1/sessions/:id/recovery` returns a read-only reconstructed session snapshot (`SessionRecoveryResponse`) with events, `nextSequence`, legacy/gap flags and notes.

Runtime errors return the shared error envelope with `details.runtimeCode`: `INVALID_COMMAND` → 400, `COMMAND_NOT_SUPPORTED` / `CONTROL_MODE_UNSUPPORTED` / `CONTROL_MODE_DENIED` / `EXECUTION_LIMIT_EXCEEDED` → 422, `EXECUTION_STATE_INVALID` / `EXECUTION_FAILED` / `SERVICE_NOT_REGISTERED` → 500 (with `details.details.committed` when relevant). `actor` defaults to `{ kind: "human", id: "http-api" }`. See [HTTP API Specification](docs/specifications/API_SPEC.md) and [Runtime Architecture](docs/architecture/RUNTIME_ARCHITECTURE.md).

### Error contract

Every API error is validated against the shared `ApiErrorResponse` contract:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route GET /api/v1/missing was not found",
    "requestId": "0f6c2f0e-6a0c-4d7e-9d2b-4a0f6f0c9a11"
  }
}
```

Codes: `BAD_REQUEST`, `VALIDATION_ERROR`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`. `details` is optional. Unexpected 5xx errors never expose internal messages or stack traces.

## Configuration

Configuration is validated with Zod; invalid values fail fast with a clear error listing every invalid variable.

### Server (`apps/server`)

Copy `apps/server/.env.example` to `apps/server/.env` for local development (loaded with `process.loadEnvFile()`; `.env` files are git-ignored). Variables already present in the real process environment take precedence over the file.

| Variable         | Default               | Rules                                                                                          |
| ---------------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| `NODE_ENV`       | `development`         | `development`, `test` or `production`                                                          |
| `HOST`           | `127.0.0.1`           | Non-empty bind address                                                                         |
| `PORT`           | `3000`                | Integer 1–65535                                                                                |
| `LOG_LEVEL`      | `info`                | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`                                   |
| `CORS_ORIGINS`   | empty (CORS disabled) | Comma-separated bare `http(s)` origins, or `*`. Empty disables cross-origin browser access     |
| `STORAGE_DRIVER` | `sqlite`              | `sqlite` or `postgresql`                                                                       |
| `SQLITE_PATH`    | `./data/narrative.db` | SQLite database file path or `:memory:` (used when `STORAGE_DRIVER=sqlite`)                    |
| `DATABASE_URL`   | unset                 | `postgresql://` or `postgres://` connection string (required when `STORAGE_DRIVER=postgresql`) |

Production-style example:

```bash
NODE_ENV=production HOST=0.0.0.0 PORT=8080 CORS_ORIGINS=https://app.example.com pnpm --filter @narrative/server start
```

The server logs structured JSON via Fastify/Pino, redacts `authorization` and `cookie` headers, and shuts down gracefully on `SIGINT`/`SIGTERM` (10 second forced-exit guard).

### Web (`apps/web`)

| Build-time variable   | Default                      | Purpose                                                                          |
| --------------------- | ---------------------------- | -------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`   | browser origin (same-origin) | Public backend base URL baked into the built bundle. Not hardcoded to localhost. |
| `VITE_API_TIMEOUT_MS` | `10000`                      | Request timeout (100–120000 ms)                                                  |

- **Development:** leave `VITE_API_BASE_URL` unset. Vite serves the app on `http://127.0.0.1:5173` and proxies `/health` and `/api` to `NARRATIVE_DEV_API_TARGET` (shell env var, default `http://127.0.0.1:3000`).
- **Production build:** set `VITE_API_BASE_URL` to the backend origin (for example `https://api.example.com`) and configure the server's `CORS_ORIGINS` to include the web origin. If the backend is served behind the same origin as the static files, leave `VITE_API_BASE_URL` empty.
- Invalid configuration renders an explicit configuration error screen instead of crashing.

### Desktop (`apps/desktop`)

| Variable                 | Default                 | Purpose                                                       |
| ------------------------ | ----------------------- | ------------------------------------------------------------- |
| `NARRATIVE_API_BASE_URL` | `http://127.0.0.1:3000` | Backend base URL used by the Electron **main** process client |

See `apps/desktop/.env.example`. The renderer never talks to the network; it requests data through the preload bridge.

### Mobile (`apps/mobile`)

| Build-time variable          | Default                               | Purpose                         |
| ---------------------------- | ------------------------------------- | ------------------------------- |
| `EXPO_PUBLIC_API_BASE_URL`   | platform-aware resolution (see below) | Explicit backend base URL       |
| `EXPO_PUBLIC_API_TIMEOUT_MS` | `10000`                               | Request timeout (100–120000 ms) |

When `EXPO_PUBLIC_API_BASE_URL` is unset the app resolves the backend automatically:

1. Expo Go / development client on a physical device: `http://<Expo dev-server LAN host>:3000` (from `Constants.expoConfig.hostUri`), so the device reaches your computer over the LAN.
2. Android emulator: `http://10.0.2.2:3000` (the host loopback alias).
3. iOS simulator: `http://127.0.0.1:3000`.
4. Web (if run with `expo start --web`): the browser origin.

For a remote backend, HTTPS or a non-default port, set `EXPO_PUBLIC_API_BASE_URL` in `apps/mobile/.env` (see `apps/mobile/.env.example`).

## Cross-platform client behavior

All three clients share the same contract layer and API client:

- **Web:** React UI with Overview and System views, identity, backend status badge, health/system details, explicit error panel with retry. Uses the shared `NarrativeApiClient` directly from the browser; production cross-origin calls need `CORS_ORIGINS` on the server, development calls go through the Vite proxy.
- **Desktop:** Electron with a sandboxed renderer (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, no webviews, new windows denied, navigation restricted, strict CSP). The **main process** owns the shared `NarrativeApiClient` and exposes only three typed IPC channels through `contextBridge` (`window.narrativeDesktop`): app info, backend health and backend system info. IPC payloads are validated against shared contracts in both main and preload/renderer types.
- **Mobile:** Expo/React Native app with Overview and System tabs, platform-aware configuration resolver, scalar error details and retry. Uses the shared `NarrativeApiClient` (standard `fetch`).

Clients never fabricate backend data: every status, version, runtime and capability displayed is the validated response of the real backend. When the backend is unreachable or returns an invalid payload, clients show an `Unavailable` state and a diagnostic error panel.

## Testing

- **`pnpm test`** runs Vitest across workspaces:
  - `packages/contracts`: health response validation, API error contract validation, configuration/runtime/IPC contract checks.
  - `packages/shared`: API client tests against a **real local `node:http` server** covering success, API errors, non-contract HTTP errors, contract violations, invalid/empty JSON, timeouts, network refusal, caller abort and invalid configuration.
  - `packages/config`: environment parsing/validation errors.
  - `packages/testing`: fixture integrity against contracts.
  - `apps/server`: environment validation (defaults, overrides, invalid values, CORS normalization), Fastify `inject` endpoint tests (health, system info, request IDs, 404 contract, centralized error handler, validation errors, CORS) and integration tests over a real TCP socket using the shared API client.
  - `apps/web`: web configuration resolver tests.
  - `apps/mobile`: platform-aware mobile configuration resolver tests.
- **`pnpm test:db`** runs the storage suite including event causal sequence allocation, migration 0003 and rollback/no-gap conformance on SQLite and embedded PGlite. **`pnpm test:postgres`** runs only the embedded PGlite adapter/migration tests (not a real PostgreSQL server).
- **`pnpm test:api`** runs the server API suite (`api.test.ts`, `integration.test.ts`, `app.test.ts`, `runtime-api.test.ts` and others) including runtime endpoints over real SQLite files.
- **`pnpm test:integration`** runs the server socket integration suite specifically.
- **`pnpm test:e2e`** builds the web app with `.env.e2e` (`VITE_API_BASE_URL=http://127.0.0.1:3100`), starts the built server on port 3100 and `vite preview` on port 4173, and runs Playwright Chromium tests that verify identity, connected status, health version, navigation to System, runtime/environment/capabilities, plus an unreachable-backend error state and recovery via **Retry connection**. Install the browser once with `pnpm --filter @narrative/web exec playwright install chromium`.
- **`pnpm smoke:server`** validates the built server outside the test runner.

PF-003 unit suites:

- `packages/core-runtime`: execution context, validation, errors, pipeline/tracker limits, lifecycle guards and service registry.
- `packages/event-system`: recorder payload/version validation, sequencing fallback, history paging, publisher failure retention/retry.
- `packages/narrative-runtime`: lifecycle start/continue/pause/resume/finish/archive, invalid transitions, limits, control modes, `character.move`, idempotent replay, multi-event handler causality, rollback on invalid event drafts/stale versions, post-commit publisher failure, recovery (including legacy `sequence = 0` rows), extension registries; plus an embedded-PGlite runtime test over the PostgreSQL adapter SQL (clearly not a real PostgreSQL server).
- Real standalone PostgreSQL (`pg.Pool`) execution is not verified in this environment because no PostgreSQL server is available.

## Desktop packaging

```bash
pnpm --filter @narrative/desktop dev            # development window
pnpm --filter @narrative/desktop build          # typecheck + electron-vite production bundle in apps/desktop/out
pnpm package:desktop:dir                        # unpacked bundle in apps/desktop/release for the current OS
pnpm --filter @narrative/desktop package:win    # NSIS installer (Windows)
pnpm --filter @narrative/desktop package:linux  # AppImage (Linux)
pnpm --filter @narrative/desktop package:mac    # DMG (macOS)
```

`apps/desktop/electron-builder.yml` defines the application id `com.narrativeplatform.desktop`, product name, targets and artifact names. Packaging is unsigned by default (`CSC_IDENTITY_AUTO_DISCOVERY=false` in CI); production signing/notarization is intentionally out of scope for PF-001.

## Mobile development and export

```bash
pnpm dev:mobile                                    # expo start
pnpm --filter @narrative/mobile android            # expo start --android (needs Android emulator/device)
pnpm --filter @narrative/mobile ios                # expo start --ios (needs macOS + simulator)
pnpm --filter @narrative/mobile build              # typecheck + expo export for android and ios into dist/android, dist/ios
pnpm --filter @narrative/mobile validate           # print resolved Expo public config
```

The project is configured for Android (`com.narrativeplatform.mobile`) and iOS (`com.narrativeplatform.mobile`). Native builds (APK/AAB/IPA) use Expo prebuild/EAS or local toolchains and are not produced by the root `build` command; the root build exports JS bundles for both platforms.

## Known limitations (PF-003 scope)

- The runtime implements only the `manual` control mode (human/system actors); AI, simulation and multi-agent modes are extension points only.
- Post-commit publication uses an in-memory publisher: subscriber failures are retained for retry in the same process, retry delivery is at-least-once (duplicates possible), and there is no durable outbox or exactly-once delivery. Durable events are the recovery source of truth.
- Recovery is a read-only session snapshot (state + event history coherence flags); it does not resume in-flight interactions or rebuild full world/agent memory.
- Execution context and pipeline state are transient and never persisted.
- Real PostgreSQL server execution (`pg.Pool`, multi-connection locking) is not verified locally; PostgreSQL adapter SQL is tested on embedded PGlite. SQLite is verified directly and serializes writers database-wide.
- Known concurrency caveat: PostgreSQL read-only preflight checks (`continue`, interaction authorization/idempotency lookup) do not lock the session row under READ COMMITTED and may race with a concurrent lifecycle transition; optimistic version checks still protect repository writes.
- No authentication, realtime WebSocket transport, synchronization, vector storage or memory retrieval exists yet.
- Desktop installers are unsigned and no auto-update mechanism exists; mobile native builds require platform SDKs.
- Capabilities returned by `/api/v1/system/info` distinguish `available` (implemented here) from `planned` (future phases).

## Further documentation

- [Architecture: Runtime (PF-003)](docs/architecture/RUNTIME_ARCHITECTURE.md)
- [Architecture: Project Foundation](docs/architecture/PROJECT_FOUNDATION.md)
- [Architecture: Domain Architecture (PF-002)](docs/architecture/DOMAIN_ARCHITECTURE.md)
- [Architecture: Storage Architecture (PF-002)](docs/architecture/STORAGE_ARCHITECTURE.md)
- [Repository Structure](docs/architecture/REPOSITORY_STRUCTURE.md)
- [Project Foundation Specification](docs/specifications/PROJECT_FOUNDATION_SPEC.md)
- [Domain Model Specification (PF-002)](docs/specifications/DOMAIN_MODEL_SPEC.md)
- [HTTP API Specification (PF-002)](docs/specifications/API_SPEC.md)
- [Technical Implementation Specification v1.0 – foundation alignment](docs/specifications/TECHNICAL_IMPLEMENTATION_SPEC_V1_0.md)
- [ADR-001: Monorepo](docs/decisions/ADR-001-MONOREPO.md)
- [ADR-002: Cross-platform architecture](docs/decisions/ADR-002-CROSS-PLATFORM.md)
- [ADR-003: Dependency versions and module strategy](docs/decisions/ADR-003-VERSIONS-AND-MODULES.md)
- [ADR-004: Domain boundaries](docs/decisions/ADR-004-DOMAIN-BOUNDARIES.md)
- [ADR-005: Persistence strategy](docs/decisions/ADR-005-PERSISTENCE-STRATEGY.md)
- [ADR-006: Transaction boundaries](docs/decisions/ADR-006-TRANSACTION-BOUNDARIES.md)
- [ADR-007: Concurrency control](docs/decisions/ADR-007-CONCURRENCY-CONTROL.md)
- [ADR-008: Event ordering](docs/decisions/ADR-008-EVENT-ORDERING.md)
- [ADR-009: Runtime architecture and package responsibilities](docs/decisions/ADR-009-RUNTIME-ARCHITECTURE-PACKAGES.md)
- [ADR-010: Session lifecycle and control modes](docs/decisions/ADR-010-SESSION-LIFECYCLE-CONTROL-MODES.md)
- [ADR-011: Interaction pipeline and extension points](docs/decisions/ADR-011-INTERACTION-PIPELINE-EXTENSION.md)
- [ADR-012: Runtime execution contracts and errors](docs/decisions/ADR-012-RUNTIME-EXECUTION-CONTRACTS-ERRORS.md)
- [ADR-013: Event model and causal ordering](docs/decisions/ADR-013-EVENT-MODEL-CAUSAL-ORDERING.md)
- [ADR-014: Transaction boundaries, idempotency and publication](docs/decisions/ADR-014-TRANSACTION-BOUNDARIES-IDEMPOTENCY-PUBLICATION.md)
- [ADR-015: Runtime recovery](docs/decisions/ADR-015-RUNTIME-RECOVERY.md)
- [ADR-016: Runtime extension points](docs/decisions/ADR-016-RUNTIME-EXTENSION-POINTS.md)

## Repository root note

The Narrative Platform monorepo is self-contained in this folder. In the current local Git checkout it lives under `narrative-platform/` inside a larger working repository; a root-level workflow (`.github/workflows/narrative-platform-ci.yml` in that repository) mirrors `.github/workflows/ci.yml` with `working-directory: narrative-platform` so GitHub Actions can run it when the project is nested. If this folder is moved to its own repository, `.github/workflows/ci.yml` works unchanged.
