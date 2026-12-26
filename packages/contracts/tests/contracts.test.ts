import { describe, expect, it } from "vitest";
import {
  APPLICATION_NAME,
  clientConfigSchema,
  createIpcResultSchema,
  DEFAULT_REQUEST_TIMEOUT_MS,
  DESKTOP_IPC_CHANNELS,
  desktopAppInfoResultSchema,
  desktopHealthResultSchema,
  healthResponseSchema,
  systemInfoResponseSchema,
} from "../src/index.js";

describe("systemInfoResponseSchema", () => {
  const valid = {
    application: APPLICATION_NAME,
    version: "0.1.0",
    runtimeVersion: "v24.14.0",
    environment: "test",
    capabilities: [
      {
        id: "api.rest",
        name: "Versioned REST API",
        status: "available",
        description: "HTTP JSON endpoints under /api/v1.",
      },
      {
        id: "realtime.websocket",
        name: "Realtime channels",
        status: "planned",
        description: "Planned for a later phase.",
      },
    ],
  };

  it("accepts valid system information", () => {
    expect(systemInfoResponseSchema.parse(valid)).toEqual(valid);
  });

  it("rejects invalid capability statuses and malformed capability ids", () => {
    expect(
      systemInfoResponseSchema.safeParse({
        ...valid,
        capabilities: [{ ...valid.capabilities[0], status: "maybe" }],
      }).success,
    ).toBe(false);
    expect(
      systemInfoResponseSchema.safeParse({
        ...valid,
        capabilities: [{ ...valid.capabilities[0], id: "API REST" }],
      }).success,
    ).toBe(false);
  });

  it("rejects unknown environments", () => {
    expect(systemInfoResponseSchema.safeParse({ ...valid, environment: "staging" }).success).toBe(
      false,
    );
  });
});

describe("clientConfigSchema", () => {
  it("applies the default timeout", () => {
    const parsed = clientConfigSchema.parse({ apiBaseUrl: "https://api.example.com" });
    expect(parsed.timeoutMs).toBe(DEFAULT_REQUEST_TIMEOUT_MS);
  });

  it.each([
    ["relative URL", { apiBaseUrl: "/api" }],
    ["non-http protocol", { apiBaseUrl: "ftp://example.com" }],
    ["zero timeout", { apiBaseUrl: "https://api.example.com", timeoutMs: 0 }],
    ["timeout below minimum", { apiBaseUrl: "https://api.example.com", timeoutMs: 50 }],
    ["non-integer timeout", { apiBaseUrl: "https://api.example.com", timeoutMs: 100.5 }],
    ["unknown property", { apiBaseUrl: "https://api.example.com", extra: true }],
  ])("rejects invalid client configuration (%s)", (_caseName, candidate) => {
    expect(clientConfigSchema.safeParse(candidate).success).toBe(false);
  });
});

describe("desktop IPC contracts", () => {
  it("defines distinct string channels", () => {
    const channels = Object.values(DESKTOP_IPC_CHANNELS);
    expect(new Set(channels).size).toBe(channels.length);
    expect(channels.every((channel) => channel.startsWith("narrative:"))).toBe(true);
  });

  it("validates success and failure results for a contract payload", () => {
    const resultSchema = createIpcResultSchema(healthResponseSchema);
    expect(
      resultSchema.safeParse({
        ok: true,
        data: {
          status: "ok",
          application: APPLICATION_NAME,
          version: "0.1.0",
          timestamp: "2026-12-24T10:15:30.000Z",
        },
      }).success,
    ).toBe(true);

    expect(
      resultSchema.safeParse({
        ok: false,
        error: { kind: "network", message: "Unable to reach server" },
      }).success,
    ).toBe(true);
  });

  it("accepts the sanitized unexpected kind and rejects unknown kinds", () => {
    const resultSchema = createIpcResultSchema(healthResponseSchema);

    expect(
      resultSchema.safeParse({
        ok: false,
        error: { kind: "unexpected", message: "An unexpected error occurred" },
      }).success,
    ).toBe(true);

    expect(
      resultSchema.safeParse({ ok: false, error: { kind: "weird", message: "nope" } }).success,
    ).toBe(false);
    expect(desktopHealthResultSchema.safeParse({ ok: true, data: { status: "ok" } }).success).toBe(
      false,
    );
  });

  it("validates desktop application info results", () => {
    expect(
      desktopAppInfoResultSchema.safeParse({
        ok: true,
        data: {
          application: APPLICATION_NAME,
          version: "0.1.0",
          platform: "win32",
          arch: "x64",
          electronVersion: "45.8.2",
          chromeVersion: "140.0.0.0",
          nodeVersion: "24.14.0",
          backendBaseUrl: "http://127.0.0.1:3000",
        },
      }).success,
    ).toBe(true);
  });
});
