# ADR-014: Runtime Transaction Boundaries, Idempotency and Post-Commit Publication

Status: Accepted (PF-003)

## Context

ADR-006 established callback transactions with transaction-scoped repositories and no nested/overlapping runners; ambient `storage.repositories` operations never join the callback transaction. PF-003 must keep narrative state changes and their events atomic, keep network/AI/external calls outside storage transactions, and handle notification failures honestly.

## Decision

- **Atomic unit**: every lifecycle command and interaction runs inside exactly one `storage.transaction(async (repos) => ...)`. All reads/writes (session, story, world, characters, locations, event append, sequence allocation) use `repos` passed to the callback, never `storage.repositories`. Handlers receive those scoped repositories. No nested transactions are opened; concurrent runtime calls on SQLite are serialized by the database writer gate, and an overlapping transaction attempt surfaces as a typed pre-commit `EXECUTION_FAILED` (`committed: false`).
- **Expected versions**: lifecycle `expectedVersion` is validated against the loaded session and passed to `sessions.transition`; interaction payload `expectedVersion` is passed to domain `updateCharacter` (optimistic locking). Stale versions raise `DomainError("CONFLICT")` and roll back all writes/events; failed attempts consume no event sequence.
- **Failure classes**: pre-commit failures (validation, authorization, rules, stale version, invalid event draft, limit/deadline, infrastructure error) roll back all state/events and publish nothing. Publisher failures after commit leave committed state/events intact, report `EXECUTION_FAILED` with `details.committed = true` and event IDs, and retain pending subscriber deliveries in memory when using `InMemoryEventPublisher`.
- **External calls**: any future AI, network or tool integration must run outside the storage transaction, persisting only its validated inputs/outputs through runtime commands/events. No external calls exist inside the current pipeline.
- **Idempotency**: interactions accept an optional trimmed `idempotencyKey` (1–200 chars). Authorization runs first; then a prior `interaction.applied` event in the same session with the same key and type yields a replay result without writes or publication. Same key with a different type raises `INVALID_COMMAND`. This is log-based idempotency over the immutable event history, not a separate dedupe table. Lifecycle actions have no idempotency key.
- **Publication**: publication happens strictly after the transaction resolves. `InMemoryEventPublisher` counts successful `(event, subscriber)` deliveries, retains failed notifications (`pendingFailures`, `pendingCount`) and offers `retryPending()`, reporting `{ delivered, failed, pending }`. Retried delivery is at-least-once per subscriber and may duplicate; no exactly-once guarantee is claimed and no durable outbox is implemented in PF-003. If a custom publisher throws after commit, the runtime preserves committed data and reports the committed failure; recovery relies on the durable event log (`listAllEvents`/`replayEvents` pattern) and idempotent interaction replay, accepting that some notifications may be lost or duplicated until a future outbox exists.

## Consequences

- Entity/state updates and related events are atomic; invalid event drafts roll back prior entity writes in the same transaction.
- No events are ever published from a rolled-back transaction.
- Consumers must inspect `details.committed` before retrying failed commands; notification delivery is explicitly not exactly-once.
- Durable outbox, delivery acknowledgement and background retry worker remain future work.
