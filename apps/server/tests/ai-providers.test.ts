import {
  API_ROUTES,
  aiProviderListResponseSchema,
  aiProviderModelsResponseSchema,
  aiProviderRoute,
  aiProviderSchema,
  aiProviderTestResponseSchema,
  aiStatusResponseSchema,
  apiErrorResponseSchema,
  characterSchema,
  conversationSchema,
  replyResponseSchema,
  universeSchema,
  worldSchema,
} from "@narrative/contracts";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";
import type { AiConfig, ServerConfig } from "../src/config.js";

const apps: FastifyInstance[] = [];

const configuredAi: AiConfig = {
  apiKey: "sk-env-secret-key",
  baseUrl: "https://env.example.test/v1",
  model: "env-test-model",
};

async function createApp(
  options: {
    readonly ai?: AiConfig;
    readonly aiFetch?: typeof fetch;
  } = {},
): Promise<FastifyInstance> {
  const config: ServerConfig = {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 3000,
    logLevel: "silent",
    corsOrigins: [],
    storage: { driver: "sqlite", filename: ":memory:" },
    ...(options.ai !== undefined ? { ai: options.ai } : {}),
  };
  const app = await buildApp({
    config,
    logger: false,
    ...(options.aiFetch !== undefined ? { aiFetch: options.aiFetch } : {}),
  });
  apps.push(app);
  return app;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function createProvider(app: FastifyInstance, payload: Record<string, unknown>) {
  const response = await app.inject({
    method: "POST",
    url: API_ROUTES.aiProviders,
    payload,
  });
  expect(response.statusCode).toBe(201);
  return { response, provider: aiProviderSchema.parse(response.json()) };
}

describe("AI provider REST API", () => {
  it("creates, lists, reads, updates and deletes providers with the API key redacted", async () => {
    const app = await createApp();
    const secret = "sk-super-secret-provider-key";

    const { response: createdRes, provider: created } = await createProvider(app, {
      name: "OpenAI production",
      providerType: "openai",
      apiKey: secret,
      model: "gpt-4.1-mini",
    });
    expect(created.isActive).toBe(true);
    expect(created.hasApiKey).toBe(true);
    expect(created.baseUrl).toBe("https://api.openai.com/v1");
    expect(created.temperature).toBe(0.7);
    expect(created.maxTokens).toBeNull();
    // First provider creation auto-activates it, which bumps the version once.
    expect(created.version).toBe(2);
    expect(createdRes.body).not.toContain(secret);
    expect(createdRes.json()).not.toHaveProperty("apiKey");
    expect(Object.keys(created).sort()).toEqual(
      [
        "baseUrl",
        "createdAt",
        "hasApiKey",
        "id",
        "isActive",
        "maxTokens",
        "model",
        "name",
        "providerType",
        "temperature",
        "updatedAt",
        "version",
      ].sort(),
    );

    const listRes = await app.inject({ method: "GET", url: API_ROUTES.aiProviders });
    expect(listRes.statusCode).toBe(200);
    const list = aiProviderListResponseSchema.parse(listRes.json());
    expect(list.items).toHaveLength(1);
    expect(list.activeProviderId).toBe(created.id);
    expect(listRes.body).not.toContain(secret);

    const getRes = await app.inject({
      method: "GET",
      url: aiProviderRoute(created.id),
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.body).not.toContain(secret);
    expect(aiProviderSchema.parse(getRes.json())).toEqual(created);

    const patchModelRes = await app.inject({
      method: "PATCH",
      url: aiProviderRoute(created.id),
      payload: {
        model: "gpt-4.1",
        temperature: 0.2,
        maxTokens: 512,
        expectedVersion: 2,
      },
    });
    expect(patchModelRes.statusCode).toBe(200);
    const patched = aiProviderSchema.parse(patchModelRes.json());
    expect(patched.model).toBe("gpt-4.1");
    expect(patched.temperature).toBe(0.2);
    expect(patched.maxTokens).toBe(512);
    expect(patched.hasApiKey).toBe(true);
    expect(patched.version).toBe(3);
    expect(patchModelRes.body).not.toContain(secret);
    expect(patchModelRes.json()).not.toHaveProperty("apiKey");

    const staleRes = await app.inject({
      method: "PATCH",
      url: aiProviderRoute(created.id),
      payload: { name: "Stale", expectedVersion: 1 },
    });
    expect(staleRes.statusCode).toBe(409);
    expect(apiErrorResponseSchema.parse(staleRes.json()).error.code).toBe("CONFLICT");

    const clearKeyRes = await app.inject({
      method: "PATCH",
      url: aiProviderRoute(created.id),
      payload: { apiKey: null, expectedVersion: 3 },
    });
    expect(clearKeyRes.statusCode).toBe(200);
    const cleared = aiProviderSchema.parse(clearKeyRes.json());
    expect(cleared.hasApiKey).toBe(false);
    expect(cleared.version).toBe(4);
    expect(clearKeyRes.json()).not.toHaveProperty("apiKey");

    const deleteRes = await app.inject({
      method: "DELETE",
      url: aiProviderRoute(created.id),
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(aiProviderSchema.parse(deleteRes.json()).id).toBe(created.id);

    const missingRes = await app.inject({
      method: "GET",
      url: aiProviderRoute(created.id),
    });
    expect(missingRes.statusCode).toBe(404);
  });

  it("keeps the legacy environment status shape and falls back when no stored provider is active", async () => {
    const app = await createApp({ ai: configuredAi });

    const envStatusRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(envStatusRes.statusCode).toBe(200);
    expect(aiStatusResponseSchema.parse(envStatusRes.json())).toEqual({
      configured: true,
      provider: "openai-compatible",
      model: "env-test-model",
    });
    expect(envStatusRes.body).not.toContain(configuredAi.apiKey);

    const { provider } = await createProvider(app, {
      name: "Local Ollama",
      providerType: "ollama",
      model: "llama3.2",
    });
    expect(provider.baseUrl).toBe("http://127.0.0.1:11434/v1");
    expect(provider.hasApiKey).toBe(false);
    expect(provider.isActive).toBe(true);

    const storedStatusRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(aiStatusResponseSchema.parse(storedStatusRes.json())).toEqual({
      configured: true,
      provider: "ollama",
      model: "llama3.2",
      providerId: provider.id,
      providerName: "Local Ollama",
      providerType: "ollama",
      source: "stored",
    });

    const deleteRes = await app.inject({
      method: "DELETE",
      url: aiProviderRoute(provider.id),
    });
    expect(deleteRes.statusCode).toBe(200);

    const fallbackRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(aiStatusResponseSchema.parse(fallbackRes.json())).toEqual({
      configured: true,
      provider: "openai-compatible",
      model: "env-test-model",
    });
  });

  it("activates at most one provider at a time and leaves none active after deleting the active one", async () => {
    const app = await createApp();

    const { provider: first } = await createProvider(app, {
      name: "First",
      providerType: "openai-compatible",
      baseUrl: "https://first.example.test/v1",
      apiKey: "sk-first",
      model: "first-model",
    });
    expect(first.isActive).toBe(true);

    const { provider: second } = await createProvider(app, {
      name: "Second",
      providerType: "openai-compatible",
      baseUrl: "https://second.example.test/v1",
      model: "second-model",
    });
    expect(second.isActive).toBe(false);

    const listBefore = aiProviderListResponseSchema.parse(
      (await app.inject({ method: "GET", url: API_ROUTES.aiProviders })).json(),
    );
    expect(listBefore.activeProviderId).toBe(first.id);
    expect(listBefore.items.filter((item) => item.isActive)).toHaveLength(1);

    const activateRes = await app.inject({
      method: "POST",
      url: aiProviderRoute(second.id, "activate"),
    });
    expect(activateRes.statusCode).toBe(200);
    expect(aiProviderSchema.parse(activateRes.json()).isActive).toBe(true);

    const listAfter = aiProviderListResponseSchema.parse(
      (await app.inject({ method: "GET", url: API_ROUTES.aiProviders })).json(),
    );
    expect(listAfter.activeProviderId).toBe(second.id);
    expect(listAfter.items.filter((item) => item.isActive)).toHaveLength(1);
    expect(listAfter.items.find((item) => item.id === first.id)?.isActive).toBe(false);

    const statusRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(aiStatusResponseSchema.parse(statusRes.json())).toMatchObject({
      configured: true,
      providerName: "Second",
      providerId: second.id,
      source: "stored",
    });

    const deleteActiveRes = await app.inject({
      method: "DELETE",
      url: aiProviderRoute(second.id),
    });
    expect(deleteActiveRes.statusCode).toBe(200);

    const listFinal = aiProviderListResponseSchema.parse(
      (await app.inject({ method: "GET", url: API_ROUTES.aiProviders })).json(),
    );
    expect(listFinal.activeProviderId).toBeNull();
    expect(listFinal.items).toHaveLength(1);
    expect(listFinal.items[0]?.isActive).toBe(false);

    const statusFinal = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(aiStatusResponseSchema.parse(statusFinal.json())).toEqual({
      configured: false,
      provider: null,
      model: null,
    });
  });

  it("discovers models and tests a stored provider through its OpenAI-compatible /models endpoint", async () => {
    const secret = "sk-discovery-secret";
    const fetchMock = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit): Promise<Response> =>
        jsonResponse({ data: [{ id: "llama3.2" }, { id: "qwen2.5" }, { id: "llama3.2" }] }),
    );
    const app = await createApp({ aiFetch: fetchMock as unknown as typeof fetch });

    const { provider } = await createProvider(app, {
      name: "Local runtime",
      providerType: "ollama",
      baseUrl: "http://127.0.0.1:11434/v1/",
      apiKey: secret,
      model: "llama3.2",
    });
    expect(provider.baseUrl).toBe("http://127.0.0.1:11434/v1");

    const modelsRes = await app.inject({
      method: "GET",
      url: aiProviderRoute(provider.id, "models"),
    });
    expect(modelsRes.statusCode).toBe(200);
    expect(aiProviderModelsResponseSchema.parse(modelsRes.json())).toEqual({
      models: ["llama3.2", "qwen2.5"],
    });
    expect(modelsRes.body).not.toContain(secret);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://127.0.0.1:11434/v1/models");
    expect(init?.method).toBe("GET");
    expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${secret}`);

    const testRes = await app.inject({
      method: "POST",
      url: aiProviderRoute(provider.id, "test"),
    });
    expect(testRes.statusCode).toBe(200);
    const result = aiProviderTestResponseSchema.parse(testRes.json());
    expect(result.ok).toBe(true);
    expect(result.models).toEqual(["llama3.2", "qwen2.5"]);
    expect(result.message).toBe("Connection successful.");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(testRes.body).not.toContain(secret);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports failed connection tests honestly and sanitizes discovery errors", async () => {
    const secret = "sk-rejected-secret";
    const fetchMock = vi.fn(async (): Promise<Response> =>
      jsonResponse({ error: { message: `invalid key ${secret}` } }, 401),
    );
    const app = await createApp({ aiFetch: fetchMock as unknown as typeof fetch });

    const { provider } = await createProvider(app, {
      name: "Rejecting provider",
      providerType: "openai-compatible",
      baseUrl: "https://reject.example.test/v1",
      apiKey: secret,
      model: "some-model",
    });

    const testRes = await app.inject({
      method: "POST",
      url: aiProviderRoute(provider.id, "test"),
    });
    expect(testRes.statusCode).toBe(200);
    const result = aiProviderTestResponseSchema.parse(testRes.json());
    expect(result.ok).toBe(false);
    expect(result.models).toEqual([]);
    expect(result.message).toBe("The AI provider rejected the model discovery request.");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(testRes.body).not.toContain(secret);

    const modelsRes = await app.inject({
      method: "GET",
      url: aiProviderRoute(provider.id, "models"),
    });
    expect(modelsRes.statusCode).toBe(503);
    expect(modelsRes.body).not.toContain(secret);
    expect(modelsRes.body).not.toContain("invalid key");
    expect(apiErrorResponseSchema.parse(modelsRes.json()).error.code).toBe("SERVICE_UNAVAILABLE");
  });

  it("sends roleplay replies through the active stored provider instead of the environment fallback", async () => {
    const storedSecret = "sk-stored-route-secret";
    const fetchMock = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit): Promise<Response> =>
        jsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({ reply: "Stored engine answers.", canonProposal: null }),
              },
            },
          ],
        }),
    );
    const app = await createApp({
      ai: configuredAi,
      aiFetch: fetchMock as unknown as typeof fetch,
    });

    const { provider } = await createProvider(app, {
      name: "Stored engine",
      providerType: "openai-compatible",
      baseUrl: "https://stored.example.test/v1/",
      apiKey: storedSecret,
      model: "stored-model",
      temperature: 0.2,
      maxTokens: 256,
    });

    const universeRes = await app.inject({
      method: "POST",
      url: API_ROUTES.universes,
      payload: { name: "Stored Cosmos", description: "A place for stored replies." },
    });
    const universe = universeSchema.parse(universeRes.json());
    const worldRes = await app.inject({
      method: "POST",
      url: API_ROUTES.worlds,
      payload: {
        universeId: universe.id,
        name: "Stored World",
        description: "A world with an active stored provider.",
        canonVersion: 1,
      },
    });
    const world = worldSchema.parse(worldRes.json());
    const characterRes = await app.inject({
      method: "POST",
      url: API_ROUTES.characters,
      payload: {
        worldId: world.id,
        name: "Mira",
        description: "A navigator who trusts stored engines.",
      },
    });
    const character = characterSchema.parse(characterRes.json());
    const conversationRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: { worldId: world.id, characterId: character.id, title: "Stored scene" },
    });
    const conversation = conversationSchema.parse(conversationRes.json());
    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
      payload: { role: "user", content: "Which engine answers?" },
    });

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(201);
    const reply = replyResponseSchema.parse(replyRes.json());
    expect(reply.message.content).toBe("Stored engine answers.");
    expect(reply.message.metadata).toEqual({ source: "ai", model: "stored-model" });
    expect(replyRes.body).not.toContain(storedSecret);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://stored.example.test/v1/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${storedSecret}`);
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.model).toBe("stored-model");
    expect(body.temperature).toBe(0.2);
    expect(body.max_tokens).toBe(256);
    expect(provider.id).toBeTruthy();

    const statusRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(aiStatusResponseSchema.parse(statusRes.json())).toMatchObject({
      configured: true,
      providerName: "Stored engine",
      providerType: "openai-compatible",
      source: "stored",
    });
  });

  it("rejects invalid provider configuration with contract or domain validation errors", async () => {
    const app = await createApp();

    const cases: Array<Record<string, unknown>> = [
      {
        name: "Bad base",
        providerType: "openai-compatible",
        baseUrl: "ftp://example.test/v1",
        model: "m",
      },
      {
        name: "Credentials",
        providerType: "openai-compatible",
        baseUrl: "https://user:pass@example.test/v1",
        model: "m",
      },
      {
        name: "Query",
        providerType: "openai-compatible",
        baseUrl: "https://example.test/v1?x=1",
        model: "m",
      },
      { name: "Hot", providerType: "openai", model: "m", temperature: 2.5 },
      { name: "Tiny", providerType: "openai", model: "m", maxTokens: 12 },
      { name: "Unknown", providerType: "anthropic", model: "m" },
      { name: "No model", providerType: "openai", model: "" },
    ];

    for (const payload of cases) {
      const response = await app.inject({
        method: "POST",
        url: API_ROUTES.aiProviders,
        payload,
      });
      expect(response.statusCode, JSON.stringify(payload)).toBe(400);
      expect(apiErrorResponseSchema.parse(response.json()).error.code).toBe("VALIDATION_ERROR");
    }

    const listRes = await app.inject({ method: "GET", url: API_ROUTES.aiProviders });
    expect(aiProviderListResponseSchema.parse(listRes.json()).items).toHaveLength(0);
  });
});
