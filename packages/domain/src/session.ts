import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import { SESSION_STATUSES, SESSION_TRANSITIONS, type SessionStatus } from "./values.js";
import {
  assertExpectedVersion,
  assertUpdateFields,
  assertVersionMatches,
  validationError,
} from "./validation.js";

export { SESSION_STATUSES, SESSION_TRANSITIONS };
export type { SessionStatus };

export interface Session {
  readonly id: string;
  readonly storyId: string;
  readonly worldId: string;
  readonly status: SessionStatus;
  readonly config: JsonObject;
  readonly currentState: JsonObject;
  readonly createdAt: string;
  readonly startedAt: string | null;
  readonly modifiedAt: string;
  readonly version: number;
}

export interface CreateSessionInput {
  readonly id?: string;
  readonly storyId: string;
  readonly worldId: string;
  readonly config?: JsonObject;
  readonly currentState?: JsonObject;
}

export interface UpdateSessionInput {
  readonly config?: JsonObject;
  readonly currentState?: JsonObject;
  readonly expectedVersion?: number;
}

export interface TransitionSessionInput {
  readonly status: SessionStatus;
  readonly expectedVersion?: number;
}

const SESSION_UPDATE_FIELDS = ["config", "currentState"] as const;

export function normalizeSessionStatus(value: unknown): SessionStatus {
  if (typeof value === "string" && (SESSION_STATUSES as readonly string[]).includes(value)) {
    return value as SessionStatus;
  }
  throw validationError(`status must be one of: ${SESSION_STATUSES.join(", ")}`, {
    field: "status",
  });
}

export function canTransitionSession(from: SessionStatus, to: SessionStatus): boolean {
  return SESSION_TRANSITIONS[from].includes(to);
}

export function createSession(input: CreateSessionInput, clock: Clock = systemClock): Session {
  const now = readClock(clock);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    storyId: assertEntityId(input.storyId, "storyId"),
    worldId: assertEntityId(input.worldId, "worldId"),
    status: "Created",
    config: normalizeJsonObject(input.config, "config"),
    currentState: normalizeJsonObject(input.currentState, "currentState"),
    createdAt: now,
    startedAt: null,
    modifiedAt: now,
    version: 1,
  };
}

export function updateSession(
  session: Session,
  update: UpdateSessionInput,
  clock: Clock = systemClock,
): Session {
  if (session.status === "Completed" || session.status === "Archived") {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Session in status ${session.status} cannot be modified`,
      { details: { status: session.status } },
    );
  }
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Session", session.version, expectedVersion);
  assertUpdateFields(update, "Session", SESSION_UPDATE_FIELDS);

  return {
    ...session,
    config:
      update.config !== undefined ? normalizeJsonObject(update.config, "config") : session.config,
    currentState:
      update.currentState !== undefined
        ? normalizeJsonObject(update.currentState, "currentState")
        : session.currentState,
    modifiedAt: readClock(clock),
    version: session.version + 1,
  };
}

export function transitionSession(
  session: Session,
  input: TransitionSessionInput,
  clock: Clock = systemClock,
): Session {
  const targetStatus = normalizeSessionStatus(input.status);
  const expectedVersion = assertExpectedVersion(input.expectedVersion);
  assertVersionMatches("Session", session.version, expectedVersion);

  if (!canTransitionSession(session.status, targetStatus)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Invalid session status transition from ${session.status} to ${targetStatus}`,
      {
        details: {
          from: session.status,
          to: targetStatus,
          allowedTransitions: SESSION_TRANSITIONS[session.status],
        },
      },
    );
  }

  const now = readClock(clock);
  return {
    ...session,
    status: targetStatus,
    startedAt: targetStatus === "Active" && session.startedAt === null ? now : session.startedAt,
    modifiedAt: now,
    version: session.version + 1,
  };
}
