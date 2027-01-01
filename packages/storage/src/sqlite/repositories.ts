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
  createAiGeneration,
  createContinuity,
  createMemoryInheritance,
  createNarrativeMemory,
  inheritanceDedupeKey,
  restoreContinuity,
  updateContinuity,
  finalizeAiGeneration,
  recordAiProviderModels,
  recordAiProviderProbe,
  restoreConversation,
  updateAiGenerationProgress,
  updateMessage,
  updateNarrativeMemory,
  assertConversationActive,
  assertEventRelatedEntityInWorld,
  assertEventSessionMatchesWorld,
  assertRelationshipEndpointsInWorld,
  assertSessionMatchesStory,
  MAX_EVENT_SEQUENCE,
  MAX_MESSAGE_SEQUENCE,
  assertWorldIsActive,
  assertWorldUniverseReference,
  createAiProvider,
  createCanonProposal,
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
  resolveCanonProposal,
  transitionSession,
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
  type AiGeneration,
  type CanonChange,
  type Clock,
  type EntityType,
  type MemoryInheritance,
  type NarrativeContinuity,
  type NarrativeMemory,
  type ResolvedRelationshipEndpoint,
  type World,
} from "@narrative/domain";
import type Database from "better-sqlite3";
import { and, asc, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import {
  resolvePagination,
  type AiProviderRepository,
  type CanonProposalRepository,
  type CharacterRepository,
  type ContinuityRepository,
  type ConversationRepository,
  type MemoryInheritanceRepository,
  type EventRepository,
  type LocationRepository,
  type AiGenerationRepository,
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
import type { SqliteDrizzleDatabase } from "./client.js";
import {
  aiGenerationsTable,
  aiProvidersTable,
  canonProposalsTable,
  charactersTable,
  conversationsTable,
  eventsTable,
  locationsTable,
  memoryInheritancesTable,
  messagesTable,
  narrativeContinuitiesTable,
  narrativeMemoriesTable,
  relationshipsTable,
  sessionsTable,
  storiesTable,
  universesTable,
  worldsTable,
} from "./schema.js";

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

export function createSqliteRepositories(
  sqlite: Database.Database,
  db: SqliteDrizzleDatabase,
  clock?: Clock,
  options: { readonly transactionScoped?: boolean } = {},
): StorageRepositories {
  function runTx<T>(fn: () => T): T {
    return options.transactionScoped === true ? fn() : sqlite.transaction(fn).immediate();
  }

  function requireUniverseRow(id: string) {
    const row = db.select().from(universesTable).where(eq(universesTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Universe ${id} was not found`, { id });
    }
    return mapUniverseRow(row);
  }

  function requireWorldRow(id: string): World {
    const row = db.select().from(worldsTable).where(eq(worldsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `World ${id} was not found`, { id });
    }
    return mapWorldRow(row);
  }

  function requireActiveWorld(worldId: string): World {
    const row = db.select().from(worldsTable).where(eq(worldsTable.id, worldId)).get();
    if (row === undefined) {
      throw domainError("INVALID_REFERENCE", `World ${worldId} does not exist`, { worldId });
    }
    const world = mapWorldRow(row);
    assertWorldIsActive(world);
    return world;
  }

  function insertContinuityRow(entity: NarrativeContinuity): void {
    db.insert(narrativeContinuitiesTable)
      .values({
        id: entity.id,
        worldId: entity.worldId,
        name: entity.name,
        description: entity.description,
        type: entity.type,
        status: entity.status,
        parentContinuityId: entity.parentContinuityId,
        inheritanceMode: entity.inheritanceMode,
        memoryPolicyJson: JSON.stringify(entity.memoryPolicy),
        canonPolicyJson: JSON.stringify(entity.canonPolicy),
        metadataJson: JSON.stringify(entity.metadata),
        createdAt: entity.createdAt,
        modifiedAt: entity.modifiedAt,
        archivedAt: entity.archivedAt,
        version: entity.version,
      })
      .run();
  }

  function requireContinuityRow(id: string): NarrativeContinuity {
    const row = db
      .select()
      .from(narrativeContinuitiesTable)
      .where(eq(narrativeContinuitiesTable.id, id))
      .get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Narrative continuity ${id} was not found`, { id });
    }
    return mapContinuityRow(row);
  }

  function findMainContinuityRow(worldId: string): NarrativeContinuity | null {
    const row = db
      .select()
      .from(narrativeContinuitiesTable)
      .where(
        and(
          eq(narrativeContinuitiesTable.worldId, worldId),
          eq(narrativeContinuitiesTable.type, "main"),
        ),
      )
      .get();
    return row === undefined ? null : mapContinuityRow(row);
  }

  function requireActiveContinuityRow(worldId: string, continuityId: string): NarrativeContinuity {
    const continuity = requireContinuityRow(continuityId);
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

  function requireCharacterRow(id: string) {
    const row = db.select().from(charactersTable).where(eq(charactersTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Character ${id} was not found`, { id });
    }
    return mapCharacterRow(row);
  }

  function requireLocationRow(id: string) {
    const row = db.select().from(locationsTable).where(eq(locationsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Location ${id} was not found`, { id });
    }
    return mapLocationRow(row);
  }

  function requireRelationshipRow(id: string) {
    const row = db.select().from(relationshipsTable).where(eq(relationshipsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Relationship ${id} was not found`, { id });
    }
    return mapRelationshipRow(row);
  }

  function requireStoryRow(id: string) {
    const row = db.select().from(storiesTable).where(eq(storiesTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Story ${id} was not found`, { id });
    }
    return mapStoryRow(row);
  }

  function requireSessionRow(id: string) {
    const row = db.select().from(sessionsTable).where(eq(sessionsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Session ${id} was not found`, { id });
    }
    return mapSessionRow(row);
  }

  function resolveEntityInWorld(
    entityType: EntityType,
    entityId: string,
  ): ResolvedRelationshipEndpoint | null {
    switch (entityType) {
      case "world": {
        const row = db
          .select({ id: worldsTable.id })
          .from(worldsTable)
          .where(eq(worldsTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.id } : null;
      }
      case "character": {
        const row = db
          .select({ id: charactersTable.id, worldId: charactersTable.worldId })
          .from(charactersTable)
          .where(eq(charactersTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "location": {
        const row = db
          .select({ id: locationsTable.id, worldId: locationsTable.worldId })
          .from(locationsTable)
          .where(eq(locationsTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "relationship": {
        const row = db
          .select({ id: relationshipsTable.id, worldId: relationshipsTable.worldId })
          .from(relationshipsTable)
          .where(eq(relationshipsTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "story": {
        const row = db
          .select({ id: storiesTable.id, worldId: storiesTable.worldId })
          .from(storiesTable)
          .where(eq(storiesTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "session": {
        const row = db
          .select({ id: sessionsTable.id, worldId: sessionsTable.worldId })
          .from(sessionsTable)
          .where(eq(sessionsTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "event": {
        const row = db
          .select({ id: eventsTable.id, worldId: eventsTable.worldId })
          .from(eventsTable)
          .where(eq(eventsTable.id, entityId))
          .get();
        return row !== undefined ? { entityType, id: row.id, worldId: row.worldId } : null;
      }
      case "universe":
        return null;
    }
  }

  function validateCharacterLocationRef(worldId: string, locationId: string | null): void {
    if (locationId === null) {
      return;
    }
    const row = db
      .select({ id: locationsTable.id, worldId: locationsTable.worldId })
      .from(locationsTable)
      .where(eq(locationsTable.id, locationId))
      .get();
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

  function validateWorldLocationParent(
    worldId: string,
    locationId: string,
    parentId: string | null,
    pendingOverride?: { readonly id: string; readonly parentId: string | null },
  ): void {
    if (parentId === null) {
      return;
    }
    const parentRow = db
      .select({ id: locationsTable.id, worldId: locationsTable.worldId })
      .from(locationsTable)
      .where(eq(locationsTable.id, parentId))
      .get();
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

    const worldLocations = db
      .select({
        id: locationsTable.id,
        worldId: locationsTable.worldId,
        parentId: locationsTable.parentId,
      })
      .from(locationsTable)
      .where(eq(locationsTable.worldId, worldId))
      .all();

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
        runTx(() => {
          const entity = createUniverse(input, clock);
          db.insert(universesTable)
            .values({
              id: entity.id,
              name: entity.name,
              description: entity.description,
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              archivedAt: entity.archivedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Universe", () => requireUniverseRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Universe", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.includeArchived !== true) {
            filters.push(isNull(universesTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(universesTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(universesTable)
            .where(where)
            .orderBy(asc(universesTable.createdAt), asc(universesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireUniverseRow(id);
          const updated = updateUniverse(current, input, clock);
          const changed = db
            .update(universesTable)
            .set({
              name: updated.name,
              description: updated.description,
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(universesTable.id, id), eq(universesTable.version, current.version)))
            .returning({ id: universesTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Universe ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Universe", () =>
        runTx(() => {
          const current = requireUniverseRow(id);
          const archived = archiveUniverse(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(universesTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(universesTable.id, id), eq(universesTable.version, current.version)))
            .returning({ id: universesTable.id })
            .all();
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
        runTx(() => {
          const entity = createWorld(input, clock);
          const universeRow = db
            .select()
            .from(universesTable)
            .where(eq(universesTable.id, entity.universeId))
            .get();
          if (universeRow === undefined) {
            throw domainError("INVALID_REFERENCE", `Universe ${entity.universeId} does not exist`, {
              universeId: entity.universeId,
            });
          }
          assertWorldUniverseReference(entity, mapUniverseRow(universeRow));

          db.insert(worldsTable)
            .values({
              id: entity.id,
              universeId: entity.universeId,
              name: entity.name,
              description: entity.description,
              canonVersion: entity.canonVersion,
              worldConfigurationJson: JSON.stringify(entity.worldConfiguration),
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              archivedAt: entity.archivedAt,
              version: entity.version,
            })
            .run();
          const mainContinuity = createContinuity(
            {
              worldId: entity.id,
              name: "Main",
              description: `Main continuity for world ${entity.name}.`,
              type: "main",
            },
            clock,
          );
          insertContinuityRow(mainContinuity);
          return entity;
        }),
      ),

    getById: (id) => capture("World", () => requireWorldRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("World", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.universeId !== undefined) {
            filters.push(eq(worldsTable.universeId, query.universeId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(worldsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(worldsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(worldsTable)
            .where(where)
            .orderBy(asc(worldsTable.createdAt), asc(worldsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireWorldRow(id);
          const updated = updateWorld(current, input, clock);
          const changed = db
            .update(worldsTable)
            .set({
              name: updated.name,
              description: updated.description,
              canonVersion: updated.canonVersion,
              worldConfigurationJson: JSON.stringify(updated.worldConfiguration),
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(worldsTable.id, id), eq(worldsTable.version, current.version)))
            .returning({ id: worldsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `World ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("World", () =>
        runTx(() => {
          const current = requireWorldRow(id);
          const archived = archiveWorld(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(worldsTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(worldsTable.id, id), eq(worldsTable.version, current.version)))
            .returning({ id: worldsTable.id })
            .all();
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
        runTx(() => {
          const entity = createCharacter(input, clock);
          requireActiveWorld(entity.worldId);
          validateCharacterLocationRef(entity.worldId, entity.currentState.locationId);

          db.insert(charactersTable)
            .values({
              id: entity.id,
              worldId: entity.worldId,
              name: entity.name,
              description: entity.description,
              personalityJson: JSON.stringify(entity.personality),
              attributesJson: JSON.stringify(entity.attributes),
              currentStateJson: JSON.stringify(entity.currentState),
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              archivedAt: entity.archivedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Character", () => requireCharacterRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Character", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(charactersTable.worldId, query.worldId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(charactersTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(charactersTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(charactersTable)
            .where(where)
            .orderBy(asc(charactersTable.createdAt), asc(charactersTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireCharacterRow(id);
          const updated = updateCharacter(current, input, clock);
          validateCharacterLocationRef(updated.worldId, updated.currentState.locationId);

          const changed = db
            .update(charactersTable)
            .set({
              name: updated.name,
              description: updated.description,
              personalityJson: JSON.stringify(updated.personality),
              attributesJson: JSON.stringify(updated.attributes),
              currentStateJson: JSON.stringify(updated.currentState),
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(charactersTable.id, id), eq(charactersTable.version, current.version)))
            .returning({ id: charactersTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Character ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Character", () =>
        runTx(() => {
          const current = requireCharacterRow(id);
          const archived = archiveCharacter(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(charactersTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(charactersTable.id, id), eq(charactersTable.version, current.version)))
            .returning({ id: charactersTable.id })
            .all();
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
        runTx(() => {
          const entity = createLocation(input, clock);
          requireActiveWorld(entity.worldId);
          validateWorldLocationParent(entity.worldId, entity.id, entity.parentId);

          db.insert(locationsTable)
            .values({
              id: entity.id,
              worldId: entity.worldId,
              name: entity.name,
              description: entity.description,
              locationType: entity.locationType,
              parentId: entity.parentId,
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              archivedAt: entity.archivedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Location", () => requireLocationRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Location", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(locationsTable.worldId, query.worldId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(locationsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(locationsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(locationsTable)
            .where(where)
            .orderBy(asc(locationsTable.createdAt), asc(locationsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireLocationRow(id);
          const updated = updateLocation(current, input, clock);
          validateWorldLocationParent(updated.worldId, updated.id, updated.parentId, {
            id: updated.id,
            parentId: updated.parentId,
          });

          const changed = db
            .update(locationsTable)
            .set({
              name: updated.name,
              description: updated.description,
              locationType: updated.locationType,
              parentId: updated.parentId,
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(locationsTable.id, id), eq(locationsTable.version, current.version)))
            .returning({ id: locationsTable.id })
            .all();
          if (changed.length === 0)
            throw domainError("CONFLICT", `Location ${id} was modified concurrently`);
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Location", () =>
        runTx(() => {
          const current = requireLocationRow(id);
          const archived = archiveLocation(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(locationsTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(locationsTable.id, id), eq(locationsTable.version, current.version)))
            .run();
          if (changed.changes === 0)
            throw domainError("CONFLICT", `Location ${id} was modified concurrently`);
          return archived;
        }),
      ),
  };

  const relationships: RelationshipRepository = {
    create: (input) =>
      capture("Relationship", () =>
        runTx(() => {
          const entity = createRelationship(input, clock);
          requireActiveWorld(entity.worldId);

          const source = resolveEntityInWorld(entity.sourceEntityType, entity.sourceEntityId);
          if (source === null) {
            throw domainError(
              "INVALID_REFERENCE",
              `Source ${entity.sourceEntityType} ${entity.sourceEntityId} does not exist`,
              { entityType: entity.sourceEntityType, entityId: entity.sourceEntityId },
            );
          }
          const target = resolveEntityInWorld(entity.targetEntityType, entity.targetEntityId);
          if (target === null) {
            throw domainError(
              "INVALID_REFERENCE",
              `Target ${entity.targetEntityType} ${entity.targetEntityId} does not exist`,
              { entityType: entity.targetEntityType, entityId: entity.targetEntityId },
            );
          }
          assertRelationshipEndpointsInWorld(entity, source, target);

          const canonicalKey = computeRelationshipCanonicalKey(entity);
          db.insert(relationshipsTable)
            .values({
              id: entity.id,
              worldId: entity.worldId,
              sourceEntityType: entity.sourceEntityType,
              sourceEntityId: entity.sourceEntityId,
              targetEntityType: entity.targetEntityType,
              targetEntityId: entity.targetEntityId,
              relationshipType: entity.relationshipType,
              directed: entity.directed ? 1 : 0,
              canonicalKey,
              attributesJson: JSON.stringify(entity.attributes),
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              archivedAt: entity.archivedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Relationship", () => requireRelationshipRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Relationship", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(relationshipsTable.worldId, query.worldId));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(relationshipsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(relationshipsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(relationshipsTable)
            .where(where)
            .orderBy(asc(relationshipsTable.createdAt), asc(relationshipsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireRelationshipRow(id);
          const updated = updateRelationship(current, input, clock);
          const changed = db
            .update(relationshipsTable)
            .set({
              attributesJson: JSON.stringify(updated.attributes),
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(
              and(eq(relationshipsTable.id, id), eq(relationshipsTable.version, current.version)),
            )
            .returning({ id: relationshipsTable.id })
            .all();
          if (changed.length === 0)
            throw domainError("CONFLICT", `Relationship ${id} was modified concurrently`);
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Relationship", () =>
        runTx(() => {
          const current = requireRelationshipRow(id);
          const archived = archiveRelationship(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(relationshipsTable)
            .set({
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(eq(relationshipsTable.id, id), eq(relationshipsTable.version, current.version)),
            )
            .run();
          if (changed.changes === 0)
            throw domainError("CONFLICT", `Relationship ${id} was modified concurrently`);
          return archived;
        }),
      ),
  };

  const stories: StoryRepository = {
    create: (input) =>
      capture("Story", () =>
        runTx(() => {
          const entity = createStory(input, clock);
          requireActiveWorld(entity.worldId);
          db.insert(storiesTable)
            .values({
              id: entity.id,
              worldId: entity.worldId,
              name: entity.name,
              description: entity.description,
              status: entity.status,
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Story", () => requireStoryRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Story", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(storiesTable.worldId, query.worldId));
          }
          if (query.status !== undefined) {
            filters.push(eq(storiesTable.status, query.status));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(storiesTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(storiesTable)
            .where(where)
            .orderBy(asc(storiesTable.createdAt), asc(storiesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireStoryRow(id);
          const updated = updateStory(current, input, clock);
          const changed = db
            .update(storiesTable)
            .set({
              name: updated.name,
              description: updated.description,
              status: updated.status,
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(storiesTable.id, id), eq(storiesTable.version, current.version)))
            .returning({ id: storiesTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Story ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Story", () =>
        runTx(() => {
          const current = requireStoryRow(id);
          const archived = archiveStory(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(storiesTable)
            .set({
              status: archived.status,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(and(eq(storiesTable.id, id), eq(storiesTable.version, current.version)))
            .returning({ id: storiesTable.id })
            .all();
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
        runTx(() => {
          const entity = createSession(input, clock);
          requireActiveWorld(entity.worldId);
          const storyRow = db
            .select()
            .from(storiesTable)
            .where(eq(storiesTable.id, entity.storyId))
            .get();
          if (storyRow === undefined) {
            throw domainError("INVALID_REFERENCE", `Story ${entity.storyId} does not exist`, {
              storyId: entity.storyId,
            });
          }
          assertSessionMatchesStory(entity, mapStoryRow(storyRow));

          db.insert(sessionsTable)
            .values({
              id: entity.id,
              storyId: entity.storyId,
              worldId: entity.worldId,
              status: entity.status,
              configJson: JSON.stringify(entity.config),
              currentStateJson: JSON.stringify(entity.currentState),
              createdAt: entity.createdAt,
              startedAt: entity.startedAt,
              modifiedAt: entity.modifiedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Session", () => requireSessionRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Session", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.storyId !== undefined) {
            filters.push(eq(sessionsTable.storyId, query.storyId));
          }
          if (query.worldId !== undefined) {
            filters.push(eq(sessionsTable.worldId, query.worldId));
          }
          if (query.status !== undefined) {
            filters.push(eq(sessionsTable.status, query.status));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(sessionsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(sessionsTable)
            .where(where)
            .orderBy(asc(sessionsTable.createdAt), asc(sessionsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireSessionRow(id);
          const updated = updateSession(current, input, clock);
          const changed = db
            .update(sessionsTable)
            .set({
              configJson: JSON.stringify(updated.config),
              currentStateJson: JSON.stringify(updated.currentState),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(and(eq(sessionsTable.id, id), eq(sessionsTable.version, current.version)))
            .returning({ id: sessionsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Session ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    transition: (id, input) =>
      capture("Session", () =>
        runTx(() => {
          const current = requireSessionRow(id);
          const transitioned = transitionSession(current, input, clock);
          const changed = db
            .update(sessionsTable)
            .set({
              status: transitioned.status,
              startedAt: transitioned.startedAt,
              modifiedAt: transitioned.modifiedAt,
              version: transitioned.version,
            })
            .where(and(eq(sessionsTable.id, id), eq(sessionsTable.version, current.version)))
            .returning({ id: sessionsTable.id })
            .all();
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
        runTx(() => {
          const entity = createEvent(input, clock);
          requireActiveWorld(entity.worldId);

          if (entity.sessionId !== null) {
            const sessionRow = db
              .select()
              .from(sessionsTable)
              .where(eq(sessionsTable.id, entity.sessionId))
              .get();
            if (sessionRow === undefined) {
              throw domainError("INVALID_REFERENCE", `Session ${entity.sessionId} does not exist`, {
                sessionId: entity.sessionId,
              });
            }
            assertEventSessionMatchesWorld(entity, mapSessionRow(sessionRow));
          }

          for (const ref of entity.relatedEntities) {
            const resolved = resolveEntityInWorld(ref.entityType, ref.entityId);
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
            const causeRow = db
              .select()
              .from(eventsTable)
              .where(eq(eventsTable.id, entity.causedByEventId))
              .get();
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

          const aggregateFilter =
            entity.sessionId !== null
              ? eq(eventsTable.sessionId, entity.sessionId)
              : and(eq(eventsTable.worldId, entity.worldId), isNull(eventsTable.sessionId));
          const maxRow = db
            .select({ max: sql<number>`coalesce(max(${eventsTable.sequence}), 0)` })
            .from(eventsTable)
            .where(aggregateFilter)
            .get();
          const sequence = (maxRow?.max ?? 0) + 1;
          if (!Number.isSafeInteger(sequence) || sequence > MAX_EVENT_SEQUENCE) {
            throw domainError("INVARIANT_VIOLATION", "Event sequence exhausted for aggregate", {
              worldId: entity.worldId,
              sessionId: entity.sessionId,
            });
          }
          const sequenced = { ...entity, sequence };

          db.insert(eventsTable)
            .values({
              id: sequenced.id,
              worldId: sequenced.worldId,
              eventType: sequenced.eventType,
              payloadJson: JSON.stringify(sequenced.payload),
              occurredAt: sequenced.occurredAt,
              recordedAt: sequenced.recordedAt,
              relatedEntitiesJson: JSON.stringify(sequenced.relatedEntities),
              sessionId: sequenced.sessionId,
              schemaVersion: sequenced.schemaVersion,
              sequence: sequenced.sequence,
              causedByEventId: sequenced.causedByEventId,
            })
            .run();
          return sequenced;
        }),
      ),

    getById: (id) =>
      capture("Event", () => {
        const row = db.select().from(eventsTable).where(eq(eventsTable.id, id)).get();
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
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(eventsTable.worldId, query.worldId));
          }
          if (query.sessionId !== undefined) {
            filters.push(eq(eventsTable.sessionId, query.sessionId));
          }
          if (query.eventType !== undefined) {
            filters.push(eq(eventsTable.eventType, query.eventType));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(eventsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(eventsTable)
            .where(where)
            .orderBy(asc(eventsTable.recordedAt), asc(eventsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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

  function requireConversationRow(id: string) {
    const row = db.select().from(conversationsTable).where(eq(conversationsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Conversation ${id} was not found`, { id });
    }
    return mapConversationRow(row);
  }

  function requireMessageRow(id: string) {
    const row = db.select().from(messagesTable).where(eq(messagesTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Message ${id} was not found`, { id });
    }
    return mapMessageRow(row);
  }

  function requireCanonProposalRow(id: string) {
    const row = db.select().from(canonProposalsTable).where(eq(canonProposalsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Canon proposal ${id} was not found`, { id });
    }
    return mapCanonProposalRow(row);
  }

  function assertCharacterInWorld(worldId: string, characterId: string): void {
    const row = db.select().from(charactersTable).where(eq(charactersTable.id, characterId)).get();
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

  function assertStoryInWorld(worldId: string, storyId: string): void {
    const row = db.select().from(storiesTable).where(eq(storiesTable.id, storyId)).get();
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

  function validateProposalTargets(worldId: string, changes: readonly CanonChange[]): void {
    for (const change of changes) {
      if (
        change.kind === "update_character_description" ||
        change.kind === "update_character_status"
      ) {
        assertCharacterInWorld(worldId, change.characterId);
      } else if (change.kind === "update_story_description") {
        assertStoryInWorld(worldId, change.storyId);
      }
    }
  }

  function writeWorldUpdate(
    currentVersion: number,
    updated: Pick<World, "id" | "description" | "canonVersion" | "modifiedAt" | "version">,
  ): void {
    const changed = db
      .update(worldsTable)
      .set({
        description: updated.description,
        canonVersion: updated.canonVersion,
        modifiedAt: updated.modifiedAt,
        version: updated.version,
      })
      .where(and(eq(worldsTable.id, updated.id), eq(worldsTable.version, currentVersion)))
      .returning({ id: worldsTable.id })
      .all();
    if (changed.length === 0) {
      throw domainError("CONFLICT", `World ${updated.id} was modified concurrently`);
    }
  }

  const conversations: ConversationRepository = {
    create: (input) =>
      capture("Conversation", () =>
        runTx(() => {
          requireActiveWorld(input.worldId);
          let continuity: NarrativeContinuity;
          if (input.continuityId !== undefined) {
            continuity = requireActiveContinuityRow(input.worldId, input.continuityId);
          } else {
            const main = findMainContinuityRow(input.worldId);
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
          assertCharacterInWorld(entity.worldId, entity.characterId);
          if (entity.storyId !== null) {
            assertStoryInWorld(entity.worldId, entity.storyId);
          }
          db.insert(conversationsTable)
            .values({
              id: entity.id,
              worldId: entity.worldId,
              continuityId: entity.continuityId,
              characterId: entity.characterId,
              storyId: entity.storyId,
              title: entity.title,
              scene: entity.scene,
              status: entity.status,
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
              modifiedAt: entity.modifiedAt,
              archivedAt: entity.archivedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Conversation", () => requireConversationRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Conversation", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(conversationsTable.worldId, query.worldId));
          }
          if (query.continuityId !== undefined) {
            filters.push(eq(conversationsTable.continuityId, query.continuityId));
          }
          if (query.characterId !== undefined) {
            filters.push(eq(conversationsTable.characterId, query.characterId));
          }
          if (query.status !== undefined) {
            filters.push(eq(conversationsTable.status, query.status));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(conversationsTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(conversationsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(conversationsTable)
            .where(where)
            .orderBy(desc(conversationsTable.modifiedAt), desc(conversationsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireConversationRow(id);
          const updated = updateConversation(current, input, clock);
          if (updated.storyId !== null && updated.storyId !== current.storyId) {
            assertStoryInWorld(updated.worldId, updated.storyId);
          }
          const changed = db
            .update(conversationsTable)
            .set({
              title: updated.title,
              storyId: updated.storyId,
              scene: updated.scene,
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              version: updated.version,
            })
            .where(
              and(eq(conversationsTable.id, id), eq(conversationsTable.version, current.version)),
            )
            .returning({ id: conversationsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Conversation ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Conversation", () =>
        runTx(() => {
          const current = requireConversationRow(id);
          const archived = archiveConversation(current, clock);
          if (archived === current) {
            return current;
          }
          const changed = db
            .update(conversationsTable)
            .set({
              status: archived.status,
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(eq(conversationsTable.id, id), eq(conversationsTable.version, current.version)),
            )
            .returning({ id: conversationsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Conversation ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),

    restore: (id) =>
      capture("Conversation", () =>
        runTx(() => {
          const current = requireConversationRow(id);
          const restored = restoreConversation(current, clock);
          if (restored === current) {
            return current;
          }
          const changed = db
            .update(conversationsTable)
            .set({
              status: restored.status,
              archivedAt: restored.archivedAt,
              modifiedAt: restored.modifiedAt,
              version: restored.version,
            })
            .where(
              and(eq(conversationsTable.id, id), eq(conversationsTable.version, current.version)),
            )
            .returning({ id: conversationsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Conversation ${id} was modified concurrently`);
          }
          return restored;
        }),
      ),

    remove: (id) =>
      capture("Conversation", () =>
        runTx(() => {
          const current = requireConversationRow(id);
          db.delete(canonProposalsTable).where(eq(canonProposalsTable.conversationId, id)).run();
          db.delete(aiGenerationsTable).where(eq(aiGenerationsTable.conversationId, id)).run();
          db.delete(narrativeMemoriesTable)
            .where(eq(narrativeMemoriesTable.conversationId, id))
            .run();
          db.delete(messagesTable).where(eq(messagesTable.conversationId, id)).run();
          db.delete(conversationsTable).where(eq(conversationsTable.id, id)).run();
          return current;
        }),
      ),
  };

  const messages: MessageRepository = {
    append: (input) =>
      capture("Message", () =>
        runTx(() => {
          const conversation = requireConversationRow(input.conversationId);
          assertConversationActive(conversation);
          requireActiveContinuityRow(conversation.worldId, conversation.continuityId);
          const maxRow = db
            .select({ max: sql<number>`coalesce(max(${messagesTable.sequence}), 0)` })
            .from(messagesTable)
            .where(eq(messagesTable.conversationId, conversation.id))
            .get();
          const sequence = (maxRow?.max ?? 0) + 1;
          if (!Number.isSafeInteger(sequence) || sequence > MAX_MESSAGE_SEQUENCE) {
            throw domainError("INVARIANT_VIOLATION", "Message sequence exhausted", {
              conversationId: conversation.id,
            });
          }
          const entity = createMessage(input, sequence, clock);
          db.insert(messagesTable)
            .values({
              id: entity.id,
              conversationId: entity.conversationId,
              sequence: entity.sequence,
              role: entity.role,
              authorName: entity.authorName,
              content: entity.content,
              metadataJson: JSON.stringify(entity.metadata),
              createdAt: entity.createdAt,
            })
            .run();
          const changed = db
            .update(conversationsTable)
            .set({ modifiedAt: entity.createdAt, version: conversation.version + 1 })
            .where(
              and(
                eq(conversationsTable.id, conversation.id),
                eq(conversationsTable.version, conversation.version),
              ),
            )
            .returning({ id: conversationsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError(
              "CONFLICT",
              `Conversation ${conversation.id} was modified concurrently`,
            );
          }
          return entity;
        }),
      ),

    getById: (id) => capture("Message", () => requireMessageRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("Message", () =>
        runTx(() => {
          requireConversationRow(query.conversationId);
          const where = eq(messagesTable.conversationId, query.conversationId);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(messagesTable)
            .where(where)
            .get();
          const order =
            query.order === "desc"
              ? [desc(messagesTable.sequence), desc(messagesTable.id)]
              : [asc(messagesTable.sequence), asc(messagesTable.id)];
          const rows = db
            .select()
            .from(messagesTable)
            .where(where)
            .orderBy(...order)
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const existing = requireMessageRow(id);
          const conversation = requireConversationRow(existing.conversationId);
          assertConversationActive(conversation);
          requireActiveContinuityRow(conversation.worldId, conversation.continuityId);
          const entity = updateMessage(existing, input);
          const modifiedAt = clock?.now() ?? new Date().toISOString();
          db.update(messagesTable)
            .set({
              content: entity.content,
              metadataJson: JSON.stringify(entity.metadata),
            })
            .where(eq(messagesTable.id, id))
            .run();
          const changed = db
            .update(conversationsTable)
            .set({ modifiedAt, version: conversation.version + 1 })
            .where(
              and(
                eq(conversationsTable.id, conversation.id),
                eq(conversationsTable.version, conversation.version),
              ),
            )
            .returning({ id: conversationsTable.id })
            .all();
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
        runTx(() => {
          const existing = requireMessageRow(id);
          const conversation = requireConversationRow(existing.conversationId);
          assertConversationActive(conversation);
          requireActiveContinuityRow(conversation.worldId, conversation.continuityId);
          const modifiedAt = clock?.now() ?? new Date().toISOString();
          db.delete(canonProposalsTable).where(eq(canonProposalsTable.messageId, id)).run();
          db.delete(messagesTable).where(eq(messagesTable.id, id)).run();
          const changed = db
            .update(conversationsTable)
            .set({ modifiedAt, version: conversation.version + 1 })
            .where(
              and(
                eq(conversationsTable.id, conversation.id),
                eq(conversationsTable.version, conversation.version),
              ),
            )
            .returning({ id: conversationsTable.id })
            .all();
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
        runTx(() => {
          const conversation = requireConversationRow(input.conversationId);
          assertConversationActive(conversation);
          if (input.worldId !== conversation.worldId) {
            throw domainError(
              "INVALID_REFERENCE",
              "Canon proposal world must match its conversation world",
              { worldId: input.worldId, conversationWorldId: conversation.worldId },
            );
          }
          requireActiveWorld(conversation.worldId);
          const continuity = requireActiveContinuityRow(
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
            requireActiveContinuityRow(conversation.worldId, entity.scope.continuityId as string);
          }
          const message = requireMessageRow(entity.messageId);
          if (message.conversationId !== entity.conversationId) {
            throw domainError(
              "INVALID_REFERENCE",
              "Canon proposal message must belong to the same conversation",
              { messageId: entity.messageId, conversationId: entity.conversationId },
            );
          }
          validateProposalTargets(entity.worldId, entity.changes);
          db.insert(canonProposalsTable)
            .values({
              id: entity.id,
              conversationId: entity.conversationId,
              worldId: entity.worldId,
              originContinuityId: entity.originContinuityId,
              scopeType: entity.scope.type,
              continuityId: entity.scope.continuityId,
              messageId: entity.messageId,
              summary: entity.summary,
              changesJson: JSON.stringify(entity.changes),
              status: entity.status,
              createdAt: entity.createdAt,
              resolvedAt: entity.resolvedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("CanonProposal", () => requireCanonProposalRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) {
        return page;
      }
      return capture("CanonProposal", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.conversationId !== undefined) {
            filters.push(eq(canonProposalsTable.conversationId, query.conversationId));
          }
          if (query.worldId !== undefined) {
            filters.push(eq(canonProposalsTable.worldId, query.worldId));
          }
          if (query.originContinuityId !== undefined) {
            filters.push(eq(canonProposalsTable.originContinuityId, query.originContinuityId));
          }
          if (query.continuityId !== undefined) {
            filters.push(eq(canonProposalsTable.continuityId, query.continuityId));
          }
          if (query.scopeType !== undefined) {
            filters.push(eq(canonProposalsTable.scopeType, query.scopeType));
          }
          if (query.status !== undefined) {
            filters.push(eq(canonProposalsTable.status, query.status));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(canonProposalsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(canonProposalsTable)
            .where(where)
            .orderBy(desc(canonProposalsTable.createdAt), desc(canonProposalsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireCanonProposalRow(id);
          const resolved = resolveCanonProposal(current, "confirmed", clock, expectedVersion);
          let world = requireActiveWorld(current.worldId);
          let canonBumped = false;

          if (current.scope.type === "continuity") {
            assertContinuityActive(
              requireContinuityRow(current.scope.continuityId as string),
              "receive confirmed canon",
            );
            const changed = db
              .update(canonProposalsTable)
              .set({
                status: resolved.status,
                resolvedAt: resolved.resolvedAt,
                version: resolved.version,
              })
              .where(
                and(
                  eq(canonProposalsTable.id, id),
                  eq(canonProposalsTable.version, current.version),
                ),
              )
              .returning({ id: canonProposalsTable.id })
              .all();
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
              writeWorldUpdate(world.version, updated);
              world = updated;
              canonBumped = true;
            } else if (
              change.kind === "update_character_description" ||
              change.kind === "update_character_status"
            ) {
              const character = requireCharacterRow(change.characterId);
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
              const changed = db
                .update(charactersTable)
                .set({
                  description: updated.description,
                  currentStateJson: JSON.stringify(updated.currentState),
                  modifiedAt: updated.modifiedAt,
                  version: updated.version,
                })
                .where(
                  and(
                    eq(charactersTable.id, character.id),
                    eq(charactersTable.version, character.version),
                  ),
                )
                .returning({ id: charactersTable.id })
                .all();
              if (changed.length === 0) {
                throw domainError(
                  "CONFLICT",
                  `Character ${character.id} was modified concurrently`,
                );
              }
            } else {
              const story = requireStoryRow(change.storyId);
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
              const changed = db
                .update(storiesTable)
                .set({
                  description: updated.description,
                  modifiedAt: updated.modifiedAt,
                  version: updated.version,
                })
                .where(and(eq(storiesTable.id, story.id), eq(storiesTable.version, story.version)))
                .returning({ id: storiesTable.id })
                .all();
              if (changed.length === 0) {
                throw domainError("CONFLICT", `Story ${story.id} was modified concurrently`);
              }
            }
          }

          if (!canonBumped) {
            const updated = updateWorld(world, { canonVersion: world.canonVersion + 1 }, clock);
            writeWorldUpdate(world.version, updated);
          }

          const changed = db
            .update(canonProposalsTable)
            .set({
              status: resolved.status,
              resolvedAt: resolved.resolvedAt,
              version: resolved.version,
            })
            .where(
              and(eq(canonProposalsTable.id, id), eq(canonProposalsTable.version, current.version)),
            )
            .returning({ id: canonProposalsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Canon proposal ${id} was modified concurrently`);
          }
          return { proposal: resolved, appliedChanges: current.changes };
        }),
      ),

    reject: (id, expectedVersion) =>
      capture("CanonProposal", () =>
        runTx(() => {
          const current = requireCanonProposalRow(id);
          const resolved = resolveCanonProposal(current, "rejected", clock, expectedVersion);
          const changed = db
            .update(canonProposalsTable)
            .set({
              status: resolved.status,
              resolvedAt: resolved.resolvedAt,
              version: resolved.version,
            })
            .where(
              and(eq(canonProposalsTable.id, id), eq(canonProposalsTable.version, current.version)),
            )
            .returning({ id: canonProposalsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Canon proposal ${id} was modified concurrently`);
          }
          return resolved;
        }),
      ),
  };

  function requireAiProviderRow(id: string) {
    const row = db.select().from(aiProvidersTable).where(eq(aiProvidersTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `AI provider ${id} was not found`, { id });
    }
    return mapAiProviderRow(row);
  }

  const aiProviders: AiProviderRepository = {
    create: (input) =>
      capture("AiProvider", () =>
        runTx(() => {
          const entity = createAiProvider(input, clock);
          if (entity.isActive) {
            db.update(aiProvidersTable)
              .set({ isActive: 0 })
              .where(eq(aiProvidersTable.isActive, 1))
              .run();
          }
          db.insert(aiProvidersTable)
            .values({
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
              capabilitiesJson: JSON.stringify(entity.capabilities),
              lastTestedAt: entity.lastTestedAt,
              lastTestStatus: entity.lastTestStatus,
              lastTestMessage: entity.lastTestMessage,
              lastTestLatencyMs: entity.lastTestLatencyMs,
              discoveredModelsJson: JSON.stringify(entity.discoveredModels),
              isActive: entity.isActive ? 1 : 0,
              createdAt: entity.createdAt,
              updatedAt: entity.updatedAt,
              version: entity.version,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("AiProvider", () => requireAiProviderRow(id)),

    list: () =>
      capture("AiProvider", () =>
        db
          .select()
          .from(aiProvidersTable)
          .orderBy(asc(aiProvidersTable.createdAt), asc(aiProvidersTable.id))
          .all()
          .map(mapAiProviderRow),
      ),

    update: (id, input) =>
      capture("AiProvider", () =>
        runTx(() => {
          const current = requireAiProviderRow(id);
          const updated = updateAiProvider(current, input, clock);
          if (updated.isActive) {
            db.update(aiProvidersTable)
              .set({ isActive: 0 })
              .where(and(eq(aiProvidersTable.isActive, 1), sql`${aiProvidersTable.id} <> ${id}`))
              .run();
          }
          const changed = db
            .update(aiProvidersTable)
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
              capabilitiesJson: JSON.stringify(updated.capabilities),
              lastTestedAt: updated.lastTestedAt,
              lastTestStatus: updated.lastTestStatus,
              lastTestMessage: updated.lastTestMessage,
              lastTestLatencyMs: updated.lastTestLatencyMs,
              discoveredModelsJson: JSON.stringify(updated.discoveredModels),
              isActive: updated.isActive ? 1 : 0,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(and(eq(aiProvidersTable.id, id), eq(aiProvidersTable.version, current.version)))
            .returning({ id: aiProvidersTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    delete: (id) =>
      capture("AiProvider", () =>
        runTx(() => {
          const current = requireAiProviderRow(id);
          db.delete(aiProvidersTable).where(eq(aiProvidersTable.id, id)).run();
          return current;
        }),
      ),

    setActive: (id) =>
      capture("AiProvider", () =>
        runTx(() => {
          const current = requireAiProviderRow(id);
          const now = clock?.now() ?? new Date().toISOString();
          db.update(aiProvidersTable)
            .set({ isActive: 0 })
            .where(and(eq(aiProvidersTable.isActive, 1), sql`${aiProvidersTable.id} <> ${id}`))
            .run();
          const updated = {
            ...current,
            isActive: true,
            updatedAt: now,
            version: current.version + 1,
          };
          const changed = db
            .update(aiProvidersTable)
            .set({ isActive: 1, updatedAt: updated.updatedAt, version: updated.version })
            .where(and(eq(aiProvidersTable.id, id), eq(aiProvidersTable.version, current.version)))
            .returning({ id: aiProvidersTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    getActive: () =>
      capture("AiProvider", () => {
        const row = db
          .select()
          .from(aiProvidersTable)
          .where(eq(aiProvidersTable.isActive, 1))
          .orderBy(desc(aiProvidersTable.updatedAt), desc(aiProvidersTable.id))
          .limit(1)
          .get();
        return row === undefined ? null : mapAiProviderRow(row);
      }),

    recordProbe: (id, record) =>
      capture("AiProvider", () =>
        runTx(() => {
          const current = requireAiProviderRow(id);
          const updated = recordAiProviderProbe(current, record, clock);
          const changed = db
            .update(aiProvidersTable)
            .set({
              capabilitiesJson: JSON.stringify(updated.capabilities),
              lastTestedAt: updated.lastTestedAt,
              lastTestStatus: updated.lastTestStatus,
              lastTestMessage: updated.lastTestMessage,
              lastTestLatencyMs: updated.lastTestLatencyMs,
              discoveredModelsJson: JSON.stringify(updated.discoveredModels),
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(and(eq(aiProvidersTable.id, id), eq(aiProvidersTable.version, current.version)))
            .returning({ id: aiProvidersTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    recordModels: (id, models) =>
      capture("AiProvider", () =>
        runTx(() => {
          const current = requireAiProviderRow(id);
          const updated = recordAiProviderModels(current, models, clock);
          const changed = db
            .update(aiProvidersTable)
            .set({
              discoveredModelsJson: JSON.stringify(updated.discoveredModels),
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(and(eq(aiProvidersTable.id, id), eq(aiProvidersTable.version, current.version)))
            .returning({ id: aiProvidersTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI provider ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),
  };

  function requireGenerationRow(id: string): AiGeneration {
    const row = db.select().from(aiGenerationsTable).where(eq(aiGenerationsTable.id, id)).get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `AI generation ${id} was not found`, { id });
    }
    return mapAiGenerationRow(row);
  }

  const generations: AiGenerationRepository = {
    create: (input) =>
      capture("Generation", () =>
        runTx(() => {
          const entity = createAiGeneration(input, clock);
          requireConversationRow(entity.conversationId);
          db.insert(aiGenerationsTable)
            .values({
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
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("Generation", () => requireGenerationRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("Generation", () =>
        runTx(() => {
          requireConversationRow(query.conversationId);
          const where = eq(aiGenerationsTable.conversationId, query.conversationId);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(aiGenerationsTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(aiGenerationsTable)
            .where(where)
            .orderBy(desc(aiGenerationsTable.createdAt), desc(aiGenerationsTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireGenerationRow(id);
          const updated = updateAiGenerationProgress(current, partialContent, clock);
          const changed = db
            .update(aiGenerationsTable)
            .set({
              status: updated.status,
              partialContent: updated.partialContent,
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(eq(aiGenerationsTable.id, id), eq(aiGenerationsTable.version, current.version)),
            )
            .returning({ id: aiGenerationsTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `AI generation ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    finalize: (id, input) =>
      capture("Generation", () =>
        runTx(() => {
          const current = requireGenerationRow(id);
          const updated = finalizeAiGeneration(current, input, clock);
          if (updated === current) return current;
          const changed = db
            .update(aiGenerationsTable)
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
              and(eq(aiGenerationsTable.id, id), eq(aiGenerationsTable.status, current.status)),
            )
            .returning({ id: aiGenerationsTable.id })
            .all();
          if (changed.length === 0) {
            return requireGenerationRow(id);
          }
          return updated;
        }),
      ),

    markActiveInterrupted: () =>
      capture("Generation", () =>
        runTx(() => {
          const now = clock?.now() ?? new Date().toISOString();
          const changed = db
            .update(aiGenerationsTable)
            .set({
              status: "interrupted",
              finishedAt: now,
              updatedAt: now,
              errorCode: "AI_STREAM_INTERRUPTED",
              errorMessage: "The server restarted while this generation was active.",
              version: sql`${aiGenerationsTable.version} + 1`,
            })
            .where(sql`${aiGenerationsTable.status} IN ('pending', 'streaming')`)
            .run();
          return changed.changes;
        }),
      ),
  };

  function requireMemoryRow(id: string) {
    const row = db
      .select()
      .from(narrativeMemoriesTable)
      .where(eq(narrativeMemoriesTable.id, id))
      .get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Narrative memory ${id} was not found`, { id });
    }
    return mapNarrativeMemoryRow(row);
  }

  function assertMemoryScope(
    input: {
      conversationId: string;
      worldId: string;
      continuityId: string;
      characterId: string;
    },
    conversation = requireConversationRow(input.conversationId),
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

  function insertMemoryRow(entity: NarrativeMemory): void {
    db.insert(narrativeMemoriesTable)
      .values({
        id: entity.id,
        conversationId: entity.conversationId,
        worldId: entity.worldId,
        continuityId: entity.continuityId,
        characterId: entity.characterId,
        kind: entity.kind,
        content: entity.content,
        keywordsJson: JSON.stringify(entity.keywords),
        coveredFromSequence: entity.coveredFromSequence,
        coveredToSequence: entity.coveredToSequence,
        messageCount: entity.messageCount,
        scope: entity.scope,
        shared: entity.shared ? 1 : 0,
        sharedAt: entity.sharedAt,
        sharingJustification: entity.sharingJustification,
        experiencedByCharacterId: entity.experiencedByCharacterId,
        rememberedByCharacterId: entity.rememberedByCharacterId,
        metadataJson: JSON.stringify(entity.metadata),
        createdAt: entity.createdAt,
        updatedAt: entity.updatedAt,
        version: entity.version,
      })
      .run();
  }

  const memories: NarrativeMemoryRepository = {
    create: (input) =>
      capture("Memory", () =>
        runTx(() => {
          const conversation = requireConversationRow(input.conversationId);
          const entity = createNarrativeMemory(
            { ...input, continuityId: input.continuityId ?? conversation.continuityId },
            clock,
          );
          assertMemoryScope(entity, conversation);
          insertMemoryRow(entity);
          return entity;
        }),
      ),

    getById: (id) => capture("Memory", () => requireMemoryRow(id)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("Memory", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(narrativeMemoriesTable.worldId, query.worldId));
          }
          if (query.continuityId !== undefined) {
            filters.push(eq(narrativeMemoriesTable.continuityId, query.continuityId));
          }
          if (query.characterId !== undefined) {
            filters.push(eq(narrativeMemoriesTable.characterId, query.characterId));
          }
          if (query.conversationId !== undefined) {
            filters.push(eq(narrativeMemoriesTable.conversationId, query.conversationId));
          }
          if (query.kind !== undefined) {
            filters.push(eq(narrativeMemoriesTable.kind, query.kind));
          }
          if (query.scope !== undefined) {
            filters.push(eq(narrativeMemoriesTable.scope, query.scope));
          }
          if (query.shared !== undefined) {
            filters.push(eq(narrativeMemoriesTable.shared, query.shared ? 1 : 0));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(narrativeMemoriesTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(narrativeMemoriesTable)
            .where(where)
            .orderBy(desc(narrativeMemoriesTable.updatedAt), desc(narrativeMemoriesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
      capture("Memory", () => {
        const row = db
          .select()
          .from(narrativeMemoriesTable)
          .where(
            and(
              eq(narrativeMemoriesTable.conversationId, conversationId),
              eq(narrativeMemoriesTable.kind, kind),
            ),
          )
          .get();
        return row === undefined ? null : mapNarrativeMemoryRow(row);
      }),

    update: (id, input) =>
      capture("Memory", () =>
        runTx(() => {
          const current = requireMemoryRow(id);
          const updated = updateNarrativeMemory(current, input, clock);
          const changed = db
            .update(narrativeMemoriesTable)
            .set({
              content: updated.content,
              keywordsJson: JSON.stringify(updated.keywords),
              coveredFromSequence: updated.coveredFromSequence,
              coveredToSequence: updated.coveredToSequence,
              messageCount: updated.messageCount,
              scope: updated.scope,
              shared: updated.shared ? 1 : 0,
              sharedAt: updated.sharedAt,
              sharingJustification: updated.sharingJustification,
              experiencedByCharacterId: updated.experiencedByCharacterId,
              rememberedByCharacterId: updated.rememberedByCharacterId,
              metadataJson: JSON.stringify(updated.metadata),
              updatedAt: updated.updatedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(narrativeMemoriesTable.id, id),
                eq(narrativeMemoriesTable.version, current.version),
              ),
            )
            .returning({ id: narrativeMemoriesTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative memory ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    upsertByConversation: (input) =>
      capture("Memory", () =>
        runTx(() => {
          const kind = input.kind ?? "conversation_summary";
          const existing = db
            .select()
            .from(narrativeMemoriesTable)
            .where(
              and(
                eq(narrativeMemoriesTable.conversationId, input.conversationId),
                eq(narrativeMemoriesTable.kind, kind),
              ),
            )
            .get();
          if (existing !== undefined) {
            const current = mapNarrativeMemoryRow(existing);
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
            const changed = db
              .update(narrativeMemoriesTable)
              .set({
                content: updated.content,
                keywordsJson: JSON.stringify(updated.keywords),
                coveredFromSequence: updated.coveredFromSequence,
                coveredToSequence: updated.coveredToSequence,
                messageCount: updated.messageCount,
                updatedAt: updated.updatedAt,
                version: updated.version,
              })
              .where(
                and(
                  eq(narrativeMemoriesTable.id, current.id),
                  eq(narrativeMemoriesTable.version, current.version),
                ),
              )
              .returning({ id: narrativeMemoriesTable.id })
              .all();
            if (changed.length === 0) {
              throw domainError(
                "CONFLICT",
                `Narrative memory ${current.id} was modified concurrently`,
              );
            }
            return updated;
          }
          const conversation = requireConversationRow(input.conversationId);
          const entity = createNarrativeMemory(
            { ...input, continuityId: input.continuityId ?? conversation.continuityId },
            clock,
          );
          assertMemoryScope(entity, conversation);
          insertMemoryRow(entity);
          return entity;
        }),
      ),
  };

  const continuities: ContinuityRepository = {
    create: (input) =>
      capture("Continuity", () =>
        runTx(() => {
          const entity = createContinuity(input, clock);
          requireActiveWorld(entity.worldId);
          if (entity.type === "main" && findMainContinuityRow(entity.worldId) !== null) {
            throw domainError("CONFLICT", `World ${entity.worldId} already has a main continuity`, {
              worldId: entity.worldId,
            });
          }
          if (entity.parentContinuityId !== null) {
            const parent = requireContinuityRow(entity.parentContinuityId);
            if (parent.worldId !== entity.worldId) {
              throw domainError(
                "INVALID_REFERENCE",
                "Parent continuity must belong to the same world",
                { parentContinuityId: parent.id, worldId: entity.worldId },
              );
            }
            assertContinuityActive(parent, "receive forks");
          }
          insertContinuityRow(entity);
          return entity;
        }),
      ),

    getById: (id) => capture("Continuity", () => requireContinuityRow(id)),

    getMainByWorld: (worldId) => capture("Continuity", () => findMainContinuityRow(worldId)),

    list: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("Continuity", () =>
        runTx(() => {
          const filters: SQL[] = [];
          if (query.worldId !== undefined) {
            filters.push(eq(narrativeContinuitiesTable.worldId, query.worldId));
          }
          if (query.type !== undefined) {
            filters.push(eq(narrativeContinuitiesTable.type, query.type));
          }
          if (query.status !== undefined) {
            filters.push(eq(narrativeContinuitiesTable.status, query.status));
          }
          if (query.includeArchived !== true) {
            filters.push(isNull(narrativeContinuitiesTable.archivedAt));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(narrativeContinuitiesTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(narrativeContinuitiesTable)
            .where(where)
            .orderBy(asc(narrativeContinuitiesTable.createdAt), asc(narrativeContinuitiesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
        runTx(() => {
          const current = requireContinuityRow(id);
          const updated = updateContinuity(current, input, clock);
          if (current.type === "main" && updated.status === "archived") {
            throw domainError("INVALID_TRANSITION", "The main continuity cannot be archived", {
              continuityId: id,
            });
          }
          const changed = db
            .update(narrativeContinuitiesTable)
            .set({
              name: updated.name,
              description: updated.description,
              status: updated.status,
              inheritanceMode: updated.inheritanceMode,
              memoryPolicyJson: JSON.stringify(updated.memoryPolicy),
              canonPolicyJson: JSON.stringify(updated.canonPolicy),
              metadataJson: JSON.stringify(updated.metadata),
              modifiedAt: updated.modifiedAt,
              archivedAt: updated.archivedAt,
              version: updated.version,
            })
            .where(
              and(
                eq(narrativeContinuitiesTable.id, id),
                eq(narrativeContinuitiesTable.version, current.version),
              ),
            )
            .returning({ id: narrativeContinuitiesTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative continuity ${id} was modified concurrently`);
          }
          return updated;
        }),
      ),

    archive: (id) =>
      capture("Continuity", () =>
        runTx(() => {
          const current = requireContinuityRow(id);
          if (current.type === "main") {
            throw domainError("INVALID_TRANSITION", "The main continuity cannot be archived", {
              continuityId: id,
            });
          }
          const archived = archiveContinuity(current, clock);
          if (archived === current) return current;
          const changed = db
            .update(narrativeContinuitiesTable)
            .set({
              status: archived.status,
              archivedAt: archived.archivedAt,
              modifiedAt: archived.modifiedAt,
              version: archived.version,
            })
            .where(
              and(
                eq(narrativeContinuitiesTable.id, id),
                eq(narrativeContinuitiesTable.version, current.version),
              ),
            )
            .returning({ id: narrativeContinuitiesTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative continuity ${id} was modified concurrently`);
          }
          return archived;
        }),
      ),

    restore: (id) =>
      capture("Continuity", () =>
        runTx(() => {
          const current = requireContinuityRow(id);
          const restored = restoreContinuity(current, clock);
          if (restored === current) return current;
          const changed = db
            .update(narrativeContinuitiesTable)
            .set({
              status: restored.status,
              archivedAt: restored.archivedAt,
              modifiedAt: restored.modifiedAt,
              version: restored.version,
            })
            .where(
              and(
                eq(narrativeContinuitiesTable.id, id),
                eq(narrativeContinuitiesTable.version, current.version),
              ),
            )
            .returning({ id: narrativeContinuitiesTable.id })
            .all();
          if (changed.length === 0) {
            throw domainError("CONFLICT", `Narrative continuity ${id} was modified concurrently`);
          }
          return restored;
        }),
      ),
  };

  function requireMemoryInheritanceRow(id: string): MemoryInheritance {
    const row = db
      .select()
      .from(memoryInheritancesTable)
      .where(eq(memoryInheritancesTable.id, id))
      .get();
    if (row === undefined) {
      throw domainError("NOT_FOUND", `Memory inheritance ${id} was not found`, { id });
    }
    return mapMemoryInheritanceRow(row);
  }

  const memoryInheritances: MemoryInheritanceRepository = {
    create: (input) =>
      capture("MemoryInheritance", () =>
        runTx(() => {
          const entity = createMemoryInheritance(input, clock);
          const source = requireContinuityRow(entity.sourceContinuityId);
          const target = requireContinuityRow(entity.targetContinuityId);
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
            const proposal = requireCanonProposalRow(entity.sourceCanonRecordId as string);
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
            const memory = requireMemoryRow(entity.sourceMemoryId as string);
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
          const existingRow = db
            .select()
            .from(memoryInheritancesTable)
            .where(
              and(
                eq(memoryInheritancesTable.targetContinuityId, entity.targetContinuityId),
                eq(memoryInheritancesTable.sourceContinuityId, entity.sourceContinuityId),
                eq(memoryInheritancesTable.sourceType, entity.sourceType),
                entity.sourceMemoryId === null
                  ? isNull(memoryInheritancesTable.sourceMemoryId)
                  : eq(memoryInheritancesTable.sourceMemoryId, entity.sourceMemoryId),
                entity.sourceCanonRecordId === null
                  ? isNull(memoryInheritancesTable.sourceCanonRecordId)
                  : eq(memoryInheritancesTable.sourceCanonRecordId, entity.sourceCanonRecordId),
              ),
            )
            .get();
          if (existingRow !== undefined) {
            return mapMemoryInheritanceRow(existingRow);
          }
          const dedupeKey = inheritanceDedupeKey(entity);
          if (dedupeKey.length === 0) {
            throw domainError("VALIDATION_ERROR", "Inheritance dedupe key is invalid");
          }
          db.insert(memoryInheritancesTable)
            .values({
              id: entity.id,
              sourceContinuityId: entity.sourceContinuityId,
              targetContinuityId: entity.targetContinuityId,
              sourceMemoryId: entity.sourceMemoryId,
              sourceCanonRecordId: entity.sourceCanonRecordId,
              sourceType: entity.sourceType,
              inheritedSnapshotJson: JSON.stringify(entity.inheritedSnapshot),
              selectedBy: entity.selectedBy,
              selectedAt: entity.selectedAt,
              createdAt: entity.createdAt,
            })
            .run();
          return entity;
        }),
      ),

    getById: (id) => capture("MemoryInheritance", () => requireMemoryInheritanceRow(id)),

    listByTarget: async (query) => {
      const page = resolvePagination(query);
      if (!page.ok) return page;
      return capture("MemoryInheritance", () =>
        runTx(() => {
          const filters: SQL[] = [
            eq(memoryInheritancesTable.targetContinuityId, query.targetContinuityId),
          ];
          if (query.sourceType !== undefined) {
            filters.push(eq(memoryInheritancesTable.sourceType, query.sourceType));
          }
          const where = combineFilters(filters);
          const countRow = db
            .select({ count: sql<number>`count(*)` })
            .from(memoryInheritancesTable)
            .where(where)
            .get();
          const rows = db
            .select()
            .from(memoryInheritancesTable)
            .where(where)
            .orderBy(asc(memoryInheritancesTable.createdAt), asc(memoryInheritancesTable.id))
            .limit(page.value.limit)
            .offset(page.value.offset)
            .all();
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
