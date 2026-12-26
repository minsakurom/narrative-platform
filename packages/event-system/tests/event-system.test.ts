import { generateEntityId, type Event } from "@narrative/domain";
import {
  createSqliteStorage,
  type SqliteNarrativeStorage,
  type StorageRepositories,
} from "@narrative/storage";
import { afterEach, describe, expect, it } from "vitest";
import {
  InMemoryEventPublisher,
  TransactionalEventRecorder,
  assertWritableEventPayload,
  findEventWithPayloadField,
  isRegisteredEvent,
  isSupportedEventContract,
  listAllEvents,
  normalizeEventDraft,
  replayEvents,
  supportedEventVersions,
} from "../src/index.js";

const T1 = "2026-01-01T10:00:00.000Z";

function advancingClock(start = T1, stepMs = 1000) {
  let current = Date.parse(start);
  return {
    now() {
      const value = new Date(current).toISOString();
      current += stepMs;
      return value;
    },
  };
}

interface Fixture {
  readonly storage: SqliteNarrativeStorage;
  readonly worldA: string;
  readonly worldB: string;
  readonly sessionA: string;
  readonly sessionA2: string;
  readonly sessionB: string;
}

const storages: SqliteNarrativeStorage[] = [];

async function createFixture(): Promise<Fixture> {
  const storage = createSqliteStorage({ filename: ":memory:", clock: advancingClock() });
  storages.push(storage);
  const repos = storage.repositories;

  const universe = await repos.universes.create({ name: "Event System U" });
  if (!universe.ok) throw universe.error;
  const worldA = await repos.worlds.create({ universeId: universe.value.id, name: "World A" });
  const worldB = await repos.worlds.create({ universeId: universe.value.id, name: "World B" });
  if (!worldA.ok || !worldB.ok) throw new Error("world setup failed");

  const storyA = await repos.stories.create({
    worldId: worldA.value.id,
    name: "Story A",
    status: "in_progress",
  });
  const storyA2 = await repos.stories.create({
    worldId: worldA.value.id,
    name: "Story A2",
    status: "in_progress",
  });
  const storyB = await repos.stories.create({
    worldId: worldB.value.id,
    name: "Story B",
    status: "in_progress",
  });
  if (!storyA.ok || !storyA2.ok || !storyB.ok) throw new Error("story setup failed");

  const sessionA = await repos.sessions.create({
    storyId: storyA.value.id,
    worldId: worldA.value.id,
  });
  const sessionA2 = await repos.sessions.create({
    storyId: storyA2.value.id,
    worldId: worldA.value.id,
  });
  const sessionB = await repos.sessions.create({
    storyId: storyB.value.id,
    worldId: worldB.value.id,
  });
  if (!sessionA.ok || !sessionA2.ok || !sessionB.ok) throw new Error("session setup failed");

  return {
    storage,
    worldA: worldA.value.id,
    worldB: worldB.value.id,
    sessionA: sessionA.value.id,
    sessionA2: sessionA2.value.id,
    sessionB: sessionB.value.id,
  };
}

async function expectDomainCode(promise: Promise<unknown>, code: string): Promise<void> {
  try {
    await promise;
  } catch (error) {
    expect(error).toMatchObject({ name: "DomainError", code });
    return;
  }
  throw new Error(`Expected DomainError(${code})`);
}

function expectThrowCode(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (error) {
    expect(error).toMatchObject({ name: "DomainError", code });
    return;
  }
  throw new Error(`Expected DomainError(${code})`);
}

afterEach(async () => {
  await Promise.all(storages.splice(0).map((storage) => storage.close()));
});

