import {
  API_ROUTES,
  aiProviderListResponseSchema,
  aiProviderModelsResponseSchema,
  aiProviderSchema,
  aiProviderTestRequestSchema,
  aiProviderTestResponseSchema,
  createAiProviderRequestSchema,
  updateAiProviderRequestSchema,
  type AiProviderDto,
} from "@narrative/contracts";
import {
  defaultAiProviderCapabilities,
  type AiProvider as StoredAiProvider,
} from "@narrative/domain";
import type { NarrativeStorage } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import { connectionFromStoredProvider, type AiProvider } from "../ai.js";
import { idParamsSchema, parseContract, unwrapResult } from "./http.js";

/** Converts a stored provider (with secret) into the public DTO (secret redacted). */
export function toAiProviderDto(provider: StoredAiProvider): AiProviderDto {
  const defaults = defaultAiProviderCapabilities(provider.providerType);
  const capabilitiesAreLegacyDefault =
    provider.capabilities.probedAt === null &&
    provider.capabilities.streaming === defaults.streaming &&
    provider.capabilities.temperature === defaults.temperature &&
    provider.capabilities.topP === defaults.topP &&
    provider.capabilities.maxTokens === defaults.maxTokens &&
    provider.capabilities.modelDiscovery === defaults.modelDiscovery;
  // 2.1 fields are additive and omitted while they carry their legacy defaults,
  // so existing 2.0 provider payload consumers keep observing the same shape.
  return {
    id: provider.id,
    name: provider.name,
    providerType: provider.providerType,
    baseUrl: provider.baseUrl,
    hasApiKey: provider.apiKey !== null && provider.apiKey.length > 0,
    model: provider.model,
    temperature: provider.temperature,
    maxTokens: provider.maxTokens,
    ...(provider.topP !== null ? { topP: provider.topP } : {}),
    ...(provider.contextWindow !== null ? { contextWindow: provider.contextWindow } : {}),
    ...(!capabilitiesAreLegacyDefault ? { capabilities: provider.capabilities } : {}),
    ...(provider.lastTestedAt !== null
      ? {
          lastTestedAt: provider.lastTestedAt,
          lastTestStatus: provider.lastTestStatus,
          lastTestMessage: provider.lastTestMessage,
          lastTestLatencyMs: provider.lastTestLatencyMs,
        }
      : {}),
    ...(provider.discoveredModels.length > 0
      ? { discoveredModels: [...provider.discoveredModels] }
      : {}),
    isActive: provider.isActive,
    createdAt: provider.createdAt,
    updatedAt: provider.updatedAt,
    version: provider.version,
  };
}

export function registerAiProviderRoutes(
  app: FastifyInstance,
  storage: NarrativeStorage,
  ai: AiProvider,
): void {
  const repository = storage.repositories.aiProviders;

  app.get(API_ROUTES.aiProviders, async (_request, reply) => {
    const providers = unwrapResult(await repository.list());
    const active = providers.find((provider) => provider.isActive) ?? null;
    return reply.code(200).send(
      aiProviderListResponseSchema.parse({
        items: providers.map(toAiProviderDto),
        activeProviderId: active?.id ?? null,
      }),
    );
  });

  app.post(API_ROUTES.aiProviders, async (request, reply) => {
    const body = parseContract(createAiProviderRequestSchema, request.body, "Request body");
    const existingActive = unwrapResult(await repository.getActive());
    const created = unwrapResult(await repository.create(body));
    const final =
      existingActive === null ? unwrapResult(await repository.setActive(created.id)) : created;
    return reply.code(201).send(aiProviderSchema.parse(toAiProviderDto(final)));
  });

  app.get(`${API_ROUTES.aiProviders}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const provider = unwrapResult(await repository.getById(id));
    return reply.code(200).send(aiProviderSchema.parse(toAiProviderDto(provider)));
  });

  app.patch(`${API_ROUTES.aiProviders}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(updateAiProviderRequestSchema, request.body, "Request body");
    const updated = unwrapResult(await repository.update(id, body));
    return reply.code(200).send(aiProviderSchema.parse(toAiProviderDto(updated)));
  });

  app.delete(`${API_ROUTES.aiProviders}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const deleted = unwrapResult(await repository.delete(id));
    return reply.code(200).send(aiProviderSchema.parse(toAiProviderDto(deleted)));
  });

  app.post(`${API_ROUTES.aiProviders}/:id/activate`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const activated = unwrapResult(await repository.setActive(id));
    return reply.code(200).send(aiProviderSchema.parse(toAiProviderDto(activated)));
  });

  app.post(`${API_ROUTES.aiProviders}/:id/test`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body =
      request.body === undefined || request.body === null
        ? {}
        : parseContract(aiProviderTestRequestSchema, request.body, "Request body");
    const provider = unwrapResult(await repository.getById(id));
    const result = await ai.testConnection(connectionFromStoredProvider(provider), {
      probeCapabilities: body.probeCapabilities === true,
    });
    const testedAt = new Date().toISOString();
    const persisted = await repository.recordProbe(id, {
      testedAt,
      status: result.ok ? "ok" : "failed",
      message: result.message,
      latencyMs: result.latencyMs,
      ...(result.ok ? { models: result.models } : {}),
      capabilities:
        result.ok && result.capabilities !== undefined
          ? result.capabilities
          : provider.capabilities,
    });
    if (
      !persisted.ok &&
      persisted.error.code !== "CONFLICT" &&
      persisted.error.code !== "NOT_FOUND"
    ) {
      throw persisted.error;
    }
    return reply.code(200).send(aiProviderTestResponseSchema.parse(result));
  });

  app.get(`${API_ROUTES.aiProviders}/:id/models`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const provider = unwrapResult(await repository.getById(id));
    const result = await ai.listModels(connectionFromStoredProvider(provider));
    const persisted = await repository.recordModels(id, result.models);
    if (
      !persisted.ok &&
      persisted.error.code !== "CONFLICT" &&
      persisted.error.code !== "NOT_FOUND"
    ) {
      throw persisted.error;
    }
    return reply.code(200).send(aiProviderModelsResponseSchema.parse(result));
  });
}
