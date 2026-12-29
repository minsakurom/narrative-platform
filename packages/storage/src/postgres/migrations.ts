import {
  assertMigrationMatchesApplied,
  computeMigrationChecksum,
  type MigrationDefinition,
} from "../migrations.js";
import type { AppliedMigration } from "../repositories.js";

const POSTGRES_MIGRATION_0001_SQL = `
CREATE TABLE IF NOT EXISTS universes (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_universes_archived_at
  ON universes (archived_at, created_at, id);

CREATE TABLE IF NOT EXISTS worlds (
  id TEXT PRIMARY KEY NOT NULL,
  universe_id TEXT NOT NULL REFERENCES universes(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  canon_version INTEGER NOT NULL CHECK (canon_version >= 1),
  world_configuration_json JSONB NOT NULL,
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_worlds_universe_id
  ON worlds (universe_id, archived_at, created_at, id);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  personality_json JSONB NOT NULL,
  attributes_json JSONB NOT NULL,
  current_state_json JSONB NOT NULL,
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_characters_world_id
  ON characters (world_id, archived_at, created_at, id);

CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  location_type TEXT NOT NULL CHECK (
    location_type IN ('region', 'settlement', 'building', 'room', 'landmark', 'other')
  ),
  parent_id TEXT,
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT,
  UNIQUE (world_id, id),
  FOREIGN KEY (world_id, parent_id) REFERENCES locations(world_id, id) ON DELETE RESTRICT,
  CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_locations_world_id
  ON locations (world_id, archived_at, created_at, id);

CREATE INDEX IF NOT EXISTS idx_locations_parent_id
  ON locations (parent_id);

CREATE TABLE IF NOT EXISTS relationships (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  source_entity_type TEXT NOT NULL,
  source_entity_id TEXT NOT NULL,
  target_entity_type TEXT NOT NULL,
  target_entity_id TEXT NOT NULL,
  relationship_type TEXT NOT NULL,
  directed BOOLEAN NOT NULL,
  canonical_key TEXT NOT NULL,
  attributes_json JSONB NOT NULL,
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_relationships_active_canonical
  ON relationships (world_id, relationship_type, canonical_key)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_relationships_world_id
  ON relationships (world_id, archived_at, created_at, id);

CREATE INDEX IF NOT EXISTS idx_relationships_source
  ON relationships (world_id, source_entity_type, source_entity_id);

CREATE INDEX IF NOT EXISTS idx_relationships_target
  ON relationships (world_id, target_entity_type, target_entity_id);

CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_progress', 'completed', 'archived')),
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  UNIQUE (world_id, id)
);

CREATE INDEX IF NOT EXISTS idx_stories_world_id
  ON stories (world_id, status, created_at, id);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE RESTRICT,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (
    status IN ('Created', 'Active', 'Paused', 'Completed', 'Archived')
  ),
  config_json JSONB NOT NULL,
  current_state_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  started_at TEXT,
  modified_at TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  UNIQUE (world_id, id),
  FOREIGN KEY (world_id, story_id) REFERENCES stories(world_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_sessions_story_id
  ON sessions (story_id, status, created_at, id);

CREATE INDEX IF NOT EXISTS idx_sessions_world_id
  ON sessions (world_id, status, created_at, id);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  occurred_at TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  related_entities_json JSONB NOT NULL,
  session_id TEXT,
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  FOREIGN KEY (world_id, session_id) REFERENCES sessions(world_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_events_world_recorded
  ON events (world_id, recorded_at, id);

CREATE INDEX IF NOT EXISTS idx_events_session_recorded
  ON events (session_id, recorded_at, id);

CREATE INDEX IF NOT EXISTS idx_events_type
  ON events (event_type, recorded_at, id);

CREATE OR REPLACE FUNCTION prevent_event_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Committed events are immutable and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_events_prevent_update ON events;
CREATE TRIGGER trg_events_prevent_update
BEFORE UPDATE ON events
FOR EACH ROW EXECUTE FUNCTION prevent_event_mutation();

DROP TRIGGER IF EXISTS trg_events_prevent_delete ON events;
CREATE TRIGGER trg_events_prevent_delete
BEFORE DELETE ON events
FOR EACH ROW EXECUTE FUNCTION prevent_event_mutation();
`;

