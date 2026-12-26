# ADR-002: Cross-Platform Application and Contract Strategy

- Status: Accepted
- Date: 2026-12-24
- Deciders: Narrative Platform engineering
- Related: ADR-001 (monorepo), ADR-003 (versions and modules)

## Context

Narrative Platform must present a consistent foundation on three very different runtimes:

- **Web:** browser app served from static files or a dev server, subject to same-origin policy and CORS.
- **Desktop:** Electron with a Node.js main process and Chromium renderer. Loading remote/local content with Node integration is a well-known security risk; renderers must be treated as untrusted UI.
- **Mobile:** React Native via Expo, where the backend reachable from an Android emulator (`10.0.2.2`), iOS simulator (`127.0.0.1`), physical device on a LAN (host computer's IP) or a deployed environment differs, and where no Node APIs exist.

All clients need the same identity, health, system information, connection status, error semantics and backend contracts without duplicating logic or hardcoding `localhost` as the only backend target.

## Decision

### 1. One contract surface for every boundary

Define all wire and IPC shapes in `@narrative/contracts` as Zod strict schemas with exported TypeScript types. Both producers and consumers validate at runtime:

- Server validates outgoing payloads and error responses.
- `NarrativeApiClient` validates every 2xx body and recognizes the standard API error envelope before validating arbitrary HTTP failures.
- Electron main validates IPC results (`DesktopIpcResult<T>`) before returning them; the preload exposes only typed convenience functions.
- Invalid payloads become explicit `contract` errors (HTTP) or sanitized IPC errors, never uncontrolled UI state.

### 2. One framework-agnostic API client

`NarrativeApiClient` in `@narrative/shared` uses only `fetch`, `AbortController` and `URL`. It handles URL joining, timeouts, external cancellation, JSON parsing, contract validation and error normalization (`ApiClientError` with `kind` = `config` / `network` / `timeout` / `http` / `contract` / `aborted`). It runs unchanged in browsers, the Electron main process and React Native.

### 3. Client-specific transport and configuration

- **Web (React + Vite):**
  - `resolveWebConfig` reads `VITE_API_BASE_URL` (build-time) and falls back to `window.location.origin`, supporting same-origin deployment while allowing a separate API origin. `VITE_API_TIMEOUT_MS` is validated.
  - Development uses a Vite proxy for `/health` and `/api` to `NARRATIVE_DEV_API_TARGET` (default `http://127.0.0.1:3000`), avoiding CORS preflight during local development.
  - Cross-origin production calls rely on explicit server `CORS_ORIGINS` (no wildcard-by-default; credentials disabled).
  - Client calls the backend directly from the browser through the shared client.
- **Desktop (Electron + React):**
  - The **main process** owns the `NarrativeApiClient`; backend base URL comes from `NARRATIVE_API_BASE_URL` (default `http://127.0.0.1:3000`).
  - The **preload** exposes `window.narrativeDesktop` via `contextBridge` with only three functions: `getAppInfo`, `getBackendHealth`, `getBackendSystemInfo`.
  - IPC channels (`narrative:app:info`, `narrative:backend:health`, `narrative:backend:system-info`) and result schemas are constants/contracts shared with the renderer typings.
  - The renderer is sandboxed (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`), has no direct network/Node/filesystem access, denies new windows, blocks external navigation and webview attachment, and runs under a restrictive CSP.
  - This avoids browser CORS/file-origin issues, keeps backend access policy in one privileged place, and ensures credentials/secrets never enter the renderer.
- **Mobile (Expo + React Native):**
  - `resolveMobileConfig` is a pure function (unit-tested with Vitest) taking environment values, `Platform.OS`, Expo `hostUri` and optional web origin. Priority: explicit `EXPO_PUBLIC_API_BASE_URL` → web origin → Expo dev-server LAN host (`http://<host>:3000`) → Android emulator `http://10.0.2.2:3000` → iOS/other `http://127.0.0.1:3000`. Timeout comes from `EXPO_PUBLIC_API_TIMEOUT_MS` and is validated by `clientConfigSchema`.
  - Runtime wiring in `src/config/index.ts` reads Expo constants/environment; configuration failures render a configuration error screen.
  - Metro is configured for the pnpm monorepo (`watchFolders` at repository root, workspace `node_modules` paths).
  - Expo config declares Android package and iOS bundle identifier `com.narrativeplatform.mobile`.

### 4. Shared UI behavior, platform-native rendering

Each client implements the same information architecture (Overview + System, application identity, backend status `Checking`/`Connected`/`Unavailable`, health version/status, system runtime/environment/capabilities, explicit error panel with kind/status/code/requestId and Retry) using its platform's primitives: semantic HTML and hash routing on web, local state navigation in Electron, and React Native `Pressable`/`ScrollView` with accessibility roles/state on mobile. Styling is shared visually (dark violet palette) through duplicated platform CSS/StyleSheet tokens rather than a cross-platform UI framework, avoiding premature dependency weight.

### 5. Truthful connection UX

Clients never show fake connected data. Initial state is `Checking`; only validated responses from the real backend produce `Connected`; any configuration, network, timeout, HTTP or contract failure produces `Unavailable` plus actionable diagnostics and Retry. The E2E suite explicitly tests an aborted health request and recovery after unblocking.

## Alternatives considered

1. **Renderer fetches backend directly in Electron with Node integration disabled.** Technically possible for `http://` backends (with CSP `connect-src` and CORS), but it spreads network/error policy into the untrusted renderer, complicates per-environment configuration, and makes it harder to keep privileged concerns out of renderer. Main-process IPC keeps a single validated boundary.
2. **GraphQL or tRPC as the shared contract layer.** Rejected for the foundation: Fastify REST + Zod is simpler, has no codegen step, and the future specification is endpoint/module oriented. Zod schemas already provide end-to-end runtime validation.
3. **Sharing React components across web and mobile via React Native Web.** Rejected for PF-001: adds bundler/config complexity and constraints across Vite, Electron and Expo for only a few foundation screens; shared logic lives in packages while views stay platform-native.
4. **One backend URL constant with platform branches in UI code.** Rejected: configuration belongs at startup boundaries (env + pure resolvers) so builds/deployments can target any backend and tests can cover the rules without device emulation.
5. **Mock service worker / fixture mode instead of a real backend.** Rejected: the foundation must prove real client↔server communication. Fixtures are limited to contract unit tests in `@narrative/testing`.

## Consequences

Positive:

- One change to contracts or API client propagates to every client.
- Desktop security posture is strong: renderer has only three validated capabilities, no Node/fs, strict CSP and navigation lockdown.
- Backend addresses are never hardcoded to a single localhost assumption: web supports same-origin or build-time API origin, desktop uses env, mobile derives LAN/emulator addresses or explicit URL.
- Failure semantics are consistent and testable across platforms (`ApiClientError.kind`).

Trade-offs and obligations:

- Desktop backend logic lives in the main process; new backend calls require adding a preload/IPC channel and contract, which is intentional friction.
- Electron workspace dependencies are bundled into `out/main`; they are listed as devDependencies, so adding a new runtime dependency requires ensuring electron-vite bundles it (or explicitly adjusting packaging).
- Mobile physical-device development assumes the backend listens on an address reachable over LAN (bind `HOST=0.0.0.0` or use `EXPO_PUBLIC_API_BASE_URL`); default loopback binding works for simulators/emulators and local web.
- CSP and browser security headers must be revisited when adding remote content, fonts or websockets.
- Three UI implementations exist for the same information architecture; shared visual tokens are manual until a design system is justified.
