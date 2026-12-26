# HTTP API Specification (PF-002, extended by PF-003)

Base prefix for domain and system endpoints: `/api/v1`.

All JSON request and response bodies are validated at runtime against `@narrative/contracts` Zod schemas. Unknown properties are rejected (`z.strictObject`).

## Tracing and CORS

- Every response includes `x-request-id`. Valid caller-supplied `x-request-id` headers (`[A-Za-z0-9._:-]{1,128}`) are echoed; otherwise a UUID is generated.
- CORS is disabled unless `CORS_ORIGINS` explicitly lists allowed origins or `*`.

## Standard error envelope

```json
{
  "error": {
    "code": "UNPROCESSABLE_ENTITY",
    "message": "Session world must match the story world",
    "details": {
      "domainCode": "INVALID_REFERENCE",
      "details": {
        "sessionWorldId": "...",
        "storyWorldId": "..."
      }
    },
    "requestId": "req-123"
  }
}
```

### Domain-to-HTTP mapping

| DomainErrorCode       | HTTP Status | ApiErrorCode           | Meaning                                                        |
| --------------------- | ----------- | ---------------------- | -------------------------------------------------------------- |
| `VALIDATION_ERROR`    | `400`       | `VALIDATION_ERROR`     | Malformed parameters, body, UUID, timestamp, or empty patch    |
| `NOT_FOUND`           | `404`       | `NOT_FOUND`            | Resource ID does not exist                                     |
| `CONFLICT`            | `409`       | `CONFLICT`             | Duplicate ID, active relationship collision, or stale version  |
| `IMMUTABLE_RECORD`    | `409`       | `CONFLICT`             | Attempt to mutate or delete a committed event                  |
| `INVALID_TRANSITION`  | `409`       | `CONFLICT`             | Invalid session lifecycle transition or archived entity edit   |
| `INVALID_REFERENCE`   | `422`       | `UNPROCESSABLE_ENTITY` | Referenced parent/entity missing or in another world           |
| `INVARIANT_VIOLATION` | `422`       | `UNPROCESSABLE_ENTITY` | Hierarchy cycle, disallowed self-reference, or archived parent |

### Runtime-to-HTTP mapping (PF-003)

Runtime routes delegate to `@narrative/narrative-runtime`; HTTP handlers do not duplicate lifecycle or interaction rules. Runtime failures add `details.runtimeCode` and optional `details.details`:

| RuntimeErrorCode           | HTTP Status | ApiErrorCode           |
| -------------------------- | ----------- | ---------------------- |
| `INVALID_COMMAND`          | `400`       | `VALIDATION_ERROR`     |
| `COMMAND_NOT_SUPPORTED`    | `422`       | `UNPROCESSABLE_ENTITY` |
| `CONTROL_MODE_UNSUPPORTED` | `422`       | `UNPROCESSABLE_ENTITY` |
| `CONTROL_MODE_DENIED`      | `422`       | `UNPROCESSABLE_ENTITY` |
| `EXECUTION_LIMIT_EXCEEDED` | `422`       | `UNPROCESSABLE_ENTITY` |
| `EXECUTION_STATE_INVALID`  | `500`       | `INTERNAL_ERROR`       |
| `EXECUTION_FAILED`         | `500`       | `INTERNAL_ERROR`       |
| `SERVICE_NOT_REGISTERED`   | `500`       | `INTERNAL_ERROR`       |

`EXECUTION_FAILED` includes `details.details.committed` (`false` for pre-commit failures, `true` with `sessionId` and `eventIds` when post-commit publication failed).

## Pagination

Collection `GET` endpoints accept `limit` (`1..100`, default `20`) and `offset` (`>= 0`, default `0`) and return:

```json
{
  "items": [],
  "total": 0,
  "limit": 20,
  "offset": 0,
  "hasMore": false
}
```

## Endpoints

### Foundation

- `GET /health` -> `200` (`HealthResponse`)
- `GET /api/v1/system/info` -> `200` (`SystemInfoResponse`)

### Universes (`/api/v1/universes`)

- `POST /api/v1/universes` -> `201` (`UniverseDto`)
- `GET /api/v1/universes?limit&offset&includeArchived` -> `200` (`UniverseListResponse`)
- `GET /api/v1/universes/:id` -> `200` (`UniverseDto`)
- `PATCH /api/v1/universes/:id` -> `200` (`UniverseDto`)
- `POST /api/v1/universes/:id/archive` -> `200` (`UniverseDto`)

### Worlds (`/api/v1/worlds`)

- `POST /api/v1/worlds` -> `201` (`WorldDto`)
- `GET /api/v1/worlds?limit&offset&universeId&includeArchived` -> `200` (`WorldListResponse`)
- `GET /api/v1/worlds/:id` -> `200` (`WorldDto`)
- `PATCH /api/v1/worlds/:id` -> `200` (`WorldDto`)
- `POST /api/v1/worlds/:id/archive` -> `200` (`WorldDto`)

### Characters (`/api/v1/characters`)

- `POST /api/v1/characters` -> `201` (`CharacterDto`)
- `GET /api/v1/characters?limit&offset&worldId&includeArchived` -> `200` (`CharacterListResponse`)
- `GET /api/v1/characters/:id` -> `200` (`CharacterDto`)
- `PATCH /api/v1/characters/:id` -> `200` (`CharacterDto`)
- `POST /api/v1/characters/:id/archive` -> `200` (`CharacterDto`)

