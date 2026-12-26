import {
  APPLICATION_NAME,
  type ApiError,
  type ApiErrorResponse,
  type Capability,
  type HealthResponse,
  type SystemInfoResponse,
} from "@narrative/contracts";

export const TEST_FIXED_TIMESTAMP = "2026-01-01T00:00:00.000Z";
export const TEST_APP_VERSION = "0.1.0";

export const TEST_CAPABILITIES: readonly Capability[] = [
  {
    id: "api.rest",
    name: "Versioned REST API",
    status: "available",
    description: "HTTP JSON endpoints under /api/v1 validated with shared contracts.",
  },
  {
    id: "realtime.websocket",
    name: "Realtime channels",
    status: "planned",
    description: "Reserved for the simulation runtime phase.",
  },
];

export function createHealthResponseFixture(
  overrides: Partial<HealthResponse> = {},
): HealthResponse {
  return {
    status: "ok",
    application: APPLICATION_NAME,
    version: TEST_APP_VERSION,
    timestamp: TEST_FIXED_TIMESTAMP,
    ...overrides,
  };
}

export function createSystemInfoResponseFixture(
  overrides: Partial<SystemInfoResponse> = {},
): SystemInfoResponse {
  return {
    application: APPLICATION_NAME,
    version: TEST_APP_VERSION,
    runtimeVersion: "v24.14.0",
    environment: "test",
    capabilities: TEST_CAPABILITIES.map((capability) => ({ ...capability })),
    ...overrides,
  };
}

export function createApiErrorFixture(overrides: Partial<ApiError> = {}): ApiError {
  return {
    code: "NOT_FOUND",
    message: "Route not found",
    requestId: "test-request-id",
    ...overrides,
  };
}

export function createApiErrorResponseFixture(overrides: Partial<ApiError> = {}): ApiErrorResponse {
  return { error: createApiErrorFixture(overrides) };
}
