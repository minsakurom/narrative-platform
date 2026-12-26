# Project Foundation Architecture

Status: implemented (PF-001)
Related: [Repository Structure](./REPOSITORY_STRUCTURE.md), [Project Foundation Specification](../specifications/PROJECT_FOUNDATION_SPEC.md), [ADR-001](../decisions/ADR-001-MONOREPO.md), [ADR-002](../decisions/ADR-002-CROSS-PLATFORM.md), [ADR-003](../decisions/ADR-003-VERSIONS-AND-MODULES.md)

## 1. Purpose and scope

Narrative Platform is intended to become a long-lived narrative creation and simulation product (system architecture, simulation engine, data model, AI/memory, platform clients, and testing/acceptance as described in the Technical Implementation Specification v1.0). PF-001 builds only the **project foundation** needed to evolve safely into those phases:

- a single TypeScript monorepo with reproducible installs, shared tooling and a clear dependency direction;
- shared **contracts** (TypeScript types + runtime Zod schemas) as the single source of truth for every boundary;
- an independent **Fastify backend** exposing versioned health and system-information endpoints;
- **web**, **desktop** and **mobile** clients that genuinely communicate with that backend and surface connected, loading and error states;
- automated tests, an end-to-end test and cross-platform CI;
- documentation of architecture, decisions, commands and limitations.

Out of scope for PF-001: narrative domain entities, persistence, authentication/authorization, realtime simulation transport, AI providers/memory, native store submission and production signing.

## 2. System context

```
                      ┌──────────────────────────────────────────────┐
                      │              packages/contracts              │
                      │  TS interfaces + Zod schemas (source of truth)│
                      └───────────────┬──────────────────────────────┘
                                      │ imported by
             ┌────────────────────────┼────────────────────────────┐
             ▼                        ▼                            ▼
   ┌──────────────────┐     ┌──────────────────┐        ┌───────────────────┐
   │  packages/shared │     │  packages/testing│        │  apps/server      │
   │ NarrativeApiClient│     │  valid fixtures  │        │ Fastify 5 + Zod   │
   └───────┬──────────┘     └──────────────────┘        └─────────┬─────────┘
           │ used by                                               │ serves
   ┌───────┴───────────────┬─────────────────┐                     │
   ▼                       ▼                 ▼                     ▼
┌─────────────┐   ┌─────────────────┐  ┌──────────────────┐   HTTP /health
│  apps/web   │   │  apps/desktop   │  │   apps/mobile    │   /api/v1/system/info
│ React + Vite│   │ Electron + React│  │ Expo + RN        │   (JSON contracts)
└─────────────┘   └─────────────────┘  └──────────────────┘
```

`packages/config` provides build-time tooling presets (tsconfig, ESLint, Prettier) to every workspace; it has no runtime dependency on `contracts`.

## 3. Dependency and boundary rules

