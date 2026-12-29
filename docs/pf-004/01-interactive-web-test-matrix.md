# PF-004 — Interactive Web Test Matrix

Date: 2026-12-26

## Classification key

| Code | Classification         |
| ---- | ---------------------- |
| 1    | Funciona correctamente |
| 2    | Funciona parcialmente  |
| 3    | No funciona            |
| 4    | No implementado        |
| 5    | No verificable         |

## Test environment and method

- Browser: Chromium through Playwright, one worker.
- Backend: real Fastify server with isolated in-memory SQLite on `127.0.0.1:3100`.
- Frontend: production-style `vite build --mode e2e` served by preview on `127.0.0.1:4173`.
- No real user data was modified. The existing backend on port 3000 and Vite on port 5173 were not used for destructive tests.
- Controls were exercised through roles/labels, real navigation, real dialogs, real API calls and persistence reloads. Assertions check DOM state, API records, toast/error text, computed styles, localStorage and reload persistence.
- Existing VIS-001/PF-003 E2E coverage plus PF-004 specs:
  - `vis-001-pf004-update-archive.spec.ts` (3 tests)
  - `vis-001-pf004-personalization.spec.ts` (4 tests)
  - total E2E: 26 tests across 11 spec files.

## Matrix — shell, navigation and workspace context

| Route / control                              | Interaction tested                                                                                                                               | Result                                         | Class |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | ----- |
| Shell global navigation                      | Home, Studio, Observatory, Archive, Settings links navigate to real hash routes; active state updates                                            | Works in Chromium at desktop and mobile widths | 1     |
| Skip link and landmarks                      | Keyboard skip/focus, labelled landmarks, focus-visible and dialogs                                                                               | Covered by accessibility E2E                   | 1     |
| Workspace world selector                     | Lists real worlds, selects a world, clears world, disables/redirects context-dependent sections when no world selected                           | Works and persists selected world/sections     | 1     |
| Environment section navigation               | Studio/ Observatory/ Archive/ Settings tabs switch to real routes/sections and remember last sections                                            | Works; invalid sections fall back to defaults  | 1     |
| Legacy Overview/System routes                | Foundation identity, health, system info, capability list and refresh                                                                            | Works                                          | 1     |
| Unknown hash                                 | Falls back to Home instead of rendering a dead route                                                                                             | Verified by navigation unit tests              | 1     |
| Responsive shell (1440, 1100, 820, 620, 390) | Side rail vs bottom navigation, overlay drawers below 1440px, docked panels on wide screens, no horizontal overflow                              | Works in Chromium at tested widths             | 1     |
| Desktop unified VIS-001 workspace            | Desktop remains the legacy Electron Overview/System shell                                                                                        | Not implemented                                | 4     |
| Native mobile runtime workspace              | Expo React Native source implements Home/Studio/Observatory/Archive/Settings and builds/tests pass, but no emulator/device runtime was exercised | Runtime not verified                           | 5     |

## Matrix — Home

| Element                          | Interaction tested                                                   | Result | Class |
| -------------------------------- | -------------------------------------------------------------------- | ------ | ----- |
| Deliberate zero state            | Empty backend shows real zero-state messaging, no invented demo rows | Works  | 1     |
| Environment entry cards          | Creative Studio, Observatory, World Archive open real routes/context | Works  | 1     |
| Resume/last context              | Selected/recent world and activity data reflect API records          | Works  | 1     |
| Recent events/sessions summaries | Show real backend data and retry/error states                        | Works  | 1     |

## Matrix — Studio

| Element               | Interaction tested                                                                                                                                 | Result                                           | Class |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----- |
| Worlds section        | Create, read, select and list worlds; requires a universe; edit and archive world                                                                  | Works with real persistence and reload           | 1     |
| Universes             | Create universe; edit name/description; archive universe                                                                                           | Works; edit dialog preserves `expectedVersion`   | 1     |
| Stories               | Create, edit name/description/status, archive story; archived stories follow status contract                                                       | Works                                            | 1     |
| Characters            | Create/edit/archive character; status and location selection; personality/metadata editing in dialog                                               | Works                                            | 1     |
| Locations             | Create/edit/archive location; location type and parent selection; cycle-safe choices                                                               | Works                                            | 1     |
| Edit dialogs          | Save changes sends PATCH; persisted version increments; dialog closes only after success; errors keep it open                                      | Works for all six editable record types          | 1     |
| Stale edit conflict   | External API update after opening dialog; stale save returns conflict, keeps dialog open, no success toast, external record preserved after reload | Works                                            | 1     |
| Archive confirmation  | Confirm/cancel archive dialog; archived entity leaves active list and appears in Archive Library                                                   | Works; archived world clears workspace selection | 1     |
| Mobile Studio screens | Source has create/edit/archive flows against `NarrativeApiClient`; unit/typecheck/lint/export build pass                                           | Not runtime-verified on device                   | 5     |

