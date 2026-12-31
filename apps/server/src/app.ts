import { randomUUID } from "node:crypto";
import cors from "@fastify/cors";
import {
  API_ROUTES,
  APPLICATION_NAME,
  apiErrorResponseSchema,
  healthResponseSchema,
  systemInfoResponseSchema,
  type ApiErrorCode,
  type ApiErrorResponse,
  type Capability,
} from "@narrative/contracts";
import { isRuntimeError } from "@narrative/core-runtime";
import { isDomainError } from "@narrative/domain";
import { createNarrativeRuntime, type NarrativeRuntime } from "@narrative/narrative-runtime";
import {
  createPostgresStorage,
  createSqliteStorage,
  type NarrativeStorage,
} from "@narrative/storage";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import type { ServerConfig, StorageConfig } from "./config.js";
import { createAiProvider, type AiProvider } from "./ai.js";
import { isServiceUnavailableError } from "./errors.js";
import { ActiveGenerationRegistry } from "./generation-registry.js";
import { registerAiProviderRoutes } from "./routes/ai-providers.js";
import { registerContinuityRoutes } from "./routes/continuities.js";
import { registerConversationRoutes } from "./routes/conversations.js";
import { registerDomainRoutes } from "./routes/domain.js";
import {
  RequestValidationError,
  mapDomainErrorToHttp,
  mapRuntimeErrorToHttp,
} from "./routes/http.js";
import { registerRuntimeRoutes } from "./routes/runtime.js";
import { readPackageVersion } from "./version.js";

/** Capabilities the platform provides today, plus honest planned markers. */
export const FOUNDATION_CAPABILITIES: readonly Capability[] = [
  {
    id: "api.rest",
    name: "Versioned REST API",
    status: "available",
    description: "HTTP JSON endpoints under /api/v1 validated with shared Zod contracts.",
  },
  {
    id: "api.request-tracing",
    name: "Request identification",
    status: "available",
    description: "Every request receives an identifier echoed in headers and error responses.",
  },
  {
    id: "api.cors",
    name: "Configurable CORS",
    status: "available",
    description: "Cross-origin browser access is controlled through explicit server configuration.",
  },
  {
    id: "domain.model",
    name: "Narrative domain model",
    status: "available",
    description:
      "Universes, worlds, characters, locations, relationships, stories, sessions and immutable events.",
  },
  {
    id: "storage.persistence",
    name: "Relational persistence",
    status: "available",
    description:
      "Versioned migrations and repository persistence backed by SQLite (default) and PostgreSQL adapter.",
  },
  {
    id: "realtime.websocket",
    name: "Realtime channels",
    status: "planned",
    description: "WebSocket streaming channels remain planned for a later phase.",
  },
  {
    id: "simulation.runtime",
    name: "Narrative simulation runtime",
    status: "available",
    description:
      "Session lifecycle, extensible interaction pipeline, control modes, causal event recording and post-commit publication.",
  },
];

export interface BuildAppOptions {
  readonly config: ServerConfig;
  /** Set to false in tests to keep output clean; defaults to structured Fastify logging. */
  readonly logger?: boolean;
  /** Overrides the package version, mainly for tests. */
  readonly version?: string;
  /** Optional externally managed storage; when omitted, storage is opened from config and closed with the server. */
  readonly storage?: NarrativeStorage;
  /** Optional externally built runtime; defaults to the built-in coordinator over storage. */
  readonly runtime?: NarrativeRuntime;
  /** Optional AI provider override, primarily for deterministic tests. */
  readonly aiProvider?: AiProvider;
  /** Optional fetch override used when constructing the configured AI provider. */
  readonly aiFetch?: typeof fetch;
}

function resolveErrorDetails(error: unknown): {
  statusCode: number;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
} {
  if (error instanceof RequestValidationError) {
    return {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: error.message,
      details: error.issues,
    };
  }

  if (isServiceUnavailableError(error)) {
    return {
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
      message: error.message,
      details: {
        reason: error.reason,
        ...(error.details !== undefined ? error.details : {}),
      },
    };
  }

  if (isRuntimeError(error)) {
    return mapRuntimeErrorToHttp(error);
  }

  if (isDomainError(error)) {
    return mapDomainErrorToHttp(error);
  }

  const fastifyError = error as FastifyError;
  const statusCode = fastifyError.statusCode ?? 500;

  if (Array.isArray(fastifyError.validation) && fastifyError.validation.length > 0) {
    return {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
      details: fastifyError.validation,
    };
  }
  if (statusCode === 404) {
    return { statusCode: 404, code: "NOT_FOUND", message: "Route not found" };
  }
  if (statusCode === 503) {
    return {
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
      message: "Service is temporarily unavailable",
    };
  }
  if (statusCode >= 500) {
    return {
      statusCode: 500,
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred while processing the request",
    };
  }
  return {
    statusCode,
    code: "BAD_REQUEST",
    message: fastifyError.message || "Bad request",
  };
}

