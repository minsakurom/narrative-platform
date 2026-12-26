import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import { normalizeEntityType, type EntityType } from "./relationship.js";
import { EVENT_SCHEMA_VERSION, MAX_LIST_ITEMS, MAX_SCHEMA_VERSION } from "./values.js";
import {
  assertInteger,
  assertIsoTimestamp,
  assertString,
  normalizeNullableId,
  validationError,
} from "./validation.js";

const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9]*(?:\.[a-z0-9][a-z0-9_-]*)+$/;

export type EventPayloadValidator = (payload: JsonObject) => void;
function assertKeys(payload: JsonObject, allowed: readonly string[]): void {
  const unexpected = Object.keys(payload).filter((key) => !allowed.includes(key));
  if (unexpected.length > 0)
    throw validationError("Event payload contains unsupported fields", { unexpected });
}
const emptyPayload: EventPayloadValidator = (payload) => assertKeys(payload, []);
const movedPayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["from", "to"]);
  assertString(payload.from, "payload.from", { minLength: 1, maxLength: 200 });
  assertString(payload.to, "payload.to", { minLength: 1, maxLength: 200 });
};
const oathPayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["ideal"]);
  assertInteger(payload.ideal, "payload.ideal");
};
const pausePayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["reason"]);
  if (payload.reason !== undefined)
    assertString(payload.reason, "payload.reason", { maxLength: 200 });
};
const continuePayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["note"]);
  if (payload.note !== undefined) assertString(payload.note, "payload.note", { maxLength: 2000 });
};
const interactionAppliedPayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["commandId", "interactionType", "idempotencyKey", "outcome"]);
  assertEntityId(payload.commandId, "payload.commandId");
  assertString(payload.interactionType, "payload.interactionType", {
    minLength: 1,
    maxLength: 128,
  });
  if (payload.idempotencyKey !== undefined)
    assertString(payload.idempotencyKey, "payload.idempotencyKey", { maxLength: 200 });
  if (
    payload.outcome !== undefined &&
    (payload.outcome === null ||
      typeof payload.outcome !== "object" ||
      Array.isArray(payload.outcome))
  )
    throw validationError("payload.outcome must be an object", { field: "payload.outcome" });
};
const arrivedPayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["location"]);
  assertString(payload.location, "payload.location", { minLength: 1, maxLength: 200 });
};
const compensationPayload: EventPayloadValidator = (payload) => {
  assertKeys(payload, ["compensatesEventId", "reason"]);
  assertEntityId(payload.compensatesEventId, "payload.compensatesEventId");
  if (payload.reason !== undefined)
    assertString(payload.reason, "payload.reason", { maxLength: 2000 });
};

/**
 * Event payload validators registered by `(eventType, schemaVersion)`.
 * New event types and new payload versions are additive entries here; an
 * unsupported pair is always rejected on append.
 */
export const EVENT_PAYLOAD_REGISTRY: Readonly<
  Record<string, Readonly<Record<number, EventPayloadValidator>>>
> = Object.freeze(
  Object.fromEntries([
    ["character.oath_spoken", { 1: oathPayload }],
    ["character.moved", { 1: movedPayload }],
    ["character.arrived", { 1: arrivedPayload }],
    ...["world.created", "scene.started", "session.cross"].map((type) => [
      type,
      { 1: emptyPayload },
    ]),
    ["session.paused", { 1: pausePayload }],
    ["session.continued", { 1: continuePayload }],
    ...["session.started", "session.resumed", "session.completed", "session.archived"].map(
      (type) => [type, { 1: emptyPayload }],
    ),
    ["interaction.applied", { 1: interactionAppliedPayload }],
    ["event.compensated", { 1: compensationPayload }],
  ]),
);

/** Returns whether the domain event contract registry accepts this pair. */
export function isSupportedEventContract(eventType: string, schemaVersion: number): boolean {
  return EVENT_PAYLOAD_REGISTRY[eventType]?.[schemaVersion] !== undefined;
}

export function validateEventPayload(
  eventType: string,
  schemaVersion: number,
  payload: JsonObject,
): void {
  const versioned = EVENT_PAYLOAD_REGISTRY[eventType];
  const validator = versioned?.[schemaVersion];
  if (validator === undefined) {
    throw validationError(
      `Unsupported event type or schema version: ${eventType}@${schemaVersion}`,
      { eventType, schemaVersion },
    );
  }
  validator(payload);
}

export interface RelatedEntityRef {
  readonly entityType: EntityType;
  readonly entityId: string;
}

export interface Event {
  readonly id: string;
  readonly worldId: string;
  readonly eventType: string;
  readonly payload: JsonObject;
  readonly occurredAt: string;
  readonly recordedAt: string;
  readonly relatedEntities: readonly RelatedEntityRef[];
  readonly sessionId: string | null;
  readonly schemaVersion: number;
  /**
   * Per-aggregate commit sequence allocated by the append-only event log
   * inside the writing transaction. The aggregate is `session:<sessionId>`
   * for session-scoped events and `world:<worldId>` for world-scoped events.
   */
  readonly sequence: number;
  /** Earlier event that directly caused this one, if known. */
  readonly causedByEventId: string | null;
}

