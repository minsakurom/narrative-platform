# Storage Architecture (PF-002)

`@narrative/storage` implements repository ports defined over `@narrative/domain` entities using **Drizzle ORM** across two relational engines:

- **SQLite** (`better-sqlite3`): default local persistence for development, single-node execution, and desktop-embedded readiness.
- **PostgreSQL** (`pg` / `node-postgres`): remote relational adapter sharing the same repository contract, migration versioning, and domain invariants.

## Entity relationship diagram

```mermaid
erDiagram
  UNIVERSES ||--o{ WORLDS : "contains"
  WORLDS ||--o{ CHARACTERS : "contains"
  WORLDS ||--o{ LOCATIONS : "contains"
  LOCATIONS o|--o{ LOCATIONS : "parent_id (same world)"
  WORLDS ||--o{ RELATIONSHIPS : "scopes"
  WORLDS ||--o{ STORIES : "contains"
  WORLDS ||--o{ SESSIONS : "scopes"
  STORIES ||--o{ SESSIONS : "executes"
  WORLDS ||--o{ EVENTS : "records"
  SESSIONS o|--o{ EVENTS : "optional session_id"

  UNIVERSES {
    text id PK
    text name
    text description
    json metadata_json
    text created_at
    text modified_at
    text archived_at
    int version
  }
  WORLDS {
    text id PK
    text universe_id FK
    text name
    int canon_version
    json world_configuration_json
    int version
  }
  CHARACTERS {
    text id PK
    text world_id FK
    text name
    json personality_json
    json attributes_json
    json current_state_json
    int version
  }
  LOCATIONS {
    text id PK
    text world_id FK
    text name
    text location_type
    text parent_id FK
  }
  RELATIONSHIPS {
    text id PK
    text world_id FK
    text source_entity_type
    text source_entity_id
    text target_entity_type
    text target_entity_id
    text relationship_type
    bool directed
    text canonical_key
  }
  STORIES {
    text id PK
    text world_id FK
    text name
    text status
    int version
  }
  SESSIONS {
    text id PK
    text story_id FK
    text world_id FK
    text status
    json config_json
    json current_state_json
    text started_at
    int version
  }
  EVENTS {
    text id PK
    text world_id FK
    text event_type
    json payload_json
    text occurred_at
    text recorded_at
    json related_entities_json
    text session_id FK
    int schema_version
    int sequence
    text caused_by_event_id
  }
```

## Database constraints and triggers

Both SQLite (`0001_initial_domain_schema`) and PostgreSQL (`0001_initial_domain_schema`) enforce:

- **Foreign keys:** `PRAGMA foreign_keys = ON` is enabled on every SQLite connection; all foreign keys use `ON DELETE RESTRICT`.
- **Composite same-world FKs:**
  - `locations(world_id, parent_id) -> locations(world_id, id)` prevents cross-world parent links at the database level while permitting `parent_id IS NULL`.
  - `sessions(world_id, story_id) -> stories(world_id, id)` guarantees every session belongs to the same world as its parent story.
  - `events(world_id, session_id) -> sessions(world_id, id)` guarantees optional session references match the event's world.
- **Active relationship uniqueness:** `uq_relationships_active_canonical` on `(world_id, relationship_type, canonical_key) WHERE archived_at IS NULL` enforces directed orientation vs. undirected symmetry `(A, B) === (B, A)` while allowing new relationships after archiving.
- **Event immutability triggers:** `trg_events_prevent_update` and `trg_events_prevent_delete` abort any SQL `UPDATE` or `DELETE` on `events` in both dialects. `translateDriverError` walks wrapped Drizzle `cause` chains and translates these failures into `DomainError("IMMUTABLE_RECORD", ...)`.
- **Event causal ordering (PF-003, migration `0003_event_sequence_and_causality`):** `events` adds `sequence INTEGER NOT NULL DEFAULT 0 CHECK (sequence >= 0)` and `caused_by_event_id TEXT`, partial unique indexes `uq_events_session_sequence` / `uq_events_world_sequence` for `sequence > 0`, and `idx_events_caused_by`. Existing rows keep `sequence = 0` as legacy/unsequenced. Sequence is allocated per aggregate inside the append transaction (`session:<sessionId>` when `sessionId` is set, else `world:<worldId>`) as `max(sequence) + 1`; PostgreSQL takes `pg_advisory_xact_lock(hashtext(aggregateKey))` first. `causedByEventId` must reference an existing event in the same world and aggregate (same `sessionId`, `null === null`) and cannot reference itself.

