import { RuntimeError } from "@narrative/core-runtime";
import { DomainError, generateEntityId, type Event, type JsonObject } from "@narrative/domain";
import {
  createNarrativeRuntime,
  createRuntimeServices,
  CHARACTER_MOVE_INTERACTION,
  ControlModeRegistry,
  CONTROL_MODES_SERVICE,
  createDefaultInteractionRegistry,
  EVENT_PUBLISHER_SERVICE,
  EVENT_RECORDER_SERVICE,
  INTERACTIONS_SERVICE,
  type ControlMode,
  type InteractionEventDraft,
  type InteractionExecutionOutcome,
  type InteractionHandler,
  type InteractionRuleDecision,
  type SessionContext,
} from "../src/index.js";
import { InMemoryEventPublisher, type PublicationReport } from "@narrative/event-system";
import type { NarrativeStorage, StorageRepositories } from "@narrative/storage";
import { afterEach, describe, expect, it } from "vitest";
import {
  TEST_START,
  createRuntimeFixture,
  createTickingClock,
  unwrap,
  type RuntimeFixture,
  type RuntimeFixtureOptions,
} from "./helpers.js";

const LIFECYCLE_STAGES = [
  "resolve-context",
  "identify-session-world",
  "authorize-control-mode",
  "plan-transition",
  "execute-transition",
  "record-events",
  "commit",
  "publish",
];

const INTERACTION_STAGES = [
  "validate",
  "resolve-context",
  "identify-session-world",
  "authorize-control-mode",
  "idempotency-check",
  "validate-entities",
  "evaluate-rules",
  "prepare-changes",
  "execute-operations",
  "record-events",
  "commit",
  "publish",
];

const HUMAN = Object.freeze({ kind: "human", id: "tester" } as const);
const AI = Object.freeze({ kind: "ai", id: "autopilot" } as const);
const SIMULATION = Object.freeze({ kind: "simulation", id: "sim" } as const);
const SYSTEM = Object.freeze({ kind: "system", id: "scheduler" } as const);
const COMMAND_ID_1 = "01945000-0000-7000-8000-000000000101";
const COMMAND_ID_2 = "01945000-0000-7000-8000-000000000102";
const COMMAND_ID_3 = "01945000-0000-7000-8000-000000000103";

const storages: NarrativeStorage[] = [];

async function setup(options: RuntimeFixtureOptions = {}): Promise<RuntimeFixture> {
  const fixture = await createRuntimeFixture(options);
  storages.push(fixture.storage);
  return fixture;
}

function expectRuntimeThrow(fn: () => unknown, code: RuntimeError["code"]): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RuntimeError);
    expect((error as RuntimeError).code).toBe(code);
    return;
  }
  throw new Error(`Expected RuntimeError(${code})`);
}

class ThrowingPublisher {
  readonly calls: (readonly Event[])[] = [];

  async publish(events: readonly Event[]): Promise<PublicationReport> {
    this.calls.push([...events]);
    throw new Error("broker offline");
  }
}

class WaitHandler implements InteractionHandler {
  readonly type = "character.wait";
  readonly description = "Test handler that emits no domain events.";

  validatePayload(payload: JsonObject): unknown {
    if (Object.keys(payload).some((key) => key !== "turns")) {
      throw new Error("unexpected wait payload field");
    }
    return {};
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

  executeOperations(
    _repos: StorageRepositories,
    _state: SessionContext,
    _payload: unknown,
    _entities: unknown,
    _prepared: unknown,
  ): Promise<InteractionExecutionOutcome> {
    return Promise.resolve({ summary: { waited: true }, events: [] });
  }
}

const RITUAL_CHARACTER_ID = "01945000-0000-7000-8000-0000000000aa";

class RitualHandler implements InteractionHandler {
  readonly type = "ritual.cast";
  readonly description = "Test handler emitting two causally chained domain events.";

  validatePayload(_payload: JsonObject): unknown {
    return {};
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

  executeOperations(
    _repos: StorageRepositories,
    _state: SessionContext,
    _payload: unknown,
    _entities: unknown,
    _prepared: unknown,
  ): Promise<InteractionExecutionOutcome> {
    const events: readonly InteractionEventDraft[] = [
      {
        eventType: "scene.started",
        payload: {},
        relatedEntities: [{ entityType: "character", entityId: RITUAL_CHARACTER_ID }],
      },
      {
        eventType: "character.oath_spoken",
        payload: { ideal: 7 },
        relatedEntities: [{ entityType: "character", entityId: RITUAL_CHARACTER_ID }],
      },
    ];
    return Promise.resolve({ summary: { ritual: true }, events });
  }
}

class BadEventHandler implements InteractionHandler {
  readonly type = "broken.events";
  readonly description = "Test handler mutating an entity before an invalid event draft.";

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
    const move = payload as { characterId: string; locationId: string };
    const update = await repos.characters.update(move.characterId, {
      currentState: { locationId: move.locationId },
      expectedVersion: 1,
    });
    if (!update.ok) throw update.error;
    return {
      summary: { broken: true },
      events: [{ eventType: "scene.started" }, { eventType: "missing.event" }],
    };
  }
}

afterEach(async () => {
  await Promise.all(storages.splice(0).map((storage) => storage.close()));
});

describe("narrative runtime session lifecycle", () => {
  it("runs start, continue, pause, resume, finish and archive with coherent events and publication", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    const unsubscribe = fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    try {
      const startedResult = await runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
        commandId: COMMAND_ID_1,
      });
      expect(startedResult.session.status).toBe("Active");
      expect(startedResult.session.version).toBe(2);
      expect(startedResult.session.startedAt).not.toBeNull();
      expect(startedResult.execution).toMatchObject({
        commandId: COMMAND_ID_1,
        commandType: "session.start",
        status: "completed",
        controlMode: "manual",
        stages: LIFECYCLE_STAGES,
        startedAt: expect.any(String),
        completedAt: expect.any(String),
      });
      expect(startedResult.publication).toEqual({ delivered: 1, failed: 0, pending: 0 });
      expect(startedResult.events).toHaveLength(1);
      const started = startedResult.events[0]!;
      expect(started).toMatchObject({
        worldId: ids.worldA,
        sessionId: ids.sessions.created,
        eventType: "session.started",
        payload: {},
        schemaVersion: 1,
        sequence: 1,
        causedByEventId: null,
        relatedEntities: [{ entityType: "session", entityId: ids.sessions.created }],
      });
      expect(deliveries.map((event) => event.id)).toEqual([started.id]);

      const continueResult = await runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "continue",
        expectedVersion: 2,
        actor: HUMAN,
        note: "  next beat  ",
        commandId: COMMAND_ID_2,
      });
      expect(continueResult.session.status).toBe("Active");
      expect(continueResult.session.version).toBe(2);
      expect(continueResult.execution.commandType).toBe("session.continue");
      expect(continueResult.events).toHaveLength(1);
      const continued = continueResult.events[0]!;
      expect(continued).toMatchObject({
        eventType: "session.continued",
        payload: { note: "next beat" },
        sequence: 2,
        causedByEventId: null,
      });
      expect(continueResult.publication).toEqual({ delivered: 1, failed: 0, pending: 0 });

