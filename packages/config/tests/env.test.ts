import { describe, expect, it } from "vitest";
import { z } from "zod";
import { EnvironmentValidationError, parseEnvironment } from "../src/env.js";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.coerce.number().int().min(1).max(65535),
});

describe("parseEnvironment", () => {
  it("returns parsed values for valid input", () => {
    const parsed = parseEnvironment(schema, { NODE_ENV: "test", PORT: "4100" });
    expect(parsed).toEqual({ NODE_ENV: "test", PORT: 4100 });
  });

  it("reports every invalid variable with its path and message", () => {
    let caught: unknown;
    try {
      parseEnvironment(
        schema,
        { NODE_ENV: "staging", PORT: "not-a-port" },
        { label: "Server env" },
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(EnvironmentValidationError);
    const validationError = caught as EnvironmentValidationError;
    expect(validationError.message).toContain("Server env is invalid");
    expect(validationError.issues.map((issue) => issue.path)).toEqual(["NODE_ENV", "PORT"]);
    expect(validationError.issues.every((issue) => issue.message.length > 0)).toBe(true);
  });

  it("reports missing keys", () => {
    expect(() => parseEnvironment(schema, {})).toThrow(EnvironmentValidationError);
  });
});
