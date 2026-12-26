import type { ApiError, ClientErrorKind } from "@narrative/contracts";

export interface ApiClientErrorInit {
  readonly kind: ClientErrorKind;
  readonly cause?: unknown;
  readonly status?: number;
  readonly code?: string;
  readonly apiError?: ApiError;
  readonly details?: unknown;
}

/**
 * Normalized failure raised by the Narrative Platform API client.
 * `kind` identifies the failure class so UIs can present actionable states.
 */
export class ApiClientError extends Error {
  readonly kind: ClientErrorKind;
  readonly status: number | undefined;
  readonly code: string | undefined;
  readonly apiError: ApiError | undefined;
  readonly details: unknown;

  constructor(message: string, init: ApiClientErrorInit) {
    super(message, init.cause !== undefined ? { cause: init.cause } : undefined);
    this.name = "ApiClientError";
    this.kind = init.kind;
    this.status = init.status;
    this.code = init.code;
    this.apiError = init.apiError;
    this.details = init.details;
  }
}
