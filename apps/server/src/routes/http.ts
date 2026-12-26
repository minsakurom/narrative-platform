import type { RuntimeError } from "@narrative/core-runtime";
import { entityIdSchema, type ApiErrorCode } from "@narrative/contracts";
import type { DomainError } from "@narrative/domain";
import type { Result } from "@narrative/storage";
import { z, type ZodType } from "zod";

export const idParamsSchema = z.strictObject({
  id: entityIdSchema,
});

export class RequestValidationError extends Error {
  readonly issues: unknown;

  constructor(message: string, issues: unknown) {
    super(message);
    this.name = "RequestValidationError";
    this.issues = issues;
  }
}

export function parseContract<T>(schema: ZodType<T>, input: unknown, label = "Request"): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new RequestValidationError(`${label} validation failed`, result.error.issues);
  }
  return result.data;
}

export function unwrapResult<T>(result: Result<T>): T {
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}

export function mapRuntimeErrorToHttp(error: RuntimeError): {
  readonly statusCode: number;
  readonly code: ApiErrorCode;
  readonly message: string;
  readonly details: unknown;
} {
  const details =
    error.details !== undefined
      ? { runtimeCode: error.code, details: error.details }
      : { runtimeCode: error.code };

  switch (error.code) {
    case "INVALID_COMMAND":
      return {
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: error.message,
        details,
      };
    case "COMMAND_NOT_SUPPORTED":
    case "CONTROL_MODE_UNSUPPORTED":
    case "CONTROL_MODE_DENIED":
    case "EXECUTION_LIMIT_EXCEEDED":
      return {
        statusCode: 422,
        code: "UNPROCESSABLE_ENTITY",
        message: error.message,
        details,
      };
    case "EXECUTION_STATE_INVALID":
    case "EXECUTION_FAILED":
    case "SERVICE_NOT_REGISTERED":
      return {
        statusCode: 500,
        code: "INTERNAL_ERROR",
        message: error.message,
        details,
      };
  }
}

export function mapDomainErrorToHttp(error: DomainError): {
  readonly statusCode: number;
  readonly code: ApiErrorCode;
  readonly message: string;
  readonly details: unknown;
} {
  const details =
    error.details !== undefined
      ? { domainCode: error.code, details: error.details }
      : { domainCode: error.code };

  switch (error.code) {
    case "VALIDATION_ERROR":
      return {
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: error.message,
        details,
      };
    case "NOT_FOUND":
      return {
        statusCode: 404,
        code: "NOT_FOUND",
        message: error.message,
        details,
      };
    case "CONFLICT":
    case "IMMUTABLE_RECORD":
    case "INVALID_TRANSITION":
      return {
        statusCode: 409,
        code: "CONFLICT",
        message: error.message,
        details,
      };
    case "INVALID_REFERENCE":
    case "INVARIANT_VIOLATION":
      return {
        statusCode: 422,
        code: "UNPROCESSABLE_ENTITY",
        message: error.message,
        details,
      };
  }
}
