import { PGlite } from "@electric-sql/pglite";
import type { Event, JsonObject } from "@narrative/domain";
import { InMemoryEventPublisher } from "@narrative/event-system";
import {
  createPostgresStorageFromClient,
  postgresSchema,
  type NarrativeStorage,
  type PostgresDrizzleLike,
  type PostgresSqlExecutor,
  type StorageRepositories,
} from "@narrative/storage";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it } from "vitest";
import {
  CHARACTER_MOVE_INTERACTION,
  createDefaultInteractionRegistry,
  createNarrativeRuntime,
  type InteractionExecutionOutcome,
  type InteractionHandler,
  type InteractionRegistry,
  type InteractionRuleDecision,
  type NarrativeRuntime,
  type SessionContext,
} from "../src/index.js";
import { TEST_START, unwrap } from "./helpers.js";

const HUMAN = Object.freeze({ kind: "human", id: "pglite-tester" } as const);

class BrokenEventHandler implements InteractionHandler {
  readonly type = "broken.events";
  readonly description = "Test handler that updates an entity before emitting an invalid event.";

  validatePayload(payload: JsonObject): unknown {
    return payload;
  }

  validateEntities(
    _repos: StorageRepositories,
    _state: SessionContext,
    _payload: unknown,
  ): Promise<unknown> {
    return Promise.resolve({});
  }

  evaluateRules(
    _state: SessionContext,
    _payload: unknown,
    _entities: unknown,
  ): InteractionRuleDecision {
    return { allowed: true };
  }

  prepareChanges(
    _state: SessionContext,
    _payload: unknown,
    _entities: unknown,
    _decision: InteractionRuleDecision,
  ): unknown {
    return {};
  }

  async executeOperations(
    repos: StorageRepositories,
    _state: SessionContext,
    payload: unknown,
    _entities: unknown,
    _prepared: unknown,
  ): Promise<InteractionExecutionOutcome> {
    const input = payload as { readonly characterId: string; readonly locationId: string };
    const updated = await repos.characters.update(input.characterId, {
      currentState: { locationId: input.locationId },
      expectedVersion: 2,
    });
    if (!updated.ok) throw updated.error;
    return {
      summary: { broken: true },
      events: [{ eventType: "scene.started" }, { eventType: "missing.event" }],
    };
  }
}

interface EmbeddedFixture {
  readonly storage: NarrativeStorage;
  readonly runtime: NarrativeRuntime;
  readonly interactions: InteractionRegistry;
  readonly repositories: StorageRepositories;
  readonly publisher: InMemoryEventPublisher;
  readonly ids: {
    readonly worldId: string;
    readonly locationAId: string;
    readonly locationBId: string;
    readonly characterId: string;
    readonly sessionId: string;
  };
  readonly close: () => Promise<void>;
}

/**
 * Exercises the runtime against the PostgreSQL adapter SQL using embedded
 * PGlite. This is not a real PostgreSQL server and does not validate network,
 * multi-connection locking or production failover behaviour.
 */
async function createEmbeddedPostgresFixture(): Promise<EmbeddedFixture> {
  const client = new PGlite();
  const db = drizzle(client, { schema: postgresSchema }) as unknown as PostgresDrizzleLike;
  const executor: PostgresSqlExecutor = {
    async exec(sqlText: string): Promise<void> {
      await client.exec(sqlText);
    },
    async query<T = Record<string, unknown>>(
      sqlText: string,
      params?: readonly unknown[],
    ): Promise<{ readonly rows: readonly T[] }> {
      const result = await client.query<T>(sqlText, params ? [...params] : undefined);
      return { rows: result.rows };
    },
  };
  const clock = { now: () => TEST_START };
  const storage = await createPostgresStorageFromClient({
    db,
    executor,
    close: async () => {
      await client.close();
    },
    clock,
  });
  const repositories = storage.repositories;

  const universe = unwrap(await repositories.universes.create({ name: "Embedded Universe" }));
  const world = unwrap(
    await repositories.worlds.create({ universeId: universe.id, name: "Embedded World" }),
  );
  const locationA = unwrap(
    await repositories.locations.create({
      worldId: world.id,
      name: "Location A",
      locationType: "landmark",
    }),
  );
  const locationB = unwrap(
    await repositories.locations.create({
      worldId: world.id,
      name: "Location B",
      locationType: "landmark",
    }),
  );
  const character = unwrap(
    await repositories.characters.create({
      worldId: world.id,
      name: "Embedded Character",
      currentState: { locationId: locationA.id },
    }),
  );
  const story = unwrap(
    await repositories.stories.create({
      worldId: world.id,
      name: "Embedded Story",
      status: "in_progress",
    }),
  );
  const session = unwrap(
    await repositories.sessions.create({ storyId: story.id, worldId: world.id }),
  );
  const interactions = createDefaultInteractionRegistry();
  interactions.register(new BrokenEventHandler());
  const publisher = new InMemoryEventPublisher();
  const runtime = createNarrativeRuntime({ storage, publisher, clock, interactions });

  return {
    storage,
    runtime,
    interactions,
    repositories,
    publisher,
    ids: {
      worldId: world.id,
      locationAId: locationA.id,
      locationBId: locationB.id,
      characterId: character.id,
      sessionId: session.id,
    },
    close: () => storage.close(),
  };
}

