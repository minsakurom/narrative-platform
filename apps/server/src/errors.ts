/**
 * A dependency or optional server capability is unavailable. Only sanitized
 * details belong here: upstream payloads and credentials must never be copied
 * into error responses or logs.
 */
export class ServiceUnavailableError extends Error {
  readonly reason: string;
  readonly details: Readonly<Record<string, string | number | boolean>> | undefined;

  constructor(
    message: string,
    reason: string,
    details?: Readonly<Record<string, string | number | boolean>>,
  ) {
    super(message);
    this.name = "ServiceUnavailableError";
    this.reason = reason;
    this.details = details;
  }
}

export function isServiceUnavailableError(error: unknown): error is ServiceUnavailableError {
  return error instanceof ServiceUnavailableError;
}
