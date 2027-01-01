import type Database from "better-sqlite3";
import {
  assertMigrationMatchesApplied,
  computeMigrationChecksum,
  type MigrationDefinition,
} from "../migrations.js";
import type { AppliedMigration } from "../repositories.js";

const SQLITE_MIGRATION_0001_SQL = `
CREATE TABLE IF NOT EXISTS universes (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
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
  world_configuration_json TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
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
  personality_json TEXT NOT NULL,
  attributes_json TEXT NOT NULL,
  current_state_json TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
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
  metadata_json TEXT NOT NULL,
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
  directed INTEGER NOT NULL CHECK (directed IN (0, 1)),
  canonical_key TEXT NOT NULL,
  attributes_json TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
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
  metadata_json TEXT NOT NULL,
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
  config_json TEXT NOT NULL,
  current_state_json TEXT NOT NULL,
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
  payload_json TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  related_entities_json TEXT NOT NULL,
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

CREATE TRIGGER IF NOT EXISTS trg_events_prevent_update
BEFORE UPDATE ON events
BEGIN
  SELECT RAISE(ABORT, 'Committed events are immutable and cannot be modified');
END;

CREATE TRIGGER IF NOT EXISTS trg_events_prevent_delete
BEFORE DELETE ON events
BEGIN
  SELECT RAISE(ABORT, 'Committed events are immutable and cannot be deleted');
END;
`;

export const SQLITE_MIGRATIONS: readonly MigrationDefinition[] = [
  {
    version: 1,
    name: "0001_initial_domain_schema",
    sql: SQLITE_MIGRATION_0001_SQL,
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
  metadata_json TEXT NOT NULL,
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
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, sequence)
);