export interface CreateEventInput {
  readonly id?: string;
  readonly worldId: string;
  readonly eventType: string;
  readonly payload?: JsonObject;
  readonly occurredAt: string;
  readonly relatedEntities?: readonly RelatedEntityRef[];
  readonly sessionId?: string | null;
  readonly schemaVersion?: number;
  /**
   * Earlier event that directly caused this one. Validated against the event
   * log so the cause exists and belongs to the same world (and session, when
   * both events are session-scoped).
   */
  readonly causedByEventId?: string | null;
}

export type CompensatingEventPayload = JsonObject & {
  readonly compensatesEventId: string;
  readonly reason?: string;
};

export interface CreateCompensatingEventInput extends Omit<
  CreateEventInput,
  "eventType" | "payload" | "schemaVersion"
> {
  readonly eventType?: "event.compensated";
  readonly payload: CompensatingEventPayload;
  readonly schemaVersion?: 1;
}

export interface CompensatingEvent extends Event {
  readonly eventType: "event.compensated";
  readonly payload: CompensatingEventPayload;
  readonly schemaVersion: 1;
}

function normalizeRelatedEntities(value: unknown): readonly RelatedEntityRef[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw validationError("relatedEntities must be an array", { field: "relatedEntities" });
  }
  if (value.length > MAX_LIST_ITEMS) {
    throw validationError(`relatedEntities must contain at most ${MAX_LIST_ITEMS} items`, {
      field: "relatedEntities",
    });
  }
  const seen = new Set<string>();
  const refs: RelatedEntityRef[] = [];
  for (const [index, entry] of value.entries()) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      throw validationError(`relatedEntities.${index} must be an object`, {
        field: "relatedEntities",
      });
    }
    const candidate = entry as Record<string, unknown>;
    const entityType = normalizeEntityType(
      candidate.entityType,
      `relatedEntities.${index}.entityType`,
    );
    const entityId = assertEntityId(candidate.entityId, `relatedEntities.${index}.entityId`);
    const key = `${entityType}:${entityId}`;
    if (seen.has(key)) {
      throw validationError("relatedEntities must not contain duplicate references", {
        field: "relatedEntities",
        duplicate: key,
      });
    }
    seen.add(key);
    refs.push({ entityType, entityId });
  }
  return refs;
}

export function createEvent(input: CreateEventInput, clock?: Clock): Event;
export function createEvent(input: CreateEventInput, clock: Clock = systemClock): Event {
  const eventType = assertString(input.eventType, "eventType", {
    minLength: 3,
    maxLength: 128,
    pattern: EVENT_TYPE_PATTERN,
    patternMessage:
      'eventType must be a namespaced lowercase identifier such as "character.created"',
  });
  const occurredAt = assertIsoTimestamp(input.occurredAt, "occurredAt");
  const recordedAt = readClock(clock);
  const payload = normalizeJsonObject(input.payload, "payload");
  const schemaVersion =
    input.schemaVersion === undefined
      ? EVENT_SCHEMA_VERSION
      : assertInteger(input.schemaVersion, "schemaVersion", { min: 1, max: MAX_SCHEMA_VERSION });
  validateEventPayload(eventType, schemaVersion, payload);

  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    eventType,
    payload,
    occurredAt,
    recordedAt,
    relatedEntities: normalizeRelatedEntities(input.relatedEntities),
    sessionId:
      input.sessionId === undefined || input.sessionId === null
        ? null
        : assertEntityId(input.sessionId, "sessionId"),
    schemaVersion,
    // Standalone events are the first event of a hypothetical aggregate.
    // Persistent adapters always allocate the real sequence from the event log.
    sequence: 1,
    causedByEventId: normalizeNullableId(input.causedByEventId, "causedByEventId"),
  };
}

export function createCompensatingEvent(
  input: Omit<CreateCompensatingEventInput, "eventType" | "schemaVersion">,
  clock: Clock = systemClock,
): CompensatingEvent {
  const event = createEvent(
    {
      ...input,
      eventType: "event.compensated",
      schemaVersion: 1,
    },
    clock,
  );
  return {
    ...event,
    eventType: "event.compensated",
    payload: event.payload as CompensatingEventPayload,
    schemaVersion: 1,
  };
}

/**
 * Committed events are immutable history. Mutating operations must be rejected
 * and corrections expressed as new compensating events instead.
 */
export function assertEventImmutable(operation = "modify"): never {
  throw new DomainError(
    "IMMUTABLE_RECORD",
    `Committed events are immutable and cannot ${operation}; append a compensating event instead`,
    { details: { operation } },
  );
}
