import { describe, expect, it } from "vitest";
import {
  apiErrorResponseSchema,
  apiErrorSchema,
  healthResponseSchema,
  systemInfoResponseSchema,
} from "@narrative/contracts";
import {
  createApiErrorFixture,
  createApiErrorResponseFixture,
  createHealthResponseFixture,
  createSystemInfoResponseFixture,
} from "../src/index.js";

describe("shared test fixtures", () => {
  it("produce payloads that satisfy the published contracts", () => {
    expect(healthResponseSchema.safeParse(createHealthResponseFixture()).success).toBe(true);
    expect(systemInfoResponseSchema.safeParse(createSystemInfoResponseFixture()).success).toBe(
      true,
    );
    expect(apiErrorSchema.safeParse(createApiErrorFixture()).success).toBe(true);
    expect(apiErrorResponseSchema.safeParse(createApiErrorResponseFixture()).success).toBe(true);
  });

  it("apply overrides without hiding invalid data", () => {
    const timestamp = "2026-06-15T12:00:00.000Z";
    expect(createHealthResponseFixture({ timestamp }).timestamp).toBe(timestamp);
    expect(
      healthResponseSchema.safeParse(createHealthResponseFixture({ timestamp: "invalid" })).success,
    ).toBe(false);
    expect(
      apiErrorSchema.safeParse(createApiErrorFixture({ code: "NOT_A_REAL_CODE" as never })).success,
    ).toBe(false);
  });

  it("return fresh capability arrays so tests cannot leak mutations", () => {
    const first = createSystemInfoResponseFixture();
    const second = createSystemInfoResponseFixture();
    first.capabilities.push({
      id: "test.extra",
      name: "Extra",
      status: "planned",
      description: "Only in this fixture instance.",
    });
    expect(second.capabilities.length).toBeLessThan(first.capabilities.length);
  });
});
