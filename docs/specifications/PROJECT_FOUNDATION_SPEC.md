# Project Foundation Specification (PF-001)

Status: implemented foundation specification
Scope: foundation only — no narrative domain features
Related: [Technical Implementation Specification v1.0 alignment](./TECHNICAL_IMPLEMENTATION_SPEC_V1_0.md), [Architecture](../architecture/PROJECT_FOUNDATION.md)

## 1. Goal

Deliver a real, functional, cross-platform TypeScript project foundation for Narrative Platform that can be installed, linted, typechecked, tested, built and run from the monorepo root, containing:

1. an independent backend API;
2. shared contracts and shared client/runtime code;
3. desktop (Electron + React), web (React + Vite) and mobile (React Native + Expo) applications that communicate with that backend;
4. shared configuration and testing infrastructure;
5. cross-platform CI and documentation.

"Functional" means executed and observed locally (or in CI where local platform tooling is unavailable): a real server listens on a socket, clients perform real HTTP requests, and builds produce real artifacts. No fake backend data is used to represent connectivity in applications.

## 2. Repository requirements

- Required root entries:
  - `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.gitignore`, `.editorconfig`, `README.md`
  - `apps/server`, `apps/web`, `apps/desktop`, `apps/mobile`
  - `packages/contracts`, `packages/shared`, `packages/config`, `packages/testing`
  - `docs/architecture`, `docs/specifications`, `docs/decisions`
  - `scripts/`, `.github/workflows/`
- Required root commands (all defined and runnable): `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm dev`, `pnpm dev:server`, `pnpm dev:web`, `pnpm dev:desktop`, `pnpm dev:mobile`.
- Exact dependency versions are pinned in each `package.json` (no floating ranges for applications or shared packages), a single `pnpm-lock.yaml` is committed, and the package manager version is pinned via `packageManager`.
- No circular workspace dependencies; dependency direction is contracts/config → shared/testing → apps.
- Dependencies are limited to what the foundation needs; no unused frameworks, state libraries, UI kits or databases are introduced.

## 3. Shared contracts (`@narrative/contracts`)

Must define TypeScript interfaces/types and matching Zod runtime schemas, all strict-object validated:

| Contract             | Shape / rules                                                                                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health response      | `{ status: "ok", application: "narrative-platform", version: non-empty string, timestamp: ISO datetime with offset }`                                                                                                               |
| API error            | `{ error: { code, message: non-empty string, details?: unknown, requestId: non-empty string } }`; codes: `BAD_REQUEST`, `VALIDATION_ERROR`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`              |
| Runtime info         | `{ name: "node", version, platform, arch }`                                                                                                                                                                                         |
| Capability           | `{ id: lowercase dot/kebab, name, status: "available" \| "planned", description }`                                                                                                                                                  |
| System info response | `{ application: "narrative-platform", version, runtimeVersion, environment: "development" \| "test" \| "production", capabilities[] }`                                                                                              |
| Client configuration | `{ apiBaseUrl: http(s) URL, timeoutMs: integer 100–120000, default 10000 }`                                                                                                                                                         |
| Desktop IPC          | Channel name constants; `DesktopBridge` with `getAppInfo`, `getBackendHealth`, `getBackendSystemInfo`; result discriminated union `{ ok: true, data } \| { ok: false, error: { kind, message, status?, code? } }`; `DesktopAppInfo` |

No narrative domain entities are added in PF-001.

## 4. Shared runtime (`@narrative/shared`)

- `NarrativeApiClient` built on standard `fetch`/`AbortController`/`URL` only (works in browser, Electron main and React Native).
- Methods `getHealth()` and `getSystemInfo()` validate success bodies against the shared schemas.
- Errors are normalized as `ApiClientError` with `kind`: `config`, `network`, `timeout`, `http`, `contract`, `aborted`; HTTP errors carrying a valid `ApiErrorResponse` retain `status`, `code` and `apiError` including `requestId`.
- Timeout from `clientConfigSchema.timeoutMs`; external `AbortSignal` supported.
- URL joining/normalization prevents malformed paths when base URLs have trailing slashes.

## 5. Backend (`apps/server`)

- Fastify 5, TypeScript strict, ESM, standalone package.
- **Environment validation** with Zod via `parseEnvironment`: `NODE_ENV`, `HOST`, `PORT`, `LOG_LEVEL`, `CORS_ORIGINS` with documented defaults; invalid values fail fast listing all issues. Unknown host environment variables are ignored.
- **Structured logging** (Fastify/Pino) with configurable level and redaction of authorization/cookie headers.
- **Request IDs** for every request (valid incoming `x-request-id` reused; otherwise generated), echoed in the response header and error bodies.
- **Centralized error handling**: validation errors → 400 `VALIDATION_ERROR` with details; 404 → `NOT_FOUND`; ≥500 → generic `INTERNAL_ERROR` without leaking internal messages/stacks; every error body validated by `apiErrorResponseSchema`.
- **CORS**: disabled unless `CORS_ORIGINS` lists explicit http(s) origins (or `*`); no credentials.
- **Endpoints**:
  - `GET /health` → 200 health response contract; version matches package version; timestamp generated at request time.
  - `GET /api/v1/system/info` → 200 system info contract with real Node `process.version`, configured environment and capabilities; available capabilities reflect what actually exists; future capabilities are marked `"planned"`; no secrets or raw env values.
- **Graceful shutdown** on `SIGINT`/`SIGTERM` (`app.close()`, forced exit guard after 10 s); startup failure exits non-zero.
- **Optional `.env`** loaded via `process.loadEnvFile()` when present; `.env.example` documents all variables.
- **Tests**: health response validation, API error validation, health endpoint, system info endpoint, invalid environment configuration, plus request IDs, CORS behavior, centralized error handler and real-socket integration through the shared API client.

## 6. Desktop application (`apps/desktop`)

- Electron + React (TypeScript), built by electron-vite, packaged configuration by electron-builder.
- **Security model**:
  - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, no `<webview>`;
  - preload exposes only `window.narrativeDesktop` with three typed methods via `contextBridge`;
  - no filesystem or arbitrary IPC access in the renderer;
  - new windows denied, external navigation blocked, webview attachment prevented, CSP meta in HTML.
- **IPC contracts** defined in `@narrative/contracts`; main process clients use the shared API client; both success and error results validated against shared schemas; unexpected errors sanitized.
- **Configuration:** backend base URL from `NARRATIVE_API_BASE_URL` (default `http://127.0.0.1:3000`), not hardcoded throughout UI code.
- **UI:** identity/version/platform/runtime info from the main process, backend connection status (`Checking`/`Connected`/`Unavailable`), health and system info, Overview/System navigation, explicit error panel with Retry.
- **Build & packaging:** `electron-vite build` produces `out/main`, `out/preload`, `out/renderer`; `electron-builder` configuration prepares Windows NSIS, Linux AppImage and macOS DMG targets; unpacked packaging script works on the host OS; app is launchable in development.
- Document local platform limitations honestly (native installers/signing per OS).

