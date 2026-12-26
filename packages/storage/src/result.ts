import { DomainError, type DomainErrorCode } from "@narrative/domain";

export type Result<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: DomainError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T = never>(error: DomainError): Result<T> {
  return { ok: false, error };
}

interface DriverErrorLike {
  readonly code?: unknown;
  readonly message?: unknown;
  readonly cause?: unknown;
}

function collectDriverErrors(error: unknown): DriverErrorLike[] {
  const chain: DriverErrorLike[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 6; depth += 1) {
    if (current === null || typeof current !== "object") {
      break;
    }
    const candidate = current as DriverErrorLike;
    chain.push(candidate);
    current = candidate.cause;
  }
  return chain;
}

/**
 * Translates recognized SQLite/PostgreSQL constraint and trigger failures into
 * typed domain errors, walking wrapped `cause` chains (such as DrizzleQueryError).
 * Returns null for unexpected failures so callers do not mask programming or
 * infrastructure errors as validation failures.
 */
export function translateDriverError(error: unknown, subject: string): DomainError | null {
  if (error instanceof DomainError) {
    return error;
  }

  for (const driverError of collectDriverErrors(error)) {
    const code = typeof driverError.code === "string" ? driverError.code : "";
    const message = typeof driverError.message === "string" ? driverError.message : "";

    if (message.toLowerCase().includes("immutable") || code === "P0001") {
      return new DomainError("IMMUTABLE_RECORD", `${subject} is immutable`, {
        details: { driverCode: code || undefined },
        cause: error,
      });
    }

    if (
      code === "SQLITE_CONSTRAINT_PRIMARYKEY" ||
      code === "SQLITE_CONSTRAINT_UNIQUE" ||
      code === "23505"
    ) {
      return new DomainError("CONFLICT", `${subject} conflicts with an existing record`, {
        details: { driverCode: code },
        cause: error,
      });
    }

    if (code === "SQLITE_CONSTRAINT_FOREIGNKEY" || code === "23503") {
      return new DomainError(
        "INVALID_REFERENCE",
        `${subject} references a record that does not exist`,
        { details: { driverCode: code }, cause: error },
      );
    }

    if (code === "SQLITE_CONSTRAINT_CHECK" || code === "23514" || code === "23502") {
      return new DomainError("INVARIANT_VIOLATION", `${subject} violates a storage constraint`, {
        details: { driverCode: code },
        cause: error,
      });
    }
  }

  return null;
}

export function toDomainError(error: unknown, subject: string): DomainError {
  if (error instanceof DomainError) {
    return error;
  }
  const translated = translateDriverError(error, subject);
  if (translated !== null) {
    return translated;
  }
  throw error;
}

export async function capture<T>(
  subject: string,
  operation: () => T | Promise<T>,
): Promise<Result<T>> {
  try {
    return ok(await operation());
  } catch (error) {
    return err(toDomainError(error, subject));
  }
}

export function domainError(
  code: DomainErrorCode,
  message: string,
  details?: unknown,
): DomainError {
  return new DomainError(code, message, details !== undefined ? { details } : undefined);
}