## Matrix — Observatory

| Element              | Interaction tested                                                                                               | Result                                                           | Class |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----- |
| Relationships        | List, create relationship, edit relationship, archive relationship                                               | Works with real API and persistence                              | 1     |
| Timeline             | Displays recorded events ordered from backend data                                                               | Works                                                            | 1     |
| Events               | Event list and inspector with real immutable event data                                                          | Works                                                            | 1     |
| Analysis             | Derived counts from loaded records; labelled as client-derived                                                   | Works for loaded datasets; server-side analytics not implemented | 2 / 4 |
| Simulations          | Read-only surface plus session runtime access; lifecycle/session operations are exercised in Archive runtime E2E | Works against real runtime API                                   | 1     |
| Events with no world | Honest prompt to select a world instead of fake controls                                                         | Works                                                            | 1     |

## Matrix — Archive

| Element                  | Interaction tested                                                                                              | Result                                | Class |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----- |
| Library catalog          | Lists universes/worlds/stories/characters/locations/relationships including archived records                    | Works after `includeArchived` fix     | 1     |
| Archived visibility      | Archived worlds/characters/locations/relationships carry archive metadata; archived stories use archived status | Works                                 | 1     |
| Versions                 | Shows current version numbers from stored records and explicitly states revision history is unavailable         | Partial by backend design             | 2     |
| Revision history         | No backend endpoint/contract exists                                                                             | Not implemented                       | 4     |
| Event history            | Lists immutable events; mutation actions are absent                                                             | Works                                 | 1     |
| Sessions/runtime console | Create session, run lifecycle transitions, send message / character move interaction, run recovery check        | Works in E2E against real runtime API | 1     |
| Mobile Archive screens   | Source mirrors catalog/events/sessions/recovery/lifecycle using shared client                                   | Not runtime-verified on device        | 5     |

## Matrix — Settings and personalization

| Element                         | Interaction tested                                                                                                              | Result                                                | Class |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----- |
| Appearance → interface language | English/Spanish switch updates all UI chrome, `lang` attributes and persists in localStorage                                    | Works; 23 routes scanned for forbidden English chrome | 1     |
| Spanish dialogs and forms       | Edit world dialog labels, buttons, version info and errors translate                                                            | Works                                                 | 1     |
| Appearance → palette            | Obsidian/Basalt/Umber/Tide presets update rendered colors, CSS variables, `data-palette`, active aria-pressed state and persist | Works; root semantic aliases resolve per preset       | 1     |
| Density                         | Compact/Balanced/Spacious preference applies and persists                                                                       | Works                                                 | 1     |
| Navigation preference           | Rail/density/navigation preferences apply and persist                                                                           | Works                                                 | 1     |
| Workspace preference            | Last environment/section restoration, clear context and world selector behavior                                                 | Works                                                 | 1     |
| Accessibility preference        | Reduced motion and stronger focus options apply immediately and persist                                                         | Works                                                 | 1     |
| Component reference             | Every documented component renders and interactive examples respond                                                             | Works                                                 | 1     |
| Mobile Settings                 | Source provides preferences (palette/language/density) and diagnostics separation; 14 mobile tests pass                         | Runtime/device persistence not verified               | 5     |

## Matrix — data, errors and recovery

| Scenario               | Interaction tested                                                                                 | Result                 | Class |
| ---------------------- | -------------------------------------------------------------------------------------------------- | ---------------------- | ----- |
| Initial loading        | Delayed workspace response shows loading, then success                                             | Works                  | 1     |
| Workspace failure      | HTTP 500 shows error with Retry; retry recovers                                                    | Works                  | 1     |
| Feed/section failure   | Failing feed shows section-level error/retry without hiding the rest of Home                       | Works                  | 1     |
| Backend unreachable    | Connection badge becomes unavailable with Retry connection; recovery works                         | Works                  | 1     |
| Rejected mutation      | 409 duplicate/conflict keeps dialog open, shows server details, no success toast, no stored record | Works                  | 1     |
| Missing world context  | Studio/Observatory ask for world; Archive remains global                                           | Works                  | 1     |
| Real PostgreSQL server | Only SQLite and embedded PGlite were exercised                                                     | Not verified / blocked | 5     |

## Decorative / dead control conclusion

In the audited web surfaces, no visible button, tab, form, selector or link was left decorative after the PF-004 fixes. Controls either navigate, update local UI state/preferences, or invoke a real contract/API operation. Read-only analyses and missing backend capabilities are labelled or omitted rather than simulated.
