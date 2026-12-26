# ADR-006: Transaction Boundaries

Status: Accepted (PF-002.2); extended by PF-003 (see ADR-014)

## Update (PF-003)

Every runtime lifecycle command and interaction runs inside exactly one `storage.transaction(callback)`. All runtime repository reads/writes, including a handler's entity mutations and event appends, use the callback's transaction-scoped repositories; ambient `storage.repositories` is never used inside runtime execution. Runtime pipelines never open nested transactions; an overlapping attempt on the serialized SQLite gate surfaces as a typed pre-commit `EXECUTION_FAILED` with `details.committed = false`. Narrative state changes and their events commit or roll back together, and event publication happens only after the transaction resolves. External/AI/network calls must stay outside storage transactions. See ADR-014 for failure classes and publication semantics.

Storage exposes a callback transaction with transaction-scoped repository ports bound to a single underlying transaction. Successful callbacks commit; errors roll back. Repository methods invoked through those scoped ports use the bound transaction directly and do not open nested transactions. Explicit nested or overlapping runner calls are rejected to keep transaction ownership unambiguous. SQLite uses `BEGIN IMMEDIATE`; standalone repository operations share a FIFO gate with the unit of work so they cannot join its transaction. PostgreSQL uses one Drizzle transaction connection. PostgreSQL migration runs reserve a `PoolClient` and hold a session advisory lock until checksums and migration history are committed. No database types cross into the domain layer.
