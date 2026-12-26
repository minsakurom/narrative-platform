import { describe, expect, it } from "vitest";
import type { ApiError } from "@narrative/contracts";
import { ApiClientError } from "@narrative/shared";
import {
  classifyMutationError,
  classifyMutationSuccess,
  isCommittedPublicationError,
  mutationFailureView,
  toUiError,
  uiErrorMessage,
} from "../src/data/outcomes";
import {
  countLabel,
  formatDate,
  formatTimestamp,
  latestFirst,
  parseJsonObjectInput,
  prettyJson,
  shortenId,
} from "../src/format";

function apiError(
  overrides: {
    readonly kind?: "network" | "timeout" | "http" | "contract" | "aborted" | "config";
    readonly status?: number;
    readonly code?: string;
    readonly message?: string;
    readonly requestId?: string;
    readonly details?: unknown;
  } = {},
): ApiClientError {
  const kind = overrides.kind ?? "http";
  const apiErrorBody: ApiError | undefined =
    overrides.status !== undefined
      ? {
          code: "INTERNAL_ERROR",
          message: overrides.message ?? "Server error",
          requestId: overrides.requestId ?? "req-1",
          ...(overrides.details !== undefined ? { details: overrides.details } : {}),
        }
      : undefined;
  return new ApiClientError(overrides.message ?? "Request failed", {
    kind,
    status: overrides.status,
    code: overrides.code,
    ...(apiErrorBody !== undefined ? { apiError: apiErrorBody } : {}),
  });
}