## 7. Web application (`apps/web`)

- Standalone React 19 + Vite 8 + TypeScript strict SPA.
- Uses shared contracts and `NarrativeApiClient`.
- **Configurable backend URL**: `VITE_API_BASE_URL` at build time (falls back to browser origin), dev proxy for `/health` and `/api` to `NARRATIVE_DEV_API_TARGET` (default `http://127.0.0.1:3000`), timeout via `VITE_API_TIMEOUT_MS`. Localhost is never the only possible backend.
- **UI:** Narrative Platform identity, connection status, backend URL, health version/status/timestamp, System view with application/version/runtime/environment/capabilities, hash navigation (`#/overview`, `#/system`), loading state, error panel with kind/status/code/requestId and Retry, config-error state.
- **Tests:** config resolver unit tests; Playwright E2E against real server + production web build for success flow, navigation, and unreachable-backend failure/recovery.
- `vite build` output static in `dist/` with source maps.

## 8. Mobile application (`apps/mobile`)

- Expo SDK 58 + React Native + TypeScript strict, `registerRootComponent(App)` entry, no reference to missing image assets.
- Uses shared contracts and `NarrativeApiClient`.
- **Platform-aware backend URL resolver** (pure, unit-tested): explicit `EXPO_PUBLIC_API_BASE_URL` → web origin → Expo `hostUri` LAN host → Android emulator `10.0.2.2:3000` → iOS/other `127.0.0.1:3000`; `EXPO_PUBLIC_API_TIMEOUT_MS` validated.
- **UI:** header identity and connection badge, Overview/System tabs, identity, backend URL, health/system details, capabilities, loading state, error details (kind/status/code/requestId) and Retry, configuration error screen. Uses accessible roles/state on interactive controls.
- **Tooling:** Metro monorepo configuration; Expo app config declaring Android package and iOS bundle identifier; scripts for `start`, `android`, `ios`, `validate`, typechecking, linting, tests, and `expo export` for Android and iOS.
- No claim of device/emulator testing unless actually performed; native toolchain requirements are documented.

## 9. Configuration package (`@narrative/config`)

