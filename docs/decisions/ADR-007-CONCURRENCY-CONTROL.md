# ADR-007: Concurrency Control

Status: Accepted (PF-002.2); extended by PF-003

Mutable locations and relationships carry integer versions. API updates require `expectedVersion`; writes compare and increment atomically, and a stale writer receives `CONFLICT`. Archive operations use the version read in their transaction and fail if another writer wins.

Location hierarchy changes require serialization beyond optimistic version checks. PostgreSQL takes a transaction advisory lock derived from the world ID before reading the hierarchy. SQLite starts immediate write transactions before the hierarchy read, serializing all writers to that SQLite database. PostgreSQL serialization is per world; SQLite serialization is database-wide. These locks protect repository operations; direct SQL writers must follow the same locking protocol to preserve acyclicity.

## Update (PF-003)

Runtime mutations keep optimistic locking: lifecycle commands validate and pass session `expectedVersion`; character updates through `character.move` pass `expectedVersion` to the repository and stale writers get `DomainError("CONFLICT")` with a full rollback. Event sequence allocation takes `pg_advisory_xact_lock(hashtext(aggregateKey))` in PostgreSQL (per session or world aggregate) in addition to the world advisory lock, and relies on SQLite's immediate write transaction. Stale competing interaction requests tested under SQLite leave one winner and no partial writes or sequence gaps. Known caveat: PostgreSQL read-only preflight checks (`continue`, interaction authorization/idempotency lookup) read the session without locking it under READ COMMITTED, so they can race with a concurrent lifecycle transition; repository writes still enforce versions. This is documented technical debt, not verified multi-connection PostgreSQL behaviour.