      const pauseResult = await runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "pause",
        expectedVersion: 2,
        actor: HUMAN,
        reason: "  intermission  ",
      });
      expect(pauseResult.session.status).toBe("Paused");
      expect(pauseResult.session.version).toBe(3);
      expect(pauseResult.events[0]).toMatchObject({
        eventType: "session.paused",
        payload: { reason: "intermission" },
        sequence: 3,
      });

      const resumeResult = await runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "resume",
        expectedVersion: 3,
        actor: SYSTEM,
      });
      expect(resumeResult.session.status).toBe("Active");
      expect(resumeResult.session.version).toBe(4);
      expect(resumeResult.events[0]).toMatchObject({
        eventType: "session.resumed",
        payload: {},
        sequence: 4,
      });

      const finishResult = await runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "finish",
        expectedVersion: 4,
        actor: HUMAN,
      });
      expect(finishResult.session.status).toBe("Completed");
      expect(finishResult.session.version).toBe(5);
      expect(finishResult.events[0]).toMatchObject({
        eventType: "session.completed",
        payload: {},
        sequence: 5,
      });

      const archiveResult = await runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "archive",
        expectedVersion: 5,
        actor: HUMAN,
      });
      expect(archiveResult.session.status).toBe("Archived");
      expect(archiveResult.session.version).toBe(6);
      expect(archiveResult.events[0]).toMatchObject({
        eventType: "session.archived",
        payload: {},
        sequence: 6,
      });

      expect(deliveries).toHaveLength(6);
      expect(deliveries.map((event) => event.eventType)).toEqual([
        "session.started",
        "session.continued",
        "session.paused",
        "session.resumed",
        "session.completed",
        "session.archived",
      ]);

      const recovered = await runtime.recoverSession(ids.sessions.created);
      expect(recovered.session.status).toBe("Archived");
      expect(recovered.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(recovered.nextSequence).toBe(7);
      expect(recovered.unsequencedEventCount).toBe(0);
      expect(recovered.sequenceContiguous).toBe(true);
      expect(recovered.consistent).toBe(true);
      expect(recovered.notes).toHaveLength(1);
      expect(recovered.notes[0]).toContain("Archived");
    } finally {
      unsubscribe();
    }
  });

  it("archives a Created session directly and lets sessions with legacy mode config run under manual", async () => {
    const fixture = await setup({ sessionConfig: { mode: "shared_control" } });
    const archiveResult = await fixture.runtime.executeLifecycle({
      sessionId: fixture.ids.sessions.created,
      action: "archive",
      expectedVersion: 1,
      actor: HUMAN,
    });
    expect(archiveResult.session.status).toBe("Archived");
    expect(archiveResult.session.version).toBe(2);
    expect(archiveResult.events[0]).toMatchObject({
      eventType: "session.archived",
      payload: {},
      sequence: 1,
    });

    const configured = await fixture.createSession({
      mode: "shared_control",
      controlMode: "manual",
    });
    const started = await fixture.runtime.executeLifecycle({
      sessionId: configured.id,
      action: "start",
      expectedVersion: 1,
      actor: HUMAN,
    });
    expect(started.session.status).toBe("Active");
    expect(started.execution.controlMode).toBe("manual");
  });

  it("rejects invalid transitions repeatedly without writes or publication", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    const cases = [
      { sessionId: ids.sessions.active, action: "start" as const },
      { sessionId: ids.sessions.paused, action: "start" as const },
      { sessionId: ids.sessions.created, action: "pause" as const },
      { sessionId: ids.sessions.created, action: "finish" as const },
      { sessionId: ids.sessions.created, action: "resume" as const },
      { sessionId: ids.sessions.created, action: "continue" as const },
      { sessionId: ids.sessions.paused, action: "continue" as const },
      { sessionId: ids.sessions.active, action: "resume" as const },
      { sessionId: ids.sessions.completed, action: "resume" as const },
      { sessionId: ids.sessions.archived, action: "start" as const },
    ];

    for (const request of cases) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        await expect(runtime.executeLifecycle({ ...request, actor: HUMAN })).rejects.toMatchObject({
          name: "DomainError",
          code: "INVALID_TRANSITION",
        });
      }
    }

    const created = unwrap(await fixture.repos.sessions.getById(ids.sessions.created));
    expect(created.status).toBe("Created");
    expect(created.version).toBe(1);
    expect(await fixture.repos.events.list({ worldId: ids.worldA })).toMatchObject({
      ok: true,
      value: { total: 0, items: [] },
    });
    expect(deliveries).toHaveLength(0);
  });

  it("rejects stale versions and malformed lifecycle commands without side effects", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        expectedVersion: 2,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.active,
        action: "continue",
        expectedVersion: 1,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        expectedVersion: 0,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        note: "not allowed for start",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        reason: "not allowed for start",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "pause",
        note: "note belongs to continue",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.active,
        action: "continue",
        reason: "reason belongs to pause",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: "not-a-uuid",
        action: "start",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        commandId: "not-a-uuid",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: generateEntityId(),
        action: "start",
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "NOT_FOUND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "teleport" as never,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        actor: { kind: "alien", id: "x" } as never,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });

    const created = unwrap(await fixture.repos.sessions.getById(ids.sessions.created));
    expect(created.status).toBe("Created");
    expect(created.version).toBe(1);
    const active = unwrap(await fixture.repos.sessions.getById(ids.sessions.active));
    expect(active.status).toBe("Active");
    expect(active.version).toBe(2);
    expect(deliveries).toHaveLength(0);
    expect(await fixture.repos.events.list({ worldId: ids.worldA })).toMatchObject({
      ok: true,
      value: { total: 0 },
    });
  });

  it("enforces stage budgets and deadlines before committing any state", async () => {
    const stageLimited = await setup({ limits: { maxStages: 3, timeoutMs: 100_000 } });
    await expect(
      stageLimited.runtime.executeLifecycle({
        sessionId: stageLimited.ids.sessions.created,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "EXECUTION_LIMIT_EXCEEDED" });
    const unchanged = unwrap(
      await stageLimited.repos.sessions.getById(stageLimited.ids.sessions.created),
    );
    expect(unchanged.status).toBe("Created");
    expect(unchanged.version).toBe(1);
    expect(
      await stageLimited.repos.events.list({ worldId: stageLimited.ids.worldA }),
    ).toMatchObject({ ok: true, value: { total: 0 } });

    const timeLimited = await setup({ limits: { maxStages: 64, timeoutMs: 1 } });
    await expect(
      timeLimited.runtime.executeLifecycle({
        sessionId: timeLimited.ids.sessions.created,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "EXECUTION_LIMIT_EXCEEDED" });
    const stillCreated = unwrap(
      await timeLimited.repos.sessions.getById(timeLimited.ids.sessions.created),
    );
    expect(stillCreated.status).toBe("Created");
    expect(await timeLimited.repos.events.list({ worldId: timeLimited.ids.worldA })).toMatchObject({
      ok: true,
      value: { total: 0 },
    });
  });
});

