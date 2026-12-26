import type { Clock, JsonObject, Session } from "@narrative/domain";
import type { ExecutionLimits } from "@narrative/core-runtime";
import { InMemoryEventPublisher, type EventPublisher } from "@narrative/event-system";
import {
  createNarrativeRuntime,
  type ControlModeRegistry,
  type InteractionRegistry,
  type NarrativeRuntimeCoordinator,
} from "../src/index.js";
import {
  createSqliteStorage,
  type Result,
  type SqliteNarrativeStorage,
  type StorageRepositories,
} from "@narrative/storage";

export const TEST_START = "2026-01-01T10:00:00.000Z";

export interface TestClock extends Clock {
  advance(ms: number): void;
  current(): string;
}

/** Monotonic test clock: each read advances by `stepMs` for deterministic ordering. */
export function createTickingClock(start = TEST_START, stepMs = 20): TestClock {
  let current = Date.parse(start);
  return {
    now() {
      const iso = new Date(current).toISOString();
      current += stepMs;
      return iso;
    },
    advance(ms: number) {
      current += ms;
    },
    current() {
      return new Date(current).toISOString();
    },
  };
}

export function unwrap<T>(result: Result<T>): T {
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}

export interface RuntimeFixtureIds {
  readonly universe: string;
  readonly worldA: string;
  readonly worldB: string;
  readonly worldArchived: string;
  readonly storyA: string;
  readonly storyB: string;
  readonly storyArchived: string;
  readonly locations: {
    readonly atA: string;
    readonly toA: string;
    readonly thirdA: string;
    readonly archivedA: string;
    readonly inB: string;
  };
  readonly characters: {
    readonly atA: string;
    readonly nowhereA: string;
    readonly archivedA: string;
    readonly inB: string;
  };
  readonly sessions: {
    readonly created: string;
    readonly active: string;
    readonly paused: string;
    readonly completed: string;
    readonly archived: string;
    readonly archivedWorld: string;
  };
}

export interface RuntimeFixtureOptions {
  readonly clock?: TestClock;
  readonly limits?: ExecutionLimits;
  readonly publisher?: EventPublisher;
  readonly controlModes?: ControlModeRegistry;
  readonly interactions?: InteractionRegistry;
  readonly sessionConfig?: JsonObject;
}

export interface RuntimeFixture {
  readonly storage: SqliteNarrativeStorage;
  readonly repos: StorageRepositories;
  readonly clock: TestClock;
  readonly runtime: NarrativeRuntimeCoordinator;
  readonly publisher: EventPublisher;
  readonly inMemoryPublisher: InMemoryEventPublisher | null;
  readonly ids: RuntimeFixtureIds;
  readonly createSession: (config?: JsonObject) => Promise<Session>;
}

async function createSessionInWorld(
  repos: StorageRepositories,
  storyId: string,
  worldId: string,
  config?: JsonObject,
): Promise<Session> {
  return unwrap(
    await repos.sessions.create({
      storyId,
      worldId,
      ...(config !== undefined ? { config } : {}),
    }),
  );
}

