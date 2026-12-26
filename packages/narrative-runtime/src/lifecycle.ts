import { assertEntityId, runtimeError } from "@narrative/core-runtime";
import {
  DomainError,
  SESSION_STATUSES,
  SESSION_TRANSITIONS,
  canTransitionSession,
  type JsonObject,
  type Session,
  type SessionStatus,
} from "@narrative/domain";
import {
  SESSION_LIFECYCLE_ACTIONS,
  type SessionLifecycleAction,
  type SessionLifecycleInput,
} from "./types.js";

export interface NormalizedLifecycleInput {
  readonly sessionId: string;
  readonly action: SessionLifecycleAction;
  readonly expectedVersion: number | null;
  readonly commandId?: string;
  readonly causedByEventId: string | null;
  readonly reason: string | null;
  readonly note: string | null;
}

export type LifecyclePlan =
  | {
      readonly kind: "continue";
      readonly eventType: "session.continued";
      readonly payload: JsonObject;
    }
  | {
      readonly kind: "transition";
      readonly status: SessionStatus;
      readonly eventType: string;
      readonly payload: JsonObject;
    };

function normalizeOptionalText(value: unknown, field: string, maxLength: number): string | null {
  if (value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    throw runtimeError("INVALID_COMMAND", `${field} must be a string`, { field });
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    throw runtimeError(
      "INVALID_COMMAND",
      `${field} must contain between 1 and ${maxLength} characters`,
      { field },
    );
  }
  return trimmed;
}

export function normalizeLifecycleInput(input: SessionLifecycleInput): NormalizedLifecycleInput {
  if (input === null || typeof input !== "object") {
    throw runtimeError("INVALID_COMMAND", "Lifecycle input must be an object");
  }
  const action = input.action;
  if (
    typeof action !== "string" ||
    !(SESSION_LIFECYCLE_ACTIONS as readonly string[]).includes(action)
  ) {
    throw runtimeError(
      "INVALID_COMMAND",
      `action must be one of: ${SESSION_LIFECYCLE_ACTIONS.join(", ")}`,
      { field: "action" },
    );
  }
  const sessionId = assertEntityId(input.sessionId, "sessionId");

  let expectedVersion: number | null = null;
  if (input.expectedVersion !== undefined) {
    if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 1) {
      throw runtimeError("INVALID_COMMAND", "expectedVersion must be a positive integer", {
        field: "expectedVersion",
      });
    }
    expectedVersion = input.expectedVersion;
  }

  let causedByEventId: string | null = null;
  if (input.causedByEventId !== undefined && input.causedByEventId !== null) {
    causedByEventId = assertEntityId(input.causedByEventId, "causedByEventId");
  }

  const reason = normalizeOptionalText(input.reason, "reason", 200);
  const note = normalizeOptionalText(input.note, "note", 2000);

  if (action === "pause") {
    if (note !== null) {
      throw runtimeError("INVALID_COMMAND", "note is only supported by session.continue", {
        field: "note",
      });
    }
  } else if (action === "continue") {
    if (reason !== null) {
      throw runtimeError("INVALID_COMMAND", "reason is only supported by session.pause", {
        field: "reason",
      });
    }
  } else if (reason !== null || note !== null) {
    throw runtimeError(
      "INVALID_COMMAND",
      `reason and note are not supported by session.${action}`,
      { field: reason !== null ? "reason" : "note" },
    );
  }

  return {
    sessionId,
    action: action as SessionLifecycleAction,
    expectedVersion,
    ...(input.commandId !== undefined ? { commandId: input.commandId } : {}),
    causedByEventId,
    reason,
    note,
  };
}

function transitionPlan(
  session: Session,
  target: SessionStatus,
  eventType: string,
  payload: JsonObject,
): LifecyclePlan {
  if (!canTransitionSession(session.status, target)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Invalid session status transition from ${session.status} to ${target}`,
      {
        details: {
          from: session.status,
          to: target,
          allowedTransitions: SESSION_TRANSITIONS[session.status],
          knownStatuses: SESSION_STATUSES,
        },
      },
    );
  }
  return { kind: "transition", status: target, eventType, payload };
}

/**
 * Pure lifecycle rule planning on top of the persisted domain Session.
 * `finish` maps to the existing domain `Completed` status and `archive` to
 * `Archived`; no new session statuses or narrative rules are invented.
 */
export function planLifecycle(
  action: SessionLifecycleAction,
  session: Session,
  reason: string | null,
  note: string | null,
): LifecyclePlan {
  switch (action) {
    case "start":
      if (session.status !== "Created") {
        throw new DomainError(
          "INVALID_TRANSITION",
          `Session ${session.id} is ${session.status}; only Created sessions can start`,
          {
            details: {
              sessionId: session.id,
              from: session.status,
              requiredStatus: "Created",
            },
          },
        );
      }
      return transitionPlan(session, "Active", "session.started", {});
    case "continue":
      if (session.status !== "Active") {
        throw new DomainError(
          "INVALID_TRANSITION",
          `Session ${session.id} is ${session.status}; only Active sessions can continue`,
          {
            details: {
              sessionId: session.id,
              from: session.status,
              requiredStatus: "Active",
            },
          },
        );
      }
      return {
        kind: "continue",
        eventType: "session.continued",
        payload: note !== null ? { note } : {},
      };
    case "pause":
      return transitionPlan(session, "Paused", "session.paused", reason !== null ? { reason } : {});
    case "resume":
      if (session.status !== "Paused") {
        throw new DomainError(
          "INVALID_TRANSITION",
          `Session ${session.id} is ${session.status}; only Paused sessions can resume`,
          {
            details: {
              sessionId: session.id,
              from: session.status,
              requiredStatus: "Paused",
            },
          },
        );
      }
      return transitionPlan(session, "Active", "session.resumed", {});
    case "finish":
      return transitionPlan(session, "Completed", "session.completed", {});
    case "archive":
      return transitionPlan(session, "Archived", "session.archived", {});
  }
}

export function describeLifecycleCommand(action: SessionLifecycleAction): string {
  return `session.${action}`;
}
