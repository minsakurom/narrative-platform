import {
  archiveCharacter,
  archiveLocation,
  archiveRelationship,
  archiveStory,
  archiveUniverse,
  archiveWorld,
  assertCharacterLocationInWorld,
  assertEventRelatedEntityInWorld,
  assertEventSessionMatchesWorld,
  assertRelationshipEndpointsInWorld,
  assertSessionMatchesStory,
  MAX_EVENT_SEQUENCE,
  assertWorldIsActive,
  assertWorldUniverseReference,
  createCharacter,
  createEvent,
  createLocation,
  createRelationship,
  createSession,
  createStory,
  createUniverse,
  createWorld,
  transitionSession,
  updateCharacter,
  updateLocation,
  updateRelationship,
  updateSession,
  updateStory,
  updateUniverse,
  updateWorld,
  validateLocationHierarchy,
  type Clock,
  type EntityType,
  type ResolvedRelationshipEndpoint,
  type World,
} from "@narrative/domain";
import type Database from "better-sqlite3";
import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm";
import {
  resolvePagination,
  type CharacterRepository,
  type EventRepository,
  type LocationRepository,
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
  mapCharacterRow,
  mapEventRow,
  mapLocationRow,
  mapRelationshipRow,
  mapSessionRow,
  mapStoryRow,
  mapUniverseRow,
  mapWorldRow,
} from "../shared/mappers.js";
import type { SqliteDrizzleDatabase } from "./client.js";
import {
  charactersTable,
  eventsTable,
  locationsTable,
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

  return {
    universes,
    worlds,
    characters,
    locations,
    relationships,
    stories,
    sessions,
    events,
  };
}
