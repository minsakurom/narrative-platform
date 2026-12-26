# Domain Model Specification (PF-002)

This specification defines the initial Narrative Platform domain entities, value objects, invariants, and state transitions implemented in `@narrative/domain`.

## Common conventions

- **Identifiers:** UUID strings (`ENTITY_ID_PATTERN`). When omitted on creation, `@narrative/domain` assigns a time-ordered UUIDv7 using Web Crypto (`generateEntityId()`), keeping ID generation deterministic across storage backends and retries.
- **Timestamps:** ISO-8601 strings with explicit timezone offset (`Z` or `±HH:MM`). An injectable `Clock` interface enables deterministic timestamps in tests.
- **JSON payloads:** validated as finite plain JSON objects/values and deep-cloned on normalization so caller mutations cannot corrupt domain state.
- **Optimistic concurrency:** all mutable entities, including `Location` and `Relationship`, maintain a monotonically increasing integer `version` starting at `1`. Updates may supply `expectedVersion` and fail with `CONFLICT` on mismatch.

## Entities

### 1. Universe

- `id`, `name` (trimmed, 1–200 chars), `description` (0–10,000 chars), `metadata` (`JsonObject`), `createdAt`, `modifiedAt`, `archivedAt` (`string | null`), `version`.
- Archived universes cannot be updated and cannot accept new worlds (`INVARIANT_VIOLATION`).

### 2. World

- `id`, `universeId`, `name`, `description`, `canonVersion` (integer `1..1,000,000`), `worldConfiguration` (`JsonObject`), `metadata`, `createdAt`, `modifiedAt`, `archivedAt`, `version`.
- Must reference an existing, non-archived `Universe`.
- Archived worlds remain readable but reject new child records (`Character`, `Location`, `Relationship`, `Story`, `Session`) and new `Event` records.

### 3. Character

- `id`, `worldId`, `name`, `description`, `personality`, `attributes` (`JsonObject`), `currentState`, `metadata`, `createdAt`, `modifiedAt`, `archivedAt`, `version`.
- `personality` (`PersonalityProfile`):
  - `traits`, `values`, `motivations`, `fears`: deduplicated arrays of non-empty trimmed strings (max 50 items each).
  - `temperament`: `string | null` (1–200 chars).
  - `custom`: extensible `JsonObject`.
- `currentState` (`CharacterState`):
  - `status`: non-empty string (1–64 chars, default `"active"`).
  - `locationId`: `string | null`; when non-null, must reference an existing `Location` in the same `worldId`.
  - `conditions`: deduplicated string array (max 50 items).
  - `custom`: extensible `JsonObject`.

### 4. Location

- `id`, `worldId`, `name`, `description`, `locationType` (`"region" | "settlement" | "building" | "room" | "landmark" | "other"`), `parentId` (`string | null`), `metadata`, `createdAt`, `modifiedAt`, `archivedAt`, `version`.
- **Hierarchy invariant (`validateLocationHierarchy`):**
  - `parentId` cannot equal `id` (`INVARIANT_VIOLATION`).
  - `parentId` must exist and belong to the same `worldId` (`INVALID_REFERENCE`).
  - Walking ancestors from `parentId` must never revisit `locationId` or encounter any cycle (`INVARIANT_VIOLATION`).
- Parent validation and update serialize per world in PostgreSQL; SQLite uses an immediate write transaction.

### 5. Relationship

- `id`, `worldId`, `sourceEntityType`, `sourceEntityId`, `targetEntityType`, `targetEntityId`, `relationshipType`, `directed`, `attributes`, `metadata`, `createdAt`, `modifiedAt`, `archivedAt`, `version`.
- Supported `relationshipType` values (`RELATIONSHIP_TYPE_DEFINITIONS`):
  - Undirected (`directed: false`, no self-reference): `ally`, `rival`, `family`.
  - Directed (`directed: true`, no self-reference): `mentor`, `knows`.
  - Self-capable (`directed: false`, `allowsSelfReference: true`): `self`.
- Both endpoints must exist and belong to `worldId`. Active relationships are unique per `(worldId, relationshipType, canonicalKey)`.

### 6. Story

- `id`, `worldId`, `name`, `description`, `status` (`"draft" | "in_progress" | "completed" | "archived"`), `metadata`, `createdAt`, `modifiedAt`, `version`.
- Represents a persistent narrative project; cannot be created directly as `"archived"`. Archived stories reject updates and new sessions.

### 7. Session

- `id`, `storyId`, `worldId`, `status`, `config`, `currentState`, `createdAt`, `startedAt` (`string | null`), `modifiedAt`, `version`.
- Must reference an existing non-archived `Story` whose `worldId` matches `session.worldId`.
- `startedAt` is recorded once upon the first transition to `Active`.
- `Completed` and `Archived` sessions reject `updateSession` (`INVALID_TRANSITION`).
- Runtime control mode resolves from optional `config.controlMode` string (default `manual`); other legacy config keys such as `mode` are stored untouched and ignored by the runtime (ADR-010). Lifecycle orchestration and interaction rules live in `@narrative/narrative-runtime`, not in the domain entity.

```mermaid
stateDiagram-v2
  [*] --> Created
  Created --> Active : transition(Active)
  Created --> Archived : transition(Archived)
  Active --> Paused : transition(Paused)
  Active --> Completed : transition(Completed)
  Active --> Archived : transition(Archived)
  Paused --> Active : transition(Active)
  Paused --> Completed : transition(Completed)
  Paused --> Archived : transition(Archived)
  Completed --> Archived : transition(Archived)
  Archived --> [*]
```

### 8. Event

- `id`, `worldId`, `eventType` (namespaced lowercase pattern e.g. `character.oath_spoken`), `payload` (`JsonObject`), `occurredAt`, `recordedAt`, `relatedEntities` (deduplicated `{ entityType, entityId }[]`), `sessionId` (`string | null`), `schemaVersion` (default `1`), `sequence` (integer ≥ 0), `causedByEventId` (`string | null`).
- Optional `sessionId` must exist and match `event.worldId`. Every entry in `relatedEntities` must exist and belong to `event.worldId`.
- Committed events are immutable (`assertEventImmutable`); corrections must be appended as new compensating events using the typed `createCompensatingEvent` contract.
- Event write validation uses the registered `(eventType, schemaVersion)` payload validator. `event.compensated@1` requires a valid `compensatesEventId`; unknown types and versions are rejected. Reads preserve the stored payload without normalization or migration. Events are listed by `recordedAt` then `id`: deterministic timestamp ordering, not transaction commit order or global sequence; `sequence` orders causally within one aggregate (`session:<sessionId>` or `world:<worldId>`, ADR-013). Legacy pre-PF-003 rows read with `sequence = 0` and `causedByEventId = null`.
- PF-003 registered event contracts: `session.started`, `session.continued` (`{ note?: string }`, ≤2000), `session.paused` (`{ reason?: string }`, ≤200), `session.resumed`, `session.completed`, `session.archived`, and `interaction.applied` (`{ commandId, interactionType, idempotencyKey?, outcome? }`). The runtime records a `session` event for each lifecycle action and a `character.moved`/`character.arrived` event plus `interaction.applied` for the built-in `character.move` interaction.
