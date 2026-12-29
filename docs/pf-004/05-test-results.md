# PF-004 — Automated and Manual Test Results

Date: 2026-12-26

## 1. Automated results

| Check                                      | Command                                                                                                    | Result                                    |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Formatting                                 | `pnpm format:check`                                                                                        | PASS — all matched files formatted        |
| Web unit tests                             | `pnpm --filter @narrative/web test`                                                                        | PASS — 7 files, 61 tests                  |
| Web E2E                                    | `pnpm --filter @narrative/web test:e2e` (`vite build --mode e2e && playwright test`)                       | PASS — 11 files, 26 tests, 1.1m           |
| Mobile unit tests                          | `pnpm --filter @narrative/mobile test`                                                                     | PASS — 2 files, 14 tests                  |
| Mobile typecheck                           | `pnpm --filter @narrative/mobile typecheck`                                                                | PASS                                      |
| Mobile lint                                | `pnpm --filter @narrative/mobile lint`                                                                     | PASS                                      |
| Shared package tests                       | `pnpm --filter @narrative/shared test`                                                                     | PASS — 1 file, 15 tests                   |
| Server tests                               | `pnpm --filter @narrative/server test`                                                                     | PASS — 5 files, 43 tests                  |
| Storage suite (standalone)                 | `pnpm --filter @narrative/storage test`                                                                    | PASS — 7 files, 38 tests                  |
| Targeted PostgreSQL/PGlite (sequential)    | `pnpm --filter @narrative/storage exec vitest run tests/postgres tests/migrations/postgres --maxWorkers=1` | PASS — 2 files, 17 tests                  |
| Contracts tests (from forced turbo run)    | `pnpm --filter @narrative/contracts test` via turbo                                                        | PASS — 5 files, 43 tests                  |
| Desktop typecheck                          | `pnpm --filter @narrative/desktop typecheck`                                                               | PASS                                      |
| Desktop lint                               | `pnpm --filter @narrative/desktop lint`                                                                    | PASS                                      |
| Full workspace pipeline (final cached run) | `pnpm exec turbo run lint typecheck test build --concurrency=2`                                            | PASS — 51/51 tasks successful (37 cached) |

### E2E spec breakdown (26 tests)

- Existing foundation/VIS-001 specs: 19 tests across 9 files (`foundation`, `a-zero-home`, `b-studio`, `c-observatory`, `d-archive-runtime`, `e-settings-reference`, `f-api-states`, `g-responsive`, `h-accessibility`).
- New PF-004 update/archive spec: 3 tests across 1 file.
- New PF-004 personalization spec: 4 tests across 1 file.

### E2E coverage added for PF-004

- Edit + reload persistence for universe, world, character, location, story and relationship (including version increments and metadata preservation).
- Stale-version conflict handling: dialog stays open, conflict shown, no success toast, externally updated record retained.
- Archive flows for all six record types, story status-archive mapping, active-list exclusion, Archive Library archived visibility, cleared world context and reload persistence.
- Spanish switch, persistence, 23-route English-chrome scan, dialog translation, language restoration.
- Palette cycling across all four presets, computed CSS values, local storage and reload persistence, Obsidian restoration.
- Desktop 1440×900 and mobile 390×844 Spanish + alternate palette adaptation without horizontal overflow.

## 2. Observed test-run notes

- Three forced full runs (`--force --concurrency=2`, `--force --concurrency=2` retry, `--force --concurrency=1`) hit the existing 5-second timeout in `postgresql-migrations.test.ts:28` (`initializes a clean schema idempotently with triggers and constraints`) while running the full pipeline. The same storage suite passed standalone 38/38, and the targeted PostgreSQL/PGlite subset passed 17/17 with `--maxWorkers=1`.
- The final full `turbo` run succeeded 51/51 (37 cached, remaining executed), so the timeout is recorded as a test-environment/flake issue rather than a PF-004 product regression.
- `pnpm --filter @narrative/storage test:postgres` in default parallel mode also hit the same migration timeout once; the sequential rerun above passed 17/17.
- Vite build emits a non-failing chunk-size warning (e2e build JS ≈621.67 kB, CSS ≈67.90 kB). No code-splitting refactor was added in PF-004.

## 3. Manual/interactive verification performed

- Interactive Playwright browser audits were used across Home, Studio, Observatory, Archive and Settings routes, tabs, dialogs, forms, selectors, world context, palette/language switches, reload persistence, desktop and mobile viewport sizes.
- Earlier Electron smoke opened the desktop renderer against the real backend IPC path and showed Connected status with Overview/System navigation; this verified only the legacy shell.
- No destructive requests were made to the existing real backend on port 3000 or the existing Vite dev server on port 5173. All PF-004 E2E runs used isolated in-memory SQLite on port 3100 and preview on port 4173.

## 4. NOT EXECUTED / BLOCKED

| Check                                               | Status                         | Reason                                                                                                  |
| --------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Real PostgreSQL server test run                     | BLOCKED / NOT VERIFIED         | Only embedded PGlite is available locally; PGlite results are not a real PostgreSQL server verification |
| Native mobile emulator/device runtime               | NOT EXECUTED                   | No Android/iOS emulator or device harness was used; only unit/typecheck/lint/export build               |
| Desktop unified workspace runtime                   | NOT IMPLEMENTED / NOT EXECUTED | Desktop remains legacy Overview/System shell                                                            |
| Manual screen-reader sessions (NVDA/VoiceOver/JAWS) | NOT EXECUTED                   | No screen-reader harness in this environment                                                            |
| Automated axe/WCAG rule-engine scan                 | NOT EXECUTED                   | No axe dependency installed/added                                                                       |
| Additional browser engines (Firefox/WebKit)         | NOT EXECUTED                   | Playwright project configured for Chromium only                                                         |
| Browser 200% zoom / forced-colors mode              | NOT EXECUTED                   | Not part of automated Chromium suite                                                                    |

## 5. Test data and workspace safety

- Test fixtures are isolated to the Playwright-managed SQLite in-memory server.
- Real user data was not altered or deleted.
- No commits were created; changes remain in the working tree.
