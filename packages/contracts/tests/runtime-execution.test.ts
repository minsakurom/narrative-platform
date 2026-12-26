import { describe, expect, it } from "vitest";
import {
  SESSION_LIFECYCLE_ACTIONS,
  actorSchema,
  createEventRequestSchema,
  eventSchema,
  executionSummarySchema,
  interactionRequestSchema,
  interactionResponseSchema,
  publicationReportSchema,
  sessionLifecycleRequestSchema,
  sessionLifecycleResponseSchema,
  sessionRecoveryResponseSchema,
  sessionInteractionsRoute,
  sessionLifecycleRoute,
  sessionRecoveryRoute,
} from "../src/index.js";

const ID_1 = "01945000-0000-7000-8000-000000000001";
const ID_2 = "01945000-0000-7000-8000-000000000002";
const ID_3 = "01945000-0000-7000-8000-000000000003";
const ID_4 = "01945000-0000-7000-8000-000000000004";
const COMMAND_ID = "01945000-0000-7000-8000-000000000010";
const TS = "2026-01-01T12:00:00.000Z";

const session = {
  id: ID_3,
  storyId: ID_2,
  worldId: ID_1,
  status: "Active" as const,
  config: {},
  currentState: {},
  createdAt: TS,
  startedAt: TS,
  modifiedAt: TS,
  version: 2,
};

const story = {
  id: ID_2,
  worldId: ID_1,
  name: "Arc 1",
  description: "",
  status: "in_progress" as const,
  metadata: {},
  createdAt: TS,
  modifiedAt: TS,
  version: 1,
};

const world = {
  id: ID_1,
  universeId: ID_4,
  name: "World One",
  description: "",
  canonVersion: 1,
  worldConfiguration: {},
  metadata: {},
  createdAt: TS,
  modifiedAt: TS,
  archivedAt: null,
  version: 1,
};

const event = {
  id: ID_4,
  worldId: ID_1,
  eventType: "session.started",
  payload: {},
  occurredAt: TS,
  recordedAt: TS,
  relatedEntities: [{ entityType: "session", entityId: ID_3 }],
  sessionId: ID_3,
  schemaVersion: 1,
  sequence: 1,
  causedByEventId: null,
};

const execution = {
  executionId: ID_4,
  commandId: COMMAND_ID,
  commandType: "session.start",
  status: "completed" as const,
  controlMode: "manual",
  stages: ["resolve-context", "commit", "publish"],
  startedAt: TS,
  completedAt: TS,
};

const publication = { delivered: 1, failed: 0, pending: 0 };

describe("runtime API route helpers", () => {
  it("builds session lifecycle, interaction and recovery routes", () => {
    expect(SESSION_LIFECYCLE_ACTIONS).toEqual([
      "start",
      "continue",
      "pause",
      "resume",
      "finish",
      "archive",
    ]);
    for (const action of SESSION_LIFECYCLE_ACTIONS) {
      expect(sessionLifecycleRoute(ID_3, action)).toBe(`/api/v1/sessions/${ID_3}/${action}`);
    }
    expect(sessionInteractionsRoute(ID_3)).toBe(`/api/v1/sessions/${ID_3}/interactions`);
    expect(sessionRecoveryRoute(ID_3)).toBe(`/api/v1/sessions/${ID_3}/recovery`);
  });
});

