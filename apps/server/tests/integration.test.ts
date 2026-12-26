import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  API_ROUTES,
  apiErrorResponseSchema,
  healthResponseSchema,
  systemInfoResponseSchema,
  universeSchema,
  worldSchema,
} from "@narrative/contracts";
import { createNarrativeApiClient } from "@narrative/shared";
import { buildApp } from "../src/app.js";
import type { ServerConfig } from "../src/config.js";

const config: ServerConfig = {
  nodeEnv: "test",
  host: "127.0.0.1",
  port: 0,
  logLevel: "silent",
  corsOrigins: ["http://localhost:4173"],
  storage: { driver: "sqlite", filename: ":memory:" },
};

let app: FastifyInstance;
let baseUrl: string;

beforeAll(async () => {
  app = await buildApp({ config: { ...config, port: 3000 }, logger: false });
  const address = await app.listen({ host: config.host, port: 0 });
  baseUrl = address;
});

afterAll(async () => {
  await app.close();
});

describe("server integration over a real TCP socket", () => {
  it("serves health to the shared API client", async () => {
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });
    const health = await client.getHealth();

    expect(healthResponseSchema.parse(health)).toEqual(health);
    expect(health.status).toBe("ok");
    expect(health.application).toBe("narrative-platform");
    expect(Number.isNaN(Date.parse(health.timestamp))).toBe(false);
  });

  it("serves system information to the shared API client", async () => {
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });
    const info = await client.getSystemInfo();

    expect(systemInfoResponseSchema.parse(info)).toEqual(info);
    expect(info.environment).toBe("test");
    expect(info.runtimeVersion).toBe(process.version);
    expect(info.capabilities.length).toBeGreaterThan(0);
  });

  it("returns a shared contract error for unknown routes over real HTTP", async () => {
    const response = await fetch(`${baseUrl}/api/v1/missing`);
    expect(response.status).toBe(404);
    const parsed = apiErrorResponseSchema.parse(await response.json());
    expect(parsed.error.code).toBe("NOT_FOUND");
    expect(parsed.error.requestId.length).toBeGreaterThan(0);
    expect(response.headers.get("x-request-id")).toBe(parsed.error.requestId);
  });

  it("sets CORS headers for an allowed browser origin over real HTTP", async () => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: { origin: "http://localhost:4173" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:4173");
    expect(response.headers.get("x-request-id")).toBeTruthy();
  });

  it("persists domain resources over real HTTP against SQLite", async () => {
    const createUniverse = await fetch(`${baseUrl}${API_ROUTES.universes}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Socket Universe" }),
    });
    expect(createUniverse.status).toBe(201);
    const universe = universeSchema.parse(await createUniverse.json());

    const createWorld = await fetch(`${baseUrl}${API_ROUTES.worlds}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ universeId: universe.id, name: "Socket World" }),
    });
    expect(createWorld.status).toBe(201);
    const world = worldSchema.parse(await createWorld.json());
    expect(world.universeId).toBe(universe.id);
  });
});
