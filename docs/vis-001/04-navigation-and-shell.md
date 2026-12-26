# VIS-001 — Navigation and Application Shell

## Product perspectives

The shell presents one application with three product perspectives and shared orientation:

- **Home** — orientation, recent worlds, recent sessions and activity.
- **Studio** — creation: Worlds, Stories, Characters, Locations.
- **Observatory** — observation: Relationships, Timeline, Events, Analysis, Simulations.
- **Archive** — preservation and consultation: Library, Versions, Event history, Sessions.
- **Settings** — Appearance, Density, Navigation, Workspace, Accessibility, Component reference.

Studio intentionally omits a Systems section (the backend has no such resource surface); Observatory Simulations is a read-only session view with a link to Archive Sessions for runtime operations.

## Routing

Routing is hash-based (`useHashRoute`), requiring no server rewrite rules.

| Hash                      | Destination                                                       |
| ------------------------- | ----------------------------------------------------------------- |
| empty or `#/home`         | Home                                                              |
| `#/overview`, `#/system`  | Preserved legacy Overview and System routes                       |
| `#/studio/<section>`      | Studio section; unknown sections normalize to the default section |
| `#/observatory/<section>` | Observatory section                                               |
| `#/archive/<section>`     | Archive section                                                   |
| `#/settings/<section>`    | Settings section                                                  |
| any other hash            | Falls back to Home                                                |

Global navigation and contextual links use `environmentHref`, which returns the last visited section for each environment (or its default) so switching environments does not lose place.

## Shell anatomy

`apps/web/src/shell/AppShell.tsx` composes:

1. **Skip link** (`Skip to main content`) targeting `#main-content`.
2. **Global navigation** (`aside.global-nav`, label `Global navigation`) with brand link, five primary links (Home, Studio, Observatory, Archive, Settings), workspace context indicator, and legacy footer links named `Overview` and `System`.
3. **Topbar** with current page context/eyebrow, workspace world selector, connection badge, refresh action, and inspector/activity panel toggles on environment views.
4. **Contextual navigation** per environment (`Studio sections`, `Observatory sections`, `Archive sections`, `Settings sections`).
5. **Main region** (`#main-content`, focusable) rendering the active view.
6. **Optional inspector and activity panels** docked or drawer-presented depending on width.
7. **Global toast region** for notifications.

On environment routes the shell renders `.env-layout` carrying `data-density` for that environment; Settings and Home use standard page layouts.

## Workspace context

A single global `worldId` is persisted in navigation context (`narrative.vis001.context.v1`) and selected through the topbar `Workspace world` combobox. Selecting a world is a context operation only — it does not mutate narrative data. The selection is preserved across environment switches and reloads.

- Studio and Observatory sections require a selected world; without one they render `NoWorldState` with links to `Open Studio · Worlds` (`#/studio/worlds`) and `Workspace settings` (`#/settings/workspace`).
- Archive is global-scoped: Library lists all records, while Event history and Sessions filter by the selected world when one is set.
- Context can be cleared from Settings → Workspace (`Clear selected world`).

## Panel behavior

- Inspector and activity toggles live in the topbar on Studio, Observatory and Archive views.
- Open/closed state is persisted per density environment in navigation context, so it survives reloads and environment switches.
- At `1440px` and wider, panels dock beside the main region as grid columns (`position: static`).
- Below `1440px`, panels become overlay drawers (`position: absolute`) constrained to the viewport.
- Escape closes environment panels unless a dialog or menu is open; dialog and menu handlers stop propagation and restore focus.
- The inspector content updates with the active section/world context (selected world summary, section context, activity details). Archive additionally hosts `SessionInspector` for the selected session, including runtime operations.

## Legacy compatibility

- `/` (or empty hash) renders Home with a level-1 `Narrative Platform` heading while still providing the full VIS-001 Home experience.
- Topbar `ConnectionBadge` keeps `data-testid="connection-status"`; Home keeps `health-version` and `backend-url`; connection failures render `ErrorPanel` (`connection-error`, `Retry connection`).
- Global rail footer exposes `Overview` and `System` links preserving the existing foundation screens.

Unit coverage: `tests/navigation.test.ts` and `tests/preferences.test.ts`; E2E coverage: `foundation.spec.ts`, `vis-001-a` through `vis-001-h`.