export const POSTGRES_MIGRATIONS: readonly MigrationDefinition[] = [
  {
    version: 1,
    name: "0001_initial_domain_schema",
    sql: POSTGRES_MIGRATION_0001_SQL,
  },
  {
    version: 2,
    name: "0002_versioned_location_relationships",
    sql: `
ALTER TABLE locations ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);
ALTER TABLE relationships ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);
`,
  },
  {
    version: 3,
    name: "0003_event_sequence_and_causality",
    sql: `
ALTER TABLE events ADD COLUMN sequence INTEGER NOT NULL DEFAULT 0 CHECK (sequence >= 0);
ALTER TABLE events ADD COLUMN caused_by_event_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_events_session_sequence
  ON events (session_id, sequence)
  WHERE session_id IS NOT NULL AND sequence > 0;

CREATE UNIQUE INDEX IF NOT EXISTS uq_events_world_sequence
  ON events (world_id, sequence)
  WHERE session_id IS NULL AND sequence > 0;

CREATE INDEX IF NOT EXISTS idx_events_caused_by
  ON events (caused_by_event_id);
`,
  },
  {
    version: 4,
    name: "0004_conversations_messages_canon_proposals",
    sql: `
CREATE UNIQUE INDEX IF NOT EXISTS uq_characters_world_id
  ON characters (world_id, id);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  character_id TEXT NOT NULL,
  story_id TEXT,
  title TEXT NOT NULL,
  scene TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'archived')),
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1),
  UNIQUE (world_id, id),
  FOREIGN KEY (world_id, character_id) REFERENCES characters(world_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (world_id, story_id) REFERENCES stories(world_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_conversations_world_character
  ON conversations (world_id, character_id, status, created_at, id);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  metadata_json JSONB NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, sequence)
);

CREATE TABLE IF NOT EXISTS canon_proposals (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE RESTRICT,
  summary TEXT NOT NULL,
  changes_json JSONB NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'rejected')),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1),
  FOREIGN KEY (world_id, conversation_id) REFERENCES conversations(world_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_canon_proposals_conversation
  ON canon_proposals (conversation_id, status, created_at, id);

CREATE INDEX IF NOT EXISTS idx_canon_proposals_world
  ON canon_proposals (world_id, status, created_at, id);
`,
  },
  {
    version: 5,
    name: "0005_ai_providers",
    sql: `
CREATE TABLE IF NOT EXISTS ai_providers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL CHECK (provider_type IN ('openai', 'openai-compatible', 'ollama')),
  base_url TEXT NOT NULL,
  api_key TEXT,
  model TEXT NOT NULL,
  temperature DOUBLE PRECISION NOT NULL DEFAULT 0.7,
  max_tokens INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_ai_providers_active
  ON ai_providers (is_active, created_at, id);
`,
  },
  {
    version: 6,
    name: "0006_generations_memories_provider_capabilities",
    sql: `
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS top_p DOUBLE PRECISION;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS context_window INTEGER;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS capabilities_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS last_tested_at TEXT;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS last_test_status TEXT;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS last_test_message TEXT;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS last_test_latency_ms INTEGER;
ALTER TABLE ai_providers ADD COLUMN IF NOT EXISTS discovered_models_json JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS ai_generations (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  provider_id TEXT,
  provider_name TEXT,
  provider_type TEXT,
  model TEXT NOT NULL,
  transport TEXT NOT NULL CHECK (transport IN ('stream', 'non_stream')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'streaming', 'completed', 'cancelled', 'failed', 'interrupted')),
  partial_content TEXT NOT NULL DEFAULT '',
  final_message_id TEXT,
  error_code TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  finished_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_ai_generations_conversation
  ON ai_generations (conversation_id, created_at, id);

CREATE TABLE IF NOT EXISTS narrative_memories (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  world_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('conversation_summary')),
  content TEXT NOT NULL,
  keywords_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  covered_from_sequence INTEGER NOT NULL CHECK (covered_from_sequence >= 1),
  covered_to_sequence INTEGER NOT NULL CHECK (covered_to_sequence >= covered_from_sequence),
  message_count INTEGER NOT NULL CHECK (message_count >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  UNIQUE (conversation_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_narrative_memories_scope
  ON narrative_memories (world_id, character_id, kind, updated_at);
`,
  },
];

export interface PostgresMigrationRow {
  readonly version: number;
  readonly name: string;
  readonly checksum: string;
  readonly applied_at: string;
}

export interface PostgresSqlExecutor {
  exec(sql: string): Promise<void>;
  query<T = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ readonly rows: readonly T[] }>;
}

export interface PostgresMigrationConnection extends PostgresSqlExecutor {
  release(): void;
}

export interface PostgresMigrationPool {
  connect(): Promise<PostgresMigrationConnection>;
}

export async function runPostgresMigrations(
  executor: PostgresSqlExecutor,
  migrations: readonly MigrationDefinition[] = POSTGRES_MIGRATIONS,
): Promise<readonly AppliedMigration[]> {
  await executor.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const existingResult = await executor.query<PostgresMigrationRow>(
    "SELECT version, name, checksum, applied_at FROM schema_migrations ORDER BY version ASC",
  );

  const appliedByVersion = new Map<number, AppliedMigration>();
  for (const row of existingResult.rows) {
    appliedByVersion.set(row.version, {
      version: row.version,
      name: row.name,
      checksum: row.checksum,
      appliedAt: row.applied_at,
    });
  }

  for (const migration of migrations) {
    const existing = appliedByVersion.get(migration.version);
    if (existing !== undefined) {
      assertMigrationMatchesApplied(migration, existing);
      continue;
    }

    await executor.exec("BEGIN");
    try {
      await executor.exec(migration.sql);
      const checksum = computeMigrationChecksum(migration.sql);
      const appliedAt = new Date().toISOString();
      await executor.query(
        "INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES ($1, $2, $3, $4)",
        [migration.version, migration.name, checksum, appliedAt],
      );
      await executor.exec("COMMIT");
    } catch (error) {
      await executor.exec("ROLLBACK").catch(() => undefined);
      throw error;
    }
  }

  const finalResult = await executor.query<PostgresMigrationRow>(
    "SELECT version, name, checksum, applied_at FROM schema_migrations ORDER BY version ASC",
  );
  return finalResult.rows.map((row) => ({
    version: row.version,
    name: row.name,
    checksum: row.checksum,
    appliedAt: row.applied_at,
  }));
}

/** Reserves one physical connection and serializes startup migrations with an advisory lock. */
export async function runPostgresPoolMigrations(
  pool: PostgresMigrationPool,
  migrations: readonly MigrationDefinition[] = POSTGRES_MIGRATIONS,
): Promise<readonly AppliedMigration[]> {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(728194603)");
    return await runPostgresMigrations(client, migrations);
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock(728194603)");
    } finally {
      client.release();
    }
  }
}