describe("control modes and runtime services", () => {
  it("denies ai and simulation actors under manual mode and rejects unsupported modes", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    for (const actor of [AI, SIMULATION]) {
      await expect(
        runtime.executeLifecycle({
          sessionId: ids.sessions.created,
          action: "start",
          actor,
        }),
      ).rejects.toMatchObject({ name: "RuntimeError", code: "CONTROL_MODE_DENIED" });
    }

    await expect(
      runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
        actor: SIMULATION,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "CONTROL_MODE_DENIED" });

    const unknownModeSession = await fixture.createSession({ controlMode: "autopilot" });
    await expect(
      runtime.executeLifecycle({
        sessionId: unknownModeSession.id,
        action: "start",
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "CONTROL_MODE_UNSUPPORTED" });

    const invalidModeSession = await fixture.createSession({ controlMode: 7 });
    await expect(
      runtime.executeLifecycle({
        sessionId: invalidModeSession.id,
        action: "start",
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "CONTROL_MODE_UNSUPPORTED" });

    expect(unwrap(await fixture.repos.sessions.getById(unknownModeSession.id)).status).toBe(
      "Created",
    );
    expect(unwrap(await fixture.repos.characters.getById(ids.characters.atA))).toMatchObject({
      version: 1,
      currentState: { locationId: ids.locations.atA },
    });
    expect(deliveries).toHaveLength(0);
    expect(
      await fixture.repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.active }),
    ).toMatchObject({ ok: true, value: { total: 0 } });
  });

  it("supports registering a future control mode without changing the runtime", async () => {
    const controlModes = new ControlModeRegistry();
    const autopilot: ControlMode = {
      id: "autopilot",
      name: "Autopilot",
      description: "Test-only AI controlled mode.",
      authorize: ({ actor }) =>
        actor.kind === "ai" ? { allowed: true } : { allowed: false, reason: "AI actors only" },
    };
    controlModes.register(autopilot);
    expect(controlModes.list().map((mode) => mode.id)).toEqual(["autopilot", "manual"]);
    expect(controlModes.get("autopilot")).toBe(autopilot);
    expect(controlModes.get("missing")).toBeUndefined();
    expectRuntimeThrow(() => controlModes.require("missing"), "CONTROL_MODE_UNSUPPORTED");
    expectRuntimeThrow(() => controlModes.register(autopilot), "EXECUTION_STATE_INVALID");
    expectRuntimeThrow(() => controlModes.register({ ...autopilot, id: "   " }), "INVALID_COMMAND");

    const fixture = await setup({ controlModes });
    const session = await fixture.createSession({ controlMode: "autopilot" });
    const started = await fixture.runtime.executeLifecycle({
      sessionId: session.id,
      action: "start",
      expectedVersion: 1,
      actor: AI,
    });
    expect(started.session.status).toBe("Active");
    expect(started.execution.controlMode).toBe("autopilot");
    expect(started.events).toHaveLength(1);

    await expect(
      fixture.runtime.executeLifecycle({
        sessionId: session.id,
        action: "continue",
        expectedVersion: 2,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "CONTROL_MODE_DENIED" });
    const recovered = await fixture.runtime.recoverSession(session.id);
    expect(recovered.events).toHaveLength(1);
    expect(recovered.session.version).toBe(2);
  });

  it("authorizes the control mode before an idempotent replay lookup", async () => {
    const fixture = await setup();
    const request = {
      sessionId: fixture.ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: { characterId: fixture.ids.characters.atA, locationId: fixture.ids.locations.toA },
      idempotencyKey: "auth-before-idempotency",
    };
    const first = await fixture.runtime.executeInteraction({ ...request, actor: HUMAN });
    expect(first.replayed).toBe(false);

    await expect(
      fixture.runtime.executeInteraction({ ...request, actor: SIMULATION }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "CONTROL_MODE_DENIED" });
    const recovered = await fixture.runtime.recoverSession(fixture.ids.sessions.active);
    expect(recovered.events).toHaveLength(2);
  });

  it("exposes the coordinated runtime services through the kernel and helper", async () => {
    const fixture = await setup();
    expect(fixture.runtime.kernel.services.keys()).toEqual(
      [
        "eventSystem.recorder",
        "eventSystem.publisher",
        "runtime.controlModes",
        "runtime.interactions",
      ].sort(),
    );
    expect(fixture.runtime.kernel.services.get(EVENT_RECORDER_SERVICE)).toBeInstanceOf(Object);
    expect(fixture.runtime.kernel.services.has(EVENT_PUBLISHER_SERVICE)).toBe(true);
    expect(fixture.runtime.kernel.services.has(CONTROL_MODES_SERVICE)).toBe(true);
    expect(fixture.runtime.kernel.services.has(INTERACTIONS_SERVICE)).toBe(true);

    const standalone = createRuntimeServices({
      publisher: new InMemoryEventPublisher(),
      controlModes: new ControlModeRegistry(),
      interactions: createDefaultInteractionRegistry(),
      clock: createTickingClock(),
    });
    expect(standalone.keys()).toEqual(fixture.runtime.kernel.services.keys());
    expect(
      standalone
        .get(INTERACTIONS_SERVICE)
        .list()
        .map((handler) => handler.type),
    ).toEqual([CHARACTER_MOVE_INTERACTION]);
  });
});