### Locations (`/api/v1/locations`)

- `POST /api/v1/locations` -> `201` (`LocationDto`)
- `GET /api/v1/locations?limit&offset&worldId&includeArchived` -> `200` (`LocationListResponse`)
- `GET /api/v1/locations/:id` -> `200` (`LocationDto`)
- `PATCH /api/v1/locations/:id` -> `200` (`LocationDto`); request includes `expectedVersion`, stale values return `409 CONFLICT`.
- `POST /api/v1/locations/:id/archive` -> `200` (`LocationDto`)

### Relationships (`/api/v1/relationships`)

- `POST /api/v1/relationships` -> `201` (`RelationshipDto`)
- `GET /api/v1/relationships?limit&offset&worldId&includeArchived` -> `200` (`RelationshipListResponse`)
- `GET /api/v1/relationships/:id` -> `200` (`RelationshipDto`)
- `PATCH /api/v1/relationships/:id` -> `200` (`RelationshipDto`); request includes `expectedVersion`, stale values return `409 CONFLICT`.
- `POST /api/v1/relationships/:id/archive` -> `200` (`RelationshipDto`)

### Stories (`/api/v1/stories`)

- `POST /api/v1/stories` -> `201` (`StoryDto`)
- `GET /api/v1/stories?limit&offset&worldId&status` -> `200` (`StoryListResponse`)
- `GET /api/v1/stories/:id` -> `200` (`StoryDto`)
- `PATCH /api/v1/stories/:id` -> `200` (`StoryDto`)
- `POST /api/v1/stories/:id/archive` -> `200` (`StoryDto`)

### Sessions (`/api/v1/sessions`)

- `POST /api/v1/sessions` -> `201` (`SessionDto`)
- `GET /api/v1/sessions?limit&offset&storyId&worldId&status` -> `200` (`SessionListResponse`)
- `GET /api/v1/sessions/:id` -> `200` (`SessionDto`)
- `PATCH /api/v1/sessions/:id` -> `200` (`SessionDto`)
- `POST /api/v1/sessions/:id/transition` -> `200` (`SessionDto`, body: `{ status, expectedVersion? }`)

### Events (`/api/v1/events`)

- `POST /api/v1/events` -> `201` (`EventDto`, server allocates `sequence` and validates `causedByEventId`; request may include `causedByEventId`)
- `GET /api/v1/events?limit&offset&worldId&sessionId&eventType` -> `200` (`EventListResponse`; each event includes `sequence` and `causedByEventId`)
- `GET /api/v1/events/:id` -> `200` (`EventDto`)
- `PATCH /api/v1/events/:id`, `PUT /api/v1/events/:id`, `DELETE /api/v1/events/:id` -> `404` if event ID does not exist; `409 CONFLICT` (`IMMUTABLE_RECORD`) if event exists.

### Runtime sessions (PF-003)

All bodies are strict. Optional `actor` defaults to `{ "kind": "human", "id": "http-api" }`. `commandId` and `causedByEventId` are optional UUIDs.

- `POST /api/v1/sessions/:id/start` -> `200` (`SessionLifecycleResponse`), body `{ expectedVersion, actor?, commandId?, causedByEventId?, reason?, note? }`. `Created -> Active`, records `session.started`.
- `POST /api/v1/sessions/:id/continue` -> `200`, requires `Active`; optional `note` (1–2000 chars), records `session.continued` without version change.
- `POST /api/v1/sessions/:id/pause` -> `200`, requires `Active`; optional `reason` (1–200 chars), records `session.paused`.
- `POST /api/v1/sessions/:id/resume` -> `200`, requires `Paused`; records `session.resumed`.
- `POST /api/v1/sessions/:id/finish` -> `200`, requires `Active`/`Paused`; records `session.completed`.
- `POST /api/v1/sessions/:id/archive` -> `200`, valid domain transition to `Archived`; records `session.archived`.
- `POST /api/v1/sessions/:id/interactions` -> `200` (`InteractionResponse`), body `{ type, payload, commandId?, actor?, idempotencyKey?, causedByEventId? }`. Built-in type: `character.move` with strict payload `{ characterId, locationId, expectedVersion? }`; optional `idempotencyKey` (1–200 chars) returns `replayed: true` for a prior successful matching interaction without new writes/publication.
- `GET /api/v1/sessions/:id/recovery` -> `200` (`SessionRecoveryResponse`): read-only reconstructed snapshot `{ session, story, world, events, nextSequence, unsequencedEventCount, sequenceContiguous, consistent, notes }`.

`note` is accepted only on `continue`; `reason` only on `pause`; other lifecycle actions reject them with `400` (`INVALID_COMMAND`). Stale `expectedVersion` returns `409 CONFLICT`; invalid lifecycle transitions return `409 CONFLICT` with `domainCode: "INVALID_TRANSITION"`; control-mode denials return `422` with `runtimeCode: "CONTROL_MODE_DENIED"`. `simulation.runtime` is reported `available` in `/api/v1/system/info`; `realtime.websocket` remains `planned`.

## PF-002.2 event contracts

POST event requests are checked against the `eventType` and `schemaVersion` registry. Unknown pairs are rejected with `400 VALIDATION_ERROR`. `event.compensated@1` requires `payload.compensatesEventId`. Reads do not validate-and-rewrite historical rows. Responses require `sequence` (integer ≥ 0) and `causedByEventId` (UUID or null); legacy rows report `sequence = 0` and `causedByEventId = null`.
