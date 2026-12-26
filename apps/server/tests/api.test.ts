import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  API_ROUTES,
  apiErrorResponseSchema,
  characterListResponseSchema,
  characterSchema,
  eventListResponseSchema,
  eventSchema,
  locationListResponseSchema,
  locationSchema,
  relationshipListResponseSchema,
  relationshipSchema,
  sessionListResponseSchema,
  sessionSchema,
  storyListResponseSchema,
  storySchema,
  universeListResponseSchema,
  universeSchema,
  worldListResponseSchema,
  worldSchema,
} from "@narrative/contracts";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import type { ServerConfig } from "../src/config.js";

const tempDirs: string[] = [];
const apps: FastifyInstance[] = [];

function createTempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "narrative-api-test-"));
  tempDirs.push(dir);
  return join(dir, "test.db");
}

async function createSqliteBackedApp(filename = createTempDbPath()): Promise<FastifyInstance> {
  const config: ServerConfig = {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 3000,
    logLevel: "silent",
    corsOrigins: [],
    storage: { driver: "sqlite", filename },
  };
  const app = await buildApp({ config, logger: false });
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("domain REST API with real SQLite storage", () => {
  it("supports end-to-end CRUD, pagination, archiving, transitions, and immutable events", async () => {
    const dbPath = createTempDbPath();
    const app = await createSqliteBackedApp(dbPath);

    // 1. Universe CRUD + conflict + pagination
    const createUniverseRes = await app.inject({
      method: "POST",
      url: API_ROUTES.universes,
      payload: { name: "Cosmere", description: "Shardworlds", metadata: { tier: "core" } },
    });
    expect(createUniverseRes.statusCode).toBe(201);
    const universe = universeSchema.parse(createUniverseRes.json());

    const dupUniverseRes = await app.inject({
      method: "POST",
      url: API_ROUTES.universes,
      payload: { id: universe.id, name: "Duplicate" },
    });
    expect(dupUniverseRes.statusCode).toBe(409);
    expect(apiErrorResponseSchema.parse(dupUniverseRes.json()).error.code).toBe("CONFLICT");

    const patchUniverseRes = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.universes}/${universe.id}`,
      payload: { description: "Updated Shardworlds", expectedVersion: 1 },
    });
    expect(patchUniverseRes.statusCode).toBe(200);
    expect(universeSchema.parse(patchUniverseRes.json()).version).toBe(2);

    // Stale version conflict
    const staleUniverseRes = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.universes}/${universe.id}`,
      payload: { name: "Stale", expectedVersion: 1 },
    });
    expect(staleUniverseRes.statusCode).toBe(409);

    // 2. World CRUD
    const createWorldRes = await app.inject({
      method: "POST",
      url: API_ROUTES.worlds,
      payload: {
        universeId: universe.id,
        name: "Roshar",
        canonVersion: 1,
        worldConfiguration: { highstorms: true },
      },
    });
    expect(createWorldRes.statusCode).toBe(201);
    const world = worldSchema.parse(createWorldRes.json());

    const listWorldsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.worlds}?universeId=${universe.id}&limit=10&offset=0`,
    });
    expect(listWorldsRes.statusCode).toBe(200);
    expect(worldListResponseSchema.parse(listWorldsRes.json()).total).toBe(1);

    // 3. Locations + cycle prevention
    const regionRes = await app.inject({
      method: "POST",
      url: API_ROUTES.locations,
      payload: { worldId: world.id, name: "Alethkar", locationType: "region" },
    });
    expect(regionRes.statusCode).toBe(201);
    const region = locationSchema.parse(regionRes.json());

    const cityRes = await app.inject({
      method: "POST",
      url: API_ROUTES.locations,
      payload: {
        worldId: world.id,
        name: "Kholinar",
        locationType: "settlement",
        parentId: region.id,
      },
    });
    expect(cityRes.statusCode).toBe(201);
    const city = locationSchema.parse(cityRes.json());

    const cycleRes = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.locations}/${region.id}`,
      payload: { parentId: city.id, expectedVersion: region.version },
    });
    expect(cycleRes.statusCode).toBe(422);
    expect(apiErrorResponseSchema.parse(cycleRes.json()).error.code).toBe("UNPROCESSABLE_ENTITY");

    const locationUpdate = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.locations}/${region.id}`,
      payload: { name: "Northern Reach", expectedVersion: region.version },
    });
    expect(locationUpdate.statusCode).toBe(200);
    const updatedRegion = locationSchema.parse(locationUpdate.json());
    expect(updatedRegion.version).toBe(region.version + 1);
    const staleLocationUpdate = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.locations}/${region.id}`,
      payload: { name: "Stale write", expectedVersion: region.version },
    });
    expect(staleLocationUpdate.statusCode).toBe(409);

    const listLocsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.locations}?worldId=${world.id}&limit=1&offset=0`,
    });
    expect(listLocsRes.statusCode).toBe(200);
    const locPage = locationListResponseSchema.parse(listLocsRes.json());
    expect(locPage.total).toBe(2);
    expect(locPage.hasMore).toBe(true);

    // 4. Characters
    const char1Res = await app.inject({
      method: "POST",
      url: API_ROUTES.characters,
      payload: {
        worldId: world.id,
        name: "Kaladin",
        personality: { traits: ["protective"], temperament: "melancholic" },
        attributes: { rank: 4 },
        currentState: { status: "active", locationId: city.id, conditions: ["determined"] },
      },
    });
    expect(char1Res.statusCode).toBe(201);
    const char1 = characterSchema.parse(char1Res.json());

    const char2Res = await app.inject({
      method: "POST",
      url: API_ROUTES.characters,
      payload: { worldId: world.id, name: "Sylphrena" },
    });
    expect(char2Res.statusCode).toBe(201);
    const char2 = characterSchema.parse(char2Res.json());

    const listCharsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.characters}?worldId=${world.id}`,
    });
    expect(characterListResponseSchema.parse(listCharsRes.json()).total).toBe(2);

    // 5. Relationships
    const relRes = await app.inject({
      method: "POST",
      url: API_ROUTES.relationships,
      payload: {
        worldId: world.id,
        relationshipType: "ally",
        sourceEntityId: char1.id,
        targetEntityId: char2.id,
        attributes: { bond: "nahel" },
      },
    });
    expect(relRes.statusCode).toBe(201);
    const rel = relationshipSchema.parse(relRes.json());

    const updateRel = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.relationships}/${rel.id}`,
      payload: { attributes: { bond: "tested" }, expectedVersion: rel.version },
    });
    expect(updateRel.statusCode).toBe(200);
    const updatedRel = relationshipSchema.parse(updateRel.json());
    expect(updatedRel.version).toBe(rel.version + 1);
    const staleRel = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.relationships}/${rel.id}`,
      payload: { attributes: { bond: "stale" }, expectedVersion: rel.version },
    });
    expect(staleRel.statusCode).toBe(409);

    // Reverse undirected relationship conflicts
    const dupRelRes = await app.inject({
      method: "POST",
      url: API_ROUTES.relationships,
      payload: {
        worldId: world.id,
        relationshipType: "ally",
        sourceEntityId: char2.id,
        targetEntityId: char1.id,
      },
    });
    expect(dupRelRes.statusCode).toBe(409);

    const listRelsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.relationships}?worldId=${world.id}`,
    });
    expect(relationshipListResponseSchema.parse(listRelsRes.json()).total).toBe(1);

    // 6. Stories + Sessions + Transitions
    const storyRes = await app.inject({
      method: "POST",
      url: API_ROUTES.stories,
      payload: { worldId: world.id, name: "The Way of Kings", status: "in_progress" },
    });
    expect(storyRes.statusCode).toBe(201);
    const story = storySchema.parse(storyRes.json());

    const listStoriesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.stories}?worldId=${world.id}`,
    });
    expect(storyListResponseSchema.parse(listStoriesRes.json()).total).toBe(1);

    const sessionRes = await app.inject({
      method: "POST",
      url: API_ROUTES.sessions,
      payload: {
        storyId: story.id,
        worldId: world.id,
        config: { mode: "player_controlled" },
      },
    });
    expect(sessionRes.statusCode).toBe(201);
    const session = sessionSchema.parse(sessionRes.json());
    expect(session.status).toBe("Created");

    // Invalid transition Created -> Completed
    const badTransitionRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.sessions}/${session.id}/transition`,
      payload: { status: "Completed", expectedVersion: 1 },
    });
    expect(badTransitionRes.statusCode).toBe(409);

    const activeSessionRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.sessions}/${session.id}/transition`,
      payload: { status: "Active", expectedVersion: 1 },
    });
    expect(activeSessionRes.statusCode).toBe(200);
    const activeSession = sessionSchema.parse(activeSessionRes.json());
    expect(activeSession.status).toBe("Active");
    expect(activeSession.startedAt).not.toBeNull();

    const listSessionsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.sessions}?storyId=${story.id}`,
    });
    expect(sessionListResponseSchema.parse(listSessionsRes.json()).total).toBe(1);

    // 7. Events + immutability
    const eventRes = await app.inject({
      method: "POST",
      url: API_ROUTES.events,
      payload: {
        worldId: world.id,
        sessionId: session.id,
        eventType: "character.oath_spoken",
        payload: { ideal: 1 },
        occurredAt: "2026-01-01T10:00:00.000Z",
        relatedEntities: [{ entityType: "character", entityId: char1.id }],
      },
    });
    expect(eventRes.statusCode).toBe(201);
    const event = eventSchema.parse(eventRes.json());

    const listEventsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.events}?worldId=${world.id}&sessionId=${session.id}`,
    });
    expect(eventListResponseSchema.parse(listEventsRes.json()).total).toBe(1);

    for (const method of ["PATCH", "PUT", "DELETE"] as const) {
      const mutateEventRes = await app.inject({
        method,
        url: `${API_ROUTES.events}/${event.id}`,
        payload: { eventType: "tampered.event" },
      });
      expect(mutateEventRes.statusCode).toBe(409);
      const errBody = apiErrorResponseSchema.parse(mutateEventRes.json());
      expect(errBody.error.code).toBe("CONFLICT");
    }

    // Archive relationship & verify excluded by default
    const archiveRelRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.relationships}/${rel.id}/archive`,
    });
    expect(archiveRelRes.statusCode).toBe(200);
    const afterArchiveList = await app.inject({
      method: "GET",
      url: `${API_ROUTES.relationships}?worldId=${world.id}`,
    });
    expect(relationshipListResponseSchema.parse(afterArchiveList.json()).total).toBe(0);

    // Reopen app against the same SQLite file to verify durable persistence
    await app.close();
    const reopened = await createSqliteBackedApp(dbPath);
    const persistedEventRes = await reopened.inject({
      method: "GET",
      url: `${API_ROUTES.events}/${event.id}`,
    });
    expect(persistedEventRes.statusCode).toBe(200);
    expect(eventSchema.parse(persistedEventRes.json())).toEqual(event);

    const persistedListRes = await reopened.inject({
      method: "GET",
      url: API_ROUTES.universes,
    });
    expect(universeListResponseSchema.parse(persistedListRes.json()).total).toBe(1);
  });

  it("rejects invalid payloads, malformed UUIDs, missing entities, and invalid cross-entity references", async () => {
    const app = await createSqliteBackedApp();

    // Unknown field rejected by strict Zod schema
    const badBody = await app.inject({
      method: "POST",
      url: API_ROUTES.universes,
      payload: { name: "Valid", unknownProp: true },
    });
    expect(badBody.statusCode).toBe(400);
    expect(apiErrorResponseSchema.parse(badBody.json()).error.code).toBe("VALIDATION_ERROR");

    // Malformed UUID param rejected
    const badId = await app.inject({
      method: "GET",
      url: `${API_ROUTES.universes}/not-a-uuid`,
    });
    expect(badId.statusCode).toBe(400);
    expect(apiErrorResponseSchema.parse(badId.json()).error.code).toBe("VALIDATION_ERROR");

    // Missing entity -> 404 NOT_FOUND
    const missingId = "01945000-0000-7000-8000-000000000999";
    const missingRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.universes}/${missingId}`,
    });
    expect(missingRes.statusCode).toBe(404);
    expect(apiErrorResponseSchema.parse(missingRes.json()).error.code).toBe("NOT_FOUND");

    // Missing parent universe when creating a world -> 422 UNPROCESSABLE_ENTITY
    const missingParentRes = await app.inject({
      method: "POST",
      url: API_ROUTES.worlds,
      payload: { universeId: missingId, name: "Orphan World" },
    });
    expect(missingParentRes.statusCode).toBe(422);
    expect(apiErrorResponseSchema.parse(missingParentRes.json()).error.code).toBe(
      "UNPROCESSABLE_ENTITY",
    );

    // Non-existent event DELETE -> 404 NOT_FOUND
    const missingEventDelete = await app.inject({
      method: "DELETE",
      url: `${API_ROUTES.events}/${missingId}`,
    });
    expect(missingEventDelete.statusCode).toBe(404);
  });

  it("rejects unregistered event types/versions and accepts typed compensating events", async () => {
    const app = await createSqliteBackedApp();
    const universeRes = await app.inject({
      method: "POST",
      url: API_ROUTES.universes,
      payload: { name: "Event contract universe" },
    });
    expect(universeRes.statusCode).toBe(201);
    const universe = universeSchema.parse(universeRes.json());
    const worldRes = await app.inject({
      method: "POST",
      url: API_ROUTES.worlds,
      payload: { universeId: universe.id, name: "Event contract world" },
    });
    expect(worldRes.statusCode).toBe(201);
    const world = worldSchema.parse(worldRes.json());

    const rejectedCases = [
      {
        worldId: world.id,
        eventType: "missing.type",
        occurredAt: "2026-01-01T10:00:00.000Z",
      },
      {
        worldId: world.id,
        eventType: "world.created",
        schemaVersion: 2,
        occurredAt: "2026-01-01T10:00:00.000Z",
      },
      {
        worldId: world.id,
        eventType: "character.arrived",
        payload: {},
        occurredAt: "2026-01-01T10:00:00.000Z",
      },
      {
        worldId: world.id,
        eventType: "event.compensated",
        payload: {},
        occurredAt: "2026-01-01T10:00:00.000Z",
      },
    ];

    for (const payload of rejectedCases) {
      const response = await app.inject({
        method: "POST",
        url: API_ROUTES.events,
        payload,
      });
      expect(response.statusCode).toBe(400);
      expect(apiErrorResponseSchema.parse(response.json()).error.code).toBe("VALIDATION_ERROR");
    }

    const originalRes = await app.inject({
      method: "POST",
      url: API_ROUTES.events,
      payload: {
        worldId: world.id,
        eventType: "world.created",
        occurredAt: "2026-01-01T10:00:00.000Z",
      },
    });
    expect(originalRes.statusCode).toBe(201);
    const original = eventSchema.parse(originalRes.json());

    const compensatingRes = await app.inject({
      method: "POST",
      url: API_ROUTES.events,
      payload: {
        worldId: world.id,
        eventType: "event.compensated",
        payload: { compensatesEventId: original.id, reason: "correction" },
        occurredAt: "2026-01-01T10:00:01.000Z",
      },
    });
    expect(compensatingRes.statusCode).toBe(201);
    const compensating = eventSchema.parse(compensatingRes.json());
    expect(compensating.schemaVersion).toBe(1);
    expect(compensating.payload).toEqual({
      compensatesEventId: original.id,
      reason: "correction",
    });

    const originalAgainRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.events}/${original.id}`,
    });
    expect(originalAgainRes.statusCode).toBe(200);
    expect(eventSchema.parse(originalAgainRes.json())).toEqual(original);
  });
});