describe("narrative runtime interaction pipeline", () => {
  it("executes character.move with atomic state, causal events and post-commit publication", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    const unsubscribe = fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    try {
      const result = await runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: {
          characterId: ids.characters.atA,
          locationId: ids.locations.toA,
          expectedVersion: 1,
        },
        actor: HUMAN,
        commandId: COMMAND_ID_1,
        idempotencyKey: "  move-1  ",
      });

      expect(result.replayed).toBe(false);
      expect(result.interactionType).toBe(CHARACTER_MOVE_INTERACTION);
      expect(result.session).toMatchObject({ status: "Active", version: 2 });
      expect(result.execution).toMatchObject({
        commandId: COMMAND_ID_1,
        commandType: "interaction.execute",
        status: "completed",
        controlMode: "manual",
        stages: INTERACTION_STAGES,
      });
      expect(result.publication).toEqual({ delivered: 2, failed: 0, pending: 0 });
      expect(result.events).toHaveLength(2);

      const [moved, applied] = result.events;
      expect(moved).toMatchObject({
        worldId: ids.worldA,
        sessionId: ids.sessions.active,
        eventType: "character.moved",
        payload: { from: ids.locations.atA, to: ids.locations.toA },
        sequence: 1,
        causedByEventId: null,
        relatedEntities: [
          { entityType: "character", entityId: ids.characters.atA },
          { entityType: "location", entityId: ids.locations.atA },
          { entityType: "location", entityId: ids.locations.toA },
        ],
      });
      expect(applied).toMatchObject({
        worldId: ids.worldA,
        sessionId: ids.sessions.active,
        eventType: "interaction.applied",
        payload: {
          commandId: COMMAND_ID_1,
          interactionType: CHARACTER_MOVE_INTERACTION,
          idempotencyKey: "move-1",
          outcome: {
            characterId: ids.characters.atA,
            fromLocationId: ids.locations.atA,
            toLocationId: ids.locations.toA,
            characterVersion: 2,
          },
        },
        sequence: 2,
        causedByEventId: moved!.id,
        relatedEntities: [
          { entityType: "session", entityId: ids.sessions.active },
          { entityType: "character", entityId: ids.characters.atA },
          { entityType: "location", entityId: ids.locations.atA },
          { entityType: "location", entityId: ids.locations.toA },
        ],
      });

      const character = unwrap(await fixture.repos.characters.getById(ids.characters.atA));
      expect(character.version).toBe(2);
      expect(character.currentState.locationId).toBe(ids.locations.toA);
      expect(deliveries.map((event) => event.id)).toEqual([moved!.id, applied!.id]);

      const recovered = await runtime.recoverSession(ids.sessions.active);
      expect(recovered.events.map((event) => event.sequence)).toEqual([1, 2]);
      expect(recovered.nextSequence).toBe(3);
      expect(recovered.sequenceContiguous).toBe(true);
      expect(recovered.consistent).toBe(true);
      expect(recovered.unsequencedEventCount).toBe(0);
      expect(recovered.notes).toEqual([]);
    } finally {
      unsubscribe();
    }
  });

  it("records character.arrived with an input cause and chains interaction.applied from the last primary event", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    const prior = unwrap(
      await fixture.repos.events.append({
        worldId: ids.worldA,
        sessionId: ids.sessions.active,
        eventType: "scene.started",
        occurredAt: fixture.clock.now(),
      }),
    );
    expect(prior.sequence).toBe(1);

    const result = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: { characterId: ids.characters.nowhereA, locationId: ids.locations.toA },
      actor: HUMAN,
      commandId: COMMAND_ID_2,
      causedByEventId: prior.id,
    });

    expect(result.events).toHaveLength(2);
    const [arrived, applied] = result.events;
    expect(arrived).toMatchObject({
      eventType: "character.arrived",
      payload: { location: ids.locations.toA },
      sequence: 2,
      causedByEventId: prior.id,
      relatedEntities: [
        { entityType: "character", entityId: ids.characters.nowhereA },
        { entityType: "location", entityId: ids.locations.toA },
      ],
    });
    expect(applied).toMatchObject({
      eventType: "interaction.applied",
      sequence: 3,
      causedByEventId: arrived!.id,
      payload: {
        commandId: COMMAND_ID_2,
        interactionType: CHARACTER_MOVE_INTERACTION,
        outcome: {
          characterId: ids.characters.nowhereA,
          fromLocationId: null,
          toLocationId: ids.locations.toA,
          characterVersion: 2,
        },
      },
      relatedEntities: [
        { entityType: "session", entityId: ids.sessions.active },
        { entityType: "character", entityId: ids.characters.nowhereA },
        { entityType: "location", entityId: ids.locations.toA },
      ],
    });
    expect(applied!.payload).not.toHaveProperty("idempotencyKey");
    expect(result.publication).toEqual({ delivered: 2, failed: 0, pending: 0 });

    const character = unwrap(await fixture.repos.characters.getById(ids.characters.nowhereA));
    expect(character.currentState.locationId).toBe(ids.locations.toA);
    expect(character.version).toBe(2);
    expect(deliveries).toHaveLength(2);
  });

  it("replays idempotent interactions without writes or republication and rejects key reuse for another type", async () => {
    const interactions = createDefaultInteractionRegistry();
    const wait = new WaitHandler();
    interactions.register(wait);
    const fixture = await setup({ interactions });
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    const first = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
      actor: HUMAN,
      commandId: COMMAND_ID_1,
      idempotencyKey: "move-key",
    });
    expect(first.replayed).toBe(false);
    const applied = first.events[1]!;
    expect(deliveries).toHaveLength(2);

    const replay = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
      actor: HUMAN,
      commandId: COMMAND_ID_2,
      idempotencyKey: "move-key",
    });
    expect(replay.replayed).toBe(true);
    expect(replay.session).toEqual(first.session);
    expect(replay.events).toEqual([applied]);
    expect(replay.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });
    expect(replay.execution).toMatchObject({
      commandId: COMMAND_ID_2,
      commandType: "interaction.execute",
      status: "replayed",
      controlMode: "manual",
      stages: [
        "validate",
        "resolve-context",
        "identify-session-world",
        "authorize-control-mode",
        "idempotency-check",
        "commit",
      ],
    });
    expect(deliveries).toHaveLength(2);
    const characterAfterReplay = unwrap(await fixture.repos.characters.getById(ids.characters.atA));
    expect(characterAfterReplay.version).toBe(2);
    expect(characterAfterReplay.currentState.locationId).toBe(ids.locations.toA);

    await expect(
      runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: "character.wait",
        payload: {},
        actor: HUMAN,
        idempotencyKey: "move-key",
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "INVALID_COMMAND" });
    expect(deliveries).toHaveLength(2);

    const emptyEventResult = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: "character.wait",
      payload: { turns: 2 },
      actor: HUMAN,
      commandId: COMMAND_ID_3,
      idempotencyKey: "wait-key",
    });
    expect(emptyEventResult.replayed).toBe(false);
    expect(emptyEventResult.events).toHaveLength(1);
    const waitApplied = emptyEventResult.events[0]!;
    expect(waitApplied).toMatchObject({
      eventType: "interaction.applied",
      sequence: 3,
      causedByEventId: null,
      payload: {
        commandId: COMMAND_ID_3,
        interactionType: "character.wait",
        idempotencyKey: "wait-key",
        outcome: { waited: true },
      },
      relatedEntities: [{ entityType: "session", entityId: ids.sessions.active }],
    });
    expect(emptyEventResult.publication).toEqual({ delivered: 1, failed: 0, pending: 0 });
    expect(deliveries).toHaveLength(3);

    const emptyReplay = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: "character.wait",
      payload: { turns: 2 },
      actor: SYSTEM,
      idempotencyKey: "wait-key",
    });
    expect(emptyReplay.replayed).toBe(true);
    expect(emptyReplay.events).toEqual([waitApplied]);
    expect(emptyReplay.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });
    expect(deliveries).toHaveLength(3);
  });

  it("chains multiple handler events causally from the supplied causedByEventId and dedupes related entities", async () => {
    const interactions = createDefaultInteractionRegistry();
    const ritual = new RitualHandler();
    interactions.register(ritual);
    const fixture = await setup({ interactions });
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    // The test handler uses a stable character id for related entities, so seed a character with that id.
    unwrap(
      await fixture.repos.characters.create({
        id: RITUAL_CHARACTER_ID,
        worldId: ids.worldA,
        name: "Ritualist",
      }),
    );

    const prior = unwrap(
      await fixture.repos.events.append({
        worldId: ids.worldA,
        sessionId: ids.sessions.active,
        eventType: "scene.started",
        occurredAt: fixture.clock.now(),
      }),
    );

    const result = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: "ritual.cast",
      payload: {},
      actor: SYSTEM,
      commandId: COMMAND_ID_1,
      idempotencyKey: "ritual-key",
      causedByEventId: prior.id,
    });
    expect(result.events).toHaveLength(3);
    const [first, second, applied] = result.events;
    expect(first).toMatchObject({
      eventType: "scene.started",
      sequence: 2,
      causedByEventId: prior.id,
      relatedEntities: [{ entityType: "character", entityId: RITUAL_CHARACTER_ID }],
    });
    expect(second).toMatchObject({
      eventType: "character.oath_spoken",
      payload: { ideal: 7 },
      sequence: 3,
      causedByEventId: first!.id,
    });
    expect(applied).toMatchObject({
      eventType: "interaction.applied",
      sequence: 4,
      causedByEventId: second!.id,
      payload: {
        commandId: COMMAND_ID_1,
        interactionType: "ritual.cast",
        idempotencyKey: "ritual-key",
        outcome: { ritual: true },
      },
      relatedEntities: [
        { entityType: "session", entityId: ids.sessions.active },
        { entityType: "character", entityId: RITUAL_CHARACTER_ID },
      ],
    });
    expect(result.publication).toEqual({ delivered: 3, failed: 0, pending: 0 });
    expect(deliveries).toHaveLength(3);

    const replay = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: "ritual.cast",
      payload: {},
      actor: SYSTEM,
      idempotencyKey: "ritual-key",
    });
    expect(replay.replayed).toBe(true);
    expect(replay.events).toEqual([applied]);
    expect(deliveries).toHaveLength(3);

    const recovered = await runtime.recoverSession(ids.sessions.active);
    expect(recovered.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4]);
    expect(recovered.events.map((event) => event.causedByEventId)).toEqual([
      null,
      prior.id,
      first!.id,
      second!.id,
    ]);
  });

  it("rolls back entity mutations and already recorded events when a later event draft is invalid", async () => {
    const interactions = createDefaultInteractionRegistry();
    interactions.register(new BadEventHandler());
    const fixture = await setup({ interactions });
    const { runtime, ids } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    await expect(
      runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: "broken.events",
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "VALIDATION_ERROR" });

    const character = unwrap(await fixture.repos.characters.getById(ids.characters.atA));
    expect(character.version).toBe(1);
    expect(character.currentState.locationId).toBe(ids.locations.atA);
    expect(
      await fixture.repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.active }),
    ).toMatchObject({ ok: true, value: { total: 0 } });
    expect(deliveries).toHaveLength(0);

    const valid = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
      actor: HUMAN,
    });
    expect(valid.events.map((event) => event.sequence)).toEqual([1, 2]);
    expect(unwrap(await fixture.repos.characters.getById(ids.characters.atA)).version).toBe(2);
    expect(deliveries).toHaveLength(2);
  });

  it("rejects unknown interactions, malformed payloads, missing entities and rule violations without writes", async () => {
    const fixture = await setup();
    const { runtime, ids, repos } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    await expect(
      runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: "character.teleport",
        payload: {},
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "RuntimeError", code: "COMMAND_NOT_SUPPORTED" });

    const malformed: readonly Record<string, unknown>[] = [
      { sessionId: "bad-id", type: CHARACTER_MOVE_INTERACTION, payload: {} },
      {
        sessionId: ids.sessions.active,
        type: "   ",
        payload: {},
      },
      {
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: [],
      },
      {
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { locationId: ids.locations.toA },
      },
      {
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA, extra: 1 },
      },
      {
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: {
          characterId: ids.characters.atA,
          locationId: ids.locations.toA,
          expectedVersion: 0,
        },
      },
      {
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
        commandId: "not-a-uuid",
      },
      {
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
        actor: { kind: "alien", id: "x" },
      },
    ];
    for (const input of malformed) {
      await expect(runtime.executeInteraction(input as never)).rejects.toMatchObject({
        name: "RuntimeError",
        code: "INVALID_COMMAND",
      });
    }

    const domainFailures: readonly {
      readonly input: Parameters<typeof runtime.executeInteraction>[0];
      readonly code: string;
    }[] = [
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: generateEntityId(), locationId: ids.locations.toA },
          actor: HUMAN,
        },
        code: "NOT_FOUND",
      },
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.atA, locationId: generateEntityId() },
          actor: HUMAN,
        },
        code: "NOT_FOUND",
      },
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.inB, locationId: ids.locations.toA },
          actor: HUMAN,
        },
        code: "INVALID_REFERENCE",
      },
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.atA, locationId: ids.locations.inB },
          actor: HUMAN,
        },
        code: "INVALID_REFERENCE",
      },
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.archivedA, locationId: ids.locations.toA },
          actor: HUMAN,
        },
        code: "INVALID_TRANSITION",
      },
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.atA, locationId: ids.locations.archivedA },
          actor: HUMAN,
        },
        code: "INVALID_TRANSITION",
      },
      {
        input: {
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.atA, locationId: ids.locations.atA },
          actor: HUMAN,
        },
        code: "INVALID_TRANSITION",
      },
      {
        input: {
          sessionId: ids.sessions.paused,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
          actor: HUMAN,
        },
        code: "INVALID_TRANSITION",
      },
      {
        input: {
          sessionId: ids.sessions.completed,
          type: CHARACTER_MOVE_INTERACTION,
          payload: { characterId: ids.characters.nowhereA, locationId: ids.locations.toA },
          actor: HUMAN,
        },
        code: "INVALID_TRANSITION",
      },
    ];
    for (const failure of domainFailures) {
      await expect(runtime.executeInteraction(failure.input)).rejects.toMatchObject({
        name: "DomainError",
        code: failure.code,
      });
    }

    const character = unwrap(await repos.characters.getById(ids.characters.atA));
    expect(character.version).toBe(1);
    expect(character.currentState.locationId).toBe(ids.locations.atA);
    expect(await repos.events.list({ worldId: ids.worldA })).toMatchObject({
      ok: true,
      value: { total: 0 },
    });
    expect(deliveries).toHaveLength(0);
  });

  it("rolls back a stale character write and leaves no event sequence gaps before a clean retry", async () => {
    const fixture = await setup();
    const { runtime, ids, repos } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(
        runtime.executeInteraction({
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: {
            characterId: ids.characters.atA,
            locationId: ids.locations.toA,
            expectedVersion: 2,
          },
          actor: HUMAN,
        }),
      ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });
    }

    const unchanged = unwrap(await repos.characters.getById(ids.characters.atA));
    expect(unchanged.version).toBe(1);
    expect(unchanged.currentState.locationId).toBe(ids.locations.atA);
    expect(
      await repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.active }),
    ).toMatchObject({ ok: true, value: { total: 0 } });
    expect(deliveries).toHaveLength(0);

    const valid = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: {
        characterId: ids.characters.atA,
        locationId: ids.locations.toA,
        expectedVersion: 1,
      },
      actor: HUMAN,
    });
    expect(valid.events.map((event) => event.sequence)).toEqual([1, 2]);
    expect(deliveries).toHaveLength(2);

    await expect(
      runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "INVALID_TRANSITION" });
    expect(deliveries).toHaveLength(2);
    expect(unwrap(await repos.characters.getById(ids.characters.atA)).version).toBe(2);
  });

  it("validates interaction and control-mode registry registration rules", async () => {
    const interactions = createDefaultInteractionRegistry();
    expect(interactions.list().map((handler) => handler.type)).toEqual([
      CHARACTER_MOVE_INTERACTION,
    ]);
    expect(interactions.get(CHARACTER_MOVE_INTERACTION)?.type).toBe(CHARACTER_MOVE_INTERACTION);
    expect(interactions.get("missing.type")).toBeUndefined();
    expectRuntimeThrow(() => interactions.require("missing.type"), "COMMAND_NOT_SUPPORTED");
    const wait = new WaitHandler();
    interactions.register(wait);
    expect(interactions.require("character.wait")).toBe(wait);
    expectRuntimeThrow(() => interactions.register(new WaitHandler()), "EXECUTION_STATE_INVALID");
    expectRuntimeThrow(
      () => interactions.register(Object.assign(new WaitHandler(), { type: "   " })),
      "INVALID_COMMAND",
    );
    expect(interactions.list().map((handler) => handler.type)).toEqual([
      "character.move",
      "character.wait",
    ]);
  });
});

