import { describe, expect, it } from "vitest";
import { APPLICATION_NAME, healthResponseSchema, type HealthResponse } from "../src/index.js";

const validHealth: HealthResponse = {
  status: "ok",
  application: APPLICATION_NAME,
  version: "0.1.0",
  timestamp: "2026-12-24T10:15:30.000Z",
};

describe("healthResponseSchema", () => {
  it("accepts a valid health response and preserves its values", () => {
    const parsed = healthResponseSchema.parse(validHealth);
    expect(parsed).toEqual(validHealth);
  });

  it("accepts timestamps with an explicit timezone offset", () => {
    const parsed = healthResponseSchema.parse({
      ...validHealth,
      timestamp: "2026-12-24T10:15:30+01:00",
    });
    expect(parsed.timestamp).toBe("2026-12-24T10:15:30+01:00");
  });

  it.each([
    ["status", { ...validHealth, status: "degraded" }],
    ["application", { ...validHealth, application: "other-app" }],
    ["version", { ...validHealth, version: "" }],
    ["timestamp", { ...validHealth, timestamp: "not-a-timestamp" }],
    ["missing field", { status: "ok", application: APPLICATION_NAME, version: "0.1.0" }],
    ["unknown field", { ...validHealth, extra: true }],
  ])("rejects an invalid health response (%s)", (_caseName, candidate) => {
    expect(healthResponseSchema.safeParse(candidate).success).toBe(false);
  });

  it("returns structured issues for invalid input", () => {
    const result = healthResponseSchema.safeParse({ ...validHealth, status: "error" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["status"]);
      expect(result.error.issues[0]?.message).toMatch(/Invalid input/i);
    }
  });
});