1. **No circular workspace dependencies.** Current graph:
   - `contracts` → third-party only (`zod`)
   - `shared` → `contracts`, `zod`
   - `testing` → `contracts`
   - `config` → tooling (`eslint`, `typescript-eslint`, `zod` for env parsing helper; no workspace deps)
   - `server` → `contracts`, `config`, `fastify`, `@fastify/cors`, `zod`; dev-only `shared`, `testing`
   - `web` → `contracts`, `shared`, `react`, `react-dom`
   - `desktop` → runtime bundle includes `contracts` + `shared` (declared as devDependencies because Electron's runtime files are the self-contained `out/**` bundle)
   - `mobile` → `contracts`, `shared`, Expo/React Native
2. **Contracts are the boundary language.** Public payloads, API errors, runtime/system info, client configuration and desktop IPC results are defined once in `packages/contracts` and validated at runtime with Zod on both ends.
3. **One HTTP client implementation.** All clients use `NarrativeApiClient` from `packages/shared`, which only depends on standard `fetch`, `AbortController` and `URL`. No client re-implements response parsing or invents mock payloads.
4. **Clients are thin.** UI code never hardcodes backend responses; it renders validated results or explicit failures. Backend URLs come from configuration.
5. **Server is independent.** The server does not import React, Electron, Expo or client code; clients depend on the server's published HTTP contracts, not on its internals. Tests may use `@narrative/shared` to exercise the real wire format; this is a devDependency only.

## 4. Contracts (`packages/contracts`)

Files: `src/constants.ts`, `src/common.ts`, `src/health.ts`, `src/errors.ts`, `src/runtime.ts`, `src/configuration.ts`, `src/desktop-ipc.ts`, `src/index.ts`.

Key exports:

- **Constants:** `APPLICATION_NAME = "narrative-platform"`, `API_VERSION = "v1"`, `API_PREFIX = "/api/v1"`, `API_ROUTES = { health: "/health", systemInfo: "/api/v1/system/info" }`, `CONTRACT_VERSION = "0.1.0"`.
- **Health:** `healthResponseSchema` / `HealthResponse` — strict object `{ status: "ok", application: "narrative-platform", version, timestamp }`; timestamp must be an ISO datetime with offset.
- **Errors:** `apiErrorSchema` `{ code, message, details?, requestId }`, `apiErrorResponseSchema` `{ error }`, `API_ERROR_CODES`, and `CLIENT_ERROR_KINDS` (`config`, `network`, `timeout`, `http`, `contract`, `aborted`).
- **Runtime/system info:** `runtimeInfoSchema`, `capabilitySchema` (`id`, `name`, `status: "available" | "planned"`, `description`), `systemInfoResponseSchema` `{ application, version, runtimeVersion, environment, capabilities }`.
- **Client config:** `clientConfigSchema` — `apiBaseUrl` must be an `http(s)` URL; `timeoutMs` integer 100–120000, default 10000 (`DEFAULT_REQUEST_TIMEOUT_MS`). Exports input/output types separately (`ClientConfigInput` vs `ClientConfig`) because of the default.
- **Desktop IPC:** `DESKTOP_IPC_CHANNELS` (`narrative:app:info`, `narrative:backend:health`, `narrative:backend:system-info`), `createIpcResultSchema`, `desktopAppInfoSchema`, `desktopAppInfoResultSchema`, `desktopHealthResultSchema`, `desktopSystemInfoResultSchema`, `DesktopIpcError`, `DesktopIpcResult<T>` and the `DesktopBridge` interface.

All object schemas use `z.strictObject`, so unexpected fields fail validation rather than being silently dropped.

## 5. Shared runtime (`packages/shared`)

- **`ApiClientError`** normalizes every failure with a discriminated `kind`, optional HTTP status, API error code, parsed `ApiError` and details:
  - `config`: invalid client configuration or missing fetch implementation;
  - `network`: fetch failed before a response (unreachable host, connection reset);
  - `timeout`: configured timeout elapsed (via `AbortController`);
  - `aborted`: caller signal aborted;
  - `http`: non-2xx response; if body matches `ApiErrorResponse`, the API code/message/requestId are preserved, otherwise a generic `Request failed with HTTP <status>` is produced;
  - `contract`: 2xx response that is empty, non-JSON, or violates the expected Zod schema.
- **`NarrativeApiClient`** (`createNarrativeApiClient`) exposes `getHealth()` and `getSystemInfo()`, timeout handling and external abort support. Base URLs are normalized and paths joined safely (`joinApiUrl`, `normalizeBaseUrl`).

## 6. Backend (`apps/server`)

### 6.1 Composition

- `src/config.ts`: `serverEnvironmentSchema` + `loadServerConfig(source)` using `parseEnvironment` from `@narrative/config/env`. Invalid configuration throws `EnvironmentValidationError` listing every failing variable. CORS entries are validated and normalized to bare `http(s)` origins (`*` allowed explicitly).
- `src/version.ts`: reads the server package version from `package.json` (works from both `src` under tsx/Vitest and `dist`).
- `src/app.ts`: `buildApp({ config, logger?, version? })` builds a Fastify instance without listening, which keeps tests fast and lets the entrypoint own process concerns.
- `src/index.ts`: loads `.env` if present (ignoring `ENOENT`), validates env, builds the app, installs `SIGINT`/`SIGTERM` handlers with a 10-second forced-exit timer, and starts listening.

### 6.2 Request lifecycle

1. Fastify assigns a request ID (`genReqId`): a client `x-request-id` matching `^[A-Za-z0-9._:-]{1,128}$` is reused, otherwise `crypto.randomUUID()` is generated.
2. An `onRequest` hook writes `x-request-id` to the response.
3. Optional `@fastify/cors` (registered only when `CORS_ORIGINS` is non-empty) applies an explicit origin allow-list (or `*`), methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, `credentials: false`, `maxAge: 600`.
4. Routes validate and parse responses through shared schemas:
   - `GET /health` → `healthResponseSchema` (HTTP 200).
   - `GET /api/v1/system/info` → `systemInfoResponseSchema` with real `process.version`, configured environment and the capability list (implemented `api.rest`, `api.request-tracing`, `api.cors`; `simulation.runtime` became `available` in PF-003; `realtime.websocket` remains planned).
5. Unknown routes → `setNotFoundHandler` returns HTTP 404 with `{ error: { code: "NOT_FOUND", message, requestId } }`, validated by `apiErrorResponseSchema`.
6. `setErrorHandler` centralizes failures:
   - Fastify validation errors → 400 `VALIDATION_ERROR` with `details`;
   - 404 → `NOT_FOUND`; 503 → `SERVICE_UNAVAILABLE`; other 4xx → `BAD_REQUEST`;
   - anything ≥ 500 → `INTERNAL_ERROR` with a generic message (never the internal error message or stack); internal errors are logged with the error object, 4xx at `warn`.
7. Logging: Fastify's structured Pino logger at the configured level, redacting `authorization` and `cookie` request headers. `bodyLimit` is 1 MiB.

Configuration errors fail startup before the socket opens, so a misconfigured server never serves traffic.

## 7. Web (`apps/web`)

- **Config:** `src/config.ts` (`resolveWebConfig(env, browserOrigin)`) validates `VITE_API_BASE_URL` and `VITE_API_TIMEOUT_MS` via `clientConfigSchema`. Blank values are unset. With no explicit base URL it falls back to `window.location.origin`, enabling same-origin deployments; localhost is never the only option.
- **Bootstrap:** `src/api.ts` creates the API client and converts configuration failures into an error state rendered by `App`.
- **Connection hook:** `useBackendConnection(client)` calls `getHealth` and `getSystemInfo` in parallel with an `AbortController`, cleans up on unmount, and maps failures with `toConnectionFailure`. A `refresh()` action retries.
- **UI:** header identity + connection badge (`Checking`/`Connected`/`Unavailable`/`Not configured`), hash navigation (`#/overview`, `#/system`), Overview card (application identity, backend version, backend URL, health, timestamps), System card (application, version, runtime, environment, capability list with `available`/`planned` pills), error panels exposing kind/status/code/requestId with **Retry connection**.
- **Build/dev:** React 19 + Vite 8. Development proxy `/health` + `/api` → `NARRATIVE_DEV_API_TARGET` (default `http://127.0.0.1:3000`). Production build is static files in `apps/web/dist` with source maps.

## 8. Desktop (`apps/desktop`)

### 8.1 Process model and security

- **Main process** (`src/main/index.ts`): owns the window, the single-instance lock and the `NarrativeApiClient`. Backend URL comes from `NARRATIVE_API_BASE_URL` (default `http://127.0.0.1:3000`). Failures are logged as structured JSON lines (`scope: "desktop-main"`, event name, error details).
- **Preload** (`src/preload/index.ts`): exposes `window.narrativeDesktop` via `contextBridge` with exactly three functions; no raw `ipcRenderer`, no Node APIs.
- **Renderer** (`src/renderer`): React UI bundled by `electron-vite`. No direct network calls to the backend.
- **BrowserWindow hardening:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `webviewTag: false`; `setWindowOpenHandler` denies new windows; `will-navigate` blocks navigation away from the loaded UI; `will-attach-webview` is prevented both on the window and at the `web-contents-created` level.
- **Content Security Policy:** production HTML restricts `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `frame-src 'none'`, `base-uri 'none'`, `form-action 'none'` (inline styles are allowed for React style handling; connections are allowed to self and local dev websockets for HMR).

### 8.2 IPC contract

Channels are constants in `@narrative/contracts`. Each handler returns a `DesktopIpcResult<T>` discriminated union:

- `{ ok: true, data: T }` or
- `{ ok: false, error: { kind, message, status?, code? } }`.

The main process validates both branches with the shared Zod schemas (`desktopAppInfoResultSchema`, `desktopHealthResultSchema`, `desktopSystemInfoResultSchema`) before returning; `ApiClientError` fields are preserved; unexpected errors become a generic `unexpected` error. `getAppInfo` returns `{ application, version, platform, arch, electronVersion, chromeVersion, nodeVersion, backendBaseUrl }` from Electron/Node runtime values.

The renderer hook `useDesktopBackend` requests all three channels with `Promise.all`, handles malformed/missing bridge cases and exposes `refresh`. UI views mirror the web app (Overview/System), with an additional runtime panel showing desktop version, host platform, Electron, Chromium and Node versions.

### 8.3 Build and packaging

- `electron-vite` builds `out/main` (CJS), `out/preload` (CJS) and `out/renderer` (static assets). Workspace packages `@narrative/contracts` and `@narrative/shared` are bundled into the main process, so the packaged app does not need workspace `node_modules`.
- `electron-builder.yml`: app id `com.narrativeplatform.desktop`, product name `Narrative Platform`, `asar: true`, files `out/**/*` + `package.json`, targets — Windows NSIS (x64), Linux AppImage (x64), macOS DMG (x64 + arm64).
- Scripts: `dev`, `build`, `preview`, `typecheck`, `package:dir`, `package:win`, `package:linux`, `package:mac`; root helper `pnpm package:desktop:dir`.

## 9. Mobile (`apps/mobile`)

- **Entry:** `index.ts` calls `registerRootComponent(App)`. `app.json` identifies `Narrative Platform` (`slug: narrative-platform`, iOS bundle id and Android package `com.narrativeplatform.mobile`, portrait, dark UI, new architecture enabled). No image assets are referenced because none are bundled yet.
- **Metro:** `metro.config.js` extends Expo's default config, watches the monorepo root and adds workspace `node_modules` paths so pnpm-linked workspace packages resolve.
- **Configuration resolver (pure):** `src/config/resolve-config.ts` implements `extractExpoHost` and `resolveMobileConfig({ env, platform, hostUri, webOrigin })`:
  1. explicit `EXPO_PUBLIC_API_BASE_URL` (trimmed, non-empty) wins;
  2. web platform uses the browser origin;
  3. otherwise, if Expo's `hostUri` names a non-loopback host (LAN IP), use `http://<host>:3000`;
  4. Android → `http://10.0.2.2:3000`; iOS/other → `http://127.0.0.1:3000`.
     The result is validated by `clientConfigSchema`, including timeout parsing.
- **Runtime wiring:** `src/config/index.ts` reads `process.env.EXPO_PUBLIC_*`, `Constants.expoConfig?.hostUri` and `Platform.OS`; `src/api/client.ts` creates the shared `NarrativeApiClient` or returns a configuration error. `useBackendConnection` mirrors the web hook. `App.tsx` renders a header identity + status badge, Overview/System tabs (pressables with accessibility roles/state), shared screens/cards, scalar error details and Retry.
- **Build/verify:** `pnpm --filter @narrative/mobile build` runs strict typecheck and `expo export` for Android and iOS into `dist/android` and `dist/ios` (JS bundles + assets; native binaries are not produced). `start`, `android`, `ios` wrap the Expo CLI. The pure resolver is covered by Vitest.

## 10. Configuration and environment summary

| Surface | Mechanism                                                                  | Validation                         | Failure behavior                            |
| ------- | -------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------- |
| Server  | `process.env` + optional `.env` via `process.loadEnvFile()`                | Zod (`serverEnvironmentSchema`)    | `EnvironmentValidationError`, non-zero exit |
| Web     | `import.meta.env.VITE_*` (dev proxy uses shell `NARRATIVE_DEV_API_TARGET`) | `clientConfigSchema`               | Configuration error screen                  |
| Desktop | `process.env.NARRATIVE_API_BASE_URL` in main process                       | `clientConfigSchema` in API client | IPC error with `kind: "config"`             |
| Mobile  | `process.env.EXPO_PUBLIC_*`, `Constants.expoConfig.hostUri`, `Platform.OS` | `clientConfigSchema`               | Configuration error screen                  |

## 11. Testing strategy

- **Contract tests** prove the shared schemas accept valid data and reject malformed data (health, API errors, config, runtime, IPC).
- **Env validation tests** cover defaults, overrides, unknown variable isolation, multiple errors and every invalid field.
- **Server endpoint tests** use Fastify `inject` (no real socket) for deterministic endpoint/error/CORS/request-id behavior; one suite listens on a real `127.0.0.1` ephemeral port and calls it through the shared client to prove wire compatibility.
- **API client tests** use a real local HTTP server (`node:http`) plus small stubs only where needed (fetch refusal) to cover real parsing, error mapping, timeouts and abort semantics. No test replaces server data with fabricated fixtures except contract/fixture unit tests (`packages/testing`).
- **Client configuration tests** cover explicit URLs, same-origin fallback, blank values, timeouts, platform defaults and invalid config.
- **E2E** (Playwright, Chromium): builds the production web bundle pointing at the built server on a dedicated port and asserts real UI against the real server, including a blocked-request failure state and recovery on retry.
- **Smoke script:** boots the built server process on a free port and asserts health, system info, request IDs and 404 contract.
- **CI** (`.github/workflows/ci.yml`): quality matrix (Ubuntu/Windows/macOS) runs install (frozen lockfile), lint, typecheck, test, build all workspaces and `smoke:server`; E2E runs on Ubuntu; unpacked desktop packaging runs on all three OSes with `CSC_IDENTITY_AUTO_DISCOVERY=false`.

## 12. Alignment with the Technical Implementation Specification v1.0

PF-001 implements the foundation implied by the platform specification and deliberately defers domain scope. See [TECHNICAL_IMPLEMENTATION_SPEC_V1_0.md](../specifications/TECHNICAL_IMPLEMENTATION_SPEC_V1_0.md) for the chapter mapping. In short:

- **01 System Architecture:** monorepo boundaries, shared contracts, independent backend and typed client communication are in place; simulation engine, realtime transport and persistence remain future work.
- **02 Engine Specification:** only descriptive `planned` capability markers exist; no engine code is implemented.
- **03 Data Model:** no domain schemas/entities/tables exist yet; Zod contract conventions are ready to host them.
- **04 AI and Memory:** not implemented; no provider abstractions are introduced prematurely.
- **05 Platform Specification:** web, desktop and mobile clients exist with shared identity, status, system info, navigation, configurable backend addresses and error handling; desktop secure IPC and mobile platform-aware addressing are established.
- **06 Testing and Acceptance:** real unit/integration/E2E/smoke verification and cross-platform CI exist for the foundation; acceptance suites for future phases will extend them.

## 13. Evolution guidelines

- Add new API endpoints under `/api/v1` with request/response schemas in `packages/contracts`, client methods in `packages/shared`, server routes and tests. Keep errors as `ApiErrorResponse`.
- Add domain packages under `packages/*` (for example engine, data, ai) with acyclic dependencies pointing toward contracts; never import app code from packages.
- Keep platform-specific transport logic at the edges (Electron main/IPC, mobile config resolver, Vite env) so shared code stays runtime-agnostic.
- Any new environment variable must be added to the owning Zod schema, `.env.example`, tests and documentation.
- Update ADRs for architectural changes and keep the capability list truthful about what is implemented.