describe("transactional event recorder and contract registry", () => {
  it("validates payload contracts before append and exposes supported versions", () => {
    expect(supportedEventVersions("session.paused")).toEqual([1]);
    expect(supportedEventVersions("character.moved")).toEqual([1]);
    expect(supportedEventVersions("missing.type")).toEqual([]);
    expect(isSupportedEventContract("session.paused", 1)).toBe(true);
    expect(isSupportedEventContract("session.paused", 2)).toBe(false);
    expect(isRegisteredEvent({ eventType: "session.paused", schemaVersion: 1 })).toBe(true);
    expect(isRegisteredEvent({ eventType: "session.paused", schemaVersion: 2 })).toBe(false);
    expect(isRegisteredEvent({ eventType: "legacy.event", schemaVersion: 1 })).toBe(false);

    assertWritableEventPayload("session.paused", 1, { reason: "ok" });
    expectThrowCode(
      () => assertWritableEventPayload("session.paused", 1, { reason: 7 }),
      "VALIDATION_ERROR",
    );
    expectThrowCode(
      () => assertWritableEventPayload("session.paused", 2, { reason: "ok" }),
      "VALIDATION_ERROR",
    );
    expectThrowCode(() => assertWritableEventPayload("missing.type", 1, {}), "VALIDATION_ERROR");
  });

  it("normalizes drafts with defaults and rejects invalid payloads early", () => {
    const clock = { now: () => T1 };
    expect(
      normalizeEventDraft(
        {
          worldId: "01945000-0000-7000-8000-000000000001",
          eventType: "world.created",
        },
        clock,
      ),
    ).toEqual({
      worldId: "01945000-0000-7000-8000-000000000001",
      eventType: "world.created",
      payload: {},
      occurredAt: T1,
      schemaVersion: 1,
    });
    expect(
      normalizeEventDraft(
        {
          worldId: "01945000-0000-7000-8000-000000000001",
          sessionId: null,
          eventType: "session.paused",
          payload: { reason: "rest" },
          occurredAt: "2026-02-01T00:00:00.000Z",
          causedByEventId: null,
          schemaVersion: 1,
        },
        clock,
      ),
    ).toEqual({
      worldId: "01945000-0000-7000-8000-000000000001",
      sessionId: null,
      eventType: "session.paused",
      payload: { reason: "rest" },
      occurredAt: "2026-02-01T00:00:00.000Z",
      schemaVersion: 1,
      causedByEventId: null,
    });
    expectThrowCode(
      () =>
        normalizeEventDraft(
          {
            worldId: "01945000-0000-7000-8000-000000000001",
            eventType: "session.continued",
            payload: { note: 4 },
          },
          clock,
        ),
      "VALIDATION_ERROR",
    );
    expectThrowCode(
      () =>
        normalizeEventDraft(
          {
            worldId: "01945000-0000-7000-8000-000000000001",
            eventType: "world.created",
            schemaVersion: 9,
          },
          clock,
        ),
      "VALIDATION_ERROR",
    );
  });

  it("records events transactionally with per-aggregate sequences and causal links", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const repos = fixture.storage.repositories;

    const worldCreated = await repos.events.append({
      worldId: fixture.worldA,
      eventType: "world.created",
      occurredAt: T1,
    });
    if (!worldCreated.ok) throw worldCreated.error;
    expect(worldCreated.value.sequence).toBe(1);
    expect(worldCreated.value.causedByEventId).toBeNull();

    await fixture.storage.transaction(async (tx) => {
      const sceneStarted = await recorder.record(tx, {
        worldId: fixture.worldA,
        eventType: "scene.started",
        causedByEventId: worldCreated.value.id,
      });
      expect(sceneStarted.sequence).toBe(2);
      expect(sceneStarted.causedByEventId).toBe(worldCreated.value.id);

      const otherWorld = await recorder.record(tx, {
        worldId: fixture.worldB,
        eventType: "world.created",
      });
      expect(otherWorld.sequence).toBe(1);

      const sessionStarted = await recorder.record(tx, {
        worldId: fixture.worldA,
        sessionId: fixture.sessionA,
        eventType: "session.started",
      });
      expect(sessionStarted.sequence).toBe(1);
      expect(sessionStarted.causedByEventId).toBeNull();

      const continued = await recorder.record(tx, {
        worldId: fixture.worldA,
        sessionId: fixture.sessionA,
        eventType: "session.continued",
        payload: { note: "next beat" },
        causedByEventId: sessionStarted.id,
      });
      expect(continued.sequence).toBe(2);
      expect(continued.causedByEventId).toBe(sessionStarted.id);

      const otherSession = await recorder.record(tx, {
        worldId: fixture.worldA,
        sessionId: fixture.sessionA2,
        eventType: "session.started",
      });
      expect(otherSession.sequence).toBe(1);
    });

    const all = await listAllEvents(repos, {
      worldId: fixture.worldA,
      sessionId: fixture.sessionA,
    });
    expect(all.map((event) => event.sequence).sort()).toEqual([1, 2]);
    const allWorld = await listAllEvents(repos, { worldId: fixture.worldB });
    expect(allWorld).toHaveLength(1);
    expect(allWorld[0]?.sequence).toBe(1);
  });

  it("rejects invalid causal references on append", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const repos = fixture.storage.repositories;

    const worldEvent = await repos.events.append({
      worldId: fixture.worldA,
      eventType: "world.created",
      occurredAt: T1,
    });
    const otherWorldEvent = await repos.events.append({
      worldId: fixture.worldB,
      eventType: "world.created",
      occurredAt: T1,
    });
    const sessionEvent = await repos.events.append({
      worldId: fixture.worldA,
      sessionId: fixture.sessionA,
      eventType: "session.started",
      occurredAt: T1,
    });
    if (!worldEvent.ok || !otherWorldEvent.ok || !sessionEvent.ok) {
      throw new Error("setup events failed");
    }

    await expectDomainCode(
      recorder.record(repos, {
        worldId: fixture.worldA,
        eventType: "scene.started",
        causedByEventId: generateEntityId(),
      }),
      "INVALID_REFERENCE",
    );
    await expectDomainCode(
      recorder.record(repos, {
        worldId: fixture.worldA,
        eventType: "scene.started",
        causedByEventId: otherWorldEvent.value.id,
      }),
      "INVALID_REFERENCE",
    );
    await expectDomainCode(
      recorder.record(repos, {
        worldId: fixture.worldA,
        sessionId: fixture.sessionA,
        eventType: "session.continued",
        causedByEventId: worldEvent.value.id,
      }),
      "INVALID_REFERENCE",
    );
    await expectDomainCode(
      recorder.record(repos, {
        worldId: fixture.worldA,
        sessionId: fixture.sessionA2,
        eventType: "session.started",
        causedByEventId: sessionEvent.value.id,
      }),
      "INVALID_REFERENCE",
    );
    await expectDomainCode(
      recorder.record(repos, {
        worldId: fixture.worldA,
        eventType: "scene.started",
        causedByEventId: sessionEvent.value.id,
      }),
      "INVALID_REFERENCE",
    );
  });

  it("rolls back recorded events and leaves no sequence gaps after failures", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const repos = fixture.storage.repositories;

    await expect(
      fixture.storage.transaction(async (tx) => {
        const drafts = [
          { worldId: fixture.worldA, eventType: "world.created" },
          { worldId: fixture.worldA, eventType: "missing.event" },
        ];
        const first = await recorder.record(tx, drafts[0]!);
        expect(first.sequence).toBe(1);
        await recorder.record(tx, drafts[1]!);
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const afterFailure = await listAllEvents(repos, { worldId: fixture.worldA });
    expect(afterFailure).toHaveLength(0);

    const committed = await recorder.record(repos, {
      worldId: fixture.worldA,
      eventType: "world.created",
    });
    expect(committed.sequence).toBe(1);

    await expect(
      fixture.storage.transaction(async (tx) => {
        await recorder.record(tx, { worldId: fixture.worldA, eventType: "scene.started" });
        throw new Error("rollback after valid event");
      }),
    ).rejects.toThrow("rollback after valid event");

    const finalEvents = await listAllEvents(repos, { worldId: fixture.worldA });
    expect(finalEvents.map((event) => event.sequence)).toEqual([1]);
  });
});

