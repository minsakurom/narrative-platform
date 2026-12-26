# ADR-013: Event Model and Causal Ordering

Status: Accepted (PF-003)

## Context

ADR-008 required aggregate-scoped causal sequencing to be allocated inside the same transaction as narrative state, added to the event contract and migration history before exposure, and never globally across unrelated aggregates. PF-003 records lifecycle and interaction events with causal relations.

## Decision

- **Contract**: `Event` gains `sequence` (integer ≥ 0, required in read DTOs) and `causedByEventId` (UUID or null). `CreateEventInput` accepts optional `causedByEventId`. `createEvent` keeps a placeholder `sequence: 1` before persistence allocates the real sequence; persisted events returned by repositories are authoritative.
- **Aggregate scope**: `session:<sessionId>` when `sessionId` is present, otherwise `world:<worldId>` for session-less events. Sequence numbering is independent per aggregate and begins at 1.
- **Allocation**: inside the append transaction, the storage adapter computes `max(sequence) + 1` for the aggregate and inserts it. PostgreSQL takes `pg_advisory_xact_lock(hashtext(aggregateKey))` first; SQLite relies on `BEGIN IMMEDIATE` serialization. Failed appends and rolled-back transactions consume no sequence.
- **Integrity**: partial unique indexes `uq_events_session_sequence` and `uq_events_world_sequence` enforce uniqueness for `sequence > 0`; `caused_by_event_id` stores a validated causal reference. Append validation requires the cause to exist, belong to the same world, belong to the same aggregate (same `sessionId`, with `null === null`), and not reference itself. No foreign key is declared so legacy causal references can remain null; validation happens in the repository transaction.
- **Migration**: `0003_event_sequence_and_causality` for SQLite and PostgreSQL adds `sequence INTEGER NOT NULL DEFAULT 0 CHECK (sequence >= 0)`, `caused_by_event_id TEXT`, the two partial unique indexes and `idx_events_caused_by`. Existing rows remain untouched with `sequence = 0` (legacy/unsequenced) and `causedByEventId = null`, preserving historical compatibility.
- **Ordering**: listing order remains `recordedAt ASC, id ASC`. `sequence` expresses causal order per aggregate; it is not a global order and does not reorder list results.
- **New registered events**: `session.started`, `session.continued` (`{ note? max 2000 }`), `session.resumed`, `session.completed`, `session.archived`, `interaction.applied` (`{ commandId, interactionType, idempotencyKey?, outcome? }`). Existing `session.paused` accepts optional `reason` (max 200). `(eventType, schemaVersion)` registry validation stays enforced on append; legacy persisted payloads are never rewritten on read.
- **Runtime recording**: event drafts recorded by the runtime are appended through `TransactionalEventRecorder` using the transaction-scoped event repository only. Interaction primary events chain from optional input `causedByEventId`; `interaction.applied` is caused by the last primary event or the input cause. Lifecycle events are caused by input `causedByEventId` when supplied.

## Consequences

- Every runtime state change has a causally ordered, append-only record per session (or per world for session-less events).
- Legacy rows are explicitly detectable via `sequence = 0` and recovery reports `unsequencedEventCount`.
- Cross-session causal references are rejected at append time; cross-world compensation remains expressible via payload references rather than `causedByEventId`.
