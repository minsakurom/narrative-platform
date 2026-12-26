# VIS-001 — Data Access, Honest States and Error Handling

## API client extension

`packages/shared` (`NarrativeApiClient`) was extended with typed methods for the existing backend endpoints used by the new experience (universes, worlds, stories, characters, locations, relationships, events, sessions and runtime operations, including `createRelationship`). No backend routes, contracts or runtime rules were changed for VIS-001. The shared package was rebuilt and its tests pass.

The web app keeps its existing bootstrap/config validation (`VITE_API_BASE_URL`, `VITE_API_TIMEOUT_MS`) and configuration error screen.

## Resource loading (`apps/web/src/data/useApiResource.ts`)

Every API-backed view uses `useApiResource`, which exposes explicit `loading | success | error` states plus background `refreshing`:

- Initial loads render `LoadingState`; reloads keep existing data visible while refreshing where appropriate.
- Errors are normalized through `toUiError` and rendered with `ErrorState` including request id / domain or runtime codes when present and a Retry button.
- Aborted requests on unmount are ignored; stale responses are prevented from overwriting newer state.
- Connection health uses `useBackendConnection` and maps to `Connected`, `Checking` or `Unavailable` plus `connection-error` with `Retry connection`.

## Mutation outcome classification (`apps/web/src/data/outcomes.ts`)

Narrative state-changing calls are never reported as unqualified success until the response and publication report are evaluated:

| Outcome                         | Meaning                                                                                                                                                                                                   | UI treatment                                                                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `success`                       | 2xx response with publication report containing no failed/pending deliveries, or a create/update route without runtime publication.                                                                       | Success toast only after persistence; list reloads from server.                                                                                          |
| `committed-publication-failure` | State/events were committed but realtime publication failed or remained pending (`publication.failed > 0` or `pending > 0`, or an error carrying `runtimeCode: EXECUTION_FAILED` with `committed: true`). | Warning tone (`Check the outcome`) stating state was committed and reporting delivered/failed/pending counts; never shown as plain success.              |
| `rejected`                      | Deterministic HTTP domain/validation/conflict error (e.g. 400/404/409/422).                                                                                                                               | Error tone (`Operation failed`), backend message/code/request id, form dialog stays open, no success toast.                                              |
| `unknown`                       | Network, timeout, aborted or contract failure after sending.                                                                                                                                              | Warning tone (`Check the outcome`) explaining the client cannot prove whether the server committed; details identify session/event counts when provided. |

`FormDialog` keeps the dialog open on failure and renders the formatted error/warning inline, preserving user input so it can be corrected or retried. Toasts use `role="alert"` for errors and warnings.

## Real-time publication reality

The local backend in this repository has no realtime channels configured. Runtime commands therefore return `0 delivered, 0 failed, 0 pending` and classify as committed with that explicit count; the UI displays the counts rather than claiming realtime delivery. Failure/pending classifications are covered by unit tests (`tests/outcomes.test.ts`) and the Archive runtime E2E report assertions.

## E2E coverage of failure modes

`e2e/vis-001-f-api-states.spec.ts` intercepts network responses to verify:

1. **Initial loading gate** — delayed workspace response shows loading, then success.
2. **Workspace failure and recovery** — HTTP 500 for workspace endpoints renders `Workspace data unavailable` with Retry; clearing the route and pressing Retry restores real data.
3. **Feed failures** — failing activity/session endpoints render `Activity unavailable` / `Sessions unavailable` with per-section Retry, while the rest of Home still renders.
4. **Connection failure** — `/health` 503 sets `Unavailable`, shows `connection-error` with `Retry connection`, and recovers to `Connected` after the route is restored.
5. **409 conflict on create** — attempts to create a universe with a duplicate name keep the dialog open with `Operation failed` and details, show no success toast and store no record (verified on disk via API count).
6. **Missing world context** — Studio/Observatory sections show an honest no-world prompt with links; Archive remains global and usable.

## Data integrity notes

- Creation endpoints in the backend do not append domain events. E2E fixtures that need event history create records through public endpoints and then append registered events through `POST /api/v1/events`, matching how the runtime records events. The UI never inserts synthetic events.
- No frontend code computes narrative outcomes; lifecycle decisions (e.g. runtime session transitions, publication results, version increments) come from backend responses.
- Home and environment lists never use hardcoded demo/sample rows; zero states render when APIs return empty collections.
