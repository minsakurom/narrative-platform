import { DomainError } from "./errors.js";
import type { JsonObject, JsonValue } from "./values.js";

export type { JsonArray, JsonObject, JsonPrimitive, JsonValue } from "./values.js";

const MAX_JSON_DEPTH = 32;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isJsonValue(value: unknown, depth = 0): value is JsonValue {
  if (depth > MAX_JSON_DEPTH) {
    return false;
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return true;
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (Array.isArray(value)) {
    return value.every((item) => isJsonValue(item, depth + 1));
  }
  if (isPlainObject(value)) {
    return Object.values(value).every((item) => isJsonValue(item, depth + 1));
  }
  return false;
}

export function isJsonObject(value: unknown): value is JsonObject {
  return isPlainObject(value) && Object.values(value).every((item) => isJsonValue(item));
}

export function cloneJsonValue(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map((item) => cloneJsonValue(item));
  }
  if (value !== null && typeof value === "object") {
    const cloned: Record<string, JsonValue> = {};
    for (const [key, entry] of Object.entries(value)) {
      cloned[key] = cloneJsonValue(entry);
    }
    return cloned;
  }
  return value;
}

/**
 * Validates a JSON object value, deep-clones it so callers cannot mutate
 * persisted or referenced data through shared references, and treats
 * `undefined` as an empty object.
 */
export function normalizeJsonObject(value: unknown, field: string): JsonObject {
  if (value === undefined) {
    return {};
  }
  if (!isJsonObject(value)) {
    throw new DomainError("VALIDATION_ERROR", `${field} must be a JSON object`, {
      details: { field },
    });
  }
  return cloneJsonValue(value) as JsonObject;
}
