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
import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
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
import {
  pgCharactersTable,
  pgEventsTable,
  pgLocationsTable,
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
