import {
  ENTITY_ID_PATTERN,
  generateEntityId,
  type JsonObject,
  type JsonValue,
} from "@narrative/domain";
import { runtimeError } from "./errors.js";

export const ACTOR_KINDS = ["human", "ai", "simulation", "system"] as const;

export type ActorKind = (typeof ACTOR_KINDS)[number];

export interface ActorRef {
  readonly kind: ActorKind;
  readonly id: string;
}

export const DEFAULT_ACTOR: ActorRef = Object.freeze({ kind: "human", id: "runtime" });

export function isPlainJsonObject(value: unknown): value is JsonObject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  return true;
}

export function assertNonEmptyString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string") {
    throw runtimeError("INVALID_COMMAND", `${field} must be a non-empty string`, { field });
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

export function assertActorRef(value: unknown): ActorRef {
  if (value === undefined) {
    return DEFAULT_ACTOR;
  }
  if (!isPlainJsonObject(value)) {
    throw runtimeError("INVALID_COMMAND", "actor must be an object", { field: "actor" });
  }
  const kind = value.kind;
  if (typeof kind !== "string" || !(ACTOR_KINDS as readonly string[]).includes(kind)) {
    throw runtimeError("INVALID_COMMAND", `actor.kind must be one of: ${ACTOR_KINDS.join(", ")}`, {
      field: "actor.kind",
    });
  }
  const id = assertNonEmptyString(value.id, "actor.id", 128);
  return { kind: kind as ActorKind, id };
}

export function assertCommandType(value: unknown): string {
  return assertNonEmptyString(value, "commandType", 128);
}

export function assertEntityId(value: unknown, field: string): string {
  if (typeof value !== "string" || !ENTITY_ID_PATTERN.test(value)) {
    throw runtimeError("INVALID_COMMAND", `${field} must be a valid UUID entity identifier`, {
      field,
    });
  }
  return value;
}

export function normalizeCommandId(value: unknown): string {
  return value === undefined ? generateEntityId() : assertEntityId(value, "commandId");
}

export function normalizeIdempotencyKey(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  return assertNonEmptyString(value, "idempotencyKey", 200);
}

export function normalizeMetadata(value: unknown): JsonObject {
  if (value === undefined) {
    return {};
  }
  if (!isPlainJsonObject(value)) {
    throw runtimeError("INVALID_COMMAND", "metadata must be a JSON object", { field: "metadata" });
  }
  return value as Readonly<Record<string, JsonValue>>;
}
