import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const schemaMigrationsTable = sqliteTable("schema_migrations", {
  version: integer("version").primaryKey(),
  name: text("name").notNull(),
  checksum: text("checksum").notNull(),
  appliedAt: text("applied_at").notNull(),
});

export const universesTable = sqliteTable(
  "universes",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    check("chk_universes_version", sql`${table.version} >= 1`),
    index("idx_universes_archived_at").on(table.archivedAt, table.createdAt, table.id),
  ],
);

export const worldsTable = sqliteTable(
  "worlds",
  {
    id: text("id").primaryKey(),
    universeId: text("universe_id")
      .notNull()
      .references(() => universesTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    canonVersion: integer("canon_version").notNull(),
    worldConfigurationJson: text("world_configuration_json").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    check("chk_worlds_canon_version", sql`${table.canonVersion} >= 1`),
    check("chk_worlds_version", sql`${table.version} >= 1`),
    index("idx_worlds_universe_id").on(
      table.universeId,
      table.archivedAt,
      table.createdAt,
      table.id,
    ),
  ],
);

export const charactersTable = sqliteTable(
  "characters",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    personalityJson: text("personality_json").notNull(),
    attributesJson: text("attributes_json").notNull(),
    currentStateJson: text("current_state_json").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_characters_world_id").on(table.worldId, table.id),
    check("chk_characters_version", sql`${table.version} >= 1`),
    index("idx_characters_world_id").on(table.worldId, table.archivedAt, table.createdAt, table.id),
  ],
);

export const locationsTable = sqliteTable(
  "locations",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    locationType: text("location_type").notNull(),
    parentId: text("parent_id"),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull().default(1),
  },
  (table) => [
    uniqueIndex("uq_locations_world_id").on(table.worldId, table.id),
    foreignKey({
      columns: [table.worldId, table.parentId],
      foreignColumns: [table.worldId, table.id],
      name: "fk_locations_parent_same_world",
    }).onDelete("restrict"),
    check(
      "chk_locations_no_self_parent",
      sql`${table.parentId} IS NULL OR ${table.parentId} <> ${table.id}`,
    ),
    index("idx_locations_world_id").on(table.worldId, table.archivedAt, table.createdAt, table.id),
    index("idx_locations_parent_id").on(table.parentId),
  ],
);

export const relationshipsTable = sqliteTable(
  "relationships",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    sourceEntityType: text("source_entity_type").notNull(),
    sourceEntityId: text("source_entity_id").notNull(),
    targetEntityType: text("target_entity_type").notNull(),
    targetEntityId: text("target_entity_id").notNull(),
    relationshipType: text("relationship_type").notNull(),
    directed: integer("directed").notNull(),
    canonicalKey: text("canonical_key").notNull(),
    attributesJson: text("attributes_json").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull().default(1),
  },
  (table) => [
    check("chk_relationships_directed", sql`${table.directed} IN (0, 1)`),
    uniqueIndex("uq_relationships_active_canonical")
      .on(table.worldId, table.relationshipType, table.canonicalKey)
      .where(sql`${table.archivedAt} IS NULL`),
    index("idx_relationships_world_id").on(
      table.worldId,
      table.archivedAt,
      table.createdAt,
      table.id,
    ),
    index("idx_relationships_source").on(
      table.worldId,
      table.sourceEntityType,
      table.sourceEntityId,
    ),
    index("idx_relationships_target").on(
      table.worldId,
      table.targetEntityType,
      table.targetEntityId,
    ),
  ],
);

export const storiesTable = sqliteTable(
  "stories",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_stories_world_id").on(table.worldId, table.id),
    check("chk_stories_version", sql`${table.version} >= 1`),
    index("idx_stories_world_id").on(table.worldId, table.status, table.createdAt, table.id),
  ],
);

export const sessionsTable = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    storyId: text("story_id")
      .notNull()
      .references(() => storiesTable.id, { onDelete: "restrict" }),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    status: text("status").notNull(),
    configJson: text("config_json").notNull(),
    currentStateJson: text("current_state_json").notNull(),
    createdAt: text("created_at").notNull(),
    startedAt: text("started_at"),
    modifiedAt: text("modified_at").notNull(),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_sessions_world_id").on(table.worldId, table.id),
    foreignKey({
      columns: [table.worldId, table.storyId],
      foreignColumns: [storiesTable.worldId, storiesTable.id],
      name: "fk_sessions_story_same_world",
    }).onDelete("restrict"),
    check("chk_sessions_version", sql`${table.version} >= 1`),
    index("idx_sessions_story_id").on(table.storyId, table.status, table.createdAt, table.id),
    index("idx_sessions_world_id").on(table.worldId, table.status, table.createdAt, table.id),
  ],
);

