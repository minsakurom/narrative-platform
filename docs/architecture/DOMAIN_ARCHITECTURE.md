# Domain Architecture (PF-002)

This document describes the Narrative Platform domain boundaries, package dependency graph, entity rules, and extension points introduced in PF-002.

## Architectural principles

1. **Framework and database independence.** `@narrative/domain` contains pure TypeScript domain entities, value objects, invariants, and `DomainError` semantics. It never imports Fastify, Drizzle, SQLite, PostgreSQL, React, Electron, or Expo.
2. **Dependency inversion.** `@narrative/storage` defines repository ports (`UniverseRepository`, `WorldRepository`, `CharacterRepository`, `LocationRepository`, `RelationshipRepository`, `StoryRepository`, `SessionRepository`, `EventRepository`) in terms of `@narrative/domain` types and `Result<T>`. Concrete SQLite and PostgreSQL adapters implement those ports.
3. **Transport vs. domain separation.** `@narrative/contracts` defines strict Zod HTTP/IPC DTO schemas and route/error contracts. `@narrative/domain/values` exports pure constant enumerations and limits with zero runtime dependencies so browser, Electron, and mobile clients can consume `@narrative/contracts` without bundling server or crypto code.
4. **Defense-in-depth invariants.** Rules such as location hierarchy acyclicity, cross-world reference matching, relationship self-reference constraints, session state-machine transitions, and event immutability are enforced in `@narrative/domain` AND reinforced by `@narrative/storage` transactions, foreign keys, unique indexes, and SQL triggers.
5. **Runtime orchestration outside the domain.** PF-003 adds `@narrative/core-runtime`, `@narrative/event-system` and `@narrative/narrative-runtime` for lifecycle/interaction orchestration, control modes, event recording/publication and recovery. The domain package remains pure and unaware of the runtime; runtime packages consume domain entities/events and storage repository ports. See `docs/architecture/RUNTIME_ARCHITECTURE.md`.

## Package dependency graph

```mermaid
flowchart TD
  domainValues["@narrative/domain/values"]
  domain["@narrative/domain"]
  contracts["@narrative/contracts"]
  shared["@narrative/shared"]
  storage["@narrative/storage"]
  config["@narrative/config"]
  testing["@narrative/testing"]
  coreRuntime["@narrative/core-runtime"]
  eventSystem["@narrative/event-system"]
  narrativeRuntime["@narrative/narrative-runtime"]

  server["@narrative/server"]
  web["@narrative/web"]
  desktop["@narrative/desktop"]
  mobile["@narrative/mobile"]

  domain --> domainValues
  contracts --> domainValues
  shared --> contracts
  testing --> contracts
  storage --> domain
  coreRuntime --> domain
  eventSystem --> domain
  eventSystem --> coreRuntime
  narrativeRuntime --> domain
  narrativeRuntime --> coreRuntime
  narrativeRuntime --> eventSystem
  narrativeRuntime --> storage
  server --> contracts
  server --> config
  server --> domain
  server --> storage
  server --> coreRuntime
  server --> narrativeRuntime
  web --> contracts
  web --> shared
  desktop --> contracts
  desktop --> shared
  mobile --> contracts
  mobile --> shared
```

## Core domain concepts

| Entity       | Role                                                              | Key invariants                                                                                       |
| ------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Universe     | Top-level container grouping related fictional worlds             | Positive version; archived universes reject edits and new worlds                                     |
| World        | Fictional world belonging to one universe                         | Must reference an existing non-archived universe; positive `canonVersion` and `version`              |
| Character    | Persistent character within a world                               | Structured `personality` and `currentState`; optional `locationId` must belong to the same world     |
| Location     | Hierarchical place within a world                                 | `parentId` must belong to the same world; self-parenting and ancestor cycles are rejected            |
| Relationship | Directed or undirected link between entities in a world           | Both endpoints must exist in `worldId`; self-references rejected unless `allowsSelfReference=true`   |
| Story        | Persistent narrative project in a world (distinct from `Session`) | Must reference an active world; archived stories reject edits and new sessions                       |
| Session      | Specific execution instance of a `Story`                          | `worldId` must match `story.worldId`; strict `Created -> Active <-> Paused -> Completed -> Archived` |
| Event        | Immutable domain occurrence (`occurredAt` + server `recordedAt`)  | Must belong to active world; optional `sessionId` and `relatedEntities` must match `worldId`         |

## Domain error model

Every domain or storage rule failure maps to one of seven typed `DomainErrorCode` values:

- `VALIDATION_ERROR`: malformed input, invalid UUID, invalid ISO timestamp, or empty update patch.
- `NOT_FOUND`: requested entity ID does not exist.
- `CONFLICT`: duplicate entity ID, duplicate active relationship canonical key, or optimistic concurrency `expectedVersion` mismatch.
- `INVALID_REFERENCE`: missing parent/referenced entity or cross-world mismatch.
- `INVARIANT_VIOLATION`: domain rule breach such as cycle creation, disallowed self-reference, or writing into an archived parent.
- `INVALID_TRANSITION`: invalid `Session` lifecycle transition or editing an archived/completed record.
- `IMMUTABLE_RECORD`: attempt to modify or delete a committed `Event`.

## Extension points for future phases

## PF-002.2 persistence guarantees

- Locations and relationships expose optimistic `version` values; clients provide `expectedVersion` for API updates.
- The storage transaction runner coordinates repository writes without exposing SQLite or PostgreSQL types to the domain package. Nested runner callbacks are rejected; transaction-scoped repository ports use the transaction directly.
- Location hierarchy validation is serialized by world in PostgreSQL and by SQLite's immediate writer lock. This prevents two individually valid parent changes from jointly committing a cycle.
- Event type/schema-version pairs are registered in the domain package, including a typed compensating event contract. Event ordering by timestamp and UUID is stable but not causal.
- PF-003 extends the event contract with aggregate-scoped `sequence` and `causedByEventId` (ADR-013), registers lifecycle events (`session.started`, `session.continued`, `session.resumed`, `session.completed`, `session.archived`) and `interaction.applied`, and adds control-mode authorization (`session.config.controlMode`, default `manual`) without changing domain entity invariants.

- **AI and Simulation runtimes (later phases):** will consume `@narrative/domain` entities and drive `@narrative/narrative-runtime` through registered `ControlMode`s and `InteractionHandler`s; they must append new `Event` records through runtime commands and transaction-scoped ports, keeping external AI/network calls outside storage transactions.
- **Additional relationship endpoint types:** `RELATIONSHIP_TYPE_DEFINITIONS` in `packages/domain/src/values.ts` and polymorphic `(sourceEntityType, sourceEntityId, targetEntityType, targetEntityId)` columns in `@narrative/storage` are ready for location, organization, or object relationships without schema rewrites.
- **Compensating events:** corrections to committed history append new events referencing prior event IDs in `payload` or `relatedEntities` rather than mutating existing rows.
- **Runtime extension points:** `ControlModeRegistry`, `InteractionRegistry`, `EventPublisher` and the service registry are the seams for PF-004+ features (see ADR-016).