describe("historical compatibility and log queries", () => {
  it("reads legacy unsequenced rows unchanged while new events start at sequence 1", async () => {
    const fixture = await createFixture();
    const storage = fixture.storage;
    const recorder = new TransactionalEventRecorder(advancingClock());

    const legacyOne = generateEntityId();
    const legacyTwo = generateEntityId();
    const insert = storage.sqlite.prepare(
      "INSERT INTO events (id, world_id, event_type, payload_json, occurred_at, recorded_at, related_entities_json, session_id, schema_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    insert.run(
      legacyOne,
      fixture.worldA,
      "legacy.event",
      JSON.stringify({ untouched: true }),
      T1,
      T1,
      "[]",
      null,
      1,
    );
    insert.run(
      legacyTwo,
      fixture.worldA,
      "legacy.event",
      JSON.stringify({ untouched: 2 }),
      T1,
      T1,
      "[]",
      null,
      1,
    );

    const loaded = await storage.repositories.events.getById(legacyOne);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.value.sequence).toBe(0);
    expect(loaded.value.causedByEventId).toBeNull();
    expect(loaded.value.payload).toEqual({ untouched: true });
    expect(isRegisteredEvent(loaded.value)).toBe(false);

    const legacyEvents = await listAllEvents(storage.repositories, { worldId: fixture.worldA });
    expect(legacyEvents).toHaveLength(2);
    expect(legacyEvents.every((event) => event.sequence === 0)).toBe(true);

    const fresh = await recorder.record(storage.repositories, {
      worldId: fixture.worldA,
      eventType: "world.created",
    });
    expect(fresh.sequence).toBe(1);
    expect(fresh.causedByEventId).toBeNull();
  });

  it("finds events by payload field and replays the committed log", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const repos: StorageRepositories = fixture.storage.repositories;

    const paused = await recorder.record(repos, {
      worldId: fixture.worldA,
      sessionId: fixture.sessionA,
      eventType: "session.paused",
      payload: { reason: "intermission" },
    });
    const resumed = await recorder.record(repos, {
      worldId: fixture.worldA,
      sessionId: fixture.sessionA,
      eventType: "session.resumed",
      causedByEventId: paused.id,
    });
    const other = await recorder.record(repos, {
      worldId: fixture.worldA,
      sessionId: fixture.sessionA2,
      eventType: "session.paused",
      payload: { reason: "intermission" },
    });

    const found = await findEventWithPayloadField(
      repos,
      { worldId: fixture.worldA, sessionId: fixture.sessionA },
      "reason",
      "intermission",
    );
    expect(found?.id).toBe(paused.id);

    const replayed: Event[] = [];
    const result = await replayEvents(
      repos,
      { worldId: fixture.worldA, sessionId: fixture.sessionA },
      (event) => {
        replayed.push(event);
      },
    );
    expect(result.replayed).toBe(2);
    expect(replayed.map((event) => event.id).sort()).toEqual([paused.id, resumed.id].sort());
    expect(resumed.causedByEventId).toBe(paused.id);
    expect(other.sequence).toBe(1);
  });
});