export const eventsTable = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(),
    payloadJson: text("payload_json").notNull(),
    occurredAt: text("occurred_at").notNull(),
    recordedAt: text("recorded_at").notNull(),
    relatedEntitiesJson: text("related_entities_json").notNull(),
    sessionId: text("session_id"),
    schemaVersion: integer("schema_version").notNull(),
    sequence: integer("sequence").notNull().default(0),
    causedByEventId: text("caused_by_event_id"),
  },
  (table) => [
    foreignKey({
      columns: [table.worldId, table.sessionId],
      foreignColumns: [sessionsTable.worldId, sessionsTable.id],
      name: "fk_events_session_same_world",
    }).onDelete("restrict"),
    check("chk_events_schema_version", sql`${table.schemaVersion} >= 1`),
    check("chk_events_sequence", sql`${table.sequence} >= 0`),
    uniqueIndex("uq_events_session_sequence")
      .on(table.sessionId, table.sequence)
      .where(sql`${table.sessionId} IS NOT NULL AND ${table.sequence} > 0`),
    uniqueIndex("uq_events_world_sequence")
      .on(table.worldId, table.sequence)
      .where(sql`${table.sessionId} IS NULL AND ${table.sequence} > 0`),
    index("idx_events_world_recorded").on(table.worldId, table.recordedAt, table.id),
    index("idx_events_session_recorded").on(table.sessionId, table.recordedAt, table.id),
    index("idx_events_type").on(table.eventType, table.recordedAt, table.id),
    index("idx_events_caused_by").on(table.causedByEventId),
  ],
);

export const narrativeContinuitiesTable = sqliteTable(
  "narrative_continuities",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    type: text("type").notNull(),
    status: text("status").notNull(),
    parentContinuityId: text("parent_continuity_id"),
    inheritanceMode: text("inheritance_mode").notNull(),
    memoryPolicyJson: text("memory_policy_json").notNull(),
    canonPolicyJson: text("canon_policy_json").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_narrative_continuities_world_id").on(table.worldId, table.id),
    uniqueIndex("uq_narrative_continuities_world_main")
      .on(table.worldId)
      .where(sql`${table.type} = 'main'`),
    check(
      "chk_narrative_continuities_type",
      sql`${table.type} IN ('main', 'alternate', 'experimental')`,
    ),
    check("chk_narrative_continuities_status", sql`${table.status} IN ('active', 'archived')`),
    check(
      "chk_narrative_continuities_inheritance_mode",
      sql`${table.inheritanceMode} IN ('isolated', 'selected_snapshot')`,
    ),
    check("chk_narrative_continuities_version", sql`${table.version} >= 1`),
    index("idx_narrative_continuities_world").on(
      table.worldId,
      table.type,
      table.status,
      table.createdAt,
      table.id,
    ),
  ],
);

export const conversationsTable = sqliteTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    continuityId: text("continuity_id").notNull(),
    characterId: text("character_id").notNull(),
    storyId: text("story_id"),
    title: text("title").notNull(),
    scene: text("scene").notNull(),
    status: text("status").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_conversations_world_id").on(table.worldId, table.id),
    foreignKey({
      columns: [table.worldId, table.characterId],
      foreignColumns: [charactersTable.worldId, charactersTable.id],
      name: "fk_conversations_character_same_world",
    }).onDelete("restrict"),
    foreignKey({
      columns: [table.worldId, table.storyId],
      foreignColumns: [storiesTable.worldId, storiesTable.id],
      name: "fk_conversations_story_same_world",
    }).onDelete("restrict"),
    foreignKey({
      columns: [table.worldId, table.continuityId],
      foreignColumns: [narrativeContinuitiesTable.worldId, narrativeContinuitiesTable.id],
      name: "fk_conversations_continuity_same_world",
    }).onDelete("restrict"),
    check("chk_conversations_status", sql`${table.status} IN ('active', 'archived')`),
    check("chk_conversations_version", sql`${table.version} >= 1`),
    index("idx_conversations_world_character").on(
      table.worldId,
      table.characterId,
      table.status,
      table.createdAt,
      table.id,
    ),
    index("idx_conversations_continuity").on(
      table.continuityId,
      table.status,
      table.modifiedAt,
      table.id,
    ),
  ],
);

