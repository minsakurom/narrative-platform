import { DomainError } from "./errors.js";
import { ENTITY_ID_PATTERN } from "./values.js";

export function isValidEntityId(value: unknown): value is string {
  return typeof value === "string" && ENTITY_ID_PATTERN.test(value);
}

/** Validates a UUID entity identifier and normalizes it to lowercase. */
export function assertEntityId(value: unknown, field = "id"): string {
  if (!isValidEntityId(value)) {
    throw new DomainError("VALIDATION_ERROR", `${field} must be a valid UUID`, {
      details: { field },
    });
  }
  return value.toLowerCase();
}

/**
 * Generates a time-ordered UUIDv7 identifier using the Web Crypto API so the
 * domain stays runtime-neutral. IDs are assigned by the domain layer before
 * persistence so they are stable across storage engines, retries and process
 * restarts. Callers may supply a deterministic ID instead.
 */
export function generateEntityId(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  let timestamp = BigInt(Date.now());
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = Number(timestamp & 0xffn);
    timestamp >>= 8n;
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
