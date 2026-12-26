import { describe, expect, it } from "vitest";
import { apiErrorResponseSchema, apiErrorSchema, type ApiError } from "../src/index.js";

const validError: ApiError = {
  code: "NOT_FOUND",
  message: "Route not found",
  requestId: "req-123",
};

describe("apiErrorSchema", () => {
  it("accepts an error without details", () => {
    expect(apiErrorSchema.parse(validError)).toEqual(validError);
  });

  it("accepts an error with arbitrary structured details", () => {
    const withDetails: ApiError = {
      ...validError,
      details: { field: "port", issues: ["must be a number"] },
    };
    expect(apiErrorSchema.parse(withDetails)).toEqual(withDetails);
  });

  it.each([
    ["unknown code", { ...validError, code: "SOMETHING_ELSE" }],
    ["empty message", { ...validError, message: "" }],
    ["missing requestId", { code: "NOT_FOUND", message: "Route not found" }],
    ["empty requestId", { ...validError, requestId: "" }],
    ["extra field", { ...validError, status: 404 }],
  ])("rejects an invalid error (%s)", (_caseName, candidate) => {
    expect(apiErrorSchema.safeParse(candidate).success).toBe(false);
  });
});

describe("apiErrorResponseSchema", () => {
  it("accepts a wrapped error response", () => {
    const response = { error: validError };
    expect(apiErrorResponseSchema.parse(response)).toEqual(response);
  });

  it("rejects an error response with extra top-level fields", () => {
    expect(apiErrorResponseSchema.safeParse({ error: validError, success: false }).success).toBe(
      false,
    );
  });
});