export const messagesTable = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id, { onDelete: "restrict" }),
    sequence: integer("sequence").notNull(),
    role: text("role").notNull(),
    authorName: text("author_name").notNull(),
    content: text("content").notNull(),
    metadataJson: text("metadata_json").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("uq_messages_conversation_sequence").on(table.conversationId, table.sequence),
    check("chk_messages_sequence", sql`${table.sequence} >= 1`),
    check("chk_messages_role", sql`${table.role} IN ('user', 'assistant', 'system')`),
  ],
);

export const canonProposalsTable = sqliteTable(
  "canon_proposals",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id").notNull(),
    worldId: text("world_id")
      .notNull()
      .references(() => worldsTable.id, { onDelete: "restrict" }),
    originContinuityId: text("origin_continuity_id").notNull(),
    scopeType: text("scope_type").notNull().default("world"),
    continuityId: text("continuity_id"),
    messageId: text("message_id")
      .notNull()
      .references(() => messagesTable.id, { onDelete: "restrict" }),
    summary: text("summary").notNull(),
    changesJson: text("changes_json").notNull(),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
    resolvedAt: text("resolved_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.worldId, table.conversationId],
      foreignColumns: [conversationsTable.worldId, conversationsTable.id],
      name: "fk_canon_proposals_conversation_same_world",
    }).onDelete("restrict"),
    check(
      "chk_canon_proposals_status",
      sql`${table.status} IN ('pending', 'confirmed', 'rejected')`,
    ),
    check("chk_canon_proposals_version", sql`${table.version} >= 1`),
    index("idx_canon_proposals_conversation").on(
      table.conversationId,
      table.status,
      table.createdAt,
      table.id,
    ),
    index("idx_canon_proposals_world").on(table.worldId, table.status, table.createdAt, table.id),
    index("idx_canon_proposals_scope").on(
      table.worldId,
      table.scopeType,
      table.continuityId,
      table.status,
      table.createdAt,
      table.id,
    ),
  ],
);

export const aiProvidersTable = sqliteTable(
  "ai_providers",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    providerType: text("provider_type").notNull(),
    baseUrl: text("base_url").notNull(),
    apiKey: text("api_key"),
    model: text("model").notNull(),
    temperature: real("temperature").notNull().default(0.7),
    maxTokens: integer("max_tokens"),
    topP: real("top_p"),
    contextWindow: integer("context_window"),
    capabilitiesJson: text("capabilities_json").notNull().default("{}"),
    lastTestedAt: text("last_tested_at"),
    lastTestStatus: text("last_test_status"),
    lastTestMessage: text("last_test_message"),
    lastTestLatencyMs: integer("last_test_latency_ms"),
    discoveredModelsJson: text("discovered_models_json").notNull().default("[]"),
    isActive: integer("is_active").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    version: integer("version").notNull(),
  },
  (table) => [
    check(
      "chk_ai_providers_type",
      sql`${table.providerType} IN ('openai', 'openai-compatible', 'ollama')`,
    ),
    check("chk_ai_providers_version", sql`${table.version} >= 1`),
    index("idx_ai_providers_active").on(table.isActive, table.createdAt, table.id),
  ],
);

export const aiGenerationsTable = sqliteTable(
  "ai_generations",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id, { onDelete: "cascade" }),
    providerId: text("provider_id"),
    providerName: text("provider_name"),
    providerType: text("provider_type"),
    model: text("model").notNull(),
    transport: text("transport").notNull(),
    status: text("status").notNull(),
    partialContent: text("partial_content").notNull().default(""),
    finalMessageId: text("final_message_id"),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    finishedAt: text("finished_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    check(
      "chk_ai_generations_status",
      sql`${table.status} IN ('pending', 'streaming', 'completed', 'cancelled', 'failed', 'interrupted')`,
    ),
    check("chk_ai_generations_transport", sql`${table.transport} IN ('stream', 'non_stream')`),
    check("chk_ai_generations_version", sql`${table.version} >= 1`),
    index("idx_ai_generations_conversation").on(table.conversationId, table.createdAt, table.id),
  ],
);

