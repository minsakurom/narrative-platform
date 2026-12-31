# Continuity Migration (v7 — `0007_narrative_continuities_and_inheritance`)

Migration 7 introduces narrative continuities and selective inheritance while preserving all data
created by Phase 2.1 and earlier. It is implemented for both SQLite and PostgreSQL under
`packages/storage/src/{sqlite,postgres}/migrations.ts` and runs automatically when the server opens
storage. No standalone migration command is required.

## Schema changes

New tables:

- `narrative_continuities` (`id`, `world_id`, `name`, `description`, `type`, `status`,
  `parent_continuity_id`, `inheritance_mode`, `memory_policy_json`, `canon_policy_json`,
  `metadata_json`, timestamps, `archived_at`, `version`).
- `memory_inheritances` (`id`, `source_continuity_id`, `target_continuity_id`, `source_memory_id`,
  `source_canon_record_id`, `inherited_snapshot_json`, `source_type`, `selected_by`, `selected_at`,
  `created_at`, `metadata_json`).
- `continuity_migration_review` (SQLite/PostgreSQL review table for legacy indicators; see below).

Altered tables:

| Table                | Changes                                                                                                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `conversations`      | Adds `continuity_id` (NOT NULL after backfill) and an index `idx_conversations_continuity`.                                                                                                                                                       |
| `narrative_memories` | Adds `continuity_id`, `scope`, `shared`, `shared_at`, `sharing_justification`, `experienced_by_character_id`, `remembered_by_character_id`, `metadata_json`; removes the legacy `UNIQUE (conversation_id, kind)` rule; adds scope/shared indexes. |
| `canon_proposals`    | Adds `origin_continuity_id` and destination scope columns (`scope_type`, `continuity_id`); indexes by scope and origin.                                                                                                                           |

Indexes added include continuities by world, conversations by continuity, memories by
continuity/character, shared collective memories, inherited records by target, provenance by source,
and canon by scope.

## Backfill decisions

- **Main continuity per world**: for every existing world an `active` `main` continuity is created
  with deterministic UUIDs derived from the world id, default main policies and
  `inheritanceMode = isolated`.
- **Legacy conversations**: all pre-2.2 conversations are attached to their world's main
  continuity. The migration **does not pretend to detect alternate continuities**: the schema had no
  concept of continuity, so assigning every legacy conversation to `main` preserves the previous
  behaviour of one shared narrative space per world. The decision is documented here rather than
  inferred silently.
- **Legacy memories**: memories inherit the continuity of their conversation, are marked
  `scope = individual`, `shared = false` (no explicit sharing existed), keep their character as both
  `experienced_by_character_id` and `remembered_by_character_id`, and get empty metadata.
- **Legacy canon proposals / canon records**: scoped to `world` (`scope_type = world`,
  `continuity_id = NULL`) with `origin_continuity_id` set to the world's main continuity, preserving
  the 2.1 world-level confirmation behaviour.
- Messages, sequences, generations, proposals, relationships and all other records are preserved
  untouched.

## Legacy review indicators

The migration scans existing conversation fields for hints that a legacy conversation might have
been intended as an alternate storyline (case-insensitive keywords: `alternate`, `experimental`,
`continuity`, `timeline`, `branch`, `fork`) and writes matching rows to
`continuity_migration_review` with the world, conversation, matched indicator, detail and
`resolved = 0`. These are **advisory only**: no conversation is reclassified, split, or reassigned
based on them. Reviewers can inspect the table and manually create branches/reassign conversations
if they decide the hint was meaningful.

## Rebuild and dialect-specific notes

- **SQLite** cannot drop a column constraint in place, so the migration rebuilds `narrative_memories`
  as `narrative_memories_2_2` with all new columns, copies existing rows, drops the old table, renames
  the new one, and recreates indexes. The legacy `UNIQUE (conversation_id, kind)` rule is removed so
  a conversation can hold multiple memories over time; logical uniqueness of the conversation summary
  is maintained by `getByConversation`/`upsertByConversation` in the repository layer.
- **PostgreSQL / PGlite** drops the legacy unique constraint with
  `ALTER TABLE narrative_memories DROP CONSTRAINT IF EXISTS narrative_memories_conversation_id_kind_key;`
  and adds the new columns, scope columns and indexes.

## Integrity guards

Both dialects create triggers/constraints enforcing:

- `narrative_continuities.parent_continuity_id` references a continuity in the same world.
- `conversations.continuity_id` references an existing continuity in the conversation's world.
- `narrative_memories.continuity_id` references a continuity in the memory's world.
- `canon_proposals` scope consistency (continuity scope requires `continuity_id`, world scope keeps
  it NULL, both match the origin continuity's world).
- `memory_inheritances` source/target live in the same world and are distinct, and inheritance rows
  are immutable (UPDATE/DELETE rejected).

## Validation and idempotency

The migration validates that no conversation remains without a continuity before completing and
raises an error if any orphan is found. A partially failed migration rolls back and leaves the
migration history unchanged; re-running migrations on an already migrated database is a no-op.

Coverage:

- `packages/storage/tests/migrations/sqlite-migrations.test.ts` builds a legacy v1–v6 database with
  conversations, messages, a relationship, a legacy memory and a pending canon proposal, upgrades
  to v7, verifies deterministic main continuity/backfill, review indicators without reclassification,
  preserved messages/sequences/relationships, zero orphan conversations, idempotent re-run, and
  multiple memories per conversation after the unique rule removal.
- `packages/storage/tests/migrations/postgres/postgres-migrations.test.ts` runs the PostgreSQL
  migrations on embedded PGlite, including clean idempotent initialization with triggers and
  constraints and checksum enforcement.

## Limitations

- No legacy alternate-continuity detection beyond the advisory keyword indicators.
- No automatic splitting of legacy conversations into branches; this remains a manual decision.
- There is no downgrade path to a v6 schema.
