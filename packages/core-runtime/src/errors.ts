export const RUNTIME_ERROR_CODES = [
  "INVALID_COMMAND",
  "COMMAND_NOT_SUPPORTED",
  "CONTROL_MODE_UNSUPPORTED",
  "CONTROL_MODE_DENIED",
  "EXECUTION_LIMIT_EXCEEDED",
  "EXECUTION_STATE_INVALID",
  "EXECUTION_FAILED",
  "SERVICE_NOT_REGISTERED",
] as const;

export type RuntimeErrorCode = (typeof RUNTIME_ERROR_CODES)[number];

export interface RuntimeErrorOptions {
  readonly details?: unknown;
  readonly cause?: unknown;
}

/**
 * Typed failure for runtime-level concerns (invalid commands, control modes,
 * execution limits and orchestration state). Domain invariant violations keep
 * using `DomainError` so consumers can distinguish the two layers.
 */
export class RuntimeError extends Error {
  readonly code: RuntimeErrorCode;
  readonly details: unknown;

  constructor(code: RuntimeErrorCode, message: string, options: RuntimeErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "RuntimeError";
    this.code = code;
    this.details = options.details;
  }
}

export function isRuntimeError(value: unknown): value is RuntimeError {
  return value instanceof RuntimeError;
}

export function runtimeError(
  code: RuntimeErrorCode,
  message: string,
  details?: unknown,
  cause?: unknown,
): RuntimeError {
  return new RuntimeError(code, message, {
    ...(details !== undefined ? { details } : {}),
    ...(cause !== undefined ? { cause } : {}),
  });
}
