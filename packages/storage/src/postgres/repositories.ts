import {
  archiveCharacter,
  archiveContinuity,
  archiveConversation,
  archiveLocation,
  archiveRelationship,
  archiveStory,
  archiveUniverse,
  archiveWorld,
  assertCharacterLocationInWorld,
  assertContinuityActive,
  assertConversationActive,
  createContinuity,
  createMemoryInheritance,
  inheritanceDedupeKey,
  restoreContinuity,
  updateContinuity,
  assertEventRelatedEntityInWorld,
  assertEventSessionMatchesWorld,
  assertRelationshipEndpointsInWorld,
  assertSessionMatchesStory,
  MAX_EVENT_SEQUENCE,
  MAX_MESSAGE_SEQUENCE,
  assertWorldIsActive,
  assertWorldUniverseReference,
  createAiGeneration,
  createAiProvider,
  createCanonProposal,
  createNarrativeMemory,
  createCharacter,
  createConversation,
  createEvent,
  createLocation,
  createMessage,
  createRelationship,
  createSession,
  createStory,
  createUniverse,
  createWorld,
  finalizeAiGeneration,
  recordAiProviderModels,
  recordAiProviderProbe,
  resolveCanonProposal,
  restoreConversation,
  transitionSession,
  updateAiGenerationProgress,
  updateMessage,
  updateNarrativeMemory,
  updateAiProvider,
  updateCharacter,
  updateConversation,
  updateLocation,
  updateRelationship,
  updateSession,
  updateStory,
  updateUniverse,
  updateWorld,
  validateLocationHierarchy,
  type CanonChange,
  type Clock,
  type NarrativeMemory,
  type EntityType,
  type MemoryInheritance,
  type NarrativeContinuity,
  type ResolvedRelationshipEndpoint,
  type World,
} from "@narrative/domain";
import type { JsonObject } from "@narrative/domain";
import { and, asc, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  resolvePagination,
  type AiGenerationRepository,
  type AiProviderRepository,
  type CanonProposalRepository,
  type CharacterRepository,
  type ContinuityRepository,
  type ConversationRepository,
  type EventRepository,
  type MemoryInheritanceRepository,
  type LocationRepository,
  type MessageRepository,
  type NarrativeMemoryRepository,
  type Paginated,
  type RelationshipRepository,
  type SessionRepository,
  type StorageRepositories,
  type StoryRepository,
  type UniverseRepository,
  type WorldRepository,
} from "../repositories.js";
import { capture, domainError } from "../result.js";
import { computeRelationshipCanonicalKey } from "../shared/canonical.js";
import {
  mapAiGenerationRow,
  mapAiProviderRow,
  mapCanonProposalRow,
  mapCharacterRow,
  mapContinuityRow,
  mapConversationRow,
  mapEventRow,
  mapLocationRow,
  mapMemoryInheritanceRow,
  mapMessageRow,
  mapNarrativeMemoryRow,
  mapRelationshipRow,
  mapSessionRow,
  mapStoryRow,
  mapUniverseRow,
  mapWorldRow,
} from "../shared/mappers.js";
import {
  pgAiGenerationsTable,
  pgAiProvidersTable,
  pgCanonProposalsTable,
  pgCharactersTable,
  pgConversationsTable,
  pgEventsTable,
  pgLocationsTable,
  pgMemoryInheritancesTable,
  pgMessagesTable,
  pgNarrativeContinuitiesTable,
  pgNarrativeMemoriesTable,
  pgRelationshipsTable,
  pgSessionsTable,
  pgStoriesTable,
  pgUniversesTable,
  pgWorldsTable,
  type postgresSchema,
} from "./schema.js";

export type PostgresDrizzleLike = PgDatabase<PgQueryResultHKT, typeof postgresSchema>;

function combineFilters(filters: readonly SQL[]): SQL | undefined {
  if (filters.length === 0) {
    return undefined;
  }
  return and(...filters);
}