function buildErrorResponse(
  error: { code: ApiErrorCode; message: string; details?: unknown },
  requestId: string,
): ApiErrorResponse {
  return apiErrorResponseSchema.parse({
    error: {
      code: error.code,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
      requestId,
    },
  });
}

async function openConfiguredStorage(config: ServerConfig): Promise<NarrativeStorage> {
  const storageConfig: StorageConfig = config.storage ?? {
    driver: "sqlite",
    filename: config.nodeEnv === "test" ? ":memory:" : "./data/narrative.db",
  };
  if (storageConfig.driver === "postgresql") {
    return createPostgresStorage({ connectionString: storageConfig.connectionString });
  }
  return createSqliteStorage({ filename: storageConfig.filename });
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { config } = options;
  const version = options.version ?? readPackageVersion();
  const ownsStorage = options.storage === undefined;
  const storage = options.storage ?? (await openConfiguredStorage(config));

  const app = Fastify({
    logger:
      options.logger === false
        ? false
        : {
            level: config.logLevel,
            redact: {
              paths: ["req.headers.authorization", "req.headers.cookie"],
              censor: "[redacted]",
            },
          },
    genReqId: (request) => {
      const header = request.headers["x-request-id"];
      if (typeof header === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(header)) {
        return header;
      }
      return randomUUID();
    },
    bodyLimit: 1_048_576,
  });

  if (ownsStorage) {
    app.addHook("onClose", async () => {
      await storage.close();
    });
  }

  try {
    app.addHook("onRequest", async (request, reply) => {
      reply.header("x-request-id", request.id);
    });

    if (config.corsOrigins.length > 0) {
      const allowAnyOrigin = config.corsOrigins.includes("*");
      await app.register(cors, {
        origin: allowAnyOrigin ? "*" : [...config.corsOrigins],
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        credentials: false,
        maxAge: 600,
      });
    }

    app.get(API_ROUTES.health, async (_request, reply) => {
      const payload = healthResponseSchema.parse({
        status: "ok",
        application: APPLICATION_NAME,
        version,
        timestamp: new Date().toISOString(),
      });
      return reply.code(200).send(payload);
    });

    app.get(API_ROUTES.systemInfo, async (_request, reply) => {
      const payload = systemInfoResponseSchema.parse({
        application: APPLICATION_NAME,
        version,
        runtimeVersion: process.version,
        environment: config.nodeEnv,
        capabilities: FOUNDATION_CAPABILITIES,
      });
      return reply.code(200).send(payload);
    });

    const runtime = options.runtime ?? createNarrativeRuntime({ storage });
    const ai =
      options.aiProvider ??
      createAiProvider({
        ...(config.ai !== undefined ? { config: config.ai } : {}),
        storage,
        ...(options.aiFetch !== undefined ? { fetchFn: options.aiFetch } : {}),
      });
    // Any generation still pending/streaming from a previous process can no
    // longer advance; mark it interrupted while preserving its partial text.
    try {
      await storage.repositories.generations.markActiveInterrupted();
    } catch (error) {
      app.log.warn({ err: error }, "Unable to recover interrupted AI generations");
    }
    const generationRegistry = new ActiveGenerationRegistry();
    registerDomainRoutes(app, storage.repositories);
    registerContinuityRoutes(app, storage);
    registerConversationRoutes(app, storage, ai, generationRegistry);
    registerAiProviderRoutes(app, storage, ai);
    registerRuntimeRoutes(app, runtime);

    app.setNotFoundHandler((request, reply) => {
      const payload = buildErrorResponse(
        { code: "NOT_FOUND", message: `Route ${request.method} ${request.url} was not found` },
        request.id,
      );
      return reply.code(404).send(payload);
    });

    app.setErrorHandler((error: unknown, request, reply) => {
      const resolved = resolveErrorDetails(error);

      if (resolved.statusCode >= 500) {
        request.log.error({ err: error }, "Request failed with an internal error");
      } else {
        request.log.warn({ err: error }, "Request rejected");
      }

      const payload = buildErrorResponse(resolved, request.id);
      return reply.code(resolved.statusCode).send(payload);
    });

    return app;
  } catch (error) {
    if (ownsStorage) {
      await storage.close().catch(() => undefined);
    }
    throw error;
  }
}
