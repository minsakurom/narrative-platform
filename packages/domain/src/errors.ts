export const DOMAIN_ERROR_CODES = [
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "CONFLICT",
  "INVALID_REFERENCE",
  "INVARIANT_VIOLATION",
  "INVALID_TRANSITION",
  "IMMUTABLE_RECORD",
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];

export interface DomainErrorOptions {
  readonly details?: unknown;
  readonly cause?: unknown;
}

/**
 * Base error for every violated domain rule. Persistence adapters translate
 * database failures into the same codes so callers see consistent semantics.
 */
export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details: unknown;

  constructor(code: DomainErrorCode, message: string, options: DomainErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "DomainError";
    this.code = code;
    this.details = options.details;
  }
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