function paginateResult<T>(
  items: readonly T[],
  total: number,
  limit: number,
  offset: number,
): Paginated<T> {
  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

export function createPostgresRepositories(
  db: PostgresDrizzleLike,
  clock?: Clock,
  options: { readonly transactionScoped?: boolean } = {},
): StorageRepositories {
  async function runTx<T>(callback: (executor: PostgresDrizzleLike) => Promise<T>): Promise<T> {
    if (options.transactionScoped === true) return callback(db);
    return db.transaction(async (tx) => callback(tx as PostgresDrizzleLike));
  }

  async function requireUniverseRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgUniversesTable)
      .where(eq(pgUniversesTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Universe ${id} was not found`, { id });
    }
    return mapUniverseRow(row);
  }

  async function requireWorldRow(executor: PostgresDrizzleLike, id: string): Promise<World> {
    const [row] = await executor
      .select()
      .from(pgWorldsTable)
      .where(eq(pgWorldsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `World ${id} was not found`, { id });
    }
    return mapWorldRow(row);
  }

  async function requireActiveWorld(
    executor: PostgresDrizzleLike,
    worldId: string,
  ): Promise<World> {
    const [row] = await executor
      .select()
      .from(pgWorldsTable)
      .where(eq(pgWorldsTable.id, worldId))
      .limit(1);
    if (row === undefined) {
      throw domainError("INVALID_REFERENCE", `World ${worldId} does not exist`, { worldId });
    }
    const world = mapWorldRow(row);
    assertWorldIsActive(world);
    return world;
  }

  async function insertContinuityRow(
    executor: PostgresDrizzleLike,
    entity: NarrativeContinuity,
  ): Promise<void> {
    await executor.insert(pgNarrativeContinuitiesTable).values({
      id: entity.id,
      worldId: entity.worldId,
      name: entity.name,
      description: entity.description,
      type: entity.type,
      status: entity.status,
      parentContinuityId: entity.parentContinuityId,
      inheritanceMode: entity.inheritanceMode,
      memoryPolicyJson: entity.memoryPolicy as unknown as JsonObject,
      canonPolicyJson: entity.canonPolicy as unknown as JsonObject,
      metadataJson: entity.metadata,
      createdAt: entity.createdAt,
      modifiedAt: entity.modifiedAt,
      archivedAt: entity.archivedAt,
      version: entity.version,
    });
  }

  async function requireContinuityRow(
    executor: PostgresDrizzleLike,
    id: string,
  ): Promise<NarrativeContinuity> {
    const [row] = await executor
      .select()
      .from(pgNarrativeContinuitiesTable)
      .where(eq(pgNarrativeContinuitiesTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Narrative continuity ${id} was not found`, { id });
    }
    return mapContinuityRow(row);
  }

  async function findMainContinuityRow(
    executor: PostgresDrizzleLike,
    worldId: string,
  ): Promise<NarrativeContinuity | null> {
    const [row] = await executor
      .select()
      .from(pgNarrativeContinuitiesTable)
      .where(
        and(
          eq(pgNarrativeContinuitiesTable.worldId, worldId),
          eq(pgNarrativeContinuitiesTable.type, "main"),
        ),
      )
      .limit(1);
    return row === undefined ? null : mapContinuityRow(row);
  }

  async function requireActiveContinuityRow(
    executor: PostgresDrizzleLike,
    worldId: string,
    continuityId: string,
  ): Promise<NarrativeContinuity> {
    const continuity = await requireContinuityRow(executor, continuityId);
    if (continuity.worldId !== worldId) {
      throw domainError("INVALID_REFERENCE", "Continuity must belong to the same world", {
        continuityId,
        worldId,
        continuityWorldId: continuity.worldId,
      });
    }
    assertContinuityActive(continuity, "accept changes");
    return continuity;
  }

  async function requireCharacterRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgCharactersTable)
      .where(eq(pgCharactersTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Character ${id} was not found`, { id });
    }
    return mapCharacterRow(row);
  }

  async function requireLocationRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgLocationsTable)
      .where(eq(pgLocationsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Location ${id} was not found`, { id });
    }
    return mapLocationRow(row);
  }

  async function requireRelationshipRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgRelationshipsTable)
      .where(eq(pgRelationshipsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Relationship ${id} was not found`, { id });
    }
    return mapRelationshipRow(row);
  }

  async function requireStoryRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgStoriesTable)
      .where(eq(pgStoriesTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Story ${id} was not found`, { id });
    }
    return mapStoryRow(row);
  }

  async function requireSessionRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgSessionsTable)
      .where(eq(pgSessionsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Session ${id} was not found`, { id });
    }
    return mapSessionRow(row);
  }

  async function resolveEntityInWorld(
    executor: PostgresDrizzleLike,
    entityType: EntityType,
    entityId: string,
  ): Promise<ResolvedRelationshipEndpoint | null> {
    switch (entityType) {
      case "world": {
        const [row] = await executor
          .select({ id: pgWorldsTable.id })
          .from(pgWorldsTable)
          .where(eq(pgWorldsTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.id } : null;
      }
      case "character": {
        const [row] = await executor
          .select({ id: pgCharactersTable.id, worldId: pgCharactersTable.worldId })
          .from(pgCharactersTable)
          .where(eq(pgCharactersTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "location": {
        const [row] = await executor
          .select({ id: pgLocationsTable.id, worldId: pgLocationsTable.worldId })
          .from(pgLocationsTable)
          .where(eq(pgLocationsTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "relationship": {
        const [row] = await executor
          .select({ id: pgRelationshipsTable.id, worldId: pgRelationshipsTable.worldId })
          .from(pgRelationshipsTable)
          .where(eq(pgRelationshipsTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "story": {
        const [row] = await executor
          .select({ id: pgStoriesTable.id, worldId: pgStoriesTable.worldId })
          .from(pgStoriesTable)
          .where(eq(pgStoriesTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "session": {
        const [row] = await executor
          .select({ id: pgSessionsTable.id, worldId: pgSessionsTable.worldId })
          .from(pgSessionsTable)
          .where(eq(pgSessionsTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "event": {
        const [row] = await executor
          .select({ id: pgEventsTable.id, worldId: pgEventsTable.worldId })
          .from(pgEventsTable)
          .where(eq(pgEventsTable.id, entityId))
          .limit(1);
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "universe":
        return null;
    }
  }

  async function validateCharacterLocationRef(
    executor: PostgresDrizzleLike,
    worldId: string,
    locationId: string | null,
  ): Promise<void> {
    if (locationId === null) {
      return;
    }
    const [row] = await executor
      .select({ id: pgLocationsTable.id, worldId: pgLocationsTable.worldId })
      .from(pgLocationsTable)
      .where(eq(pgLocationsTable.id, locationId))
      .limit(1);
    if (row === undefined) {
      throw domainError("INVALID_REFERENCE", `Location ${locationId} does not exist`, {
        locationId,
      });
    }
    assertCharacterLocationInWorld(
      { worldId, currentState: { status: "active", locationId, conditions: [], custom: {} } },
      row,
    );
  }

  async function validateWorldLocationParent(
    executor: PostgresDrizzleLike,
    worldId: string,
    locationId: string,
    parentId: string | null,
    pendingOverride?: { readonly id: string; readonly parentId: string | null },
  ): Promise<void> {
    await executor.execute(sql`select pg_advisory_xact_lock(hashtext(${worldId}))`);
    if (parentId === null) {
      return;
    }
    const [parentRow] = await executor
      .select({ id: pgLocationsTable.id, worldId: pgLocationsTable.worldId })
      .from(pgLocationsTable)
      .where(eq(pgLocationsTable.id, parentId))
      .limit(1);
    if (parentRow === undefined) {
      throw domainError("INVALID_REFERENCE", "Parent location does not exist", { parentId });
    }
    if (parentRow.worldId !== worldId) {
      throw domainError("INVALID_REFERENCE", "Parent location must belong to the same world", {
        parentId,
        worldId,
        parentWorldId: parentRow.worldId,
      });
    }

    const worldLocations = await executor
      .select({
        id: pgLocationsTable.id,
        worldId: pgLocationsTable.worldId,
        parentId: pgLocationsTable.parentId,
      })
      .from(pgLocationsTable)
      .where(eq(pgLocationsTable.worldId, worldId));

    const merged = worldLocations.map((entry) =>
      pendingOverride !== undefined && entry.id === pendingOverride.id
        ? { id: entry.id, worldId: entry.worldId, parentId: pendingOverride.parentId }
        : entry,
    );
    if (!merged.some((entry) => entry.id === locationId)) {
      merged.push({ id: locationId, worldId, parentId });
    }

    validateLocationHierarchy({
      worldId,
      locationId,
      parentId,
      locations: merged,
    });
  }

  const universes: UniverseRepository = {
    create: (input) =>
      capture("Universe", () =>
        runTx(async (tx) => {
          const entity = createUniverse(input, clock);
          await tx.insert(pgUniversesTable).values({
            id: entity.id,
            name: entity.name,
            description: entity.description,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            archivedAt: entity.archivedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Universe", () => requireUniverseRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Universe", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.includeArchived !== true) {
            filters.push(isNull(pgUniversesTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgUniversesTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgUniversesTable)
            .where(where)
            .orderBy(asc(pgUniversesTable.createdAt), asc(pgUniversesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapUniverseRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Universe", () =>
        runTx(async (tx) => {
          const current = await requireUniverseRow(tx, id);
          const updated = updateUniverse(current, input, clock);
          const changed = await tx
            .update(pgUniversesTable)
            .set({
              name: updated.name,
              description: updated.description,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(pgUniversesTable.id, id), eq(pgUniversesTable.version, current.version)))
            .returning({ id: pgUniversesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Universe ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Universe", () =>
        runTx(async (tx) => {
          const current = await requireUniverseRow(tx, id);
          const archived = archiveUniverse(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgUniversesTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(pgUniversesTable.id, id), eq(pgUniversesTable.version, current.version)))
            .returning({ id: pgUniversesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Universe ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),
  };

  const worlds: WorldRepository = {
    create: (input) =>
      capture("World", () =>
        runTx(async (tx) => {
          const entity = createWorld(input, clock);
          const [universeRow] = await tx
            .select()
            .from(pgUniversesTable)
            .where(eq(pgUniversesTable.id, entity.universeId))
            .limit(1);
          if (universeRow === undefined) {
            throw domainError("INVALID_REFERENCE", `Universe ${entity.universeId} does not exist`, {
              universeId: entity.universeId,
            });
          }
          assertWorldUniverseReference(entity, mapUniverseRow(universeRow));

          await tx.insert(pgWorldsTable).values({
            id: entity.id,
            universeId: entity.universeId,
            name: entity.name,
            description: entity.description,
            canonVersion: entity.canonVersion,
            worldConfigurationJson: entity.worldConfiguration,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            archivedAt: entity.archivedAt,
            version: entity.version,
          });
          const mainContinuity = createContinuity(
            {
              worldId: entity.id,
              name: "Main",
              description: `Main continuity for world ${entity.name}.`,
              type: "main",
            },
            clock,
          );
          await insertContinuityRow(tx, mainContinuity);
          return entity;
        }),
      ),

    getById: (id) => capture("World", () => requireWorldRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("World", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.universeId !== undefined) {
            filters.push(eq(pgWorldsTable.universeId, query.universeId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(pgWorldsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgWorldsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgWorldsTable)
            .where(where)
            .orderBy(asc(pgWorldsTable.createdAt), asc(pgWorldsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapWorldRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("World", () =>
        runTx(async (tx) => {
          const current = await requireWorldRow(tx, id);
          const updated = updateWorld(current, input, clock);
          const changed = await tx
            .update(pgWorldsTable)
            .set({
              name: updated.name,
              description: updated.description,
              canonVersion: updated.canonVersion,
              worldConfigurationJson: updated.worldConfiguration,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(pgWorldsTable.id, id), eq(pgWorldsTable.version, current.version)))
            .returning({ id: pgWorldsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `World ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("World", () =>
        runTx(async (tx) => {
          const current = await requireWorldRow(tx, id);
          const archived = archiveWorld(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgWorldsTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(pgWorldsTable.id, id), eq(pgWorldsTable.version, current.version)))
            .returning({ id: pgWorldsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `World ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),
  };

  const characters: CharacterRepository = {
    create: (input) =>
      capture("Character", () =>
        runTx(async (tx) => {
          const entity = createCharacter(input, clock);
          await requireActiveWorld(tx, entity.worldId);
          await validateCharacterLocationRef(tx, entity.worldId, entity.currentState.locationId);

          await tx.insert(pgCharactersTable).values({
            id: entity.id,
            worldId: entity.worldId,
            name: entity.name,
            description: entity.description,
            personalityJson: entity.personality,
            attributesJson: entity.attributes,
            currentStateJson: entity.currentState,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            archivedAt: entity.archivedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Character", () => requireCharacterRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Character", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgCharactersTable.worldId, query.worldId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(pgCharactersTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgCharactersTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgCharactersTable)
            .where(where)
            .orderBy(asc(pgCharactersTable.createdAt), asc(pgCharactersTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapCharacterRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Character", () =>
        runTx(async (tx) => {
          const current = await requireCharacterRow(tx, id);
          const updated = updateCharacter(current, input, clock);
          await validateCharacterLocationRef(tx, updated.worldId, updated.currentState.locationId);

          const changed = await tx
            .update(pgCharactersTable)
            .set({
              name: updated.name,
              description: updated.description,
              personalityJson: updated.personality,
              attributesJson: updated.attributes,
              currentStateJson: updated.currentState,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(
              and(eq(pgCharactersTable.id, id), eq(pgCharactersTable.version, current.version)),
            )
            .returning({ id: pgCharactersTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Character ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Character", () =>
        runTx(async (tx) => {
          const current = await requireCharacterRow(tx, id);
          const archived = archiveCharacter(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgCharactersTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(eq(pgCharactersTable.id, id), eq(pgCharactersTable.version, current.version)),
            )
            .returning({ id: pgCharactersTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Character ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),
  };

  const locations: LocationRepository = {
    create: (input) =>
      capture("Location", () =>
        runTx(async (tx) => {
          const entity = createLocation(input, clock);
          await requireActiveWorld(tx, entity.worldId);
          await validateWorldLocationParent(tx, entity.worldId, entity.id, entity.parentId);

          await tx.insert(pgLocationsTable).values({
            id: entity.id,
            worldId: entity.worldId,
            name: entity.name,
            description: entity.description,
            locationType: entity.locationType,
            parentId: entity.parentId,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            archivedAt: entity.archivedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Location", () => requireLocationRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Location", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgLocationsTable.worldId, query.worldId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(pgLocationsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgLocationsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgLocationsTable)
            .where(where)
            .orderBy(asc(pgLocationsTable.createdAt), asc(pgLocationsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapLocationRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Location", () =>
        runTx(async (tx) => {
          const current = await requireLocationRow(tx, id);
          const updated = updateLocation(current, input, clock);
          await validateWorldLocationParent(tx, updated.worldId, updated.id, updated.parentId, {
            id: updated.id,
            parentId: updated.parentId,
          });

          const changed = await tx
            .update(pgLocationsTable)
            .set({
              name: updated.name,
              description: updated.description,
              locationType: updated.locationType,
              parentId: updated.parentId,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(pgLocationsTable.id, id), eq(pgLocationsTable.version, current.version)))
            .returning({ id: pgLocationsTable.id });
          if (changed.length === 0)
            throw domainError("CONFLICT", `Location ${id} was modified concurrently`);
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Location", () =>
        runTx(async (tx) => {
          const current = await requireLocationRow(tx, id);
          const archived = archiveLocation(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgLocationsTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(pgLocationsTable.id, id), eq(pgLocationsTable.version, current.version)))
            .returning({ id: pgLocationsTable.id });
          if (changed.length === 0)
            throw domainError("CONFLICT", `Location ${id} was modified concurrently`);
          return archived;
        }),
      ),
  };

  const relationships: RelationshipRepository = {
    create: (input) =>
      capture("Relationship", () =>
        runTx(async (tx) => {
          const entity = createRelationship(input, clock);
          await requireActiveWorld(tx, entity.worldId);

          const source = await resolveEntityInWorld(
            tx,
            entity.sourceEntityType,
            entity.sourceEntityId,
          );
          if (source === null) {
            throw domainError(
              "INVALID_REFERENCE",
              `Source ${entity.sourceEntityType} ${entity.sourceEntityId} does not exist`,
              { entityType: entity.sourceEntityType, entityId: entity.sourceEntityId },
            );
          }
          const target = await resolveEntityInWorld(
            tx,
            entity.targetEntityType,
            entity.targetEntityId,
          );
          if (target === null) {
            throw domainError(
              "INVALID_REFERENCE",
              `Target ${entity.targetEntityType} ${entity.targetEntityId} does not exist`,
              { entityType: entity.targetEntityType, entityId: entity.targetEntityId },
            );
          }
          assertRelationshipEndpointsInWorld(entity, source, target);

          const canonicalKey = computeRelationshipCanonicalKey(entity);
          await tx.insert(pgRelationshipsTable).values({
            id: entity.id,
            worldId: entity.worldId,
            sourceEntityType: entity.sourceEntityType,
            sourceEntityId: entity.sourceEntityId,
            targetEntityType: entity.targetEntityType,
            targetEntityId: entity.targetEntityId,
            relationshipType: entity.relationshipType,
            directed: entity.directed,
            canonicalKey,
            attributesJson: entity.attributes,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            archivedAt: entity.archivedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Relationship", () => requireRelationshipRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Relationship", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgRelationshipsTable.worldId, query.worldId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(pgRelationshipsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgRelationshipsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgRelationshipsTable)
            .where(where)
            .orderBy(asc(pgRelationshipsTable.createdAt), asc(pgRelationshipsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapRelationshipRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Relationship", () =>
        runTx(async (tx) => {
          const current = await requireRelationshipRow(tx, id);
          const updated = updateRelationship(current, input, clock);
          const changed = await tx
            .update(pgRelationshipsTable)
            .set({
              attributesJson: updated.attributes,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(pgRelationshipsTable.id, id),
                eq(pgRelationshipsTable.version, current.version),
              ),
            )
            .returning({ id: pgRelationshipsTable.id });
          if (changed.length === 0)
            throw domainError("CONFLICT", `Relationship ${id} was modified concurrently`);
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Relationship", () =>
        runTx(async (tx) => {
          const current = await requireRelationshipRow(tx, id);
          const archived = archiveRelationship(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgRelationshipsTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(
                eq(pgRelationshipsTable.id, id),
                eq(pgRelationshipsTable.version, current.version),
              ),
            )
            .returning({ id: pgRelationshipsTable.id });
          if (changed.length === 0)
            throw domainError("CONFLICT", `Relationship ${id} was modified concurrently`);
          return archived;
        }),
      ),
  };

  const stories: StoryRepository = {
    create: (input) =>
      capture("Story", () =>
        runTx(async (tx) => {
          const entity = createStory(input, clock);
          await requireActiveWorld(tx, entity.worldId);
          await tx.insert(pgStoriesTable).values({
            id: entity.id,
            worldId: entity.worldId,
            name: entity.name,
            description: entity.description,
            status: entity.status,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Story", () => requireStoryRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Story", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgStoriesTable.worldId, query.worldId));
          }
          if (query.status !== undefined) {
            filters.push(eq(pgStoriesTable.status, query.status));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgStoriesTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgStoriesTable)
            .where(where)
            .orderBy(asc(pgStoriesTable.createdAt), asc(pgStoriesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapStoryRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Story", () =>
        runTx(async (tx) => {
          const current = await requireStoryRow(tx, id);
          const updated = updateStory(current, input, clock);
          const changed = await tx
            .update(pgStoriesTable)
            .set({
              name: updated.name,
              description: updated.description,
              status: updated.status,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(pgStoriesTable.id, id), eq(pgStoriesTable.version, current.version)))
            .returning({ id: pgStoriesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Story ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Story", () =>
        runTx(async (tx) => {
          const current = await requireStoryRow(tx, id);
          const archived = archiveStory(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgStoriesTable)
            .set({
              status: archived.status,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(pgStoriesTable.id, id), eq(pgStoriesTable.version, current.version)))
            .returning({ id: pgStoriesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Story ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),
  };

  const sessions: SessionRepository = {
    create: (input) =>
      capture("Session", () =>
        runTx(async (tx) => {
          const entity = createSession(input, clock);
          await requireActiveWorld(tx, entity.worldId);
          const [storyRow] = await tx
            .select()
            .from(pgStoriesTable)
            .where(eq(pgStoriesTable.id, entity.storyId))
            .limit(1);
          if (storyRow === undefined) {
            throw domainError("INVALID_REFERENCE", `Story ${entity.storyId} does not exist`, {
              storyId: entity.storyId,
            });
          }
          assertSessionMatchesStory(entity, mapStoryRow(storyRow));

          await tx.insert(pgSessionsTable).values({
            id: entity.id,
            storyId: entity.storyId,
            worldId: entity.worldId,
            status: entity.status,
            configJson: entity.config,
            currentStateJson: entity.currentState,
            createdAt: entity.createdAt,
            startedAt: entity.startedAt,
            modifiedAt: entity.modifiedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Session", () => requireSessionRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Session", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.storyId !== undefined) {
            filters.push(eq(pgSessionsTable.storyId, query.storyId));
          }
          if (query.worldId !== undefined) {
            filters.push(eq(pgSessionsTable.worldId, query.worldId));
          }
          if (query.status !== undefined) {
            filters.push(eq(pgSessionsTable.status, query.status));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgSessionsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgSessionsTable)
            .where(where)
            .orderBy(asc(pgSessionsTable.createdAt), asc(pgSessionsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapSessionRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Session", () =>
        runTx(async (tx) => {
          const current = await requireSessionRow(tx, id);
          const updated = updateSession(current, input, clock);
          const changed = await tx
            .update(pgSessionsTable)
            .set({
              configJson: updated.config,
              currentStateJson: updated.currentState,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(pgSessionsTable.id, id), eq(pgSessionsTable.version, current.version)))
            .returning({ id: pgSessionsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Session ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    transition: (id, input) =>
      capture("Session", () =>
        runTx(async (tx) => {
          const current = await requireSessionRow(tx, id);
          const transitioned = transitionSession(current, input, clock);
          const changed = await tx
            .update(pgSessionsTable)
            .set({
              status: transitioned.status,
              startedAt: transitioned.startedAt,
              modifiedAt: transitioned.modifiedAt,
              version: transitioned.version,
            })
            .where(and(eq(pgSessionsTable.id, id), eq(pgSessionsTable.version, current.version)))
            .returning({ id: pgSessionsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Session ${id} was modified concurrently`);
          }
          return transitioned;
        }),
      ),
  };

  const events: EventRepository = {
    append: (input) =>
      capture("Event", () =>
        runTx(async (tx) => {
          const entity = createEvent(input, clock);
          await requireActiveWorld(tx, entity.worldId);

          if (entity.sessionId !== null) {
            const [sessionRow] = await tx
              .select()
              .from(pgSessionsTable)
              .where(eq(pgSessionsTable.id, entity.sessionId))
              .limit(1);
            if (sessionRow === undefined) {
              throw domainError("INVALID_REFERENCE", `Session ${entity.sessionId} does not exist`, {
                sessionId: entity.sessionId,
              });
            }
            assertEventSessionMatchesWorld(entity, mapSessionRow(sessionRow));
          }

          for (const ref of entity.relatedEntities) {
            const resolved = await resolveEntityInWorld(tx, ref.entityType, ref.entityId);
            if (resolved === null) {
              throw domainError(
                "INVALID_REFERENCE",
                `Related entity ${ref.entityType}:${ref.entityId} does not exist`,
                { ref },
              );
            }
            assertEventRelatedEntityInWorld(entity, ref, resolved);
          }

          if (entity.causedByEventId !== null) {
            if (entity.causedByEventId === entity.id) {
              throw domainError("INVALID_REFERENCE", "An event cannot cause itself", {
                causedByEventId: entity.causedByEventId,
              });
            }
            const [causeRow] = await tx
              .select()
              .from(pgEventsTable)
              .where(eq(pgEventsTable.id, entity.causedByEventId))
              .limit(1);
            if (causeRow === undefined) {
              throw domainError(
                "INVALID_REFERENCE",
                `Caused-by event ${entity.causedByEventId} does not exist`,
                { causedByEventId: entity.causedByEventId },
              );
            }
            const cause = mapEventRow(causeRow);
            if (cause.worldId !== entity.worldId) {
              throw domainError(
                "INVALID_REFERENCE",
                "Caused-by event must belong to the same world",
                { causedByEventId: entity.causedByEventId, worldId: entity.worldId },
              );
            }
            if (cause.sessionId !== entity.sessionId) {
              throw domainError(
                "INVALID_REFERENCE",
                "Caused-by event must belong to the same aggregate",
                {
                  causedByEventId: entity.causedByEventId,
                  sessionId: entity.sessionId,
                  causedBySessionId: cause.sessionId,
                },
              );
            }
          }

          // Serialize sequence allocation per aggregate even when the caller is
          // already inside an outer storage transaction.
          const aggregateKey =
            entity.sessionId !== null ? `session:${entity.sessionId}` : `world:${entity.worldId}`;
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${aggregateKey}))`);
          const aggregateFilter =
            entity.sessionId !== null
              ? eq(pgEventsTable.sessionId, entity.sessionId)
              : and(eq(pgEventsTable.worldId, entity.worldId), isNull(pgEventsTable.sessionId));
          const [maxRow] = await tx
            .select({ max: sql<number>`coalesce(max(${pgEventsTable.sequence}), 0)::int` })
            .from(pgEventsTable)
            .where(aggregateFilter);
          const sequence = (maxRow?.max ?? 0) + 1;
          if (!Number.isSafeInteger(sequence) || sequence > MAX_EVENT_SEQUENCE) {
            throw domainError("INVARIANT_VIOLATION", "Event sequence exhausted for aggregate", {
              worldId: entity.worldId,
              sessionId: entity.sessionId,
            });
          }
          const sequenced = { ...entity, sequence };

          await tx.insert(pgEventsTable).values({
            id: sequenced.id,
            worldId: sequenced.worldId,
            eventType: sequenced.eventType,
            payloadJson: sequenced.payload,
            occurredAt: sequenced.occurredAt,
            recordedAt: sequenced.recordedAt,
            relatedEntitiesJson: sequenced.relatedEntities,
            sessionId: sequenced.sessionId,
            schemaVersion: sequenced.schemaVersion,
            sequence: sequenced.sequence,
            causedByEventId: sequenced.causedByEventId,
          });
          return sequenced;
        }),
      ),

    getById: (id) =>
      capture("Event", async () => {
        const [row] = await db
          .select()
          .from(pgEventsTable)
          .where(eq(pgEventsTable.id, id))
          .limit(1);
        if (row === undefined) {
          throw domainError("NOT_FOUND", `Event ${id} was not found`, { id });
        }
        return mapEventRow(row);
      }),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Event", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgEventsTable.worldId, query.worldId));
          }
          if (query.sessionId !== undefined) {
            filters.push(eq(pgEventsTable.sessionId, query.sessionId));
          }
          if (query.eventType !== undefined) {
            filters.push(eq(pgEventsTable.eventType, query.eventType));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgEventsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgEventsTable)
            .where(where)
            .orderBy(asc(pgEventsTable.recordedAt), asc(pgEventsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapEventRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },
  };

  async function requireCanonProposalRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgCanonProposalsTable)
      .where(eq(pgCanonProposalsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Canon proposal ${id} was not found`, { id });
    }
    return mapCanonProposalRow(row);
  }

  async function requireConversationRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgConversationsTable)
      .where(eq(pgConversationsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Conversation ${id} was not found`, { id });
    }
    return mapConversationRow(row);
  }

  async function requireMessageRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgMessagesTable)
      .where(eq(pgMessagesTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Message ${id} was not found`, { id });
    }
    return mapMessageRow(row);
  }

  async function assertCharacterInWorld(
    executor: PostgresDrizzleLike,
    worldId: string,
    characterId: string,
  ): Promise<void> {
    const [row] = await executor
      .select()
      .from(pgCharactersTable)
      .where(eq(pgCharactersTable.id, characterId))
      .limit(1);
    if (row === undefined) {
      throw domainError("INVALID_REFERENCE", `Character ${characterId} does not exist`, {
        characterId,
      });
    }
    const character = mapCharacterRow(row);
    if (character.worldId !== worldId) {
      throw domainError("INVALID_REFERENCE", "Character must belong to the conversation world", {
        characterId,
        worldId,
        characterWorldId: character.worldId,
      });
    }
    if (character.archivedAt !== null) {
      throw domainError("INVALID_REFERENCE", `Character ${characterId} is archived`, {
        characterId,
      });
    }
  }

  async function assertStoryInWorld(
    executor: PostgresDrizzleLike,
    worldId: string,
    storyId: string,
  ): Promise<void> {
    const [row] = await executor
      .select()
      .from(pgStoriesTable)
      .where(eq(pgStoriesTable.id, storyId))
      .limit(1);
    if (row === undefined) {
      throw domainError("INVALID_REFERENCE", `Story ${storyId} does not exist`, { storyId });
    }
    const story = mapStoryRow(row);
    if (story.worldId !== worldId) {
      throw domainError("INVALID_REFERENCE", "Story must belong to the conversation world", {
        storyId,
        worldId,
        storyWorldId: story.worldId,
      });
    }
    if (story.status === "archived") {
      throw domainError("INVALID_REFERENCE", `Story ${storyId} is archived`, { storyId });
    }
  }

  async function validateProposalTargets(
    executor: PostgresDrizzleLike,
    worldId: string,
    changes: readonly CanonChange[],
  ): Promise<void> {
    for (const change of changes) {
      if (
        change.kind === "update_character_description" ||
        change.kind === "update_character_status"
      ) {
        await assertCharacterInWorld(executor, worldId, change.characterId);
      } else if (change.kind === "update_story_description") {
        await assertStoryInWorld(executor, worldId, change.storyId);
      }
    }
  }

  async function writeWorldUpdate(
    executor: PostgresDrizzleLike,
    currentVersion: number,
    updated: Pick<World, "id" | "description" | "canonVersion" | "modifiedAt" | "version">,
  ): Promise<void> {
    const changed = await executor
      .update(pgWorldsTable)
      .set({
        description: updated.description,
        canonVersion: updated.canonVersion,
        modifiedAt: updated.modifiedAt,
        version: updated.version,
      })
      .where(and(eq(pgWorldsTable.id, updated.id), eq(pgWorldsTable.version, currentVersion)))
      .returning({ id: pgWorldsTable.id });
    if (changed.length === 0) {
      throw domainError("CONFLICT", `World ${updated.id} was modified concurrently`);
    }
  }

  const conversations: ConversationRepository = {
    create: (input) =>
      capture("Conversation", () =>
        runTx(async (tx) => {
          await requireActiveWorld(tx, input.worldId);
          let continuity: NarrativeContinuity;
          if (input.continuityId !== undefined) {
            continuity = await requireActiveContinuityRow(tx, input.worldId, input.continuityId);
          } else {
            const main = await findMainContinuityRow(tx, input.worldId);
            if (main === null) {
              throw domainError(
                "INVALID_REFERENCE",
                `World ${input.worldId} does not have a main continuity`,
                { worldId: input.worldId },
              );
            }
            continuity = main;
          }
          const entity = createConversation({ ...input, continuityId: continuity.id }, clock);
          await assertCharacterInWorld(tx, entity.worldId, entity.characterId);
          if (entity.storyId !== null) {
            await assertStoryInWorld(tx, entity.worldId, entity.storyId);
          }
          await tx.insert(pgConversationsTable).values({
            id: entity.id,
            worldId: entity.worldId,
            continuityId: entity.continuityId,
            characterId: entity.characterId,
            storyId: entity.storyId,
            title: entity.title,
            scene: entity.scene,
            status: entity.status,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
            modifiedAt: entity.modifiedAt,
            archivedAt: entity.archivedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Conversation", () => requireConversationRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Conversation", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgConversationsTable.worldId, query.worldId));
          }
          if (query.continuityId !== undefined) {
            filters.push(eq(pgConversationsTable.continuityId, query.continuityId));
          }
          if (query.characterId !== undefined) {
            filters.push(eq(pgConversationsTable.characterId, query.characterId));
          }
          if (query.status !== undefined) {
            filters.push(eq(pgConversationsTable.status, query.status));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(pgConversationsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgConversationsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgConversationsTable)
            .where(where)
            .orderBy(desc(pgConversationsTable.modifiedAt), desc(pgConversationsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapConversationRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Conversation", () =>
        runTx(async (tx) => {
          const current = await requireConversationRow(tx, id);
          const updated = updateConversation(current, input, clock);
          if (updated.storyId !== null && updated.storyId !== current.storyId) {
            await assertStoryInWorld(tx, updated.worldId, updated.storyId);
          }
          const changed = await tx
            .update(pgConversationsTable)
            .set({
              title: updated.title,
              storyId: updated.storyId,
              scene: updated.scene,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(pgConversationsTable.id, id),
                eq(pgConversationsTable.version, current.version),
              ),
            )
            .returning({ id: pgConversationsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Conversation ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Conversation", () =>
        runTx(async (tx) => {
          const current = await requireConversationRow(tx, id);
          const archived = archiveConversation(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = await tx
            .update(pgConversationsTable)
            .set({
              status: archived.status,
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(
                eq(pgConversationsTable.id, id),
                eq(pgConversationsTable.version, current.version),
              ),
            )
            .returning({ id: pgConversationsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Conversation ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),

    restore: (id) =>
      capture("Conversation", () =>
        runTx(async (tx) => {
          const current = await requireConversationRow(tx, id);
          const restored = restoreConversation(current, clock);
          if (restored === current) {
            return current;
          }
          const changed = await tx
            .update(pgConversationsTable)
            .set({
              status: restored.status,
              archivedAt: restored.archivedAt,
              modifiedAt: restored.modifiedAt,
              version: restored.version,
            })
            .where(
              and(
                eq(pgConversationsTable.id, id),
                eq(pgConversationsTable.version, current.version),
              ),
            )
            .returning({ id: pgConversationsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Conversation ${id} was modified concurrently`);
          }
          return restored;
        }),
      ),

    remove: (id) =>
      capture("Conversation", () =>
        runTx(async (tx) => {
          const current = await requireConversationRow(tx, id);
          await tx
            .delete(pgCanonProposalsTable)
            .where(eq(pgCanonProposalsTable.conversationId, id));
          await tx.delete(pgAiGenerationsTable).where(eq(pgAiGenerationsTable.conversationId, id));
          await tx
            .delete(pgNarrativeMemoriesTable)
            .where(eq(pgNarrativeMemoriesTable.conversationId, id));
          await tx.delete(pgMessagesTable).where(eq(pgMessagesTable.conversationId, id));
          await tx.delete(pgConversationsTable).where(eq(pgConversationsTable.id, id));
          return current;
        }),
      ),
  };

  const messages: MessageRepository = {
    append: (input) =>
      capture("Message", () =>
        runTx(async (tx) => {
          const conversation = await requireConversationRow(tx, input.conversationId);
          assertConversationActive(conversation);
          await requireActiveContinuityRow(tx, conversation.worldId, conversation.continuityId);
          const [maxRow] = await tx
            .select({ max: sql<number>`coalesce(max(${pgMessagesTable.sequence}), 0)::int` })
            .from(pgMessagesTable)
            .where(eq(pgMessagesTable.conversationId, conversation.id));
          const sequence = (maxRow?.max ?? 0) + 1;
          if (!Number.isSafeInteger(sequence) || sequence > MAX_MESSAGE_SEQUENCE) {
            throw domainError("INVARIANT_VIOLATION", "Message sequence exhausted", {
              conversationId: conversation.id,
            });
          }
          const entity = createMessage(input, sequence, clock);
          await tx.insert(pgMessagesTable).values({
            id: entity.id,
            conversationId: entity.conversationId,
            sequence: entity.sequence,
            role: entity.role,
            authorName: entity.authorName,
            content: entity.content,
            metadataJson: entity.metadata,
            createdAt: entity.createdAt,
          });
          const changed = await tx
            .update(pgConversationsTable)
            .set({ modifiedAt: entity.createdAt, version: conversation.version + 1 })
            .where(
              and(
                eq(pgConversationsTable.id, conversation.id),
                eq(pgConversationsTable.version, conversation.version),
              ),
            )
            .returning({ id: pgConversationsTable.id });
          if (changed.length === 0) {
            throw domainError(
              "CONFLICT",
              `Conversation ${conversation.id} was modified concurrently`,
            );
          }
          return entity;
        }),
      ),

    getById: (id) => capture("Message", () => requireMessageRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Message", () =>
        runTx(async (tx) => {
          await requireConversationRow(tx, query.conversationId);
          const where = eq(pgMessagesTable.conversationId, query.conversationId);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgMessagesTable)
            .where(where);
          const order =
            query.order === "desc"
              ? [desc(pgMessagesTable.sequence), desc(pgMessagesTable.id)]
              : [asc(pgMessagesTable.sequence), asc(pgMessagesTable.id)];
          const rows = await tx
            .select()
            .from(pgMessagesTable)
            .where(where)
            .orderBy(...order)
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapMessageRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Message", () =>
        runTx(async (tx) => {
          const existing = await requireMessageRow(tx, id);
          const conversation = await requireConversationRow(tx, existing.conversationId);
          assertConversationActive(conversation);
          await requireActiveContinuityRow(tx, conversation.worldId, conversation.continuityId);
          const entity = updateMessage(existing, input);
          const modifiedAt = clock?.now() ?? new Date().toISOString();
          await tx
            .update(pgMessagesTable)
            .set({
              content: entity.content,
              metadataJson: entity.metadata,
            })
            .where(eq(pgMessagesTable.id, id));
          const changed = await tx
            .update(pgConversationsTable)
            .set({ modifiedAt, version: conversation.version + 1 })
            .where(
              and(
                eq(pgConversationsTable.id, conversation.id),
                eq(pgConversationsTable.version, conversation.version),
              ),
            )
            .returning({ id: pgConversationsTable.id });
          if (changed.length === 0) {
            throw domainError(
              "CONFLICT",
              `Conversation ${conversation.id} was modified concurrently`,
            );
          }
          return entity;
        }),
      ),

    remove: (id) =>
      capture("Message", () =>
        runTx(async (tx) => {
          const existing = await requireMessageRow(tx, id);
          const conversation = await requireConversationRow(tx, existing.conversationId);
          assertConversationActive(conversation);
          await requireActiveContinuityRow(tx, conversation.worldId, conversation.continuityId);
          const modifiedAt = clock?.now() ?? new Date().toISOString();
          await tx.delete(pgCanonProposalsTable).where(eq(pgCanonProposalsTable.messageId, id));
          await tx.delete(pgMessagesTable).where(eq(pgMessagesTable.id, id));
          const changed = await tx
            .update(pgConversationsTable)
            .set({ modifiedAt, version: conversation.version + 1 })
            .where(
              and(
                eq(pgConversationsTable.id, conversation.id),
                eq(pgConversationsTable.version, conversation.version),
              ),
            )
            .returning({ id: pgConversationsTable.id });
          if (changed.length === 0) {
            throw domainError(
              "CONFLICT",
              `Conversation ${conversation.id} was modified concurrently`,
            );
          }
          return existing;
        }),
      ),
  };

  const canonProposals: CanonProposalRepository = {
    create: (input) =>
      capture("CanonProposal", () =>
        runTx(async (tx) => {
          const conversation = await requireConversationRow(tx, input.conversationId);
          assertConversationActive(conversation);
          if (input.worldId !== conversation.worldId) {
            throw domainError(
              "INVALID_REFERENCE",
              "Canon proposal world must match its conversation world",
              { worldId: input.worldId, conversationWorldId: conversation.worldId },
            );
          }
          await requireActiveWorld(tx, conversation.worldId);
          const continuity = await requireActiveContinuityRow(
            tx,
            conversation.worldId,
            conversation.continuityId,
          );
          const entity = createCanonProposal(
            {
              ...input,
              worldId: conversation.worldId,
              originContinuityId: input.originContinuityId ?? conversation.continuityId,
              scope:
                input.scope ??
                (continuity.type === "main"
                  ? undefined
                  : {
                      type: "continuity",
                      worldId: conversation.worldId,
                      continuityId: continuity.id,
                    }),
            },
            clock,
          );
          if (entity.originContinuityId !== conversation.continuityId) {
            throw domainError(
              "INVALID_REFERENCE",
              "Canon proposal origin continuity must match its conversation continuity",
              {
                originContinuityId: entity.originContinuityId,
                conversationContinuityId: conversation.continuityId,
              },
            );
          }
          if (entity.scope.type === "continuity") {
            await requireActiveContinuityRow(
              tx,
              conversation.worldId,
              entity.scope.continuityId as string,
            );
          }
          const message = await requireMessageRow(tx, entity.messageId);
          if (message.conversationId !== entity.conversationId) {
            throw domainError(
              "INVALID_REFERENCE",
              "Canon proposal message must belong to the same conversation",
              { messageId: entity.messageId, conversationId: entity.conversationId },
            );
          }
          await validateProposalTargets(tx, entity.worldId, entity.changes);
          await tx.insert(pgCanonProposalsTable).values({
            id: entity.id,
            conversationId: entity.conversationId,
            worldId: entity.worldId,
            originContinuityId: entity.originContinuityId,
            scopeType: entity.scope.type,
            continuityId: entity.scope.continuityId,
            messageId: entity.messageId,
            summary: entity.summary,
            changesJson: entity.changes,
            status: entity.status,
            createdAt: entity.createdAt,
            resolvedAt: entity.resolvedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("CanonProposal", () => requireCanonProposalRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("CanonProposal", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.conversationId !== undefined) {
            filters.push(eq(pgCanonProposalsTable.conversationId, query.conversationId));
          }
          if (query.worldId !== undefined) {
            filters.push(eq(pgCanonProposalsTable.worldId, query.worldId));
          }
          if (query.originContinuityId !== undefined) {
            filters.push(eq(pgCanonProposalsTable.originContinuityId, query.originContinuityId));
          }
          if (query.continuityId !== undefined) {
            filters.push(eq(pgCanonProposalsTable.continuityId, query.continuityId));
          }
          if (query.scopeType !== undefined) {
            filters.push(eq(pgCanonProposalsTable.scopeType, query.scopeType));
          }
          if (query.status !== undefined) {
            filters.push(eq(pgCanonProposalsTable.status, query.status));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgCanonProposalsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgCanonProposalsTable)
            .where(where)
            .orderBy(desc(pgCanonProposalsTable.createdAt), desc(pgCanonProposalsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapCanonProposalRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    confirm: (id, expectedVersion) =>
      capture("CanonProposal", () =>
        runTx(async (tx) => {
          const current = await requireCanonProposalRow(tx, id);
          const resolved = resolveCanonProposal(current, "confirmed", clock, expectedVersion);
          let world = await requireActiveWorld(tx, current.worldId);
          let canonBumped = false;

          if (current.scope.type === "continuity") {
            await requireActiveContinuityRow(
              tx,
              current.worldId,
              current.scope.continuityId as string,
            );
            const changed = await tx
              .update(pgCanonProposalsTable)
              .set({
                status: resolved.status,
                resolvedAt: resolved.resolvedAt,
                version: resolved.version,
              })
              .where(
                and(
                  eq(pgCanonProposalsTable.id, id),
                  eq(pgCanonProposalsTable.version, current.version),
                ),
              )
              .returning({ id: pgCanonProposalsTable.id });
            if (changed.length === 0) {
              throw domainError("CONFLICT", `Canon proposal ${id} was modified concurrently`);
            }
            return { proposal: resolved, appliedChanges: [] };
          }

          for (const change of current.changes) {
            if (change.kind === "update_world_description") {
              const updated = updateWorld(
                world,
                {
                  description: change.description,
                  ...(canonBumped ? {} : { canonVersion: world.canonVersion + 1 }),
                },
                clock,
              );
              await writeWorldUpdate(tx, world.version, updated);
              world = updated;
              canonBumped = true;
            } else if (
              change.kind === "update_character_description" ||
              change.kind === "update_character_status"
            ) {
              const character = await requireCharacterRow(tx, change.characterId);
              if (character.worldId !== current.worldId) {
                throw domainError(
                  "INVALID_REFERENCE",
                  "Character must belong to the conversation world",
                  { characterId: change.characterId, worldId: current.worldId },
                );
              }
              const updated =
                change.kind === "update_character_description"
                  ? updateCharacter(
                      character,
                      { description: change.description, expectedVersion: character.version },
                      clock,
                    )
                  : updateCharacter(
                      character,
                      {
                        currentState: { status: change.status },
                        expectedVersion: character.version,
                      },
                      clock,
                    );
              const changed = await tx
                .update(pgCharactersTable)
                .set({
                  description: updated.description,
                  currentStateJson: updated.currentState,
                  modifiedAt: updated.modifiedAt,
                  version: updated.version,
                })
                .where(
                  and(
                    eq(pgCharactersTable.id, character.id),
                    eq(pgCharactersTable.version, character.version),
                  ),
                )
                .returning({ id: pgCharactersTable.id });
              if (changed.length === 0) {
                throw domainError(
                  "CONFLICT",
                  `Character ${character.id} was modified concurrently`,
                );
              }
            } else {
              const story = await requireStoryRow(tx, change.storyId);
              if (story.worldId !== current.worldId) {
                throw domainError(
                  "INVALID_REFERENCE",
                  "Story must belong to the conversation world",
                  { storyId: change.storyId, worldId: current.worldId },
                );
              }
              const updated = updateStory(
                story,
                { description: change.description, expectedVersion: story.version },
                clock,
              );
              const changed = await tx
                .update(pgStoriesTable)
                .set({
                  description: updated.description,
                  modifiedAt: updated.modifiedAt,
                  version: updated.version,
                })
                .where(
                  and(eq(pgStoriesTable.id, story.id), eq(pgStoriesTable.version, story.version)),
                )
                .returning({ id: pgStoriesTable.id });
              if (changed.length === 0) {
                throw domainError("CONFLICT", `Story ${story.id} was modified concurrently`);
              }
            }
          }

          if (!canonBumped) {
            const updated = updateWorld(world, { canonVersion: world.canonVersion + 1 }, clock);
            await writeWorldUpdate(tx, world.version, updated);
          }

          const changed = await tx
            .update(pgCanonProposalsTable)
            .set({
              status: resolved.status,
              resolvedAt: resolved.resolvedAt,
              version: resolved.version,
            })
            .where(
              and(
                eq(pgCanonProposalsTable.id, id),
                eq(pgCanonProposalsTable.version, current.version),
              ),
            )
            .returning({ id: pgCanonProposalsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Canon proposal ${id} was modified concurrently`);
          }
          return { proposal: resolved, appliedChanges: current.changes };
        }),
      ),

    reject: (id, expectedVersion) =>
      capture("CanonProposal", () =>
        runTx(async (tx) => {
          const current = await requireCanonProposalRow(tx, id);
          const resolved = resolveCanonProposal(current, "rejected", clock, expectedVersion);
          const changed = await tx
            .update(pgCanonProposalsTable)
            .set({
              status: resolved.status,
              resolvedAt: resolved.resolvedAt,
              version: resolved.version,
            })
            .where(
              and(
                eq(pgCanonProposalsTable.id, id),
                eq(pgCanonProposalsTable.version, current.version),
              ),
            )
            .returning({ id: pgCanonProposalsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Canon proposal ${id} was modified concurrently`);
          }
          return resolved;
        }),
      ),
  };

  async function requireAiProviderRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgAiProvidersTable)
      .where(eq(pgAiProvidersTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `AI provider ${id} was not found`, { id });
    }
    return mapAiProviderRow(row);
  }

  const aiProviders: AiProviderRepository = {
    create: (input) =>
      capture("AiProvider", () =>
        runTx(async (tx) => {
          const entity = createAiProvider(input, clock);
          if (entity.isActive) {
            await tx
              .update(pgAiProvidersTable)
              .set({ isActive: false })
              .where(eq(pgAiProvidersTable.isActive, true));
          }
          await tx.insert(pgAiProvidersTable).values({
            id: entity.id,
            name: entity.name,
            providerType: entity.providerType,
            baseUrl: entity.baseUrl,
            apiKey: entity.apiKey,
            model: entity.model,
            temperature: entity.temperature,
            maxTokens: entity.maxTokens,
            topP: entity.topP,
            contextWindow: entity.contextWindow,
            capabilitiesJson: { ...entity.capabilities } as unknown as JsonObject,
            lastTestedAt: entity.lastTestedAt,
            lastTestStatus: entity.lastTestStatus,
            lastTestMessage: entity.lastTestMessage,
            lastTestLatencyMs: entity.lastTestLatencyMs,
            discoveredModelsJson: entity.discoveredModels,
            isActive: entity.isActive,
            createdAt: entity.createdAt,
            updatedAt: entity.updatedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("AiProvider", () => requireAiProviderRow(db, id)),

    list: () =>
      capture("AiProvider", async () => {
        const rows = await db
          .select()
          .from(pgAiProvidersTable)
          .orderBy(asc(pgAiProvidersTable.createdAt), asc(pgAiProvidersTable.id));
        return rows.map(mapAiProviderRow);
      }),

    update: (id, input) =>
      capture("AiProvider", () =>
        runTx(async (tx) => {
          const current = await requireAiProviderRow(tx, id);
          const updated = updateAiProvider(current, input, clock);
          if (updated.isActive) {
            await tx
              .update(pgAiProvidersTable)
              .set({ isActive: false })
              .where(
                and(eq(pgAiProvidersTable.isActive, true), sql`${pgAiProvidersTable.id} <> ${id}`),
              );
          }
          const changed = await tx
            .update(pgAiProvidersTable)
            .set({
              name: updated.name,
              providerType: updated.providerType,
              baseUrl: updated.baseUrl,
              apiKey: updated.apiKey,
              model: updated.model,
              temperature: updated.temperature,
              maxTokens: updated.maxTokens,
              topP: updated.topP,
              contextWindow: updated.contextWindow,
              capabilitiesJson: { ...updated.capabilities } as unknown as JsonObject,
              lastTestedAt: updated.lastTestedAt,
              lastTestStatus: updated.lastTestStatus,
              lastTestMessage: updated.lastTestMessage,
              lastTestLatencyMs: updated.lastTestLatencyMs,
              discoveredModelsJson: updated.discoveredModels,
              isActive: updated.isActive,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(eq(pgAiProvidersTable.id, id), eq(pgAiProvidersTable.version, current.version)),
            )
            .returning({ id: pgAiProvidersTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    delete: (id) =>
      capture("AiProvider", () =>
        runTx(async (tx) => {
          const current = await requireAiProviderRow(tx, id);
          await tx.delete(pgAiProvidersTable).where(eq(pgAiProvidersTable.id, id));
          return current;
        }),
      ),

    setActive: (id) =>
      capture("AiProvider", () =>
        runTx(async (tx) => {
          const current = await requireAiProviderRow(tx, id);
          const now = clock?.now() ?? new Date().toISOString();
          await tx
            .update(pgAiProvidersTable)
            .set({ isActive: false })
            .where(
              and(eq(pgAiProvidersTable.isActive, true), sql`${pgAiProvidersTable.id} <> ${id}`),
            );
          const updated = {
            ...current,
            isActive: true,
            updatedAt: now,
            version: current.version + 1,
          };
          const changed = await tx
            .update(pgAiProvidersTable)
            .set({ isActive: true, updatedAt: updated.updatedAt, version: updated.version })
            .where(
              and(eq(pgAiProvidersTable.id, id), eq(pgAiProvidersTable.version, current.version)),
            )
            .returning({ id: pgAiProvidersTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    getActive: () =>
      capture("AiProvider", async () => {
        const [row] = await db
          .select()
          .from(pgAiProvidersTable)
          .where(eq(pgAiProvidersTable.isActive, true))
          .orderBy(desc(pgAiProvidersTable.updatedAt), desc(pgAiProvidersTable.id))
          .limit(1);
        return row === undefined ? null : mapAiProviderRow(row);
      }),

    recordProbe: (id, record) =>
      capture("AiProvider", () =>
        runTx(async (tx) => {
          const current = await requireAiProviderRow(tx, id);
          const updated = recordAiProviderProbe(current, record, clock);
          const changed = await tx
            .update(pgAiProvidersTable)
            .set({
              capabilitiesJson: { ...updated.capabilities } as unknown as JsonObject,
              lastTestedAt: updated.lastTestedAt,
              lastTestStatus: updated.lastTestStatus,
              lastTestMessage: updated.lastTestMessage,
              lastTestLatencyMs: updated.lastTestLatencyMs,
              discoveredModelsJson: updated.discoveredModels,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(eq(pgAiProvidersTable.id, id), eq(pgAiProvidersTable.version, current.version)),
            )
            .returning({ id: pgAiProvidersTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    recordModels: (id, models) =>
      capture("AiProvider", () =>
        runTx(async (tx) => {
          const current = await requireAiProviderRow(tx, id);
          const updated = recordAiProviderModels(current, models, clock);
          const changed = await tx
            .update(pgAiProvidersTable)
            .set({
              discoveredModelsJson: updated.discoveredModels,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(eq(pgAiProvidersTable.id, id), eq(pgAiProvidersTable.version, current.version)),
            )
            .returning({ id: pgAiProvidersTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),
  };

  async function requireGenerationRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgAiGenerationsTable)
      .where(eq(pgAiGenerationsTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `AI generation ${id} was not found`, { id });
    }
    return mapAiGenerationRow(row);
  }

  const generations: AiGenerationRepository = {
    create: (input) =>
      capture("Generation", () =>
        runTx(async (tx) => {
          const entity = createAiGeneration(input, clock);
          await requireConversationRow(tx, entity.conversationId);
          await tx.insert(pgAiGenerationsTable).values({
            id: entity.id,
            conversationId: entity.conversationId,
            providerId: entity.providerId,
            providerName: entity.providerName,
            providerType: entity.providerType,
            model: entity.model,
            transport: entity.transport,
            status: entity.status,
            partialContent: entity.partialContent,
            finalMessageId: entity.finalMessageId,
            errorCode: entity.errorCode,
            errorMessage: entity.errorMessage,
            createdAt: entity.createdAt,
            updatedAt: entity.updatedAt,
            finishedAt: entity.finishedAt,
            version: entity.version,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("Generation", () => requireGenerationRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("Generation", () =>
        runTx(async (tx) => {
          await requireConversationRow(tx, query.conversationId);
          const where = eq(pgAiGenerationsTable.conversationId, query.conversationId);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgAiGenerationsTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgAiGenerationsTable)
            .where(where)
            .orderBy(desc(pgAiGenerationsTable.createdAt), desc(pgAiGenerationsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapAiGenerationRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    updateProgress: (id, partialContent) =>
      capture("Generation", () =>
        runTx(async (tx) => {
          const current = await requireGenerationRow(tx, id);
          const updated = updateAiGenerationProgress(current, partialContent, clock);
          const changed = await tx
            .update(pgAiGenerationsTable)
            .set({
              status: updated.status,
              partialContent: updated.partialContent,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(pgAiGenerationsTable.id, id),
                eq(pgAiGenerationsTable.version, current.version),
              ),
            )
            .returning({ id: pgAiGenerationsTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI generation ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    finalize: (id, input) =>
      capture("Generation", () =>
        runTx(async (tx) => {
          const current = await requireGenerationRow(tx, id);
          const updated = finalizeAiGeneration(current, input, clock);
          if (updated === current) return current;
          const changed = await tx
            .update(pgAiGenerationsTable)
            .set({
              status: updated.status,
              partialContent: updated.partialContent,
              finalMessageId: updated.finalMessageId,
              errorCode: updated.errorCode,
              errorMessage: updated.errorMessage,
              updatedAt: updated.updatedAt,
              finishedAt: updated.finishedAt,
              version: updated.version,
            })
            .where(
              and(eq(pgAiGenerationsTable.id, id), eq(pgAiGenerationsTable.status, current.status)),
            )
            .returning({ id: pgAiGenerationsTable.id });
          if (changed.length === 0) {
            return requireGenerationRow(tx, id);
          }
          return updated;
        }),
      ),

    markActiveInterrupted: () =>
      capture("Generation", () =>
        runTx(async (tx) => {
          const now = clock?.now() ?? new Date().toISOString();
          const changed = await tx
            .update(pgAiGenerationsTable)
            .set({
              status: "interrupted",
              finishedAt: now,
              updatedAt: now,
              errorCode: "AI_STREAM_INTERRUPTED",
              errorMessage: "The server restarted while this generation was active.",
              version: sql`${pgAiGenerationsTable.version} + 1`,
            })
            .where(sql`${pgAiGenerationsTable.status} IN ('pending', 'streaming')`)
            .returning({ id: pgAiGenerationsTable.id });
          return changed.length;
        }),
      ),
  };

  async function requireMemoryRow(executor: PostgresDrizzleLike, id: string) {
    const [row] = await executor
      .select()
      .from(pgNarrativeMemoriesTable)
      .where(eq(pgNarrativeMemoriesTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Narrative memory ${id} was not found`, { id });
    }
    return mapNarrativeMemoryRow(row);
  }

  function assertMemoryScope(
    conversation: { worldId: string; continuityId: string; characterId: string },
    input: {
      conversationId: string;
      worldId: string;
      continuityId: string;
      characterId: string;
    },
  ): void {
    if (
      conversation.worldId !== input.worldId ||
      conversation.continuityId !== input.continuityId ||
      conversation.characterId !== input.characterId
    ) {
      throw domainError(
        "INVALID_REFERENCE",
        "Narrative memory scope must match its conversation world, continuity and character",
        { conversationId: input.conversationId },
      );
    }
  }

  async function insertMemoryRow(
    executor: PostgresDrizzleLike,
    entity: NarrativeMemory,
  ): Promise<void> {
    await executor.insert(pgNarrativeMemoriesTable).values({
      id: entity.id,
      conversationId: entity.conversationId,
      worldId: entity.worldId,
      continuityId: entity.continuityId,
      characterId: entity.characterId,
      kind: entity.kind,
      content: entity.content,
      keywordsJson: [...entity.keywords],
      coveredFromSequence: entity.coveredFromSequence,
      coveredToSequence: entity.coveredToSequence,
      messageCount: entity.messageCount,
      scope: entity.scope,
      shared: entity.shared,
      sharedAt: entity.sharedAt,
      sharingJustification: entity.sharingJustification,
      experiencedByCharacterId: entity.experiencedByCharacterId,
      rememberedByCharacterId: entity.rememberedByCharacterId,
      metadataJson: entity.metadata,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      version: entity.version,
    });
  }

  const memories: NarrativeMemoryRepository = {
    create: (input) =>
      capture("Memory", () =>
        runTx(async (tx) => {
          const conversation = await requireConversationRow(tx, input.conversationId);
          const entity = createNarrativeMemory(
            { ...input, continuityId: input.continuityId ?? conversation.continuityId },
            clock,
          );
          assertMemoryScope(conversation, entity);
          await insertMemoryRow(tx, entity);
          return entity;
        }),
      ),

    getById: (id) => capture("Memory", () => requireMemoryRow(db, id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("Memory", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.worldId, query.worldId));
          }
          if (query.continuityId !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.continuityId, query.continuityId));
          }
          if (query.characterId !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.characterId, query.characterId));
          }
          if (query.conversationId !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.conversationId, query.conversationId));
          }
          if (query.kind !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.kind, query.kind));
          }
          if (query.scope !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.scope, query.scope));
          }
          if (query.shared !== undefined) {
            filters.push(eq(pgNarrativeMemoriesTable.shared, query.shared));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgNarrativeMemoriesTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgNarrativeMemoriesTable)
            .where(where)
            .orderBy(desc(pgNarrativeMemoriesTable.updatedAt), desc(pgNarrativeMemoriesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapNarrativeMemoryRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    getByConversation: (conversationId, kind = "conversation_summary") =>
      capture("Memory", async () => {
        const [row] = await db
          .select()
          .from(pgNarrativeMemoriesTable)
          .where(
            and(
              eq(pgNarrativeMemoriesTable.conversationId, conversationId),
              eq(pgNarrativeMemoriesTable.kind, kind),
            ),
          )
          .limit(1);
        return row === undefined ? null : mapNarrativeMemoryRow(row);
      }),

    update: (id, input) =>
      capture("Memory", () =>
        runTx(async (tx) => {
          const current = await requireMemoryRow(tx, id);
          const updated = updateNarrativeMemory(current, input, clock);
          const changed = await tx
            .update(pgNarrativeMemoriesTable)
            .set({
              content: updated.content,
              keywordsJson: [...updated.keywords],
              coveredFromSequence: updated.coveredFromSequence,
              coveredToSequence: updated.coveredToSequence,
              messageCount: updated.messageCount,
              scope: updated.scope,
              shared: updated.shared,
              sharedAt: updated.sharedAt,
              sharingJustification: updated.sharingJustification,
              experiencedByCharacterId: updated.experiencedByCharacterId,
              rememberedByCharacterId: updated.rememberedByCharacterId,
              metadataJson: updated.metadata,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(pgNarrativeMemoriesTable.id, id),
                eq(pgNarrativeMemoriesTable.version, current.version),
              ),
            )
            .returning({ id: pgNarrativeMemoriesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative memory ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    upsertByConversation: (input) =>
      capture("Memory", () =>
        runTx(async (tx) => {
          const kind = input.kind ?? "conversation_summary";
          const [existingRow] = await tx
            .select()
            .from(pgNarrativeMemoriesTable)
            .where(
              and(
                eq(pgNarrativeMemoriesTable.conversationId, input.conversationId),
                eq(pgNarrativeMemoriesTable.kind, kind),
              ),
            )
            .limit(1);
          if (existingRow !== undefined) {
            const current = mapNarrativeMemoryRow(existingRow);
            const updated = updateNarrativeMemory(
              current,
              {
                content: input.content,
                keywords: input.keywords,
                coveredFromSequence: input.coveredFromSequence,
                coveredToSequence: input.coveredToSequence,
                messageCount: input.messageCount,
              },
              clock,
            );
            const changed = await tx
              .update(pgNarrativeMemoriesTable)
              .set({
                content: updated.content,
                keywordsJson: [...updated.keywords],
                coveredFromSequence: updated.coveredFromSequence,
                coveredToSequence: updated.coveredToSequence,
                messageCount: updated.messageCount,
                updatedAt: updated.updatedAt,
                version: updated.version,
              })
              .where(
                and(
                  eq(pgNarrativeMemoriesTable.id, current.id),
                  eq(pgNarrativeMemoriesTable.version, current.version),
                ),
              )
              .returning({ id: pgNarrativeMemoriesTable.id });
            if (changed.length === 0) {
              throw domainError(
                "CONFLICT",
                `Narrative memory ${current.id} was modified concurrently`,
              );
            }
            return updated;
          }
          const conversation = await requireConversationRow(tx, input.conversationId);
          const entity = createNarrativeMemory(
            { ...input, continuityId: input.continuityId ?? conversation.continuityId },
            clock,
          );
          assertMemoryScope(conversation, entity);
          await insertMemoryRow(tx, entity);
          return entity;
        }),
      ),
  };

  const continuities: ContinuityRepository = {
    create: (input) =>
      capture("Continuity", () =>
        runTx(async (tx) => {
          const entity = createContinuity(input, clock);
          await requireActiveWorld(tx, entity.worldId);
          if (
            entity.type === "main" &&
            (await findMainContinuityRow(tx, entity.worldId)) !== null
          ) {
            throw domainError("CONFLICT", `World ${entity.worldId} already has a main continuity`, {
              worldId: entity.worldId,
            });
          }
          if (entity.parentContinuityId !== null) {
            const parent = await requireContinuityRow(tx, entity.parentContinuityId);
            if (parent.worldId !== entity.worldId) {
              throw domainError(
                "INVALID_REFERENCE",
                "Parent continuity must belong to the same world",
                { parentContinuityId: parent.id, worldId: entity.worldId },
              );
            }
            assertContinuityActive(parent, "receive forks");
          }
          await insertContinuityRow(tx, entity);
          return entity;
        }),
      ),

    getById: (id) => capture("Continuity", () => requireContinuityRow(db, id)),

    getMainByWorld: (worldId) => capture("Continuity", () => findMainContinuityRow(db, worldId)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("Continuity", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(pgNarrativeContinuitiesTable.worldId, query.worldId));
          }
          if (query.type !== undefined) {
            filters.push(eq(pgNarrativeContinuitiesTable.type, query.type));
          }
          if (query.status !== undefined) {
            filters.push(eq(pgNarrativeContinuitiesTable.status, query.status));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(pgNarrativeContinuitiesTable.archivedAt));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgNarrativeContinuitiesTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgNarrativeContinuitiesTable)
            .where(where)
            .orderBy(
              asc(pgNarrativeContinuitiesTable.createdAt),
              asc(pgNarrativeContinuitiesTable.id),
            )
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapContinuityRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },

    update: (id, input) =>
      capture("Continuity", () =>
        runTx(async (tx) => {
          const current = await requireContinuityRow(tx, id);
          const updated = updateContinuity(current, input, clock);
          if (current.type === "main" && updated.status === "archived") {
            throw domainError("INVALID_TRANSITION", "The main continuity cannot be archived", {
              continuityId: id,
            });
          }
          const changed = await tx
            .update(pgNarrativeContinuitiesTable)
            .set({
              name: updated.name,
              description: updated.description,
              status: updated.status,
              inheritanceMode: updated.inheritanceMode,
              memoryPolicyJson: updated.memoryPolicy as unknown as JsonObject,
              canonPolicyJson: updated.canonPolicy as unknown as JsonObject,
              metadataJson: updated.metadata,
              modifiedAt: updated.modifiedAt,
              archivedAt: updated.archivedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(pgNarrativeContinuitiesTable.id, id),
                eq(pgNarrativeContinuitiesTable.version, current.version),
              ),
            )
            .returning({ id: pgNarrativeContinuitiesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative continuity ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Continuity", () =>
        runTx(async (tx) => {
          const current = await requireContinuityRow(tx, id);
          if (current.type === "main") {
            throw domainError("INVALID_TRANSITION", "The main continuity cannot be archived", {
              continuityId: id,
            });
          }
          const archived = archiveContinuity(current, clock);
          if (archived === current) return current;
          const changed = await tx
            .update(pgNarrativeContinuitiesTable)
            .set({
              status: archived.status,
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(
                eq(pgNarrativeContinuitiesTable.id, id),
                eq(pgNarrativeContinuitiesTable.version, current.version),
              ),
            )
            .returning({ id: pgNarrativeContinuitiesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative continuity ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),

    restore: (id) =>
      capture("Continuity", () =>
        runTx(async (tx) => {
          const current = await requireContinuityRow(tx, id);
          const restored = restoreContinuity(current, clock);
          if (restored === current) return current;
          const changed = await tx
            .update(pgNarrativeContinuitiesTable)
            .set({
              status: restored.status,
              archivedAt: restored.archivedAt,
              modifiedAt: restored.modifiedAt,
              version: restored.version,
            })
            .where(
              and(
                eq(pgNarrativeContinuitiesTable.id, id),
                eq(pgNarrativeContinuitiesTable.version, current.version),
              ),
            )
            .returning({ id: pgNarrativeContinuitiesTable.id });
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative continuity ${id} was modified concurrently`);
          }
          return restored;
        }),
      ),
  };

  async function requireMemoryInheritanceRow(
    executor: PostgresDrizzleLike,
    id: string,
  ): Promise<MemoryInheritance> {
    const [row] = await executor
      .select()
      .from(pgMemoryInheritancesTable)
      .where(eq(pgMemoryInheritancesTable.id, id))
      .limit(1);
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Memory inheritance ${id} was not found`, { id });
    }
    return mapMemoryInheritanceRow(row);
  }

  const memoryInheritances: MemoryInheritanceRepository = {
    create: (input) =>
      capture("MemoryInheritance", () =>
        runTx(async (tx) => {
          const entity = createMemoryInheritance(input, clock);
          const source = await requireContinuityRow(tx, entity.sourceContinuityId);
          const target = await requireContinuityRow(tx, entity.targetContinuityId);
          if (source.worldId !== target.worldId) {
            throw domainError(
              "INVALID_REFERENCE",
              "Inheritance source and target must belong to the same world",
              { sourceContinuityId: source.id, targetContinuityId: target.id },
            );
          }
          if (source.id === target.id) {
            throw domainError("VALIDATION_ERROR", "A continuity cannot inherit from itself", {
              continuityId: source.id,
            });
          }
          if (entity.sourceType === "canon_event") {
            const proposal = await requireCanonProposalRow(
              tx,
              entity.sourceCanonRecordId as string,
            );
            if (
              proposal.worldId !== source.worldId ||
              proposal.status !== "confirmed" ||
              proposal.resolvedAt === null
            ) {
              throw domainError(
                "INVALID_REFERENCE",
                "Inherited canon events must be confirmed canon records in the source world",
                { sourceCanonRecordId: proposal.id },
              );
            }
          } else {
            const memory = await requireMemoryRow(tx, entity.sourceMemoryId as string);
            const expectedScope =
              entity.sourceType === "collective_memory" ? "collective" : "individual";
            if (
              memory.worldId !== source.worldId ||
              memory.continuityId !== source.id ||
              memory.scope !== expectedScope ||
              (expectedScope === "collective" && !memory.shared)
            ) {
              throw domainError(
                "INVALID_REFERENCE",
                "Inherited memories must belong to the source continuity with a compatible scope",
                { sourceMemoryId: memory.id, sourceContinuityId: source.id },
              );
            }
          }
          const existingWhere = and(
            eq(pgMemoryInheritancesTable.targetContinuityId, entity.targetContinuityId),
            eq(pgMemoryInheritancesTable.sourceContinuityId, entity.sourceContinuityId),
            eq(pgMemoryInheritancesTable.sourceType, entity.sourceType),
            entity.sourceMemoryId === null
              ? isNull(pgMemoryInheritancesTable.sourceMemoryId)
              : eq(pgMemoryInheritancesTable.sourceMemoryId, entity.sourceMemoryId),
            entity.sourceCanonRecordId === null
              ? isNull(pgMemoryInheritancesTable.sourceCanonRecordId)
              : eq(pgMemoryInheritancesTable.sourceCanonRecordId, entity.sourceCanonRecordId),
          );
          const [existingRow] = await tx
            .select()
            .from(pgMemoryInheritancesTable)
            .where(existingWhere)
            .limit(1);
          if (existingRow !== undefined) {
            return mapMemoryInheritanceRow(existingRow);
          }
          const dedupeKey = inheritanceDedupeKey(entity);
          if (dedupeKey.length === 0) {
            throw domainError("VALIDATION_ERROR", "Inheritance dedupe key is invalid");
          }
          await tx.insert(pgMemoryInheritancesTable).values({
            id: entity.id,
            sourceContinuityId: entity.sourceContinuityId,
            targetContinuityId: entity.targetContinuityId,
            sourceMemoryId: entity.sourceMemoryId,
            sourceCanonRecordId: entity.sourceCanonRecordId,
            sourceType: entity.sourceType,
            inheritedSnapshotJson: entity.inheritedSnapshot,
            selectedBy: entity.selectedBy,
            selectedAt: entity.selectedAt,
            createdAt: entity.createdAt,
          });
          return entity;
        }),
      ),

    getById: (id) => capture("MemoryInheritance", () => requireMemoryInheritanceRow(db, id)),

    listByTarget: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("MemoryInheritance", () =>
        runTx(async (tx) => {
          const filters: SQL[] = [
            eq(pgMemoryInheritancesTable.targetContinuityId, query.targetContinuityId),
          ];
          if (query.sourceType !== undefined) {
            filters.push(eq(pgMemoryInheritancesTable.sourceType, query.sourceType));
          }
          const where = combineFilters(filters);
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(pgMemoryInheritancesTable)
            .where(where);
          const rows = await tx
            .select()
            .from(pgMemoryInheritancesTable)
            .where(where)
            .orderBy(asc(pgMemoryInheritancesTable.createdAt), asc(pgMemoryInheritancesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset);
          return paginateResult(
            rows.map(mapMemoryInheritanceRow),
            countRow?.count ?? 0,
            page.value.limit,
            page.value.offset,
          );
        }),
      );
    },
  };

  return {
    universes,
    worlds,
    characters,
    locations,
    relationships,
    stories,
    sessions,
    events,
    conversations,
    messages,
    canonProposals,
    aiProviders,
    generations,
    memories,
    continuities,
    memoryInheritances,
  };
}
