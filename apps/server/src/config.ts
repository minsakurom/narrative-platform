import { parseEnvironment } from "@narrative/config/env";
import { runtimeEnvironmentSchema, type RuntimeEnvironment } from "@narrative/contracts";
import { z } from "zod";

export const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;
export const logLevelSchema = z.enum(LOG_LEVELS);
export type LogLevel = z.infer<typeof logLevelSchema>;

export const STORAGE_DRIVERS = ["sqlite", "postgresql"] as const;
export const storageDriverSchema = z.enum(STORAGE_DRIVERS);
export type ServerStorageDriver = z.infer<typeof storageDriverSchema>;

/**
 * Normalizes an allowed CORS origin. Only bare http(s) origins without paths,
 * credentials, query strings or fragments are accepted.
 */
export function normalizeCorsOrigin(entry: string): string | null {
  let url: URL;
  try {
    url = new URL(entry);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return null;
  }
  if (url.username !== "" || url.password !== "") {
    return null;
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    return null;
  }
  return url.origin;
}

function splitCorsOrigins(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function isValidPostgresConnectionString(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    (url.protocol === "postgres:" || url.protocol === "postgresql:") && url.hostname.length > 0
  );
}

const corsOriginsSchema = z
  .string()
  .default("")
  .superRefine((value, ctx) => {
    for (const entry of splitCorsOrigins(value)) {
      if (entry === "*") continue;
      if (normalizeCorsOrigin(entry) === null) {
        ctx.addIssue({
          code: "custom",
          message: `Invalid CORS origin "${entry}". Use "*" or an http(s) origin such as "http://localhost:5173".`,
        });
      }
    }
  })
  .transform((value) => {
    const origins = new Set<string>();
    for (const entry of splitCorsOrigins(value)) {
      const normalized = entry === "*" ? "*" : normalizeCorsOrigin(entry);
      if (normalized !== null) origins.add(normalized);
    }
    return [...origins];
  });

function isValidAiBaseUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.hostname.length > 0 &&
    url.username === "" &&
    url.password === ""
  );
}

/**
 * Zod schema for the server process environment. Unknown variables are
 * stripped so unrelated host environment variables never reach application code.
 */
export const serverEnvironmentSchema = z
  .object({
    NODE_ENV: runtimeEnvironmentSchema.default("development"),
    HOST: z.string().trim().min(1).default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: logLevelSchema.default("info"),
    CORS_ORIGINS: corsOriginsSchema,
    STORAGE_DRIVER: storageDriverSchema.default("sqlite"),
    SQLITE_PATH: z.string().trim().min(1).default("./data/narrative.db"),
    DATABASE_URL: z.string().trim().min(1).optional(),
    NARRATIVE_AI_API_KEY: z.string().trim().min(1).optional(),
    NARRATIVE_AI_BASE_URL: z.string().trim().min(1).optional(),
    NARRATIVE_AI_MODEL: z.string().trim().min(1).max(200).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === "postgresql") {
      if (env.DATABASE_URL === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: 'DATABASE_URL is required when STORAGE_DRIVER is "postgresql".',
        });
      } else if (!isValidPostgresConnectionString(env.DATABASE_URL)) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: 'DATABASE_URL must be a valid "postgresql://" or "postgres://" connection URL.',
        });
      }
    }

    const hasAiSetting =
      env.NARRATIVE_AI_API_KEY !== undefined ||
      env.NARRATIVE_AI_BASE_URL !== undefined ||
      env.NARRATIVE_AI_MODEL !== undefined;
    if (hasAiSetting) {
      if (env.NARRATIVE_AI_API_KEY === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["NARRATIVE_AI_API_KEY"],
          message: "NARRATIVE_AI_API_KEY is required when any NARRATIVE_AI_* variable is set.",
        });
      }
      if (env.NARRATIVE_AI_MODEL === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["NARRATIVE_AI_MODEL"],
          message: "NARRATIVE_AI_MODEL is required when any NARRATIVE_AI_* variable is set.",
        });
      }
    }
    if (env.NARRATIVE_AI_BASE_URL !== undefined && !isValidAiBaseUrl(env.NARRATIVE_AI_BASE_URL)) {
      ctx.addIssue({
        code: "custom",
        path: ["NARRATIVE_AI_BASE_URL"],
        message: "NARRATIVE_AI_BASE_URL must be an http(s) URL without embedded credentials.",
      });
    }
  });

export type ServerEnvironment = z.output<typeof serverEnvironmentSchema>;

export type StorageConfig =
  | { readonly driver: "sqlite"; readonly filename: string }
  | { readonly driver: "postgresql"; readonly connectionString: string };

export interface AiConfig {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
}

export const DEFAULT_AI_BASE_URL = "https://api.openai.com/v1";

export interface ServerConfig {
  readonly nodeEnv: RuntimeEnvironment;
  readonly host: string;
  readonly port: number;
  readonly logLevel: LogLevel;
  readonly corsOrigins: readonly string[];
  readonly storage?: StorageConfig;
  /** Optional server-only AI provider configuration; never sent to clients. */
  readonly ai?: AiConfig;
}

/**
 * Parses and validates server configuration. Throws EnvironmentValidationError
 * with every invalid variable when the environment is not valid.
 */
export function loadServerConfig(
  source: Readonly<Record<string, string | undefined>> = process.env,
): ServerConfig {
  const env = parseEnvironment(serverEnvironmentSchema, source, { label: "Server environment" });
  const storage: StorageConfig =
    env.STORAGE_DRIVER === "postgresql"
      ? { driver: "postgresql", connectionString: env.DATABASE_URL! }
      : { driver: "sqlite", filename: env.SQLITE_PATH };

  const ai: AiConfig | undefined =
    env.NARRATIVE_AI_API_KEY !== undefined && env.NARRATIVE_AI_MODEL !== undefined
      ? {
          apiKey: env.NARRATIVE_AI_API_KEY,
          baseUrl: (env.NARRATIVE_AI_BASE_URL ?? DEFAULT_AI_BASE_URL).replace(/\/+$/, ""),
          model: env.NARRATIVE_AI_MODEL,
        }
      : undefined;

  return {
    nodeEnv: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    corsOrigins: env.CORS_ORIGINS,
    storage,
    ...(ai !== undefined ? { ai } : {}),
  };
}
