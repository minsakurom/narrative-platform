import { DomainError } from "./errors.js";
import { assertEntityId } from "./ids.js";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_LIST_ITEMS,
  MAX_LIST_ITEM_LENGTH,
  MAX_NAME_LENGTH,
} from "./values.js";

export {
  MAX_CANON_VERSION,
  MAX_DESCRIPTION_LENGTH,
  MAX_LIST_ITEMS,
  MAX_LIST_ITEM_LENGTH,
  MAX_NAME_LENGTH,
  MAX_SCHEMA_VERSION,
} from "./values.js";

const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export function validationError(message: string, details?: unknown): DomainError {
  return new DomainError(
    "VALIDATION_ERROR",
    message,
    details !== undefined ? { details } : undefined,
  );
}

export function invariantViolation(message: string, details?: unknown): DomainError {
  return new DomainError(
    "INVARIANT_VIOLATION",
    message,
    details !== undefined ? { details } : undefined,
  );
}

export function invalidReference(message: string, details?: unknown): DomainError {
  return new DomainError(
    "INVALID_REFERENCE",
    message,
    details !== undefined ? { details } : undefined,
  );
}

export function conflictError(message: string, details?: unknown): DomainError {
  return new DomainError("CONFLICT", message, details !== undefined ? { details } : undefined);
}

export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

export function assertIsoTimestamp(value: unknown, field: string): string {
  if (!isValidIsoTimestamp(value)) {
    throw validationError(`${field} must be an ISO-8601 timestamp with a timezone offset`, {
      field,
    });
  }
  return value;
}

export interface StringRules {
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly trim?: boolean;
  readonly pattern?: RegExp;
  readonly patternMessage?: string;
}

export function assertString(value: unknown, field: string, rules: StringRules = {}): string {
  if (typeof value !== "string") {
    throw validationError(`${field} must be a string`, { field });
  }
  const normalized = rules.trim === true ? value.trim() : value;
  const minLength = rules.minLength ?? 1;
  if (normalized.length < minLength) {
    throw validationError(`${field} must be at least ${minLength} character(s) long`, { field });
  }
  if (rules.maxLength !== undefined && normalized.length > rules.maxLength) {
    throw validationError(`${field} must be at most ${rules.maxLength} characters long`, { field });
  }
  if (rules.pattern !== undefined && !rules.pattern.test(normalized)) {
    throw validationError(rules.patternMessage ?? `${field} has an invalid format`, { field });
  }
  return normalized;
}

export function normalizeName(value: unknown, field = "name"): string {
  return assertString(value, field, {
    minLength: 1,
    maxLength: MAX_NAME_LENGTH,
    trim: true,
  });
}

export function normalizeDescription(value: unknown, field = "description"): string {
  if (value === undefined) {
    return "";
  }
  return assertString(value, field, { minLength: 0, maxLength: MAX_DESCRIPTION_LENGTH });
}

export function assertInteger(
  value: unknown,
  field: string,
  rules: { readonly min?: number; readonly max?: number } = {},
): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw validationError(`${field} must be an integer`, { field });
  }
  const min = rules.min ?? Number.MIN_SAFE_INTEGER;
  const max = rules.max ?? Number.MAX_SAFE_INTEGER;
  if (value < min || value > max) {
    throw validationError(`${field} must be between ${min} and ${max}`, { field });
  }
  return value;
}

export function assertVersion(value: unknown, field = "version"): number {
  return assertInteger(value, field, { min: 1 });
}

export function assertExpectedVersion(value: unknown): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  return assertInteger(value, "expectedVersion", { min: 1 });
}

export function assertVersionMatches(
  entityType: string,
  currentVersion: number,
  expectedVersion: number | undefined,
): void {
  if (expectedVersion !== undefined && expectedVersion !== currentVersion) {
    throw conflictError(
      `${entityType} version conflict: expected ${expectedVersion} but found ${currentVersion}`,
      { expectedVersion, actualVersion: currentVersion },
    );
  }
}

export interface StringArrayRules {
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly maxItemLength?: number;
}

export function assertStringArray(
  value: unknown,
  field: string,
  rules: StringArrayRules = {},
): readonly string[] {
  if (!Array.isArray(value)) {
    throw validationError(`${field} must be an array of strings`, { field });
  }
  const maxItems = rules.maxItems ?? MAX_LIST_ITEMS;
  const maxItemLength = rules.maxItemLength ?? MAX_LIST_ITEM_LENGTH;
  if (value.length > maxItems) {
    throw validationError(`${field} must contain at most ${maxItems} items`, { field });
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const [index, item] of value.entries()) {
    const normalized = assertString(item, `${field}.${index}`, {
      minLength: 1,
      maxLength: maxItemLength,
      trim: true,
    });
    if (seen.has(normalized)) {
      throw validationError(`${field} must not contain duplicate item "${normalized}"`, { field });
    }
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function normalizeNullableId(value: unknown, field: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  return assertEntityId(value, field);
}

export function assertUpdateFields(
  patch: object,
  entityType: string,
  fields: readonly string[],
): void {
  const definedFields = fields.filter(
    (field) => (patch as Record<string, unknown>)[field] !== undefined,
  );
  if (definedFields.length === 0) {
    throw validationError(
      `Updating a ${entityType} requires at least one updatable field (${fields.join(", ")})`,
      { fields },
    );
  }
}

export function assertNotArchived(archivedAt: string | null, entityType: string): void {
  if (archivedAt !== null) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `${entityType} is archived and cannot be modified`,
      { details: { archivedAt } },
    );
  }
}
