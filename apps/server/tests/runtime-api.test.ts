import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  API_ROUTES,
  apiErrorResponseSchema,
  characterSchema,
  eventListResponseSchema,
  interactionResponseSchema,
  locationSchema,
  sessionLifecycleResponseSchema,
  sessionRecoveryResponseSchema,
  sessionSchema,
  storySchema,
  universeSchema,
  worldSchema,
} from "@narrative/contracts";
import type { Event } from "@narrative/domain";
import type { EventPublisher, PublicationReport } from "@narrative/event-system";
import { createNarrativeRuntime } from "@narrative/narrative-runtime";
import { createSqliteStorage, type NarrativeStorage } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import type { ServerConfig } from "../src/config.js";
import { HTTP_API_ACTOR } from "../src/routes/runtime.js";

const tempDirs: string[] = [];
const apps: FastifyInstance[] = [];
const storages: NarrativeStorage[] = [];

function createTempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "narrative-runtime-api-test-"));
  tempDirs.push(dir);
  return join(dir, "test.db");
}

function createConfig(filename: string): ServerConfig {
  return {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 3000,
    logLevel: "silent",
    corsOrigins: [],
    storage: { driver: "sqlite", filename },
  };
}

async function createApp(filename = createTempDbPath()): Promise<FastifyInstance> {
  const app = await buildApp({ config: createConfig(filename), logger: false });
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  await Promise.all(storages.splice(0).map((storage) => storage.close()));
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

interface RuntimeApiFixture {
  readonly worldId: string;
  readonly locationAId: string;
  readonly locationBId: string;
  readonly characterId: string;
  readonly storyId: string;
  readonly sessionId: string;
}

async function createRuntimeApiFixture(app: FastifyInstance): Promise<RuntimeApiFixture> {
  const universeRes = await app.inject({
    method: "POST",
    url: API_ROUTES.universes,
    payload: { name: "Runtime Universe" },
  });
  expect(universeRes.statusCode).toBe(201);
  const universe = universeSchema.parse(universeRes.json());

  const worldRes = await app.inject({
    method: "POST",
    url: API_ROUTES.worlds,
    payload: { universeId: universe.id, name: "Runtime World" },
  });
  expect(worldRes.statusCode).toBe(201);
  const world = worldSchema.parse(worldRes.json());

  const locationARes = await app.inject({
    method: "POST",
    url: API_ROUTES.locations,
    payload: { worldId: world.id, name: "Market", locationType: "landmark" },
  });
  expect(locationARes.statusCode).toBe(201);
  const locationA = locationSchema.parse(locationARes.json());

  const locationBRes = await app.inject({
    method: "POST",
    url: API_ROUTES.locations,
    payload: { worldId: world.id, name: "Harbor", locationType: "landmark" },
  });
  expect(locationBRes.statusCode).toBe(201);
  const locationB = locationSchema.parse(locationBRes.json());

  const characterRes = await app.inject({
    method: "POST",
    url: API_ROUTES.characters,
    payload: {
      worldId: world.id,
      name: "Mira",
      currentState: { locationId: locationA.id },
    },
  });
  expect(characterRes.statusCode).toBe(201);
  const character = characterSchema.parse(characterRes.json());

  const storyRes = await app.inject({
    method: "POST",
    url: API_ROUTES.stories,
    payload: { worldId: world.id, name: "Runtime Story", status: "in_progress" },
  });
  expect(storyRes.statusCode).toBe(201);
  const story = storySchema.parse(storyRes.json());

  const sessionRes = await app.inject({
    method: "POST",
    url: API_ROUTES.sessions,
    payload: { storyId: story.id, worldId: world.id },
  });
  expect(sessionRes.statusCode).toBe(201);
  const session = sessionSchema.parse(sessionRes.json());

  return {
    worldId: world.id,
    locationAId: locationA.id,
    locationBId: locationB.id,
    characterId: character.id,
    storyId: story.id,
    sessionId: session.id,
  };
}

describe("runtime HTTP API over real SQLite storage", () => {
  it("drives lifecycle, interactions, idempotent replay, events and recovery through runtime routes", async () => {
    const app = await createApp();
    const fixture = await createRuntimeApiFixture(app);

    const deniedStart = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/start`,
      payload: { expectedVersion: 1, actor: { kind: "ai", id: "claude" } },
    });
    expect(deniedStart.statusCode).toBe(422);
    const deniedBody = apiErrorResponseSchema.parse(deniedStart.json());
    expect(deniedBody.error.code).toBe("UNPROCESSABLE_ENTITY");
    expect(deniedBody.error.details).toMatchObject({
      runtimeCode: "CONTROL_MODE_DENIED",
      details: {
        controlMode: "manual",
        actor: { kind: "ai", id: "claude" },
        commandType: "session.start",
      },
    });

    const startRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/start`,
      payload: { expectedVersion: 1 },
    });
    expect(startRes.statusCode).toBe(200);
    const started = sessionLifecycleResponseSchema.parse(startRes.json());
    expect(started.session).toMatchObject({ status: "Active", version: 2 });
    expect(started.execution.commandType).toBe("session.start");
    expect(started.execution.controlMode).toBe("manual");
    expect(started.execution.stages).toEqual([
      "resolve-context",
      "identify-session-world",
      "authorize-control-mode",
      "plan-transition",
      "execute-transition",
      "record-events",
      "commit",
      "publish",
    ]);
    expect(started.events).toHaveLength(1);
    expect(started.events[0]).toMatchObject({
      eventType: "session.started",
      sequence: 1,
      causedByEventId: null,
    });
    expect(started.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });

    const continueRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/continue`,
      payload: {
        expectedVersion: 2,
        actor: { kind: "system", id: "scheduler" },
        note: "  Advance the plot  ",
      },
    });
    expect(continueRes.statusCode).toBe(200);
    const continued = sessionLifecycleResponseSchema.parse(continueRes.json());
    expect(continued.events[0]).toMatchObject({
      eventType: "session.continued",
      sequence: 2,
      payload: { note: "Advance the plot" },
    });

    const moveRequest = {
      type: "character.move",
      payload: {
        characterId: fixture.characterId,
        locationId: fixture.locationBId,
        expectedVersion: 1,
      },
      actor: { kind: "human", id: "api-tester" },
      commandId: "01945000-0000-7000-8000-000000000201",
      idempotencyKey: "http-move-1",
    };
    const moveRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/interactions`,
      payload: moveRequest,
    });
    expect(moveRes.statusCode).toBe(200);
    const moved = interactionResponseSchema.parse(moveRes.json());
    expect(moved.replayed).toBe(false);
    expect(moved.interactionType).toBe("character.move");
    expect(moved.session).toMatchObject({ status: "Active", version: 2 });
    expect(moved.execution.commandType).toBe("interaction.execute");
    expect(moved.events.map((event) => event.eventType)).toEqual([
      "character.moved",
      "interaction.applied",
    ]);
    expect(moved.events.map((event) => event.sequence)).toEqual([3, 4]);
    expect(moved.events[1]?.causedByEventId).toBe(moved.events[0]?.id);
    expect(moved.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });

    const replayRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/interactions`,
      payload: moveRequest,
    });
    expect(replayRes.statusCode).toBe(200);
    const replayed = interactionResponseSchema.parse(replayRes.json());
    expect(replayed.replayed).toBe(true);
    expect(replayed.events).toEqual([moved.events[1]]);
    expect(replayed.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });
    expect(replayed.execution.stages.at(-1)).toBe("commit");

    const conflictRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/interactions`,
      payload: {
        type: "character.move",
        payload: {
          characterId: fixture.characterId,
          locationId: fixture.locationAId,
          expectedVersion: 1,
        },
      },
    });
    expect(conflictRes.statusCode).toBe(409);
    const conflictBody = apiErrorResponseSchema.parse(conflictRes.json());
    expect(conflictBody.error.code).toBe("CONFLICT");
    expect(conflictBody.error.details).toMatchObject({ domainCode: "CONFLICT" });

    const recoveredRes = await app.inject({
      method: "GET",
      url: `/api/v1/sessions/${fixture.sessionId}/recovery`,
    });
    expect(recoveredRes.statusCode).toBe(200);
    const recovered = sessionRecoveryResponseSchema.parse(recoveredRes.json());
    expect(recovered.session).toMatchObject({ status: "Active", version: 2 });
    expect(recovered.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4]);
    expect(recovered.nextSequence).toBe(5);
    expect(recovered.sequenceContiguous).toBe(true);
    expect(recovered.consistent).toBe(true);
    expect(recovered.unsequencedEventCount).toBe(0);

    for (const [action, expectedVersion, status, version] of [
      ["pause", 2, "Paused", 3],
      ["resume", 3, "Active", 4],
      ["finish", 4, "Completed", 5],
      ["archive", 5, "Archived", 6],
    ] as const) {
      const response = await app.inject({
        method: "POST",
        url: `/api/v1/sessions/${fixture.sessionId}/${action}`,
        payload: { expectedVersion },
      });
      expect(response.statusCode).toBe(200);
      const parsed = sessionLifecycleResponseSchema.parse(response.json());
      expect(parsed.session).toMatchObject({ status, version });
    }

    const invalidRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/start`,
      payload: { expectedVersion: 6 },
    });
    expect(invalidRes.statusCode).toBe(409);

    const eventsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.events}?worldId=${fixture.worldId}&sessionId=${fixture.sessionId}&limit=50`,
    });
    expect(eventsRes.statusCode).toBe(200);
    const events = eventListResponseSchema.parse(eventsRes.json());
    expect(events.total).toBe(8);
    expect(events.items.map((event) => event.eventType)).toEqual([
      "session.started",
      "session.continued",
      "character.moved",
      "interaction.applied",
      "session.paused",
      "session.resumed",
      "session.completed",
      "session.archived",
    ]);
    expect(events.items.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    const characterRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.characters}/${fixture.characterId}`,
    });
    expect(characterRes.statusCode).toBe(200);
    const character = characterSchema.parse(characterRes.json());
    expect(character).toMatchObject({
      version: 2,
      currentState: { locationId: fixture.locationBId },
    });

    const defaultActorRes = await app.inject({
      method: "GET",
      url: API_ROUTES.health,
    });
    expect(defaultActorRes.statusCode).toBe(200);
    expect(HTTP_API_ACTOR).toEqual({ kind: "human", id: "http-api" });
  });

  it("maps contract validation, runtime command and domain errors to honest HTTP errors without writes", async () => {
    const app = await createApp();
    const fixture = await createRuntimeApiFixture(app);
    const sessionUrl = `/api/v1/sessions/${fixture.sessionId}`;

    for (const payload of [
      {},
      { expectedVersion: 0 },
      { expectedVersion: 1, extra: true },
      { expectedVersion: 1, idempotencyKey: "not-supported-for-lifecycle" },
      { expectedVersion: 1, actor: { kind: "alien", id: "x" } },
    ]) {
      const response = await app.inject({
        method: "POST",
        url: `${sessionUrl}/start`,
        payload,
      });
      expect(response.statusCode).toBe(400);
      expect(apiErrorResponseSchema.parse(response.json()).error.code).toBe("VALIDATION_ERROR");
    }

    const badNote = await app.inject({
      method: "POST",
      url: `${sessionUrl}/start`,
      payload: { expectedVersion: 1, note: "notes are only valid for continue" },
    });
    expect(badNote.statusCode).toBe(400);
    const badNoteBody = apiErrorResponseSchema.parse(badNote.json());
    expect(badNoteBody.error.details).toMatchObject({ runtimeCode: "INVALID_COMMAND" });

    const unknownInteraction = await app.inject({
      method: "POST",
      url: `${sessionUrl}/interactions`,
      payload: { type: "character.teleport", payload: {} },
    });
    expect(unknownInteraction.statusCode).toBe(422);
    expect(apiErrorResponseSchema.parse(unknownInteraction.json()).error.details).toMatchObject({
      runtimeCode: "COMMAND_NOT_SUPPORTED",
    });

    const malformedInteraction = await app.inject({
      method: "POST",
      url: `${sessionUrl}/interactions`,
      payload: {
        type: "character.move",
        payload: { characterId: fixture.characterId, locationId: fixture.locationBId, extra: 1 },
      },
    });
    expect(malformedInteraction.statusCode).toBe(400);

    const missingSession = await app.inject({
      method: "POST",
      url: "/api/v1/sessions/01945000-0000-7000-8000-000000000999/start",
      payload: { expectedVersion: 1 },
    });
    expect(missingSession.statusCode).toBe(404);
    const missingBody = apiErrorResponseSchema.parse(missingSession.json());
    expect(missingBody.error.code).toBe("NOT_FOUND");
    expect(missingBody.error.details).toMatchObject({ domainCode: "NOT_FOUND" });

    const invalidSessionId = await app.inject({
      method: "GET",
      url: "/api/v1/sessions/not-a-uuid/recovery",
    });
    expect(invalidSessionId.statusCode).toBe(400);

    const sessionRes = await app.inject({
      method: "GET",
      url: sessionUrl,
    });
    expect(sessionRes.statusCode).toBe(200);
    expect(sessionSchema.parse(sessionRes.json())).toMatchObject({ status: "Created", version: 1 });

    const eventsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.events}?worldId=${fixture.worldId}&sessionId=${fixture.sessionId}`,
    });
    expect(eventsRes.statusCode).toBe(200);
    expect(eventListResponseSchema.parse(eventsRes.json()).total).toBe(0);
  });

  it("reports a committed interaction after a post-commit publisher failure and recovers it from storage", async () => {
    const filename = createTempDbPath();
    const storage = await createSqliteStorage({ filename });
    storages.push(storage);
    const published: Event[] = [];
    let failNextPublish = true;
    const publisher: EventPublisher = {
      async publish(events: readonly Event[]): Promise<PublicationReport> {
        if (failNextPublish) {
          failNextPublish = false;
          throw new Error("message broker offline");
        }
        published.push(...events);
        return { delivered: events.length, failed: 0, pending: 0 };
      },
    };
    const runtime = createNarrativeRuntime({ storage, publisher });
    const app = await buildApp({
      config: createConfig(filename),
      logger: false,
      storage,
      runtime,
    });
    apps.push(app);
    const fixture = await createRuntimeApiFixture(app);

    const startFailure = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/start`,
      payload: { expectedVersion: 1 },
    });
    expect(startFailure.statusCode).toBe(500);
    const failureBody = apiErrorResponseSchema.parse(startFailure.json());
    expect(failureBody.error.code).toBe("INTERNAL_ERROR");
    expect(failureBody.error.details).toMatchObject({
      runtimeCode: "EXECUTION_FAILED",
      details: { committed: true, sessionId: fixture.sessionId },
    });
    const failureDetails = failureBody.error.details as {
      readonly details: { readonly eventIds: readonly string[] };
    };
    expect(failureDetails.details.eventIds).toHaveLength(1);
    expect(published).toHaveLength(0);

    const recoveredRes = await app.inject({
      method: "GET",
      url: `/api/v1/sessions/${fixture.sessionId}/recovery`,
    });
    expect(recoveredRes.statusCode).toBe(200);
    const recovered = sessionRecoveryResponseSchema.parse(recoveredRes.json());
    expect(recovered.session).toMatchObject({ status: "Active", version: 2 });
    expect(recovered.events).toHaveLength(1);
    expect(recovered.events[0]).toMatchObject({
      id: failureDetails.details.eventIds[0],
      eventType: "session.started",
      sequence: 1,
    });

    const continueRes = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${fixture.sessionId}/continue`,
      payload: { expectedVersion: 2 },
    });
    expect(continueRes.statusCode).toBe(200);
    const continued = sessionLifecycleResponseSchema.parse(continueRes.json());
    expect(continued.events[0]).toMatchObject({
      eventType: "session.continued",
      sequence: 2,
    });
    expect(continued.publication).toEqual({ delivered: 1, failed: 0, pending: 0 });
    expect(published.map((event) => event.eventType)).toEqual(["session.continued"]);
  });
});