describe("failure boundaries, concurrency and recovery", () => {
  it("retains failed post-commit notifications for retry while the committed state remains visible", async () => {
    const fixture = await setup();
    const inMemory = fixture.inMemoryPublisher;
    if (inMemory === null) throw new Error("Expected the default in-memory publisher");
    let shouldFail = true;
    const delivered: Event[] = [];
    inMemory.subscribe((event) => {
      if (shouldFail) throw new Error("subscriber offline");
      delivered.push(event);
    });

    const result = await fixture.runtime.executeLifecycle({
      sessionId: fixture.ids.sessions.created,
      action: "start",
      expectedVersion: 1,
      actor: HUMAN,
    });
    expect(result.session.status).toBe("Active");
    expect(result.publication).toEqual({ delivered: 0, failed: 1, pending: 1 });
    expect(inMemory.pendingCount()).toBe(1);
    expect(inMemory.pendingFailures()).toHaveLength(1);
    expect(inMemory.pendingFailures()[0]).toMatchObject({
      eventId: result.events[0]!.id,
      attempts: 1,
    });
    expect(delivered).toHaveLength(0);

    const recovered = await fixture.runtime.recoverSession(fixture.ids.sessions.created);
    expect(recovered.session.status).toBe("Active");
    expect(recovered.events).toHaveLength(1);

    shouldFail = false;
    const retryReport = await inMemory.retryPending();
    expect(retryReport).toEqual({ delivered: 1, failed: 0, pending: 0 });
    expect(delivered.map((event) => event.id)).toEqual([result.events[0]!.id]);
    expect(inMemory.pendingCount()).toBe(0);
  });

  it("reports committed data when the publisher throws and allows log-backed recovery through replay", async () => {
    const publisher = new ThrowingPublisher();
    const fixture = await setup({ publisher });
    const { runtime, ids, repos } = fixture;

    let failure: unknown;
    try {
      await runtime.executeInteraction({
        sessionId: ids.sessions.active,
        type: CHARACTER_MOVE_INTERACTION,
        payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
        actor: HUMAN,
        idempotencyKey: "post-commit-key",
      });
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(RuntimeError);
    const runtimeFailure = failure as RuntimeError;
    expect(runtimeFailure.code).toBe("EXECUTION_FAILED");
    expect(runtimeFailure.details).toMatchObject({
      committed: true,
      sessionId: ids.sessions.active,
    });
    const failureDetails = runtimeFailure.details as { readonly eventIds: readonly string[] };
    expect(failureDetails.eventIds).toHaveLength(2);
    expect(publisher.calls).toHaveLength(1);

    const character = unwrap(await repos.characters.getById(ids.characters.atA));
    expect(character.version).toBe(2);
    expect(character.currentState.locationId).toBe(ids.locations.toA);
    const committedEvents = await repos.events.list({
      worldId: ids.worldA,
      sessionId: ids.sessions.active,
    });
    expect(committedEvents).toMatchObject({
      ok: true,
      value: {
        total: 2,
        items: [
          { id: failureDetails.eventIds[0], eventType: "character.moved", sequence: 1 },
          { id: failureDetails.eventIds[1], eventType: "interaction.applied", sequence: 2 },
        ],
      },
    });

    // A fresh runtime rebuilt from storage reads the committed log and replays without republishing.
    const restarted = createNarrativeRuntime({
      storage: fixture.storage,
      clock: fixture.clock,
      publisher: new InMemoryEventPublisher(),
    });
    const replay = await restarted.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: { characterId: ids.characters.atA, locationId: ids.locations.toA },
      actor: HUMAN,
      idempotencyKey: "post-commit-key",
    });
    expect(replay.replayed).toBe(true);
    expect(replay.events).toHaveLength(1);
    expect(replay.events[0]).toMatchObject({
      id: failureDetails.eventIds[1],
      eventType: "interaction.applied",
    });
    expect(replay.publication).toEqual({ delivered: 0, failed: 0, pending: 0 });
    expect(publisher.calls).toHaveLength(1);

    const paused = await restarted.executeLifecycle({
      sessionId: ids.sessions.active,
      action: "pause",
      expectedVersion: 2,
      actor: HUMAN,
      reason: "after restart",
    });
    expect(paused.session.status).toBe("Paused");
    expect(paused.events[0]).toMatchObject({ sequence: 3, eventType: "session.paused" });
  });

  it("detects stale concurrent lifecycle and interaction versions without overwrites or partial writes", async () => {
    const fixture = await setup();
    const { runtime, ids, repos } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    const started = await runtime.executeLifecycle({
      sessionId: ids.sessions.created,
      action: "start",
      expectedVersion: 1,
      actor: HUMAN,
    });
    expect(started.session).toMatchObject({ status: "Active", version: 2 });
    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });

    const resumed = await runtime.executeLifecycle({
      sessionId: ids.sessions.paused,
      action: "resume",
      expectedVersion: 3,
      actor: HUMAN,
    });
    expect(resumed.session).toMatchObject({ status: "Active", version: 4 });
    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.paused,
        action: "resume",
        expectedVersion: 3,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });
    expect(unwrap(await repos.sessions.getById(ids.sessions.paused))).toMatchObject({
      status: "Active",
      version: 4,
    });
    expect(
      await repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.paused }),
    ).toMatchObject({ ok: true, value: { total: 1 } });
    expect(deliveries).toHaveLength(2);

    const firstMove = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: {
        characterId: ids.characters.atA,
        locationId: ids.locations.toA,
        expectedVersion: 1,
      },
      actor: HUMAN,
    });
    expect(firstMove.session).toMatchObject({ status: "Active", version: 2 });
    expect(firstMove.events.map((event) => event.sequence)).toEqual([1, 2]);
    expect(deliveries).toHaveLength(4);

    // A second request prepared against character version 1 arrives after the first commit.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(
        runtime.executeInteraction({
          sessionId: ids.sessions.active,
          type: CHARACTER_MOVE_INTERACTION,
          payload: {
            characterId: ids.characters.atA,
            locationId: ids.locations.thirdA,
            expectedVersion: 1,
          },
          actor: HUMAN,
        }),
      ).rejects.toMatchObject({ name: "DomainError", code: "CONFLICT" });
    }
    const afterConflict = unwrap(await repos.characters.getById(ids.characters.atA));
    expect(afterConflict.version).toBe(2);
    expect(afterConflict.currentState.locationId).toBe(ids.locations.toA);
    expect(deliveries).toHaveLength(4);
    expect(
      await repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.active }),
    ).toMatchObject({ ok: true, value: { total: 2 } });

    const retry = await runtime.executeInteraction({
      sessionId: ids.sessions.active,
      type: CHARACTER_MOVE_INTERACTION,
      payload: {
        characterId: ids.characters.atA,
        locationId: ids.locations.thirdA,
        expectedVersion: 2,
      },
      actor: HUMAN,
    });
    expect(retry.events.map((event) => event.sequence)).toEqual([3, 4]);
    expect(retry.events[0]).toMatchObject({
      eventType: "character.moved",
      payload: { from: ids.locations.toA, to: ids.locations.thirdA },
    });
    expect(deliveries).toHaveLength(6);
    expect(unwrap(await repos.characters.getById(ids.characters.atA))).toMatchObject({
      version: 3,
      currentState: { locationId: ids.locations.thirdA },
    });
    const recovered = await runtime.recoverSession(ids.sessions.active);
    expect(recovered.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4]);
    expect(recovered.sequenceContiguous).toBe(true);
    expect(recovered.nextSequence).toBe(5);
  });

  it("rejects overlapping SQLite transactions as typed pre-commit failures without partial writes", async () => {
    const fixture = await setup();
    const { runtime, ids, repos } = fixture;
    const deliveries: Event[] = [];
    fixture.inMemoryPublisher!.subscribe((event) => {
      deliveries.push(event);
    });

    const outcomes = await Promise.allSettled([
      runtime.executeLifecycle({
        sessionId: ids.sessions.created,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      }),
      runtime.executeLifecycle({
        sessionId: ids.sessions.active,
        action: "continue",
        expectedVersion: 2,
        actor: HUMAN,
      }),
    ]);
    const winners = outcomes.filter((outcome) => outcome.status === "fulfilled");
    const losers = outcomes.filter((outcome) => outcome.status === "rejected");
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    const winner = winners[0];
    const loser = losers[0];
    if (winner === undefined || winner.status !== "fulfilled") {
      throw new Error("Expected one fulfilled lifecycle outcome");
    }
    if (loser === undefined || loser.status !== "rejected") {
      throw new Error("Expected one rejected lifecycle outcome");
    }
    expect(winner.value.session).toMatchObject({ id: ids.sessions.created, status: "Active" });
    expect(loser.reason).toBeInstanceOf(RuntimeError);
    expect(loser.reason).toMatchObject({
      code: "EXECUTION_FAILED",
      details: {
        committed: false,
        sessionId: ids.sessions.active,
        commandType: "session.continue",
      },
    });
    expect((loser.reason as RuntimeError).cause).toBeInstanceOf(Error);
    expect(((loser.reason as RuntimeError).cause as Error).message).toContain(
      "Nested or overlapping storage transactions are not supported",
    );

    expect(unwrap(await repos.sessions.getById(ids.sessions.created))).toMatchObject({
      status: "Active",
      version: 2,
    });
    expect(unwrap(await repos.sessions.getById(ids.sessions.active))).toMatchObject({
      status: "Active",
      version: 2,
    });
    expect(
      await repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.active }),
    ).toMatchObject({ ok: true, value: { total: 0 } });
    expect(
      await repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.created }),
    ).toMatchObject({ ok: true, value: { total: 1 } });
    expect(deliveries).toHaveLength(1);
  });

  it("recovers session state from durable storage and flags legacy or non-contiguous history", async () => {
    const fixture = await setup();
    const { runtime, ids, repos, storage } = fixture;

    const fresh = await runtime.recoverSession(ids.sessions.paused);
    expect(fresh.session).toMatchObject({ status: "Paused", version: 3 });
    expect(fresh.events).toEqual([]);
    expect(fresh.nextSequence).toBe(1);
    expect(fresh.unsequencedEventCount).toBe(0);
    expect(fresh.sequenceContiguous).toBe(true);
    expect(fresh.consistent).toBe(true);
    expect(fresh.notes).toEqual([]);

    const legacyId = generateEntityId();
    storage.sqlite
      .prepare(
        "INSERT INTO events (id, world_id, event_type, payload_json, occurred_at, recorded_at, related_entities_json, session_id, schema_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        legacyId,
        ids.worldA,
        "legacy.event",
        JSON.stringify({ untouched: true }),
        TEST_START,
        TEST_START,
        "[]",
        ids.sessions.paused,
        1,
      );

    const withLegacy = await runtime.recoverSession(ids.sessions.paused);
    expect(withLegacy.events).toHaveLength(1);
    expect(withLegacy.events[0]).toMatchObject({
      id: legacyId,
      eventType: "legacy.event",
      payload: { untouched: true },
      sequence: 0,
      causedByEventId: null,
    });
    expect(withLegacy.nextSequence).toBe(1);
    expect(withLegacy.unsequencedEventCount).toBe(1);
    expect(withLegacy.sequenceContiguous).toBe(true);
    expect(withLegacy.notes.some((note) => note.includes("legacy"))).toBe(true);

    const gapId = generateEntityId();
    storage.sqlite
      .prepare(
        "INSERT INTO events (id, world_id, event_type, payload_json, occurred_at, recorded_at, related_entities_json, session_id, schema_version, sequence) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        gapId,
        ids.worldA,
        "session.completed",
        "{}",
        TEST_START,
        TEST_START,
        "[]",
        ids.sessions.completed,
        1,
        5,
      );
    const withGap = await runtime.recoverSession(ids.sessions.completed);
    expect(withGap.events.map((event) => event.sequence)).toEqual([5]);
    expect(withGap.nextSequence).toBe(6);
    expect(withGap.unsequencedEventCount).toBe(0);
    expect(withGap.sequenceContiguous).toBe(false);
    expect(withGap.consistent).toBe(true);
    expect(withGap.notes.some((note) => note.includes("not contiguous"))).toBe(true);
    expect(withGap.notes.some((note) => note.includes("Completed"))).toBe(true);

    // Recovery is read-only.
    const pausedBefore = unwrap(await repos.sessions.getById(ids.sessions.paused));
    expect(pausedBefore.version).toBe(3);
    expect((await repos.events.list({ sessionId: ids.sessions.paused })).ok).toBe(true);
    expect(
      await repos.events.list({ worldId: ids.worldA, sessionId: ids.sessions.paused }),
    ).toMatchObject({ ok: true, value: { total: 1 } });

    await expect(runtime.recoverSession("bad-id")).rejects.toMatchObject({
      name: "RuntimeError",
      code: "INVALID_COMMAND",
    });
    await expect(runtime.recoverSession(generateEntityId())).rejects.toMatchObject({
      name: "DomainError",
      code: "NOT_FOUND",
    });
  });

  it("allows read-only recovery of archived worlds while refusing writes there", async () => {
    const fixture = await setup();
    const { runtime, ids } = fixture;

    const recovered = await runtime.recoverSession(ids.sessions.archivedWorld);
    expect(recovered.world.id).toBe(ids.worldArchived);
    expect(recovered.world.archivedAt).not.toBeNull();
    expect(recovered.session.status).toBe("Created");
    expect(recovered.story.worldId).toBe(ids.worldArchived);
    expect(recovered.events).toEqual([]);
    expect(recovered.nextSequence).toBe(1);
    expect(recovered.consistent).toBe(true);

    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.archivedWorld,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      }),
    ).rejects.toBeInstanceOf(DomainError);
    await expect(
      runtime.executeLifecycle({
        sessionId: ids.sessions.archivedWorld,
        action: "start",
        expectedVersion: 1,
        actor: HUMAN,
      }),
    ).rejects.toMatchObject({ name: "DomainError", code: "INVARIANT_VIOLATION" });
    const unchanged = unwrap(await fixture.repos.sessions.getById(ids.sessions.archivedWorld));
    expect(unchanged).toMatchObject({ status: "Created", version: 1 });
    expect(
      await fixture.repos.events.list({
        worldId: ids.worldArchived,
        sessionId: ids.sessions.archivedWorld,
      }),
    ).toMatchObject({ ok: true, value: { total: 0 } });
  });
});
