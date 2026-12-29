import { describe, expect, it } from "vitest";
import { EnvironmentValidationError } from "@narrative/config/env";
import {
  DEFAULT_AI_BASE_URL,
  loadServerConfig,
  normalizeCorsOrigin,
  serverEnvironmentSchema,
} from "../src/config.js";

function captureEnvironmentError(
  source: Readonly<Record<string, string | undefined>>,
): EnvironmentValidationError {
  try {
    loadServerConfig(source);
  } catch (error) {
    expect(error).toBeInstanceOf(EnvironmentValidationError);
    return error as EnvironmentValidationError;
  }
  throw new Error("Expected loadServerConfig to throw");
}

describe("loadServerConfig", () => {
  it("uses documented defaults when no environment variables are provided", () => {
    const config = loadServerConfig({});
    expect(config).toEqual({
      nodeEnv: "development",
      host: "127.0.0.1",
      port: 3000,
      logLevel: "info",
      corsOrigins: [],
      storage: {
        driver: "sqlite",
        filename: "./data/narrative.db",
      },
    });
  });

  it("parses explicit values, ignores unknown variables and normalizes CORS origins", () => {
    const config = loadServerConfig({
      NODE_ENV: "production",
      HOST: "0.0.0.0",
      PORT: "8080",
      LOG_LEVEL: "warn",
      CORS_ORIGINS: "http://localhost:5173/, https://app.example.com, http://localhost:5173",
      STORAGE_DRIVER: "sqlite",
      SQLITE_PATH: "/var/lib/narrative/app.db",
      PATH: "/usr/bin",
      SECRET_TOKEN: "must-not-leak",
    });
    expect(config).toEqual({
      nodeEnv: "production",
      host: "0.0.0.0",
      port: 8080,
      logLevel: "warn",
      corsOrigins: ["http://localhost:5173", "https://app.example.com"],
      storage: {
        driver: "sqlite",
        filename: "/var/lib/narrative/app.db",
      },
    });
    expect(JSON.stringify(config)).not.toContain("must-not-leak");
  });

  it("parses PostgreSQL storage configuration when DATABASE_URL is valid", () => {
    const config = loadServerConfig({
      STORAGE_DRIVER: "postgresql",
      DATABASE_URL: "postgresql://narrative:secret@127.0.0.1:5432/narrative",
    });
    expect(config.storage).toEqual({
      driver: "postgresql",
      connectionString: "postgresql://narrative:secret@127.0.0.1:5432/narrative",
    });
  });

  it("supports an explicit wildcard CORS origin", () => {
    expect(loadServerConfig({ CORS_ORIGINS: "*" }).corsOrigins).toEqual(["*"]);
  });

  it("parses AI provider configuration with the default base URL and trims trailing slashes", () => {
    const defaulted = loadServerConfig({
      NARRATIVE_AI_API_KEY: "sk-test-key",
      NARRATIVE_AI_MODEL: "narrative-model",
    });
    expect(defaulted.ai).toEqual({
      apiKey: "sk-test-key",
      baseUrl: DEFAULT_AI_BASE_URL,
      model: "narrative-model",
    });

    const custom = loadServerConfig({
      NARRATIVE_AI_API_KEY: "sk-test-key",
      NARRATIVE_AI_MODEL: "narrative-model",
      NARRATIVE_AI_BASE_URL: "https://ai.example.test/v1///",
    });
    expect(custom.ai?.baseUrl).toBe("https://ai.example.test/v1");
  });

  it.each([
    ["API key without model", { NARRATIVE_AI_API_KEY: "sk-test-key" }, "NARRATIVE_AI_MODEL"],
    ["model without API key", { NARRATIVE_AI_MODEL: "narrative-model" }, "NARRATIVE_AI_API_KEY"],
    [
      "base URL alone",
      { NARRATIVE_AI_BASE_URL: "https://ai.example.test/v1" },
      "NARRATIVE_AI_API_KEY",
    ],
    [
      "non-http base URL",
      {
        NARRATIVE_AI_API_KEY: "sk-test-key",
        NARRATIVE_AI_MODEL: "narrative-model",
        NARRATIVE_AI_BASE_URL: "ftp://ai.example.test/v1",
      },
      "NARRATIVE_AI_BASE_URL",
    ],
    [
      "base URL with embedded credentials",
      {
        NARRATIVE_AI_API_KEY: "sk-test-key",
        NARRATIVE_AI_MODEL: "narrative-model",
        NARRATIVE_AI_BASE_URL: "https://user:pass@ai.example.test/v1",
      },
      "NARRATIVE_AI_BASE_URL",
    ],
  ])("rejects invalid AI environment configuration: %s", (_caseName, source, expectedPath) => {
    const error = captureEnvironmentError(source);
    expect(error.issues.map((issue) => issue.path)).toContain(expectedPath);
  });

  it.each([
    ["invalid NODE_ENV", { NODE_ENV: "staging" }, "NODE_ENV"],
    ["non-numeric PORT", { PORT: "abc" }, "PORT"],
    ["PORT below range", { PORT: "0" }, "PORT"],
    ["PORT above range", { PORT: "70000" }, "PORT"],
    ["fractional PORT", { PORT: "3000.5" }, "PORT"],
    ["empty HOST", { HOST: "   " }, "HOST"],
    ["invalid LOG_LEVEL", { LOG_LEVEL: "verbose" }, "LOG_LEVEL"],
    ["invalid STORAGE_DRIVER", { STORAGE_DRIVER: "mysql" }, "STORAGE_DRIVER"],
    ["empty SQLITE_PATH", { SQLITE_PATH: "   " }, "SQLITE_PATH"],
    ["missing DATABASE_URL for postgresql", { STORAGE_DRIVER: "postgresql" }, "DATABASE_URL"],
    [
      "invalid DATABASE_URL scheme",
      { STORAGE_DRIVER: "postgresql", DATABASE_URL: "mysql://localhost/db" },
      "DATABASE_URL",
    ],
    ["CORS origin with path", { CORS_ORIGINS: "https://example.com/app" }, "CORS_ORIGINS"],
    ["CORS origin with ftp scheme", { CORS_ORIGINS: "ftp://example.com" }, "CORS_ORIGINS"],
    [
      "CORS origin with credentials",
      { CORS_ORIGINS: "https://user:pass@example.com" },
      "CORS_ORIGINS",
    ],
    ["CORS origin not a URL", { CORS_ORIGINS: "localhost:5173" }, "CORS_ORIGINS"],
  ])("rejects invalid environment configuration: %s", (_caseName, source, expectedPath) => {
    const error = captureEnvironmentError(source);
    expect(error.issues.map((issue) => issue.path)).toContain(expectedPath);
  });

  it("reports multiple invalid variables together", () => {
    const error = captureEnvironmentError({
      PORT: "not-a-port",
      LOG_LEVEL: "loud",
      NODE_ENV: "qa",
    });
    expect(error.issues.map((issue) => issue.path).sort()).toEqual([
      "LOG_LEVEL",
      "NODE_ENV",
      "PORT",
    ]);
  });

  it("exposes the schema for tooling and documentation", () => {
    expect(serverEnvironmentSchema.safeParse({ PORT: "3100" }).success).toBe(true);
  });
});

describe("normalizeCorsOrigin", () => {
  it("normalizes valid http(s) origins", () => {
    expect(normalizeCorsOrigin("http://localhost:5173/")).toBe("http://localhost:5173");
    expect(normalizeCorsOrigin("https://example.com")).toBe("https://example.com");
  });

  it("rejects entries that are not bare origins", () => {
    expect(normalizeCorsOrigin("*")).toBeNull();
    expect(normalizeCorsOrigin("https://example.com/path")).toBeNull();
    expect(normalizeCorsOrigin("https://example.com?query=1")).toBeNull();
    expect(normalizeCorsOrigin("javascript:alert(1)")).toBeNull();
    expect(normalizeCorsOrigin("not a url")).toBeNull();
  });
});
