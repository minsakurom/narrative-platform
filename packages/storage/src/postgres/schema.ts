import type { JsonObject, RelatedEntityRef } from "@narrative/domain";
import type { CharacterState, PersonalityProfile } from "@narrative/domain";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const pgSchemaMigrationsTable = pgTable("schema_migrations", {
  version: integer("version").primaryKey(),
  name: text("name").notNull(),
  checksum: text("checksum").notNull(),
  appliedAt: text("applied_at").notNull(),
});

export const pgUniversesTable = pgTable(
  "universes",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    metadataJson: jsonb("metadata_json").$type<JsonObject>().notNull(),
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

export const pgWorldsTable = pgTable(
  "worlds",
  {
    id: text("id").primaryKey(),
    universeId: text("universe_id")
      .notNull()
      .references(() => pgUniversesTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    canonVersion: integer("canon_version").notNull(),
    worldConfigurationJson: jsonb("world_configuration_json").$type<JsonObject>().notNull(),
    metadataJson: jsonb("metadata_json").$type<JsonObject>().notNull(),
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

export const pgCharactersTable = pgTable(
  "characters",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => pgWorldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    personalityJson: jsonb("personality_json").$type<PersonalityProfile>().notNull(),
    attributesJson: jsonb("attributes_json").$type<JsonObject>().notNull(),
    currentStateJson: jsonb("current_state_json").$type<CharacterState>().notNull(),
    metadataJson: jsonb("metadata_json").$type<JsonObject>().notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull(),
  },
  (table) => [
    check("chk_characters_version", sql`${table.version} >= 1`),
    index("idx_characters_world_id").on(table.worldId, table.archivedAt, table.createdAt, table.id),
  ],
);

export const pgLocationsTable = pgTable(
  "locations",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => pgWorldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    locationType: text("location_type").notNull(),
    parentId: text("parent_id"),
    metadataJson: jsonb("metadata_json").$type<JsonObject>().notNull(),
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

export const pgRelationshipsTable = pgTable(
  "relationships",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => pgWorldsTable.id, { onDelete: "restrict" }),
    sourceEntityType: text("source_entity_type").notNull(),
    sourceEntityId: text("source_entity_id").notNull(),
    targetEntityType: text("target_entity_type").notNull(),
    targetEntityId: text("target_entity_id").notNull(),
    relationshipType: text("relationship_type").notNull(),
    directed: boolean("directed").notNull(),
    canonicalKey: text("canonical_key").notNull(),
    attributesJson: jsonb("attributes_json").$type<JsonObject>().notNull(),
    metadataJson: jsonb("metadata_json").$type<JsonObject>().notNull(),
    createdAt: text("created_at").notNull(),
    modifiedAt: text("modified_at").notNull(),
    archivedAt: text("archived_at"),
    version: integer("version").notNull().default(1),
  },
  (table) => [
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

export const pgStoriesTable = pgTable(
  "stories",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => pgWorldsTable.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull(),
    metadataJson: jsonb("metadata_json").$type<JsonObject>().notNull(),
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

export const pgSessionsTable = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    storyId: text("story_id")
      .notNull()
      .references(() => pgStoriesTable.id, { onDelete: "restrict" }),
    worldId: text("world_id")
      .notNull()
      .references(() => pgWorldsTable.id, { onDelete: "restrict" }),
    status: text("status").notNull(),
    configJson: jsonb("config_json").$type<JsonObject>().notNull(),
    currentStateJson: jsonb("current_state_json").$type<JsonObject>().notNull(),
    createdAt: text("created_at").notNull(),
    startedAt: text("started_at"),
    modifiedAt: text("modified_at").notNull(),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("uq_sessions_world_id").on(table.worldId, table.id),
    foreignKey({
      columns: [table.worldId, table.storyId],
      foreignColumns: [pgStoriesTable.worldId, pgStoriesTable.id],
      name: "fk_sessions_story_same_world",
    }).onDelete("restrict"),
    check("chk_sessions_version", sql`${table.version} >= 1`),
    index("idx_sessions_story_id").on(table.storyId, table.status, table.createdAt, table.id),
    index("idx_sessions_world_id").on(table.worldId, table.status, table.createdAt, table.id),
  ],
);

export const pgEventsTable = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    worldId: text("world_id")
      .notNull()
      .references(() => pgWorldsTable.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(),
    payloadJson: jsonb("payload_json").$type<JsonObject>().notNull(),
    occurredAt: text("occurred_at").notNull(),
    recordedAt: text("recorded_at").notNull(),
    relatedEntitiesJson: jsonb("related_entities_json")
      .$type<readonly RelatedEntityRef[]>()
      .notNull(),
    sessionId: text("session_id"),
    schemaVersion: integer("schema_version").notNull(),
    sequence: integer("sequence").notNull().default(0),
    causedByEventId: text("caused_by_event_id"),
  },
  (table) => [
    foreignKey({
      columns: [table.worldId, table.sessionId],
      foreignColumns: [pgSessionsTable.worldId, pgSessionsTable.id],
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

export const postgresSchema = {
  schemaMigrations: pgSchemaMigrationsTable,
  universes: pgUniversesTable,
  worlds: pgWorldsTable,
  characters: pgCharactersTable,
  locations: pgLocationsTable,
  relationships: pgRelationshipsTable,
  stories: pgStoriesTable,
  sessions: pgSessionsTable,
  events: pgEventsTable,
};