describe("VIS-001 mutation outcome classification", () => {
  it("maps API errors to display-safe UI errors with runtime details", () => {
    const error = apiError({
      status: 409,
      details: {
        runtimeCode: "EXECUTION_FAILED",
        domainCode: "STATE_CONFLICT",
        details: { committed: true, eventIds: ["e1", "e2"], sessionId: "s1" },
      },
    });
    const ui = toUiError(error);
    expect(ui).toMatchObject({
      kind: "http",
      status: 409,
      code: "INTERNAL_ERROR",
      requestId: "req-1",
      runtimeCode: "EXECUTION_FAILED",
      domainCode: "STATE_CONFLICT",
      committed: true,
    });
    expect(ui.info).toContain("session s1");
    expect(ui.info).toContain("2 event(s) committed");
    expect(isCommittedPublicationError(ui)).toBe(true);
    expect(uiErrorMessage(ui)).toContain("(EXECUTION_FAILED)");
    expect(uiErrorMessage(ui)).toContain("— session s1");
  });

  it("handles unexpected errors and nested error codes without inventing commit state", () => {
    expect(toUiError(new Error("boom"))).toEqual({ kind: "unexpected", message: "boom" });
    expect(toUiError("nope")).toEqual({ kind: "unexpected", message: "Unexpected error" });
    const noInner = toUiError(
      apiError({ status: 400, details: { domainCode: "VALIDATION_ERROR" } }),
    );
    expect(noInner.committed).toBeUndefined();
    expect(noInner.info).toBeUndefined();
    expect(uiErrorMessage(noInner)).toContain("(VALIDATION_ERROR)");
    expect(toUiError(apiError({ kind: "network" }))).toMatchObject({
      kind: "network",
      message: "Request failed",
    });
  });

  it("treats a 2xx mutation with failed or pending publication as committed-with-failure", () => {
    const ok = classifyMutationSuccess({ id: "x" }, { delivered: 3, failed: 0, pending: 0 });
    expect(ok).toEqual({
      status: "success",
      data: { id: "x" },
      publication: { delivered: 3, failed: 0, pending: 0 },
    });

    const failed = classifyMutationSuccess({ id: "x" }, { delivered: 1, failed: 2, pending: 0 });
    expect(failed).toMatchObject({
      status: "committed-publication-failure",
      data: { id: "x" },
      error: { kind: "publication", info: "delivered 1, failed 2, pending 0" },
    });

    const pending = classifyMutationSuccess({ id: "x" }, { delivered: 0, failed: 0, pending: 1 });
    expect(pending).toMatchObject({ status: "committed-publication-failure" });
  });

  it("classifies HTTP failures carrying committed true as committed publication failures", () => {
    const error = apiError({
      status: 500,
      details: {
        runtimeCode: "EXECUTION_FAILED",
        domainCode: "RUNTIME",
        details: { committed: true, eventIds: ["e1"] },
      },
    });
    const outcome = classifyMutationError(error);
    expect(outcome.status).toBe("committed-publication-failure");
    expect(outcome.error.committed).toBe(true);
  });

  it("classifies network, timeout, contract and aborted failures as unknown", () => {
    for (const kind of ["network", "timeout", "contract", "aborted"] as const) {
      const outcome = classifyMutationError(apiError({ kind }));
      expect(outcome.status, kind).toBe("unknown");
    }
  });

  it("classifies domain/HTTP validation failures as rejected", () => {
    const outcome = classifyMutationError(apiError({ status: 409, code: "CONFLICT" }));
    expect(outcome.status).toBe("rejected");
    expect(outcome.error.status).toBe(409);
  });

  it("builds honest failure views for unknown and publication-failure outcomes", () => {
    const unknown = mutationFailureView(
      new ApiClientError("Request timed out after 8000 ms", { kind: "timeout" }),
    );
    expect(unknown.ok).toBe(false);
    expect(unknown.tone).toBe("warning");
    expect(unknown.message).toMatch(/Outcome unknown/);
    expect(unknown.message).toMatch(/may or may not have been committed/);

    const publication = mutationFailureView(
      apiError({
        status: 500,
        requestId: "req-9",
        details: {
          runtimeCode: "EXECUTION_FAILED",
          details: { committed: true, eventIds: ["e1"] },
        },
      }),
    );
    expect(publication.tone).toBe("warning");
    expect(publication.message).toMatch(/Committed with publication failure/);
    expect(publication.details).toEqual([
      { label: "Request ID", value: "req-9" },
      { label: "Runtime code", value: "EXECUTION_FAILED" },
    ]);

    const rejected = mutationFailureView(
      apiError({
        status: 400,
        requestId: "req-3",
        message: "Validation failed",
        details: { domainCode: "VALIDATION_ERROR" },
      }),
    );
    expect(rejected.tone).toBe("error");
    expect(rejected.message).toBe("Validation failed (VALIDATION_ERROR)");
    expect(rejected.details).toEqual([
      { label: "Request ID", value: "req-3" },
      { label: "Domain code", value: "VALIDATION_ERROR" },
    ]);

    const aborted = mutationFailureView(
      new ApiClientError("Request was aborted", { kind: "aborted" }),
    );
    expect(aborted.message).toMatch(/Outcome unknown/);
    expect(aborted.message).toContain("Request was cancelled.");
  });
});

describe("format helpers", () => {
  it("formats timestamps, dates and ids without inventing values", () => {
    expect(formatTimestamp(null)).toBe("—");
    expect(formatDate(null)).toBe("—");
    expect(formatTimestamp("not-a-date")).toBe("not-a-date");
    expect(formatTimestamp("2026-12-24T10:15:30.000Z")).toMatch(/2026/);
    expect(formatDate("2026-12-24T10:15:30.000Z")).toMatch(/2026/);
    expect(shortenId("short")).toBe("short");
    expect(shortenId("1234567890abcdef")).toBe("12345678…");
  });

  it("formats counts, ordering and JSON inputs", () => {
    expect(countLabel(1, "world")).toBe("1 world");
    expect(countLabel(2, "world")).toBe("2 worlds");
    expect(countLabel(2, "entry", "entries")).toBe("2 entries");
    expect(latestFirst([1, 2, 3])).toEqual([3, 2, 1]);
    expect(prettyJson({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(parseJsonObjectInput("")).toEqual({});
    expect(parseJsonObjectInput('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonObjectInput("[1,2]")).toBeNull();
    expect(parseJsonObjectInput("{bad")).toBeNull();
  });
});
