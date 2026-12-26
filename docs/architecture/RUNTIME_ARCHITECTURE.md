# Runtime Architecture (PF-003)

PF-003 introduces the Narrative Engine & Simulation Runtime Core on top of the PF-001/PF-002.2 domain, contracts and storage foundations. It is split into three focused packages so orchestration, event bookkeeping and narrative rules can evolve independently.

## Package graph

```mermaid
flowchart TD
  domain["@narrative/domain"]
  core["@narrative/core-runtime"]
  events["@narrative/event-system"]
  storage["@narrative/storage"]
  contracts["@narrative/contracts"]
  narrative["@narrative/narrative-runtime"]
  server["@narrative/server"]

  core --> domain
  events --> domain
  events --> core
  storage --> domain
  narrative --> core
  narrative --> domain
  narrative --> events
  narrative --> storage
  server --> core
  server --> narrative
  server --> contracts
  server --> storage
```

`@narrative/domain` stays pure and never imports runtime, storage drivers or transports. `@narrative/server` HTTP routes translate request/response contracts and delegate every narrative command to `NarrativeRuntime`; they do not reimplement lifecycle or interaction rules.

## Package responsibilities

| Package                        | Responsibility                                                                                                                                                                                                                                                                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@narrative/core-runtime`      | Runtime-generic kernel: `RuntimeError` and error codes, command validation helpers, execution context, `ExecutionTracker` (stages, deadlines, stage budget), `ExecutionPipeline` staged execution, `RuntimeServiceRegistry` and typed tokens. No narrative concepts and no storage access.                                          |
| `@narrative/event-system`      | Event-facing coordination: `EventPublisher` port and `InMemoryEventPublisher` (failure retention, pending retry, log replay helper), `TransactionalEventRecorder` over a transaction-scoped event repository, and `listAllEvents` pagination helper. It validates event contracts through the domain registry on append.            |
| `@narrative/narrative-runtime` | Narrative orchestration: session context resolution, lifecycle plans, built-in `manual` control mode and extensible `ControlModeRegistry`, `InteractionRegistry` and interaction handler port, built-in `character.move` interaction, `NarrativeRuntime` coordinator, session recovery snapshot and `createRuntimeServices` wiring. |
| `@narrative/server`            | Additive HTTP runtime routes for lifecycle actions, interactions and recovery. Default HTTP actor is `{ kind: "human", id: "http-api" }`. Maps `RuntimeError`/`DomainError` to the shared API error envelope. Existing direct domain routes remain available.                                                                       |

## Runtime surface

```ts
interface NarrativeRuntime {
  executeLifecycle(input: SessionLifecycleInput): Promise<SessionLifecycleResult>;
  executeInteraction(input: InteractionInput): Promise<InteractionResult>;
  recoverSession(sessionId: string): Promise<SessionRecoveryResult>;
}
```

Results carry the updated/current `session`, recorded/persisted `events`, an `ExecutionSummary` (`executionId`, `commandId`, `commandType`, `status` = `completed` | `replayed`, `controlMode`, `stages`, `startedAt`, `completedAt`) and a `PublicationReport` (`delivered`, `failed`, `pending`). Interaction results additionally include `replayed` and `interactionType`.

## Execution flow

### Lifecycle command

Stages: `resolve-context` → `identify-session-world` → `authorize-control-mode` → `plan-transition` → `execute-transition` → `record-events` → `commit` → `publish`.

1. Normalize and validate the command (`RuntimeError("INVALID_COMMAND")` on malformed input, action, fields, IDs, actor). Action-specific fields are enforced: `note` only for `continue`, `reason` only for `pause`.
2. Open one `storage.transaction`, reading session, story and world through the scoped repositories.
3. Resolve the session's control mode from `session.config.controlMode` (default `manual`) and authorize the actor (all actors except `ai`/`simulation` for `manual`).
4. Validate `expectedVersion` against the loaded session when supplied.
5. Plan the lifecycle transition: `start` Created→Active (`session.started`), `continue` Active→Active (`session.continued`, payload `{note?}`), `pause` Active→Paused (`session.paused`, payload `{reason?}`), `resume` Paused→Active (`session.resumed`), `finish` Active/Paused→Completed (`session.completed`), `archive` valid domain transition→Archived (`session.archived`). Invalid source states raise `DomainError("INVALID_TRANSITION")`.
6. `execute-transition` transitions the session through the scoped repository (with `expectedVersion` when supplied) for state-changing actions; `continue` does not mutate the session and records its event in the same transaction.
7. Record one session event with `relatedEntities: [{ entityType: "session", entityId }]` and causal link from `causedByEventId` if provided.
8. Commit. Only after commit are events published. `commit` and `publish` markers are appended to the execution tracker as post-commit bookkeeping and are not subject to stage/deadline failure.

### Interaction command

Pre-commit stages: `validate` → `resolve-context` → `identify-session-world` → `authorize-control-mode` → `idempotency-check` → `validate-entities` → `evaluate-rules` → `prepare-changes` → `execute-operations` → `record-events` → `commit`; then `publish`.

1. `validate`: normalize the strict interaction envelope (`sessionId`, non-empty `type`, JSON-object `payload`, optional `commandId`, `actor`, `idempotencyKey`, `causedByEventId`) and look up the handler in `InteractionRegistry` (`RuntimeError("COMMAND_NOT_SUPPORTED")` when missing). Handler `validatePayload` validates the payload strictly.
2. Inside one storage transaction: resolve session/story/world (`identify-session-world`), authorize the control mode, then check idempotency.
3. `idempotency-check`: if `idempotencyKey` was supplied, search the session's `interaction.applied` events for the same key. Same key + same interaction type returns a replayed result: current session, the prior `interaction.applied` event, `status: "replayed"`, publication zeros, no writes and no publication. Same key + different type raises `RuntimeError("INVALID_COMMAND")`. Control-mode authorization always runs before this lookup.
4. Non-replayed interactions run handler stages against scoped repositories:
   - `validate-entities`: handler verifies entities exist, belong to the session world, are not archived and satisfy domain preconditions.
   - `evaluate-rules`: handler returns `{ allowed, reason? }`; denial raises `DomainError("INVALID_TRANSITION")` with handler details.
   - `prepare-changes`: handler computes the plan embedded in the pipeline state.
   - `execute-operations`: handler performs repository mutations through the scoped repositories and returns `{ summary, events }` where each event draft has `eventType`, optional `payload`, optional `relatedEntities`.
   - `record-events`: primary event drafts are appended in order; the first uses the input `causedByEventId`, and each subsequent draft is caused by the previous newly recorded event. Then `interaction.applied` is recorded with payload `{ commandId, interactionType, idempotencyKey?, outcome: summary }`, caused by the last primary event (or the input cause if the handler emitted none), with `relatedEntities` = session plus deduplicated primary related entities.
5. Commit. Only then `publish`.

### Built-in `character.move`

Payload is strict: `{ characterId: UUID, locationId: UUID, expectedVersion?: positive int }`. Rules: session must be `Active`, world must not be archived, character must exist in the session world and not be archived, destination location must exist in the same world and not be archived, destination must differ from the character's current `locationId`. `execute-operations` updates the character via the domain-backed repository with `expectedVersion` when supplied; if the character had a previous location the event is `character.moved` with `{ from, to }`, otherwise `character.arrived` with `{ location }`; `outcome` carries `{ characterId, fromLocationId, toLocationId, characterVersion }`. Both events and the character update commit or roll back together.

## Control modes

`session.config.controlMode` is an optional string defaulting to `"manual"`. Legacy session config such as `{ mode: "player_controlled" }` is ignored. The registry rejects unknown modes with `CONTROL_MODE_UNSUPPORTED` and non-string/blank values with the same code. Only `manual` is implemented in PF-003: it allows `human` and `system` actors and denies `ai`/`simulation` with `CONTROL_MODE_DENIED`. Future modes register through `ControlModeRegistry.register({ id, name, description, authorize })`; duplicate IDs fail with `EXECUTION_STATE_INVALID`, invalid IDs with `INVALID_COMMAND`.

## Execution limits and failures

- Defaults: `maxStages: 32`, `timeoutMs: 30000`; injectable clock and limits via `createNarrativeRuntime`. Exceeding budget/deadline throws `RuntimeError("EXECUTION_LIMIT_EXCEEDED")` before commit.
- Pre-commit failures keep `RuntimeError`/`DomainError` typed. Unexpected infrastructure failures before commit are wrapped in `RuntimeError("EXECUTION_FAILED")` with `details.committed = false`; the storage transaction rolls back all state and event writes.
- Post-commit publisher failure: state and events are already durable. The runtime throws `RuntimeError("EXECUTION_FAILED")` with `details { committed: true, sessionId, eventIds }` so callers know not to retry state mutation blindly. Recovery uses the event log and interaction idempotency keys.
- `InMemoryEventPublisher` counts subscriber-event deliveries; subscriber failures are retained in memory (`pendingCount`, `pendingFailures`, `retryPending`) and reported as `{ delivered, failed, pending }`. Retrying pending notifications is at-least-once and may duplicate delivery; no exactly-once guarantee exists and no durable outbox is implemented in PF-003. The durable event log is the recovery source of truth.

## Persistence and recovery

Durable state: sessions, stories, worlds, characters, locations and all events (including `sequence`, `causedByEventId`, payloads and related entities). Transient state: execution context, tracker stage lists, prepared handler data, pending publisher retries and idempotency lookup cache (recomputed from events). Execution context is never persisted.

`recoverSession(sessionId)` uses a read-only storage transaction and rebuilds a snapshot from persisted session/story/world + event history: ordered events, `nextSequence` (`max(sequence)+1`, minimum 1), `unsequencedEventCount` (legacy rows with `sequence = 0`), `sequenceContiguous` (ignoring legacy rows, positive sequences must be `1..max` without gaps), `consistent`, and human-readable `notes` (archived world, legacy events, non-contiguous history, session status). It works for archived worlds and does not mutate anything. A process crash before commit leaves no partial writes; a crash after commit preserves state and events, while in-memory publication state may be lost. Recovery does not reconstruct full world simulation, memory or agent state — those are later phases.

## New domain events

Added to the domain registry: `session.started`, `session.continued`, `session.resumed`, `session.completed`, `session.archived`, `interaction.applied`. `session.paused` existed already and now accepts `{ reason? }`. `interaction.applied` payload requires `commandId` (UUID), `interactionType` (non-empty string), optional `idempotencyKey` and optional JSON-object `outcome`. Existing event types and historical payloads are unchanged; stored payloads are read verbatim.

## Causal sequencing

`events.sequence` (integer ≥ 0) is allocated per aggregate inside the append transaction: `session:<sessionId>` when the event has a session, else `world:<worldId>`. Sequence starts at 1 for new aggregates; legacy rows default to 0 (unsequenced). Partial unique indexes enforce uniqueness for `sequence > 0`; `caused_by_event_id` must reference an existing event in the same world and same aggregate (same `sessionId`, where `null === null`), and cannot reference itself. PostgreSQL takes `pg_advisory_xact_lock(hashtext(aggregateKey))` before `max(sequence)+1`; SQLite's immediate write transaction serializes writers.

## HTTP API additions

- `POST /api/v1/sessions/:id/{start,continue,pause,resume,finish,archive}` body: `{ expectedVersion, commandId?, actor?, causedByEventId?, reason?, note? }` (strict). Response: `SessionLifecycleResponse`.
- `POST /api/v1/sessions/:id/interactions` body: `{ type, payload, commandId?, actor?, idempotencyKey?, causedByEventId? }`. Response: `InteractionResponse`.
- `GET /api/v1/sessions/:id/recovery` response: `SessionRecoveryResponse`.

Runtime error mapping adds `details.runtimeCode` (and optional `details.details`): `INVALID_COMMAND` → 400 `VALIDATION_ERROR`; `COMMAND_NOT_SUPPORTED`, `CONTROL_MODE_UNSUPPORTED`, `CONTROL_MODE_DENIED`, `EXECUTION_LIMIT_EXCEEDED` → 422 `UNPROCESSABLE_ENTITY`; `EXECUTION_STATE_INVALID`, `EXECUTION_FAILED`, `SERVICE_NOT_REGISTERED` → 500 `INTERNAL_ERROR`. Domain errors keep the existing mapping.

## Known limitations and technical debt

- Real PostgreSQL server execution (`pg.Pool`, multi-connection advisory locks) is **not verified** locally; embedded PGlite verifies adapter SQL only. SQLite is verified directly.
- PostgreSQL read-only lifecycle checks (`continue`) and interaction authorization/idempotency preflight read the session under READ COMMITTED without locking the session row; a concurrent state transition can race with them. Writes still enforce `expectedVersion` and entity/event transactions remain atomic. PostgreSQL default isolation / explicit locking before preflight checks is future hardening.
- No durable outbox/queue, no background retry worker, no exactly-once delivery.
- Lifecycle commands do not have idempotency keys; repeating an invalid transition fails cleanly without writes. Repeating a successful transition with the same `expectedVersion` yields a domain conflict/invalid transition.
- Control modes beyond `manual` are registry extension points only; no AI/simulation/multi-agent orchestration is implemented.
- Recovery is a session-level snapshot, not full process resumption of in-flight interactions or agent state.
- SQLite serializes all writers database-wide, including runtime transactions.