CREATE TABLE IF NOT EXISTS canon_proposals (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE RESTRICT,
  summary TEXT NOT NULL,
  changes_json TEXT NOT NULL,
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
  temperature REAL NOT NULL DEFAULT 0.7,
  max_tokens INTEGER,
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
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
ALTER TABLE ai_providers ADD COLUMN top_p REAL;
ALTER TABLE ai_providers ADD COLUMN context_window INTEGER;
ALTER TABLE ai_providers ADD COLUMN capabilities_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE ai_providers ADD COLUMN last_tested_at TEXT;
ALTER TABLE ai_providers ADD COLUMN last_test_status TEXT;
ALTER TABLE ai_providers ADD COLUMN last_test_message TEXT;
ALTER TABLE ai_providers ADD COLUMN last_test_latency_ms INTEGER;
ALTER TABLE ai_providers ADD COLUMN discovered_models_json TEXT NOT NULL DEFAULT '[]';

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
  keywords_json TEXT NOT NULL DEFAULT '[]',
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
  {
    version: 7,
    name: "0007_narrative_continuities_and_inheritance",
    sql: `
CREATE TABLE IF NOT EXISTS narrative_continuities (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL REFERENCES worlds(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('main', 'alternate', 'experimental')),
  status TEXT NOT NULL CHECK (status IN ('active', 'archived')),
  parent_continuity_id TEXT REFERENCES narrative_continuities(id) ON DELETE RESTRICT,
  inheritance_mode TEXT NOT NULL CHECK (inheritance_mode IN ('isolated', 'selected_snapshot')),
  memory_policy_json TEXT NOT NULL,
  canon_policy_json TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  modified_at TEXT NOT NULL,
  archived_at TEXT,
  version INTEGER NOT NULL CHECK (version >= 1),
  UNIQUE (world_id, id),
  CHECK (type <> 'main' OR parent_continuity_id IS NULL),
  CHECK (parent_continuity_id IS NULL OR parent_continuity_id <> id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_narrative_continuities_world_main
  ON narrative_continuities (world_id)
  WHERE type = 'main';

CREATE INDEX IF NOT EXISTS idx_narrative_continuities_world
  ON narrative_continuities (world_id, type, status, created_at, id);

CREATE INDEX IF NOT EXISTS idx_narrative_continuities_parent
  ON narrative_continuities (parent_continuity_id);

CREATE TRIGGER IF NOT EXISTS trg_narrative_continuities_parent_same_world_insert
BEFORE INSERT ON narrative_continuities
FOR EACH ROW
WHEN NEW.parent_continuity_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM narrative_continuities p
    WHERE p.id = NEW.parent_continuity_id AND p.world_id = NEW.world_id
  )
BEGIN
  SELECT RAISE(ABORT, 'parentContinuityId must belong to the same world');
END;

CREATE TRIGGER IF NOT EXISTS trg_narrative_continuities_parent_same_world_update
BEFORE UPDATE ON narrative_continuities
FOR EACH ROW
WHEN NEW.parent_continuity_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM narrative_continuities p
    WHERE p.id = NEW.parent_continuity_id AND p.world_id = NEW.world_id
  )
BEGIN
  SELECT RAISE(ABORT, 'parentContinuityId must belong to the same world');
END;

INSERT INTO narrative_continuities (
  id, world_id, name, description, type, status, parent_continuity_id,
  inheritance_mode, memory_policy_json, canon_policy_json, metadata_json,
  created_at, modified_at, archived_at, version
)
SELECT
  substr(h, 1, 8) || '-' || substr(h, 9, 4) || '-4' || substr(h, 14, 3) ||
    '-8' || substr(h, 18, 3) || '-' || substr(h, 21, 12),
  w.id,
  'Main',
  'Main continuity created automatically during the 2.2 migration for world "' || w.name ||
    '". Conversations that existed before continuities were introduced are associated with this continuity.',
  'main',
  'active',
  NULL,
  'isolated',
  '{"individualMemory":true,"collectiveMemory":false,"crossConversationRetrieval":true}',
  '{"inheritWorldCanon":true,"allowContinuityCanon":true}',
  '{"createdBy":"migration-0007"}',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  NULL,
  1
FROM (
  SELECT
    w.*,
    substr(hex(w.id) || '0000000000000000', 1, 16) ||
      substr('0000000000000000' || hex(w.id), -16) AS h
  FROM worlds w
) AS w
WHERE NOT EXISTS (
  SELECT 1 FROM narrative_continuities c WHERE c.world_id = w.id AND c.type = 'main'
);

ALTER TABLE conversations ADD COLUMN continuity_id TEXT;

UPDATE conversations
SET continuity_id = (
  SELECT c.id FROM narrative_continuities c
  WHERE c.world_id = conversations.world_id AND c.type = 'main'
)
WHERE continuity_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_conversations_continuity
  ON conversations (continuity_id, status, modified_at, id);

CREATE TRIGGER IF NOT EXISTS trg_conversations_continuity_validate_insert
BEFORE INSERT ON conversations
FOR EACH ROW
WHEN NEW.continuity_id IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM narrative_continuities c
    WHERE c.id = NEW.continuity_id AND c.world_id = NEW.world_id
  )
BEGIN
  SELECT RAISE(ABORT, 'conversations.continuity_id must reference a continuity in the same world');
END;

CREATE TRIGGER IF NOT EXISTS trg_conversations_continuity_validate_update
BEFORE UPDATE ON conversations
FOR EACH ROW
WHEN NEW.continuity_id IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM narrative_continuities c
    WHERE c.id = NEW.continuity_id AND c.world_id = NEW.world_id
  )
BEGIN
  SELECT RAISE(ABORT, 'conversations.continuity_id must reference a continuity in the same world');
END;

UPDATE conversations SET continuity_id = continuity_id WHERE continuity_id IS NULL;

CREATE TABLE narrative_memories_2_2 (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  world_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('conversation_summary')),
  content TEXT NOT NULL,
  keywords_json TEXT NOT NULL DEFAULT '[]',
  covered_from_sequence INTEGER NOT NULL CHECK (covered_from_sequence >= 1),
  covered_to_sequence INTEGER NOT NULL CHECK (covered_to_sequence >= covered_from_sequence),
  message_count INTEGER NOT NULL CHECK (message_count >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  continuity_id TEXT,
  scope TEXT NOT NULL DEFAULT 'individual'
    CHECK (scope IN ('individual', 'collective')),
  shared INTEGER NOT NULL DEFAULT 0
    CHECK (shared IN (0, 1)),
  shared_at TEXT,
  sharing_justification TEXT,
  experienced_by_character_id TEXT,
  remembered_by_character_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);

INSERT INTO narrative_memories_2_2 (
  id, conversation_id, world_id, character_id, kind, content, keywords_json,
  covered_from_sequence, covered_to_sequence, message_count, created_at, updated_at,
  version, continuity_id, scope, shared, shared_at, sharing_justification,
  experienced_by_character_id, remembered_by_character_id, metadata_json
)
SELECT
  m.id, m.conversation_id, m.world_id, m.character_id, m.kind, m.content, m.keywords_json,
  m.covered_from_sequence, m.covered_to_sequence, m.message_count, m.created_at, m.updated_at,
  m.version,
  (SELECT c.continuity_id FROM conversations c WHERE c.id = m.conversation_id),
  'individual',
  0,
  NULL,
  NULL,
  m.character_id,
  m.character_id,
  '{}'
FROM narrative_memories m;

DROP TABLE narrative_memories;
ALTER TABLE narrative_memories_2_2 RENAME TO narrative_memories;

CREATE INDEX IF NOT EXISTS idx_narrative_memories_scope
  ON narrative_memories (world_id, character_id, kind, updated_at);

UPDATE narrative_memories
SET continuity_id = (
  SELECT c.continuity_id FROM conversations c WHERE c.id = narrative_memories.conversation_id
)
WHERE continuity_id IS NULL;

UPDATE narrative_memories
SET experienced_by_character_id = character_id
WHERE experienced_by_character_id IS NULL;

UPDATE narrative_memories
SET remembered_by_character_id = character_id
WHERE remembered_by_character_id IS NULL;

UPDATE narrative_memories
SET shared_at = updated_at
WHERE scope = 'collective' AND shared = 1 AND shared_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_narrative_memories_continuity_scope
  ON narrative_memories (continuity_id, character_id, scope, kind, updated_at);

CREATE INDEX IF NOT EXISTS idx_narrative_memories_collective_shared
  ON narrative_memories (continuity_id, scope, shared, updated_at)
  WHERE scope = 'collective' AND shared = 1;

CREATE TRIGGER IF NOT EXISTS trg_narrative_memories_continuity_insert
BEFORE INSERT ON narrative_memories
FOR EACH ROW
WHEN NEW.continuity_id IS NULL
  OR NEW.experienced_by_character_id IS NULL
  OR NEW.remembered_by_character_id IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id = NEW.conversation_id
      AND c.world_id = NEW.world_id
      AND c.continuity_id = NEW.continuity_id
  )
BEGIN
  SELECT RAISE(ABORT, 'narrative memory scope must match its conversation world, continuity and character');
END;

CREATE TRIGGER IF NOT EXISTS trg_narrative_memories_continuity_update
BEFORE UPDATE ON narrative_memories
FOR EACH ROW
WHEN NEW.continuity_id IS NULL
  OR NEW.experienced_by_character_id IS NULL
  OR NEW.remembered_by_character_id IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id = NEW.conversation_id
      AND c.world_id = NEW.world_id
      AND c.continuity_id = NEW.continuity_id
  )
BEGIN
  SELECT RAISE(ABORT, 'narrative memory scope must match its conversation world, continuity and character');
END;

UPDATE narrative_memories SET continuity_id = continuity_id WHERE continuity_id IS NULL;

ALTER TABLE canon_proposals ADD COLUMN origin_continuity_id TEXT;
ALTER TABLE canon_proposals ADD COLUMN scope_type TEXT NOT NULL DEFAULT 'world'
  CHECK (scope_type IN ('world', 'continuity'));
ALTER TABLE canon_proposals ADD COLUMN continuity_id TEXT;

UPDATE canon_proposals
SET origin_continuity_id = (
  SELECT c.continuity_id FROM conversations c WHERE c.id = canon_proposals.conversation_id
)
WHERE origin_continuity_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_canon_proposals_scope
  ON canon_proposals (world_id, scope_type, continuity_id, status, created_at, id);

CREATE TRIGGER IF NOT EXISTS trg_canon_proposals_scope_insert
BEFORE INSERT ON canon_proposals
FOR EACH ROW
WHEN NEW.origin_continuity_id IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id = NEW.conversation_id
      AND c.world_id = NEW.world_id
      AND c.continuity_id = NEW.origin_continuity_id
  )
  OR (NEW.scope_type = 'world' AND NEW.continuity_id IS NOT NULL)
  OR (NEW.scope_type = 'continuity' AND (
    NEW.continuity_id IS NULL
    OR NOT EXISTS (
      SELECT 1 FROM narrative_continuities n
      WHERE n.id = NEW.continuity_id AND n.world_id = NEW.world_id
    )
  ))
BEGIN
  SELECT RAISE(ABORT, 'canon proposal scope and origin continuity are invalid');
END;

CREATE TRIGGER IF NOT EXISTS trg_canon_proposals_scope_update
BEFORE UPDATE ON canon_proposals
FOR EACH ROW
WHEN NEW.origin_continuity_id IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id = NEW.conversation_id
      AND c.world_id = NEW.world_id
      AND c.continuity_id = NEW.origin_continuity_id
  )
  OR (NEW.scope_type = 'world' AND NEW.continuity_id IS NOT NULL)
  OR (NEW.scope_type = 'continuity' AND (
    NEW.continuity_id IS NULL
    OR NOT EXISTS (
      SELECT 1 FROM narrative_continuities n
      WHERE n.id = NEW.continuity_id AND n.world_id = NEW.world_id
    )
  ))
BEGIN
  SELECT RAISE(ABORT, 'canon proposal scope and origin continuity are invalid');
END;

UPDATE canon_proposals SET origin_continuity_id = origin_continuity_id WHERE origin_continuity_id IS NULL;

CREATE TABLE IF NOT EXISTS memory_inheritances (
  id TEXT PRIMARY KEY NOT NULL,
  source_continuity_id TEXT NOT NULL REFERENCES narrative_continuities(id) ON DELETE RESTRICT,
  target_continuity_id TEXT NOT NULL REFERENCES narrative_continuities(id) ON DELETE RESTRICT,
  source_memory_id TEXT,
  source_canon_record_id TEXT,
  source_type TEXT NOT NULL CHECK (
    source_type IN ('individual_memory', 'collective_memory', 'canon_event')
  ),
  inherited_snapshot_json TEXT NOT NULL,
  selected_by TEXT NOT NULL,
  selected_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK (source_continuity_id <> target_continuity_id),
  CHECK (
    (source_type = 'canon_event' AND source_canon_record_id IS NOT NULL AND source_memory_id IS NULL)
    OR (source_type <> 'canon_event' AND source_memory_id IS NOT NULL AND source_canon_record_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_memory_inheritances_memory
  ON memory_inheritances (
    target_continuity_id, source_continuity_id, source_type, source_memory_id
  )
  WHERE source_memory_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_memory_inheritances_canon
  ON memory_inheritances (
    target_continuity_id, source_continuity_id, source_type, source_canon_record_id
  )
  WHERE source_canon_record_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_memory_inheritances_target
  ON memory_inheritances (target_continuity_id, created_at, id);

CREATE INDEX IF NOT EXISTS idx_memory_inheritances_source
  ON memory_inheritances (source_continuity_id, source_type, created_at, id);

CREATE TRIGGER IF NOT EXISTS trg_memory_inheritances_same_world_insert
BEFORE INSERT ON memory_inheritances
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1
  FROM narrative_continuities s
  JOIN narrative_continuities t ON t.id = NEW.target_continuity_id
  WHERE s.id = NEW.source_continuity_id AND s.world_id = t.world_id
)
BEGIN
  SELECT RAISE(ABORT, 'inheritance source and target must belong to the same world');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_inheritances_immutable_update
BEFORE UPDATE ON memory_inheritances
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'memory inheritance snapshots are immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_inheritances_immutable_delete
BEFORE DELETE ON memory_inheritances
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'memory inheritance snapshots are immutable');
END;

CREATE TABLE IF NOT EXISTS continuity_migration_review (
  id TEXT PRIMARY KEY NOT NULL,
  world_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  indicator TEXT NOT NULL,
  detail TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0 CHECK (resolved IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_continuity_migration_review_conversation
  ON continuity_migration_review (conversation_id, resolved);

INSERT INTO continuity_migration_review (id, world_id, conversation_id, indicator, detail, resolved, created_at)
SELECT
  substr(h, 1, 8) || '-' || substr(h, 9, 4) || '-4' || substr(h, 14, 3) ||
    '-8' || substr(h, 18, 3) || '-' || substr(h, 21, 12),
  c.world_id,
  c.id,
  'continuity_hint',
  'Pre-existing conversation contains continuity-related hints in its metadata or title. It was associated with the main continuity; review it manually to decide whether it belongs to an alternate or experimental continuity.',
  0,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM (
  SELECT
    c.*,
    substr(hex(c.id) || '0000000000000000', 1, 16) ||
      substr('0000000000000000' || hex(c.id), -16) AS h
  FROM conversations c
) AS c
WHERE lower(c.metadata_json) LIKE '%alternate%'
  OR lower(c.metadata_json) LIKE '%experimental%'
  OR lower(c.metadata_json) LIKE '%continuity%'
  OR lower(c.metadata_json) LIKE '%timeline%'
  OR lower(c.metadata_json) LIKE '%branch%'
  OR lower(c.metadata_json) LIKE '%fork%'
  OR lower(c.title) LIKE '%alternate%'
  OR lower(c.title) LIKE '%experimental%'
  OR lower(c.title) LIKE '%timeline%'
  OR lower(c.title) LIKE '%fork%';
`,
  },
];

interface MigrationRow {
  readonly version: number;
  readonly name: string;
  readonly checksum: string;
  readonly applied_at: string;
}

export function runSqliteMigrations(
  sqlite: Database.Database,
  migrations: readonly MigrationDefinition[] = SQLITE_MIGRATIONS,
): readonly AppliedMigration[] {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const selectAll = sqlite.prepare<[], MigrationRow>(
    "SELECT version, name, checksum, applied_at FROM schema_migrations ORDER BY version ASC",
  );
  const insertMigration = sqlite.prepare<[number, string, string, string]>(
    "INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)",
  );

  const applyAll = sqlite.transaction(() => {
    const existingRows = selectAll.all();
    const appliedByVersion = new Map<number, AppliedMigration>();
    for (const row of existingRows) {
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

      sqlite.exec(migration.sql);
      const checksum = computeMigrationChecksum(migration.sql);
      const appliedAt = new Date().toISOString();
      insertMigration.run(migration.version, migration.name, checksum, appliedAt);
    }

    return selectAll.all().map((row) => ({
      version: row.version,
      name: row.name,
      checksum: row.checksum,
      appliedAt: row.applied_at,
    }));
  });

  return applyAll();
}
