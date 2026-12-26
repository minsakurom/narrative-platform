import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  API_ROUTES,
  apiErrorResponseSchema,
  healthResponseSchema,
  systemInfoResponseSchema,
} from "@narrative/contracts";
import { buildApp } from "../src/app.js";
import type { ServerConfig } from "../src/config.js";
import { readPackageVersion } from "../src/version.js";

const baseConfig: ServerConfig = {
  nodeEnv: "test",
  host: "127.0.0.1",
  port: 3000,
  logLevel: "silent",
  corsOrigins: [],
  storage: { driver: "sqlite", filename: ":memory:" },
};

const apps: FastifyInstance[] = [];

async function createTestApp(overrides: Partial<ServerConfig> = {}): Promise<FastifyInstance> {
  const app = await buildApp({ config: { ...baseConfig, ...overrides }, logger: false });
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe("server endpoints", () => {
  it("GET /health returns the shared HealthResponse contract", async () => {
    const app = await createTestApp();
    const response = await app.inject({ method: "GET", url: API_ROUTES.health });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/json");
    expect(typeof response.headers["x-request-id"]).toBe("string");

    const body: unknown = response.json();
    const parsed = healthResponseSchema.parse(body);
    expect(parsed.status).toBe("ok");
    expect(parsed.application).toBe("narrative-platform");
    expect(parsed.version).toBe(readPackageVersion());
    expect(new Date(parsed.timestamp).toISOString()).toBe(parsed.timestamp);
  });

  it("GET /api/v1/system/info returns runtime, environment and honest capabilities", async () => {
    const app = await createTestApp({ nodeEnv: "production" });
    const response = await app.inject({ method: "GET", url: API_ROUTES.systemInfo });

    expect(response.statusCode).toBe(200);
    const parsed = systemInfoResponseSchema.parse(response.json());
    expect(parsed.application).toBe("narrative-platform");
    expect(parsed.version).toBe(readPackageVersion());
    expect(parsed.runtimeVersion).toBe(process.version);
    expect(parsed.environment).toBe("production");

    const capabilities = new Map(
      parsed.capabilities.map((capability) => [capability.id, capability]),
    );
    expect(capabilities.get("api.rest")?.status).toBe("available");
    expect(capabilities.get("api.cors")?.status).toBe("available");
    expect(capabilities.get("simulation.runtime")?.status).toBe("available");
    expect(capabilities.get("realtime.websocket")?.status).toBe("planned");
    expect(parsed.capabilities.every((capability) => capability.description.length > 0)).toBe(true);
  });

  it("does not expose environment secrets in system information", async () => {
    const app = await createTestApp();
    const response = await app.inject({ method: "GET", url: API_ROUTES.systemInfo });
    const raw = response.body;
    expect(raw).not.toContain("SECRET");
    expect(raw).not.toContain("PATH");
    expect(raw).not.toContain("CORS_ORIGINS");
  });

  it("echoes a valid caller-provided request id and generates one otherwise", async () => {
    const app = await createTestApp();

    const echoed = await app.inject({
      method: "GET",
      url: API_ROUTES.health,
      headers: { "x-request-id": "client-request:123" },
    });
    expect(echoed.headers["x-request-id"]).toBe("client-request:123");

    const generated = await app.inject({ method: "GET", url: API_ROUTES.health });
    expect(generated.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);

    const rejected = await app.inject({
      method: "GET",
      url: API_ROUTES.health,
      headers: { "x-request-id": "invalid id with spaces!" },
    });
    expect(rejected.headers["x-request-id"]).not.toBe("invalid id with spaces!");
  });

  it("returns a contract-valid ApiErrorResponse with requestId for unknown routes", async () => {
    const app = await createTestApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/does-not-exist",
      headers: { "x-request-id": "req-404" },
    });

    expect(response.statusCode).toBe(404);
    const parsed = apiErrorResponseSchema.parse(response.json());
    expect(parsed.error.code).toBe("NOT_FOUND");
    expect(parsed.error.requestId).toBe("req-404");
    expect(response.headers["x-request-id"]).toBe("req-404");
  });

  it("handles unexpected errors through the centralized error handler without leaking internals", async () => {
    const app = await createTestApp();
    app.get("/__test__/boom", async () => {
      throw new Error("sensitive internal detail");
    });

    const response = await app.inject({ method: "GET", url: "/__test__/boom" });

    expect(response.statusCode).toBe(500);
    const parsed = apiErrorResponseSchema.parse(response.json());
    expect(parsed.error.code).toBe("INTERNAL_ERROR");
    expect(parsed.error.message).not.toContain("sensitive internal detail");
    expect(parsed.error.requestId).toBe(response.headers["x-request-id"]);
  });

  it("returns VALIDATION_ERROR for validation failures", async () => {
    const app = await createTestApp();
    app.post(
      "/__test__/validate",
      {
        schema: {
          body: {
            type: "object",
            required: ["name"],
            properties: { name: { type: "string" } },
          },
        },
      },
      async () => ({ accepted: true }),
    );

    const response = await app.inject({
      method: "POST",
      url: "/__test__/validate",
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    const parsed = apiErrorResponseSchema.parse(response.json());
    expect(parsed.error.code).toBe("VALIDATION_ERROR");
    expect(parsed.error.details).toBeDefined();
  });

  it("disables CORS when no origins are configured", async () => {
    const app = await createTestApp({ corsOrigins: [] });
    const response = await app.inject({
      method: "GET",
      url: API_ROUTES.health,
      headers: { origin: "http://localhost:5173" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows only explicitly configured CORS origins", async () => {
    const app = await createTestApp({ corsOrigins: ["http://localhost:5173"] });

    const allowed = await app.inject({
      method: "GET",
      url: API_ROUTES.health,
      headers: { origin: "http://localhost:5173" },
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const denied = await app.inject({
      method: "GET",
      url: API_ROUTES.health,
      headers: { origin: "http://evil.example" },
    });
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