describe("runtime runtime-execution request contracts", () => {
  it("validates lifecycle requests strictly", () => {
    expect(sessionLifecycleRequestSchema.parse({ expectedVersion: 1 })).toEqual({
      expectedVersion: 1,
    });
    expect(
      sessionLifecycleRequestSchema.parse({
        expectedVersion: 3,
        commandId: COMMAND_ID,
        actor: { kind: "system", id: "scheduler" },
        causedByEventId: ID_4,
        reason: "intermission",
        note: "next beat",
      }),
    ).toEqual({
      expectedVersion: 3,
      commandId: COMMAND_ID,
      actor: { kind: "system", id: "scheduler" },
      causedByEventId: ID_4,
      reason: "intermission",
      note: "next beat",
    });

    expect(sessionLifecycleRequestSchema.safeParse({}).success).toBe(false);
    expect(sessionLifecycleRequestSchema.safeParse({ expectedVersion: 0 }).success).toBe(false);
    expect(sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1.5 }).success).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, extra: true }).success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, idempotencyKey: "k" }).success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({
        expectedVersion: 1,
        actor: { kind: "alien", id: "x" },
      }).success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({
        expectedVersion: 1,
        actor: { kind: "human", id: "   " },
      }).success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, reason: "" }).success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, reason: "r".repeat(201) })
        .success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, note: " ".repeat(3) }).success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, note: "n".repeat(2001) })
        .success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, causedByEventId: "bad" })
        .success,
    ).toBe(false);
    expect(
      sessionLifecycleRequestSchema.safeParse({ expectedVersion: 1, commandId: "bad" }).success,
    ).toBe(false);
  });

  it("validates interaction requests strictly", () => {
    expect(
      interactionRequestSchema.parse({
        type: "character.move",
        payload: { characterId: ID_2, locationId: ID_3, expectedVersion: 1 },
      }),
    ).toEqual({
      type: "character.move",
      payload: { characterId: ID_2, locationId: ID_3, expectedVersion: 1 },
    });
    expect(
      interactionRequestSchema.parse({
        type: " character.move ",
        payload: {},
        commandId: COMMAND_ID,
        actor: { kind: "human", id: "operator" },
        idempotencyKey: " move-1 ",
        causedByEventId: null,
      }),
    ).toEqual({
      type: "character.move",
      payload: {},
      commandId: COMMAND_ID,
      actor: { kind: "human", id: "operator" },
      idempotencyKey: "move-1",
      causedByEventId: null,
    });

    expect(interactionRequestSchema.safeParse({ type: "character.move" }).success).toBe(false);
    expect(interactionRequestSchema.safeParse({ payload: {} }).success).toBe(false);
    expect(interactionRequestSchema.safeParse({ type: "   ", payload: {} }).success).toBe(false);
    expect(
      interactionRequestSchema.safeParse({ type: "character.move", payload: "not-object" }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({ type: "character.move", payload: [] }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({
        type: "character.move",
        payload: {},
        extra: "nope",
      }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({
        type: "character.move",
        payload: {},
        idempotencyKey: "   ",
      }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({
        type: "character.move",
        payload: {},
        idempotencyKey: "k".repeat(201),
      }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({
        type: "character.move",
        payload: {},
        actor: { kind: "simulation", id: "" },
      }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({
        type: "character.move",
        payload: {},
        commandId: "not-a-uuid",
      }).success,
    ).toBe(false);
    expect(
      interactionRequestSchema.safeParse({
        type: "character.move",
        payload: {},
        causedByEventId: "not-a-uuid",
      }).success,
    ).toBe(false);

    expect(actorSchema.parse({ kind: "ai", id: "  bot  " })).toEqual({ kind: "ai", id: "bot" });
    expect(actorSchema.safeParse({ kind: "human", id: "x", extra: 1 }).success).toBe(false);
  });
});

describe("runtime runtime-execution response contracts", () => {
  it("validates execution summaries and publication reports", () => {
    expect(executionSummarySchema.parse(execution)).toEqual(execution);
    expect(executionSummarySchema.parse({ ...execution, status: "replayed" }).status).toBe(
      "replayed",
    );
    expect(executionSummarySchema.safeParse({ ...execution, status: "failed" }).success).toBe(
      false,
    );
    expect(executionSummarySchema.safeParse({ ...execution, controlMode: "  " }).success).toBe(
      false,
    );
    expect(executionSummarySchema.safeParse({ ...execution, stages: ["   "] }).success).toBe(false);
    expect(
      executionSummarySchema.safeParse({ ...execution, commandType: "x".repeat(129) }).success,
    ).toBe(false);
    expect(
      executionSummarySchema.safeParse({ ...execution, startedAt: "not-a-date" }).success,
    ).toBe(false);
    expect(executionSummarySchema.safeParse({ ...execution, extra: 1 }).success).toBe(false);

    expect(publicationReportSchema.parse(publication)).toEqual(publication);
    expect(publicationReportSchema.parse({ delivered: 0, failed: 2, pending: 2 })).toEqual({
      delivered: 0,
      failed: 2,
      pending: 2,
    });
    expect(
      publicationReportSchema.safeParse({ delivered: -1, failed: 0, pending: 0 }).success,
    ).toBe(false);
    expect(
      publicationReportSchema.safeParse({ delivered: 1.5, failed: 0, pending: 0 }).success,
    ).toBe(false);
    expect(publicationReportSchema.safeParse({ delivered: 0, failed: 0 }).success).toBe(false);
    expect(publicationReportSchema.safeParse({ ...publication, extra: 1 }).success).toBe(false);
  });

  it("validates lifecycle, interaction and recovery responses", () => {
    const lifecycleResponse = {
      session,
      events: [event],
      execution,
      publication,
    };
    expect(sessionLifecycleResponseSchema.parse(lifecycleResponse)).toEqual(lifecycleResponse);
    expect(
      sessionLifecycleResponseSchema.safeParse({ ...lifecycleResponse, extra: true }).success,
    ).toBe(false);
    expect(
      sessionLifecycleResponseSchema.safeParse({
        ...lifecycleResponse,
        events: [{ ...event, sequence: -1 }],
      }).success,
    ).toBe(false);
    expect(
      sessionLifecycleResponseSchema.safeParse({
        ...lifecycleResponse,
        events: [{ ...event, sequence: 1.5 }],
      }).success,
    ).toBe(false);
    const { sequence: _removedSequence, ...eventWithoutSequence } = event;
    void _removedSequence;
    expect(
      sessionLifecycleResponseSchema.safeParse({
        ...lifecycleResponse,
        events: [eventWithoutSequence],
      }).success,
    ).toBe(false);
    const { causedByEventId: _removedCause, ...eventWithoutCause } = event;
    void _removedCause;
    expect(
      sessionLifecycleResponseSchema.safeParse({
        ...lifecycleResponse,
        events: [eventWithoutCause],
      }).success,
    ).toBe(false);

    const interactionResponse = {
      replayed: false,
      interactionType: "character.move",
      session,
      events: [event],
      execution: { ...execution, commandType: "interaction.execute" },
      publication,
    };
    expect(interactionResponseSchema.parse(interactionResponse)).toEqual(interactionResponse);
    expect(
      interactionResponseSchema.parse({ ...interactionResponse, replayed: true }).replayed,
    ).toBe(true);
    expect(
      interactionResponseSchema.safeParse({ ...interactionResponse, replayed: undefined }).success,
    ).toBe(false);
    expect(
      interactionResponseSchema.safeParse({ ...interactionResponse, interactionType: " " }).success,
    ).toBe(false);
    expect(interactionResponseSchema.safeParse({ ...interactionResponse, extra: 1 }).success).toBe(
      false,
    );

    const recoveryResponse = {
      session,
      story,
      world,
      events: [event],
      nextSequence: 2,
      unsequencedEventCount: 0,
      sequenceContiguous: true,
      consistent: true,
      notes: [],
    };
    expect(sessionRecoveryResponseSchema.parse(recoveryResponse)).toEqual(recoveryResponse);
    expect(
      sessionRecoveryResponseSchema.safeParse({ ...recoveryResponse, nextSequence: 0 }).success,
    ).toBe(false);
    expect(
      sessionRecoveryResponseSchema.safeParse({
        ...recoveryResponse,
        unsequencedEventCount: -1,
      }).success,
    ).toBe(false);
    expect(
      sessionRecoveryResponseSchema.safeParse({ ...recoveryResponse, sequenceContiguous: "yes" })
        .success,
    ).toBe(false);
    expect(
      sessionRecoveryResponseSchema.safeParse({ ...recoveryResponse, consistent: 1 }).success,
    ).toBe(false);
    expect(
      sessionRecoveryResponseSchema.safeParse({ ...recoveryResponse, notes: [1] }).success,
    ).toBe(false);
    expect(sessionRecoveryResponseSchema.safeParse({ ...recoveryResponse, extra: 1 }).success).toBe(
      false,
    );
  });

  it("requires causal fields on event contracts while keeping causedByEventId optional on creation", () => {
    expect(eventSchema.parse(event)).toEqual(event);
    expect(eventSchema.parse({ ...event, sequence: 0, causedByEventId: ID_1 })).toMatchObject({
      sequence: 0,
      causedByEventId: ID_1,
    });
    expect(eventSchema.safeParse({ ...event, causedByEventId: "bad" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...event, sequence: -1 }).success).toBe(false);
    expect(eventSchema.safeParse({ ...event, sequence: 1.5 }).success).toBe(false);

    expect(
      createEventRequestSchema.parse({
        worldId: ID_1,
        sessionId: ID_3,
        eventType: "session.resumed",
        occurredAt: TS,
        causedByEventId: ID_4,
      }),
    ).toEqual({
      worldId: ID_1,
      sessionId: ID_3,
      eventType: "session.resumed",
      occurredAt: TS,
      causedByEventId: ID_4,
    });
    expect(
      createEventRequestSchema.safeParse({
        worldId: ID_1,
        eventType: "session.started",
        causedByEventId: "bad",
      }).success,
    ).toBe(false);
    expect(
      createEventRequestSchema.safeParse({
        worldId: ID_1,
        eventType: "interaction.applied",
        occurredAt: TS,
        payload: {
          commandId: COMMAND_ID,
          interactionType: "character.move",
          outcome: { characterId: ID_2 },
        },
      }).success,
    ).toBe(true);
  });
});
