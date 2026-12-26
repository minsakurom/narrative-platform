import type { Clock, JsonObject } from "@narrative/domain";
import { runtimeError } from "./errors.js";
import {
  assertActorRef,
  assertCommandType,
  normalizeCommandId,
  normalizeIdempotencyKey,
  normalizeMetadata,
  type ActorRef,
} from "./validation.js";

export interface ExecutionLimits {
  readonly maxStages: number;
  readonly timeoutMs: number | null;
}

export const DEFAULT_EXECUTION_LIMITS: ExecutionLimits = Object.freeze({
  maxStages: 32,
  timeoutMs: 30_000,
});

export function validateExecutionLimits(limits: ExecutionLimits): ExecutionLimits {
  if (!Number.isInteger(limits.maxStages) || limits.maxStages < 1) {
    throw runtimeError("INVALID_COMMAND", "Execution maxStages must be a positive integer", {
      maxStages: limits.maxStages,
    });
  }
  if (limits.timeoutMs !== null && (!Number.isFinite(limits.timeoutMs) || limits.timeoutMs <= 0)) {
    throw runtimeError("INVALID_COMMAND", "Execution timeoutMs must be positive or null", {
      timeoutMs: limits.timeoutMs,
    });
  }
  return limits;
}

export interface ExecutionContext {
  readonly executionId: string;
  readonly commandId: string;
  readonly commandType: string;
  readonly actor: ActorRef;
  readonly idempotencyKey: string | null;
  readonly startedAt: string;
  readonly deadlineAt: string | null;
  readonly metadata: JsonObject;
  readonly limits: ExecutionLimits;
}

export interface CreateExecutionContextInput {
  readonly commandType: string;
  readonly commandId?: string;
  readonly actor?: ActorRef;
  readonly idempotencyKey?: string | null;
  readonly metadata?: JsonObject;
  readonly limits?: ExecutionLimits;
}

/**
 * Execution context is transient orchestration state. It is never written to
 * storage; only durable domain entities and committed events are persisted.
 */
export function createExecutionContext(
  input: CreateExecutionContextInput,
  clock: Clock,
  defaultLimits: ExecutionLimits = DEFAULT_EXECUTION_LIMITS,
): ExecutionContext {
  const commandType = assertCommandType(input.commandType);
  const limits = validateExecutionLimits(input.limits ?? defaultLimits);
  const startedAt = clock.now();
  const deadlineAt =
    limits.timeoutMs === null
      ? null
      : new Date(Date.parse(startedAt) + limits.timeoutMs).toISOString();
  return {
    executionId: normalizeCommandId(undefined),
    commandId: normalizeCommandId(input.commandId),
    commandType,
    actor: assertActorRef(input.actor),
    idempotencyKey: normalizeIdempotencyKey(input.idempotencyKey),
    startedAt,
    deadlineAt,
    metadata: normalizeMetadata(input.metadata),
    limits,
  };
}