- `parseEnvironment(schema, source, { label? })` throws `EnvironmentValidationError` with `issues: { path, message }[]`; used by server tests and available to future services.
- Shared strict `tsconfig` presets (`strict`, `node`, `react`) meet: `strict`, `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `useUnknownInCatchVariables`, `forceConsistentCasingInFileNames`. No workspace disables these checks; type assertions are avoided in app/shared code (remaining narrow uses documented by tests where unavoidable).
- Shared ESLint flat config factory (`createConfig`, `nodeConfig`, `reactConfig`) using `@eslint/js`, `typescript-eslint` recommended, `eslint-config-prettier`, optional React Hooks; TypeScript strict-friendly rules; consistent ignores.
- Shared Prettier config re-exported at root.

## 10. Testing infrastructure (`@narrative/testing` and per-workspace tests)

- Deterministic contract-valid fixtures (`createHealthResponseFixture`, `createSystemInfoResponseFixture`, `createApiErrorFixture`, `createApiErrorResponseFixture`, fixed timestamp/version/capabilities); fixture tests assert schema validity.
- Required test coverage (Vitest):
  - health response validation;
  - API error validation;
  - health endpoint;
  - system info endpoint;
  - invalid environment configuration;
  - API client error handling (real local HTTP server);
  - web config resolution; mobile config resolution.
- Tests exercise real behavior rather than asserting mocks of the system under test; mocks/stubs are confined to isolated failure-injection cases (for example forcing `fetch` to reject with a network error) and `Fastify.inject` endpoint tests, while the integration suite uses a real TCP socket.
- Playwright E2E requires Chromium; `pnpm test:e2e` builds and launches the real server and built web app. If browser installation is unavailable, E2E is reported as not executed rather than passed.

## 11. CI requirements

`.github/workflows/ci.yml` in this root:

- **quality** matrix on `ubuntu-latest`, `windows-latest`, `macos-latest`: checkout, pnpm setup (version from `packageManager`), Node 24 with pnpm cache keyed on lockfile, `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm smoke:server`.
- **e2e** on `ubuntu-latest`: install, `playwright install --with-deps chromium`, `pnpm test:e2e`.
- **desktop-package** matrix on all three OSes: install, `pnpm package:desktop:dir` with `CSC_IDENTITY_AUTO_DISCOVERY=false`.
- Wrapper workflow at the outer Git repository root (`narrative-platform-ci.yml`) scoped to `narrative-platform/**`, since the current Git root is a parent folder.

## 12. Documentation requirements

- `README.md`: overview, requirements, quick start, workspace map, root commands, endpoints/contracts, configuration per app, testing, packaging, mobile notes, limitations, documentation index.
- `docs/architecture/PROJECT_FOUNDATION.md`: layers, boundaries, contracts, server/client architecture, security, config matrix, testing, CI, spec alignment, evolution.
- `docs/architecture/REPOSITORY_STRUCTURE.md`: tree, workspace responsibilities, dependency rules, generated artifacts, tooling config, root wrapper note.
- `docs/specifications/PROJECT_FOUNDATION_SPEC.md`: this specification.
- `docs/decisions/ADR-001-MONOREPO.md`, `ADR-002-CROSS-PLATFORM.md` (plus `ADR-003-VERSIONS-AND-MODULES.md`): decisions, rationale, alternatives, consequences, versions.
- `docs/specifications/TECHNICAL_IMPLEMENTATION_SPEC_V1_0.md`: alignment with the supplied v1.0 chapters without implementing future phases.
- Documentation must record known limitations truthfully and platform instructions (Windows/Linux/macOS/Android/iOS).

## 13. Acceptance criteria

1. `pnpm install` completes and produces a lockfile; a clean `--frozen-lockfile` install succeeds.
2. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` exit 0 from the root.
3. `pnpm smoke:server` exits 0 against the built server.
4. Starting the built/development server serves `/health` and `/api/v1/system/info` with contract-valid JSON (HTTP 200) and contract-valid error JSON for unknown routes (HTTP 404).
5. Web app (production build and/or dev) shows Connected status, real backend version and system info against the running server; E2E passes where Chromium is installed.
6. Desktop dev/build works; unpacked packaging succeeds on the host where attempted; renderer is sandboxed with narrow IPC bridge.
7. Mobile typecheck/tests and `expo export` for Android/iOS succeed in the host environment; native device/emulator execution is only claimed if actually performed.
8. All requirements in this document are either verified, or reported as not executed/blocked with the reason. No unexecuted check is reported as passing.

## 14. Known limitations / deferred

- No domain features, persistence, auth, realtime, AI/memory; no data model.
- No app icons/splash assets, code signing or auto-update; no store-ready native mobile binaries.
- Cross-platform CI workflows are authored but only locally executed checks on the development host are verified unless CI runs are observed.
- Windows is the local development host for this delivery; Linux/macOS native packaging and Android/iOS device execution require those environments.