export const narrativeMemoriesTable = sqliteTable(
  "narrative_memories",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversationsTable.id, { onDelete: "cascade" }),
    worldId: text("world_id").notNull(),
    continuityId: text("continuity_id").notNull(),
    characterId: text("character_id").notNull(),
    kind: text("kind").notNull(),
    content: text("content").notNull(),
    keywordsJson: text("keywords_json").notNull().default("[]"),
    coveredFromSequence: integer("covered_from_sequence").notNull(),
    coveredToSequence: integer("covered_to_sequence").notNull(),
    messageCount: integer("message_count").notNull(),
    scope: text("scope").notNull().default("individual"),
    shared: integer("shared").notNull().default(0),
    sharedAt: text("shared_at"),
    sharingJustification: text("sharing_justification"),
    experiencedByCharacterId: text("experienced_by_character_id").notNull(),
    rememberedByCharacterId: text("remembered_by_character_id").notNull(),
    metadataJson: text("metadata_json").notNull().default("{}"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_narrative_memories_conversation_kind").on(table.conversationId, table.kind),
    check("chk_narrative_memories_kind", sql`${table.kind} IN ('conversation_summary')`),
    check("chk_narrative_memories_scope", sql`${table.scope} IN ('individual', 'collective')`),
    check("chk_narrative_memories_shared", sql`${table.shared} IN (0, 1)`),
    check(
      "chk_narrative_memories_range",
      sql`${table.coveredFromSequence} >= 1 AND ${table.coveredToSequence} >= ${table.coveredFromSequence} AND ${table.messageCount} >= 1`,
    ),
    check("chk_narrative_memories_version", sql`${table.version} >= 1`),
    index("idx_narrative_memories_scope").on(
      table.worldId,
      table.characterId,
      table.kind,
      table.updatedAt,
    ),
    index("idx_narrative_memories_continuity_scope").on(
      table.continuityId,
      table.characterId,
      table.scope,
      table.kind,
      table.updatedAt,
    ),
    index("idx_narrative_memories_collective_shared")
      .on(table.continuityId, table.scope, table.shared, table.updatedAt)
      .where(sql`${table.scope} = 'collective' AND ${table.shared} = 1`),
  ],
);

export const memoryInheritancesTable = sqliteTable(
  "memory_inheritances",
  {
    id: text("id").primaryKey(),
    sourceContinuityId: text("source_continuity_id")
      .notNull()
      .references(() => narrativeContinuitiesTable.id, { onDelete: "restrict" }),
    targetContinuityId: text("target_continuity_id")
      .notNull()
      .references(() => narrativeContinuitiesTable.id, { onDelete: "restrict" }),
    sourceMemoryId: text("source_memory_id"),
    sourceCanonRecordId: text("source_canon_record_id"),
    sourceType: text("source_type").notNull(),
    inheritedSnapshotJson: text("inherited_snapshot_json").notNull(),
    selectedBy: text("selected_by").notNull(),
    selectedAt: text("selected_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    check(
      "chk_memory_inheritances_source_type",
      sql`${table.sourceType} IN ('individual_memory', 'collective_memory', 'canon_event')`,
    ),
    check(
      "chk_memory_inheritances_source_reference",
      sql`(${table.sourceType} = 'canon_event' AND ${table.sourceCanonRecordId} IS NOT NULL AND ${table.sourceMemoryId} IS NULL) OR (${table.sourceType} <> 'canon_event' AND ${table.sourceMemoryId} IS NOT NULL AND ${table.sourceCanonRecordId} IS NULL)`,
    ),
    uniqueIndex("uq_memory_inheritances_memory")
      .on(
        table.targetContinuityId,
        table.sourceContinuityId,
        table.sourceType,
        table.sourceMemoryId,
      )
      .where(sql`${table.sourceMemoryId} IS NOT NULL`),
    uniqueIndex("uq_memory_inheritances_canon")
      .on(
        table.targetContinuityId,
        table.sourceContinuityId,
        table.sourceType,
        table.sourceCanonRecordId,
      )
      .where(sql`${table.sourceCanonRecordId} IS NOT NULL`),
    index("idx_memory_inheritances_target").on(table.targetContinuityId, table.createdAt, table.id),
    index("idx_memory_inheritances_source").on(
      table.sourceContinuityId,
      table.sourceType,
      table.createdAt,
      table.id,
    ),
  ],
);

export const sqliteSchema = {
  schemaMigrations: schemaMigrationsTable,
  universes: universesTable,
  worlds: worldsTable,
  characters: charactersTable,
  locations: locationsTable,
  relationships: relationshipsTable,
  stories: storiesTable,
  sessions: sessionsTable,
  events: eventsTable,
  conversations: conversationsTable,
  messages: messagesTable,
  canonProposals: canonProposalsTable,
  aiProviders: aiProvidersTable,
  aiGenerations: aiGenerationsTable,
  narrativeMemories: narrativeMemoriesTable,
  narrativeContinuities: narrativeContinuitiesTable,
  memoryInheritances: memoryInheritancesTable,
};