describe("narrative runtime on the PostgreSQL adapter (embedded PGlite, not a real server)", () => {
  it("commits state and sequenced events atomically and rolls back failed entity and event writes", async () => {
    const fixture = await createEmbeddedPostgresFixture();
    const { runtime, repositories, publisher, ids } = fixture;
    const deliveries: Event[] = [];
    publisher.subscribe((event) => {
      deliveries.push(event);
    });

    try {
      const started = await runtime.executeLifecycle({
        sessionId: ids.sessionId,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      });
      expect(started.session).toMatchObject({ status: "Active", version: 2 });
      expect(started.events[0]).toMatchObject({ eventType: "session.started", sequence: 1 });
      expect(started.publication).toEqual({ delivered: 1, failed: 0, pending: 0 });

      const moved = await runtime.executeInteraction({
        sessionId: ids.sessionId,
        type: CHARACTER_MOVE_INTERACTION,
        payload: {
          characterId: ids.characterId,
          locationId: ids.locationBId,
          expectedVersion: 1,
        },
        actor: HUMAN,
        idempotencyKey: "pglite-move-1",
      });
      expect(moved.replayed).toBe(false);
      expect(moved.events.map((event) => event.eventType)).toEqual([
        "character.moved",
        "interaction.applied",
      ]);
      expect(moved.events.map((event) => event.sequence)).toEqual([2, 3]);
      expect(moved.events[1]?.causedByEventId).toBe(moved.events[0]?.id);
      expect(moved.publication).toEqual({ delivered: 2, failed: 0, pending: 0 });
      expect(unwrap(await repositories.characters.getById(ids.characterId))).toMatchObject({
        version: 2,
        currentState: { locationId: ids.locationBId },
      });

      const replay = await runtime.executeInteraction({
        sessionId: ids.sessionId,
        type: CHARACTER_MOVE_INTERACTION,
        payload: {
          characterId: ids.characterId,
          locationId: ids.locationBId,
          expectedVersion: 1,
        },
        actor: HUMAN,
        idempotencyKey: "pglite-move-1",
      });
      expect(replay.replayed).toBe(true);
      expect(replay.events).toHaveLength(1);
      expect(replay.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });

      // Stale expectedVersion reaches the repository write and must roll back cleanly.
      await expect(
        runtime.executeInteraction({
          sessionId: ids.sessionId,
          type: CHARACTER_MOVE_INTERACTION,
          payload: {
            characterId: ids.characterId,
            locationId: ids.locationAId,
            expectedVersion: 1,
          },
          actor: HUMAN,
        }),
      ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });

      // A handler-issued invalid event also rolls back its earlier entity update.
      await expect(
        runtime.executeInteraction({
          sessionId: ids.sessionId,
          type: "broken.events",
          payload: { characterId: ids.characterId, locationId: ids.locationAId },
          actor: HUMAN,
        }),
      ).rejects.toMatchObject({ name: "DomainError", code: "VALIDATION_ERROR" });

      const characterAfterFailures = unwrap(await repositories.characters.getById(ids.characterId));
      expect(characterAfterFailures).toMatchObject({
        version: 2,
        currentState: { locationId: ids.locationBId },
      });

      const recovered = await runtime.recoverSession(ids.sessionId);
      expect(recovered.events.map((event) => event.sequence)).toEqual([1, 2, 3]);
      expect(recovered.nextSequence).toBe(4);
      expect(recovered.sequenceContiguous).toBe(true);
      expect(recovered.unsequencedEventCount).toBe(0);
      expect(recovered.consistent).toBe(true);
      expect(deliveries.map((event) => event.sequence)).toEqual([1, 2, 3]);

      const listed = await repositories.events.list({
        worldId: ids.worldId,
        sessionId: ids.sessionId,
      });
      expect(listed).toMatchObject({ ok: true, value: { total: 3 } });
    } finally {
      await fixture.close();
    }
  });
});