describe("post-commit publication", () => {
  it("reports deliveries and failures, retains pending notifications, and retries", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const publisher = new InMemoryEventPublisher();
    const eventOne = await recorder.record(fixture.storage.repositories, {
      worldId: fixture.worldA,
      eventType: "world.created",
    });
    const eventTwo = await recorder.record(fixture.storage.repositories, {
      worldId: fixture.worldA,
      eventType: "scene.started",
      causedByEventId: eventOne.id,
    });

    const healthy: string[] = [];
    publisher.subscribe((event) => {
      healthy.push(event.id);
    });
    let shouldFail = true;
    const flaky: string[] = [];
    publisher.subscribe((event) => {
      if (shouldFail) throw new Error("subscriber unavailable");
      flaky.push(event.id);
    });
    expect(publisher.subscriberCount()).toBe(2);

    const report = await publisher.publish([eventOne, eventTwo]);
    expect(report).toEqual({ delivered: 2, failed: 2, pending: 2 });
    expect(healthy).toEqual([eventOne.id, eventTwo.id]);
    expect(flaky).toEqual([]);
    expect(publisher.pendingCount()).toBe(2);
    const failures = publisher.pendingFailures();
    expect(failures).toHaveLength(2);
    expect(failures.every((failure) => failure.attempts === 1)).toBe(true);
    expect(failures.map((failure) => failure.eventId)).toEqual([eventOne.id, eventTwo.id]);
    expect(failures[0]?.error).toBeInstanceOf(Error);

    shouldFail = false;
    const retried = await publisher.retryPending();
    expect(retried).toEqual({ delivered: 2, failed: 0, pending: 0 });
    expect(flaky).toEqual([eventOne.id, eventTwo.id]);
    expect(publisher.pendingCount()).toBe(0);
    expect(publisher.pendingFailures()).toEqual([]);
  });

  it("keeps existing pending failures when a later publish succeeds", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const publisher = new InMemoryEventPublisher();
    let fail = true;
    publisher.subscribe(() => {
      if (fail) throw new Error("down");
    });
    const first = await recorder.record(fixture.storage.repositories, {
      worldId: fixture.worldA,
      eventType: "world.created",
    });
    const second = await recorder.record(fixture.storage.repositories, {
      worldId: fixture.worldA,
      eventType: "scene.started",
    });

    expect(await publisher.publish([first])).toEqual({ delivered: 0, failed: 1, pending: 1 });
    fail = false;
    expect(await publisher.publish([second])).toEqual({ delivered: 1, failed: 0, pending: 1 });
    expect(publisher.pendingFailures().map((failure) => failure.eventId)).toEqual([first.id]);
  });

  it("tracks failed attempts across repeated retries and ignores unsubscribed targets", async () => {
    const fixture = await createFixture();
    const recorder = new TransactionalEventRecorder(advancingClock());
    const publisher = new InMemoryEventPublisher();
    publisher.subscribe(() => {
      throw new Error("still down");
    });
    const event = await recorder.record(fixture.storage.repositories, {
      worldId: fixture.worldA,
      eventType: "world.created",
    });
    expect(await publisher.publish([event])).toEqual({ delivered: 0, failed: 1, pending: 1 });
    expect(await publisher.retryPending()).toEqual({ delivered: 0, failed: 1, pending: 1 });
    expect(publisher.pendingFailures()[0]?.attempts).toBe(2);

    const secondPublisher = new InMemoryEventPublisher();
    const unsubscribe = secondPublisher.subscribe(() => {
      throw new Error("nope");
    });
    expect(await secondPublisher.publish([event])).toEqual({
      delivered: 0,
      failed: 1,
      pending: 1,
    });
    unsubscribe();
    expect(await secondPublisher.retryPending()).toEqual({
      delivered: 0,
      failed: 0,
      pending: 0,
    });
  });

  it("publishes empty batches without side effects", async () => {
    const publisher = new InMemoryEventPublisher();
    let called = 0;
    publisher.subscribe(() => {
      called += 1;
    });
    expect(await publisher.publish([])).toEqual({ delivered: 0, failed: 0, pending: 0 });
    expect(called).toBe(0);
  });
});