## Versioned migrations

- Both engines track applied versions in `schema_migrations(version, name, checksum, applied_at)`.
- Each migration's SQL text is hashed with SHA-256 (`computeMigrationChecksum`). Re-running migrations on an initialized database skips already-applied versions only after verifying that name and checksum match (`MigrationError` otherwise).
- SQLite migrations run inside `sqlite.transaction(...)`. PostgreSQL migrations run inside explicit `BEGIN ... COMMIT` transactions with `ROLLBACK` on failure.

## Transaction boundaries (PF-002.2)

- `NarrativeStorage.transaction(callback)` gives the callback transaction-scoped repository ports bound to one database transaction. These repository methods execute directly against that transaction and do not start nested transactions. Callbacks must use the scoped repositories passed to them; the ambient `storage.repositories` collection stays outside the transaction. Explicit nested or overlapping runner calls are rejected consistently.
- SQLite starts `BEGIN IMMEDIATE` before invoking the callback and commits only after it resolves; thrown errors roll back the complete callback. Standalone repository operations and unit-of-work callbacks share a FIFO operation gate so outside operations wait until the transaction ends and cannot accidentally join its rollback. `BEGIN IMMEDIATE` also serializes hierarchy validation and writes.
- PostgreSQL reserves one Drizzle transaction connection for the callback; callback repositories are constructed over that transaction. Errors reject the callback and Drizzle rolls it back.
- PostgresPool migration startup reserves one `PoolClient` and holds a session advisory lock around checksum verification, pending migration SQL, each migration's history row, and its transaction. All `BEGIN`, migration statements, history reads/writes, `COMMIT`/`ROLLBACK`, and the advisory lock use that reserved client; it is released in `finally`.
- Locations and relationships carry `version`. Updates compare `expectedVersion`, increment on success, and report `CONFLICT` for stale writers. Archive also uses compare-and-swap.
- PostgreSQL location create/update takes a transaction advisory lock keyed by world before reading the hierarchy. SQLite write transactions acquire the database writer lock before validation. SQLite therefore serializes writers database-wide; PostgreSQL serializes only a world.
- PF-003 runtime commands use the same runner: one callback per lifecycle command or interaction, using only transaction-scoped repository ports for reads, entity updates and event appends; state and events commit or roll back together and publication occurs only after the callback resolves (ADR-014). Event append additionally takes an aggregate-scoped advisory lock in PostgreSQL for sequence allocation.

## Known limitations and verification scope

- SQLite migrations, disk reconnection persistence, transactions, and repository operations are verified directly against `better-sqlite3`.
- PostgreSQL migrations, triggers, constraints, and repository operations are verified against embedded **PGlite** (`@electric-sql/pglite`, real PostgreSQL compiled to WebAssembly).
- Execution against an external standalone PostgreSQL TCP server via `pg.Pool` is implemented in `createPostgresStorage` and remains **NOT EXECUTED** in this environment because no external PostgreSQL server is running locally.

## Event ordering and payload validation

Events list by `recordedAt`, then UUID. This gives timestamp ordering with deterministic tie-breaking for a persisted set; it is not transaction commit order or a global sequence. PF-003 adds aggregate-scoped `sequence` (allocated inside the append transaction) and `causedByEventId` for causal order per session or per world; see ADR-008 and ADR-013. Event writes validate `(eventType, schemaVersion)` against the domain registry. Existing persisted rows are mapped as stored and are not validated, normalized, or rewritten during reads; pre-PF-003 rows read back with `sequence = 0` and `causedByEventId = null`. `event.compensated@1` requires `payload.compensatesEventId`.
