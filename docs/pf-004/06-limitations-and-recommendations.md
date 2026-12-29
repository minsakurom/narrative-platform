# PF-004 — Known Limitations and Future Recommendations

Date: 2026-12-26

## 1. Blocked or unverified environments

1. **Real PostgreSQL server verification (blocked).**
   - Only SQLite and embedded PGlite were exercised. PGlite tests validate adapter/migration logic but are not a substitute for a real PostgreSQL server.
   - Recommendation: add a CI job/service container with real PostgreSQL and run `pnpm --filter @narrative/storage test:postgres` against it.

2. **Native mobile runtime (not verified).**
   - Expo source implements Home/Studio/Observatory/Archive/Settings with shared contracts/client, palette/density, localization and preferences context, and typecheck/lint/unit/export builds pass.
   - No Android/iOS emulator or physical-device interaction was executed.
   - `defaultMobileStorage()` uses `localStorage` when present and falls back to in-memory storage. React Native native builds do not reliably provide `localStorage`, so preferences/context may not persist across app restarts.
   - Recommendation: add a native persistent storage adapter (e.g. AsyncStorage/MMKV/Expo storage), then run device E2E (Detox/Maestro or equivalent) covering CRUD, archive, sessions, Spanish, palettes, reload/persistence and error recovery.

3. **Desktop unification (not implemented).**
   - `apps/desktop` still exposes only the legacy Overview/System IPC shell, not the VIS-001 workspaces, palettes, navigation or preferences.
   - Recommendation: port the shared design tokens, i18n, preference model and workspace shell/views to the Electron renderer while keeping backend access through the existing validated IPC or HTTP client. Add Electron E2E smoke/CRUD coverage.

4. **Parallel test-run PGlite timeout (test infrastructure).**
   - Embedded PGlite migration tests intermittently exceed the 5s timeout under turbo/parallel load. Standalone storage suite and sequential targeted PGlite tests pass.
   - Recommendation: increase the migration test timeout or serialize PGlite test files/workers; do not report PGlite as real PostgreSQL.

## 2. Backend capability gaps (do not fabricate in UI)

- **Revision history / diffs:** no endpoint/contract exists. Archive → Versions currently shows current versions only and states revision history is unavailable. Recommendation: add revision/audit endpoints and contracts before exposing history UI.
- **Server-side search/analytics:** no endpoints exist; current filtering/analysis is derived from loaded pages (limit ≤100). Recommendation: add paginated search/query and analytics contracts if datasets grow.
- **Realtime publication:** backend reports no configured realtime channel; runtime publication reports are honestly shown as zero delivered/failed/pending. Recommendation: implement and verify a real delivery contract/channel before showing realtime success states.
- **Authentication/authorization:** backend uses the existing HTTP actor; no auth rules or UI were added. Recommendation: define identity/RBAC contracts first, then add login/session handling across clients.
- **Systems domain:** unsupported by backend contracts and intentionally omitted from Studio. Add contracts/domain support before exposing UI.

## 3. Cross-platform consistency

- Web and mobile currently maintain separate i18n dictionaries and palette constants. Risk: future label/theme drift.
- Recommendation: extract shared framework-agnostic design tokens, palette definitions and translation catalogs into a shared package consumed by web, mobile and desktop.
- Desktop/mobile should reuse navigation/context semantics and persistence keys where appropriate, with platform-specific storage adapters.
- Mobile currently displays raw backend event type identifiers like web data tables; if product wants localized event names, add a contract-level localized label/type mapping rather than translating identifiers ad hoc.

## 4. Accessibility, visual and quality follow-ups

- Run a manual screen-reader pass (NVDA/VoiceOver), add axe/WCAG automated checks, and verify forced-colors and 200% zoom.
- Extend Playwright to Firefox and WebKit plus real mobile viewport/device profiles where available.
- Bundle approved font binaries (Manrope/Literata/IBM Plex Mono) with proper licensing; current stacks use documented local fallbacks.
- Address the non-failing Vite chunk-size warning (~622 kB JS in e2e build) with route/code splitting.
- Keep raw color literals restricted to token files and continue computed-style tests for palette regressions.
- Add persistent mobile preference/context storage and backup/restore behavior if users expect cross-device continuity.

## 5. Current completion statement

The web application is functionally complete for the audited scope: routes, CRUD, edit/archive, session runtime/recovery, error states, Spanish/English chrome, palette presets, responsive Chromium behavior and persistence are backed by real contracts/SQLite verification and passing tests. This report does **not** claim real PostgreSQL server verification, native mobile device verification, desktop VIS-001 parity, manual screen-reader verification or features that lack backend contracts.
