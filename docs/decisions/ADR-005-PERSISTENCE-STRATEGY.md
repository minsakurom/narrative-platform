# ADR-005: Relational Persistence and Migration Strategy

- Status: Accepted
- Date: 2026-12-24
- Deciders: Narrative Platform engineering
- Related: ADR-003 (versions and modules), ADR-004 (domain boundaries)

## Context

PF-002 requires real, transactional, version-migrated persistence with local SQLite operation and a PostgreSQL-compatible architecture for remote deployments, verified on Windows without Visual Studio C++ native build tools installed locally.

## Decision

1. **Use Drizzle ORM (`drizzle-orm@0.45.4`) across both dialects:**
   - SQLite schema via `drizzle-orm/sqlite-core` and driver `better-sqlite3@13.2.0` (verified to ship prebuilt Windows/Linux/macOS binaries without requiring a local C++ compiler).
   - PostgreSQL schema via `drizzle-orm/pg-core` (`jsonb`, `boolean`, `text`, `integer`) and driver `pg@8.23.1`.
2. **Enforce database-level integrity alongside domain checks:**
   - Enable `PRAGMA foreign_keys = ON`, `busy_timeout = 5000`, and `WAL` mode (for file-backed SQLite).
   - Composite unique constraints + composite foreign keys `(world_id, parent_id)` on `locations`, `(world_id, story_id)` on `sessions`, and `(world_id, session_id)` on `events` enforce same-world integrity inside the database.
   - Partial unique index `uq_relationships_active_canonical ... WHERE archived_at IS NULL` enforces directed vs. undirected relationship uniqueness while allowing re-creation after archiving.
   - Database triggers (`trg_events_prevent_update`, `trg_events_prevent_delete`) reject `UPDATE` and `DELETE` on `events` in both SQLite and PostgreSQL.
3. **Explicit versioned SQL migrations with SHA-256 checksum verification:**
   - Migrations are stored as versioned SQL definitions in `@narrative/storage` and tracked in `schema_migrations(version, name, checksum, applied_at)`.
   - Applying migrations is idempotent and fails fast (`MigrationError`) if an already-applied migration's SQL is altered.
4. **Transaction model per driver:**
   - SQLite repositories execute inside synchronous `sqlite.transaction(...)()` blocks because `better-sqlite3` forbids returning `Promise` values inside transactions.
   - PostgreSQL repositories execute inside async `db.transaction(async (tx) => ...)` blocks.
   - Optimistic concurrency uses `WHERE id = ? AND version = ?` with `.returning({ id })` so both `node-postgres` and `PGlite` behave identically without relying on driver-specific row-count properties.
5. **Verify PostgreSQL dialect and triggers with embedded `@electric-sql/pglite`:**
   - `@electric-sql/pglite@0.6.4` executes the exact PostgreSQL `pg-core` Drizzle queries, PL/pgSQL triggers, composite FKs, and partial unique indexes during automated tests when no external PostgreSQL server is present.
   - External live `pg.Pool` server verification remains explicitly documented as not executed unless run against a real PostgreSQL instance.

## Consequences

- Local SQLite persistence works out-of-the-box on Windows, Linux, and macOS with prebuilt binaries and zero external services.
- PostgreSQL SQL migrations, triggers, and Drizzle queries are exercised in CI and locally via PGlite rather than mocked arrays, while any unexecuted external TCP PostgreSQL testing is reported transparently.
- Adding future columns/tables (e.g., Memory, Snapshots, Documents in PF-003+) appends version `0002+` migrations cleanly without rewriting `0001`.