export async function createRuntimeFixture(
  options: RuntimeFixtureOptions = {},
): Promise<RuntimeFixture> {
  const clock = options.clock ?? createTickingClock();
  const storage = createSqliteStorage({ filename: ":memory:", clock });
  const repos = storage.repositories;

  const universe = unwrap(await repos.universes.create({ name: "Runtime Universe" }));
  const worldA = unwrap(
    await repos.worlds.create({ universeId: universe.id, name: "Runtime World A" }),
  );
  const worldB = unwrap(
    await repos.worlds.create({ universeId: universe.id, name: "Runtime World B" }),
  );
  const worldArchived = unwrap(
    await repos.worlds.create({ universeId: universe.id, name: "Runtime Archived World" }),
  );

  const storyA = unwrap(
    await repos.stories.create({
      worldId: worldA.id,
      name: "Runtime Story A",
      status: "in_progress",
    }),
  );
  const storyB = unwrap(
    await repos.stories.create({
      worldId: worldB.id,
      name: "Runtime Story B",
      status: "in_progress",
    }),
  );
  const storyArchived = unwrap(
    await repos.stories.create({
      worldId: worldArchived.id,
      name: "Runtime Story Archived",
      status: "in_progress",
    }),
  );

  const locAtA = unwrap(
    await repos.locations.create({
      worldId: worldA.id,
      name: "Harbor",
      locationType: "settlement",
    }),
  );
  const locToA = unwrap(
    await repos.locations.create({
      worldId: worldA.id,
      name: "Market",
      locationType: "landmark",
    }),
  );
  const locThirdA = unwrap(
    await repos.locations.create({
      worldId: worldA.id,
      name: "Tower",
      locationType: "building",
    }),
  );
  const locArchivedA = unwrap(
    await repos.locations.create({
      worldId: worldA.id,
      name: "Ruins",
      locationType: "building",
    }),
  );
  unwrap(await repos.locations.archive(locArchivedA.id));
  const locInB = unwrap(
    await repos.locations.create({
      worldId: worldB.id,
      name: "Foreign Harbor",
      locationType: "settlement",
    }),
  );

  const charAtA = unwrap(
    await repos.characters.create({
      worldId: worldA.id,
      name: "Aria",
      currentState: { locationId: locAtA.id },
    }),
  );
  const charNowhereA = unwrap(
    await repos.characters.create({
      worldId: worldA.id,
      name: "Wanderer",
    }),
  );
  const charArchivedA = unwrap(
    await repos.characters.create({
      worldId: worldA.id,
      name: "Ghost",
      currentState: { locationId: locAtA.id },
    }),
  );
  unwrap(await repos.characters.archive(charArchivedA.id));
  const charInB = unwrap(
    await repos.characters.create({
      worldId: worldB.id,
      name: "Borin",
      currentState: { locationId: locInB.id },
    }),
  );

  const created = await createSessionInWorld(repos, storyA.id, worldA.id, options.sessionConfig);
  const active = unwrap(
    await repos.sessions.transition((await createSessionInWorld(repos, storyA.id, worldA.id)).id, {
      status: "Active",
      expectedVersion: 1,
    }),
  );
  const pausedBase = await createSessionInWorld(repos, storyA.id, worldA.id);
  const pausedActive = unwrap(
    await repos.sessions.transition(pausedBase.id, { status: "Active", expectedVersion: 1 }),
  );
  const paused = unwrap(
    await repos.sessions.transition(pausedActive.id, { status: "Paused", expectedVersion: 2 }),
  );
  const completedBase = await createSessionInWorld(repos, storyA.id, worldA.id);
  const completedActive = unwrap(
    await repos.sessions.transition(completedBase.id, { status: "Active", expectedVersion: 1 }),
  );
  const completed = unwrap(
    await repos.sessions.transition(completedActive.id, {
      status: "Completed",
      expectedVersion: 2,
    }),
  );
  const archived = unwrap(
    await repos.sessions.transition((await createSessionInWorld(repos, storyA.id, worldA.id)).id, {
      status: "Archived",
      expectedVersion: 1,
    }),
  );
  const archivedWorld = await createSessionInWorld(repos, storyArchived.id, worldArchived.id);
  unwrap(await repos.worlds.archive(worldArchived.id));

  const inMemoryPublisher = options.publisher === undefined ? new InMemoryEventPublisher() : null;
  const publisher = options.publisher ?? inMemoryPublisher;
  if (publisher === null) {
    throw new Error("Publisher setup failed");
  }

  const runtime = createNarrativeRuntime({
    storage,
    clock,
    publisher,
    ...(options.limits !== undefined ? { limits: options.limits } : {}),
    ...(options.controlModes !== undefined ? { controlModes: options.controlModes } : {}),
    ...(options.interactions !== undefined ? { interactions: options.interactions } : {}),
  });

  return {
    storage,
    repos,
    clock,
    runtime,
    publisher,
    inMemoryPublisher,
    ids: {
      universe: universe.id,
      worldA: worldA.id,
      worldB: worldB.id,
      worldArchived: worldArchived.id,
      storyA: storyA.id,
      storyB: storyB.id,
      storyArchived: storyArchived.id,
      locations: {
        atA: locAtA.id,
        toA: locToA.id,
        thirdA: locThirdA.id,
        archivedA: locArchivedA.id,
        inB: locInB.id,
      },
      characters: {
        atA: charAtA.id,
        nowhereA: charNowhereA.id,
        archivedA: charArchivedA.id,
        inB: charInB.id,
      },
      sessions: {
        created: created.id,
        active: active.id,
        paused: paused.id,
        completed: completed.id,
        archived: archived.id,
        archivedWorld: archivedWorld.id,
      },
    },
    createSession: (config?: JsonObject) =>
      createSessionInWorld(repos, storyA.id, worldA.id, config),
  };
}
