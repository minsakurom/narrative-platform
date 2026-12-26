# ADR-015: Session Recovery Model

Status: Accepted (PF-003)

## Context

Processes can stop before commit, after commit or after commit but before notifications. PF-003 needs honest, in-scope session recovery without persisting transient execution context or rebuilding full simulation memory.

## Decision

- **Durable vs transient**: sessions, stories, worlds, characters, locations and events (including `sequence`, `causedByEventId`, payload, related entities) are durable in storage. Execution context, tracker stage lists, prepared handler data, pipeline state, in-memory pending notifications and idempotency lookup state are transient and never persisted. Idempotency lookups are recomputed from durable `interaction.applied` events.
- **Crash before commit**: the storage transaction rolls back; no partial state or event writes; callers may retry a fresh command.
- **Crash after commit**: state and events are durable. In-memory post-commit notifications may be lost; they are recoverable only by replaying the durable event log through a publisher (`replayEvents`/`listAllEvents`). A failed publisher invocation in the same process throws `EXECUTION_FAILED` with `committed: true` and event IDs; re-issuing the same interaction with the same `idempotencyKey` returns the persisted `interaction.applied` event without mutation or republication.
- **Recovery API**: `NarrativeRuntime.recoverSession(sessionId)` opens a read-only transaction with scoped repositories and returns `{ session, story, world, events, nextSequence, unsequencedEventCount, sequenceContiguous, consistent, notes }`. `nextSequence = max(sequence) + 1` with minimum 1; legacy `sequence = 0` rows increment `unsequencedEventCount`; `sequenceContiguous` requires positive sequences to be exactly `1..max`; notes report archived worlds, legacy events, gaps and lifecycle status hints (for example completed/archived). Recovery is read-only, repeatable and allowed for archived worlds; lifecycle writes into archived worlds still fail.
- **Scope**: recovery reconstructs session-level context and event coherence only. It does not reconstruct agent memory, long-horizon simulation state, in-flight external/AI tool calls or uncommitted prepared changes. It does not repair or rewrite history.

## Consequences

- Operators can inspect a session after restart and know exactly what is durable.
- Recovery never mutates the log; non-contiguous or legacy histories are reported, not silently fixed.
- Full process resumption and durable delivery remain future phases.
