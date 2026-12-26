# ADR-008: Event Ordering

Status: Accepted (PF-002.2)

## Ordering dimensions

The platform distinguishes four different notions of event order:

- **Timestamp order:** events are listed by `recordedAt` ascending, with `id` ascending as the deterministic tie-breaker. `occurredAt` is narrative time supplied by the caller and is not used for storage ordering.
- **Deterministic order:** for the same persisted set of events, repeated listing returns the same order. This is a stable tie-broken sort, not an insertion counter.
- **Commit order:** timestamps are captured before a transaction commits, so `recordedAt` order does not prove commit order across concurrent transactions. PF-002.2 adds no sequence column and therefore makes no commit-order guarantee.
- **Causal order:** timestamp order does not prove narrative causality. Clock resolution, clock adjustments, and concurrent transactions mean two causally related events can share a timestamp or sort against their discovery order.

## Decision

Events are ordered by `recordedAt` and then UUID. PF-002.2 deliberately adds no global monotonic sequence: a global allocator would serialize unrelated worlds and sessions and would still need an explicit transaction boundary to be meaningful. If PF-003 requires strict causal order, the sequence must be allocated inside the same transaction that commits narrative state and its event, scoped to the aggregate boundary (for example one world or one session), never globally across unrelated aggregates. Any such sequence must be part of the event contract and migration history before it is exposed.

## Payload contracts and immutability

Event payload interpretation is registered by `(eventType, schemaVersion)`. Unsupported combinations are rejected on append. Existing stored payloads are returned unchanged and are never rewritten or normalized on read. `createCompensatingEvent` returns a typed `CompensatingEvent` whose `event.compensated@1` payload requires `compensatesEventId`; it appends a new event and does not mutate the original event.

## Update (PF-003)

PF-003 implemented the aggregate-scoped causal sequence described above; see ADR-013 for the final model. `events.sequence` starts at 1 per `session:<sessionId>` (or `world:<worldId>` for session-less events), is allocated inside the append transaction, and legacy rows keep `sequence = 0` as unsequenced history. `caused_by_event_id` links an event to a validated cause in the same world and aggregate. Listing order remains `recordedAt ASC, id ASC`; sequence expresses causal order per aggregate, not a global commit order.
