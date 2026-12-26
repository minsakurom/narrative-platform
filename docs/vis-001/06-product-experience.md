# VIS-001 — Product Experience by Environment

All screens use real API data from the existing Narrative Platform backend. Where a capability does not exist in the backend, the UI states that explicitly instead of fabricating content. The backend runtime remains the sole owner of narrative rules and state transitions.

## Home

`apps/web/src/views/HomeView.tsx` (`#/home`, also the empty hash and root URL):

- Preserves the legacy identity block with `<h1>Narrative Platform</h1>`, backend connection status, backend URL and health version.
- Shows connection/backend failure states honestly, including `ErrorPanel` with `Retry connection`.
- Workspace overview from real universes and worlds.
- **Recent worlds** from the workspace API with loading, error/retry and a deliberate zero state (`No worlds yet`) when none exist.
- **Recent events** from the public events API with loading, `Activity unavailable` error/retry and an honest empty state.
- **Recent sessions** from the sessions API with loading, `Sessions unavailable` error/retry and an honest empty state.
- Entry actions link into Studio, Observatory and Archive without creating placeholder records.

E2E: `vis-001-a-zero-home.spec.ts` runs against a fresh in-memory backend and asserts the deliberate zero state with no fabricated data.

## Studio (create)

`apps/web/src/views/StudioView.tsx`, sections: Worlds, Stories, Characters, Locations.

- Workspace world selector in the shell drives all Studio sections; without a world, sections show an honest prompt linking to Studio Worlds and Workspace settings.
- Real create/edit/delete operations through dialogs using existing API endpoints for universes, worlds, characters, locations and stories.
- Lists/tables show loading, empty, error and success states; create dialogs keep the form open on failure and show the backend error instead of claiming success.
- World creation UI creates a world under a universe; the E2E flow creates a universe, world, character, location and story end to end.
- Systems is intentionally not offered because the backend exposes no Systems resource.

E2E: `vis-001-b-studio.spec.ts` covers creation through real dialogs, shell context updates, persistence across reloads and the no-world prompt.

## Observatory (observe)

`apps/web/src/views/ObservatoryView.tsx`, sections: Relationships, Timeline, Events, Analysis, Simulations.

- **Relationships**: list and inspector over real relationship records for the selected world; supports creating relationships through the existing API.
- **Timeline**: real event history ordered by occurrence with event type, entity references, timestamps and sequence metadata.
- **Events**: immutable event records with payload viewer/details in the inspector.
- **Analysis**: descriptive derived counts computed only from records loaded in the view (no server-side analytics endpoint is claimed).
- **Simulations**: read-only view of real runtime sessions for the selected world with a link to Archive Sessions for runtime operations.

E2E: `vis-001-c-observatory.spec.ts` seeds records and registered events through public API endpoints, then asserts graph/list content, timeline, events, derived counts, session view and inspector updates.

## Archive (preserve)

`apps/web/src/views/ArchiveView.tsx`, sections: Library, Versions, Event history, Sessions.

- **Library**: global catalog of universes, worlds, stories, characters and locations from real APIs, independent of selected world.
- **Versions**: shows current version numbers and metadata; explicitly states that revision history is not available from the backend rather than inventing history.
- **Event history**: global immutable event log, filtered by the selected world when one is chosen.
- **Sessions**: global session records with the runtime console in the inspector (`SessionInspector`). Supports creating a session, starting/stepping the runtime lifecycle through existing session/runtime endpoints, and renders publication reports honestly. With no realtime channels configured, a start reports `0 delivered, 0 failed, 0 pending` as committed; non-zero failures are surfaced as committed-with-publication-failure rather than success.

E2E: `vis-001-d-archive-runtime.spec.ts` covers cataloging, the honest version-history limit, event history, session creation and runtime commands over the real backend.

## Settings

`apps/web/src/views/SettingsView.tsx`, sections: Appearance, Density, Navigation, Workspace, Accessibility, Component reference.

- Appearance, Density, Navigation, Workspace and Accessibility are functional preference controls persisted locally (see `05-adaptive-layout-and-preferences.md`).
- Component reference (`ComponentReference.tsx`) renders the live component library, palette/typography specimens and interactive fixtures inside a shared `PageHeader`; it performs no API writes.
- All settings changes apply immediately and survive reload.

E2E: `vis-001-e-settings-reference.spec.ts` covers each preference, persistence, launch restore, clear-world, preference reset and the live reference interactions.

## Legacy routes

`#/overview` and `#/system` continue to render the existing `OverviewView` and `SystemView` screens (preserved foundation behavior), reachable from the global rail footer and verified by `foundation.spec.ts`.

## Honest limits shown in the UI

- No authentication/actor selection UI (backend requests use the `http-api` actor).
- No realtime channels configured; publication reports reflect that reality.
- No revision history endpoint; Archive → Versions only shows current versions and states the limitation.
- No server-side analytics/search endpoints; Observatory analysis/search operate on loaded records.
- Systems resource is unsupported and omitted from Studio.
- Font files are not bundled; the interface uses approved stacks with local fallbacks.
- Scripts/assets are not loaded from the network; the app shell is self-contained.
