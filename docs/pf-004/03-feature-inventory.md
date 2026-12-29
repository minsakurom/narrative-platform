# PF-004 — Verified, Pending and Not-Implemented Inventory

Date: 2026-12-26

Classification key: 1 Funciona correctamente · 2 Funciona parcialmente · 3 No funciona · 4 No implementado · 5 No verificable.

## 1. Verified working

| Capability                                                                                                              | Class                  | Evidence                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| Web shell, global navigation, section navigation, world context, route restoration                                      | 1                      | Existing VIS-001 E2E + responsive/accessibility specs, PF-004 desktop/mobile adaptation E2E |
| Home zero state, real data summaries and environment entry links                                                        | 1                      | `vis-001-a-zero-home.spec.ts`, existing E2E                                                 |
| Studio create/read/select/edit/archive for universes, worlds, stories, characters, locations                            | 1                      | `vis-001-b-studio.spec.ts`, `vis-001-pf004-update-archive.spec.ts`                          |
| Observatory relationships create/read/edit/archive; timeline, events, analysis, simulations surfaces                    | 1                      | `vis-001-c-observatory.spec.ts`, PF-004 edit/archive E2E                                    |
| Archive Library (including archived records), Versions (current version only), event history, sessions/runtime/recovery | 1 (revision history 4) | `vis-001-d-archive-runtime.spec.ts`, PF-004 archive E2E                                     |
| Settings Appearance (palette + language), Density, Navigation, Workspace, Accessibility, Component reference            | 1                      | `vis-001-e-settings-reference.spec.ts`, PF-004 personalization E2E                          |
| Spanish/English UI chrome and dialog translations with persistence                                                      | 1                      | 23-route scan, dialog/mobile/desktop E2E, web i18n unit tests, mobile i18n unit test        |
| Palette presets Obsidian (default), Basalt, Umber, Tide and persistence                                                 | 1                      | `design-tokens.test.ts`, computed-style E2E for all four presets                            |
| Real persistence across reload for SQLite-backed API data and web preferences/context                                   | 1                      | PF-004 update/archive E2E asserts API + reload; existing persistence tests                  |
| Stale write rejection and error/retry/no-success behavior                                                               | 1                      | PF-004 conflict E2E, `vis-001-f-api-states.spec.ts`, `outcomes.test.ts`                     |
| Responsive Chromium layouts at tested widths (1440, 1100, 820, 620, 390) with no overflow                               | 1                      | `vis-001-g-responsive.spec.ts`, PF-004 palettes + Spanish E2E at 1440 and 390               |
| Automated keyboard/focus/dialog/tabs/tooltips/reduced-motion behavior                                                   | 1                      | `vis-001-h-accessibility.spec.ts`                                                           |
| Legacy Overview/System web routes and backend health/system info                                                        | 1                      | `foundation.spec.ts`, server tests                                                          |
| Server/contracts/domain/shared/storage automated tests                                                                  | 1                      | See `05-test-results.md`                                                                    |

## 2. Implemented in source, pending runtime verification

| Capability                                                        | Class                                        | Current state                                                                                                                                                                     | Remaining verification/work                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile Expo workspaces (Home/Studio/Observatory/Archive/Settings) | 5 (runtime)                                  | Source screens, shared API client, themes, i18n, preferences/context, adaptive bottom nav/side rail implemented; 14 unit tests, typecheck, lint and Android/iOS export build pass | Run on Android/iOS emulator or physical device; verify navigation, API CRUD, reload/persistence, theming and Spanish; add device E2E. Native persistent storage adapter is also needed because `localStorage` is not guaranteed in React Native and the current fallback is in-memory |
| Desktop legacy shell                                              | 1 for legacy shell / 4 for unified workspace | Electron shell builds and opens with real backend IPC health/system info                                                                                                          | Port unified workspaces/design system to desktop renderer and verify packaging/runtime                                                                                                                                                                                                |
| Real PostgreSQL server                                            | 5                                            | PostgreSQL repositories/migrations tested only through embedded PGlite                                                                                                            | Start a real PostgreSQL instance in CI or local infrastructure and run `test:postgres` against it                                                                                                                                                                                     |
| Manual accessibility and extra engines                            | 5                                            | Automated Chromium keyboard/focus/motion checks pass                                                                                                                              | Manual screen-reader pass (NVDA/VoiceOver), axe/WCAG rule engine, forced-colors, 200% zoom, Firefox/WebKit                                                                                                                                                                            |

## 3. Not implemented (no supporting contract or separate workstream)

| Capability                                             | Class | Reason                                                                                                                      |
| ------------------------------------------------------ | ----- | --------------------------------------------------------------------------------------------------------------------------- |
| Revision history / version diffs in Archive → Versions | 4     | No backend endpoint/contract; UI honestly shows current versions only                                                       |
| Server-side full-text search and analytics             | 4     | No backend search/analytics endpoints; current filters/analysis are derived from loaded pages                               |
| Realtime publication/delivery channels                 | 4     | Backend reports `realtime.websocket` planned and no realtime channels are configured; UI displays honest publication counts |
| Authentication/authorization roles and policies        | 4     | No auth contracts/rules in backend; existing HTTP actor retained                                                            |
| `Systems` workspace/domain                             | 4     | Unsupported by backend contract; intentionally omitted                                                                      |
| Unified desktop VIS-001 workspace                      | 4     | Dedicated cross-platform port not completed                                                                                 |
| Native mobile persistent preference storage adapter    | 4     | Not currently wired; in-memory fallback only on runtimes without `localStorage`                                             |

## 4. Data and safety status

- Real user data on the existing port-3000 backend was not modified or deleted.
- All PF-004 E2E data was created in isolated in-memory SQLite on port 3100 and served through preview on port 4173.
- No demo/mock narrative records were added to production views; empty and error states render from real API results.
