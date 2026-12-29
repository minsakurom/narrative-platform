import { randomUUID } from "node:crypto";
import {
  API_ROUTES,
  aiStatusResponseSchema,
  apiErrorResponseSchema,
  canonProposalDecisionResponseSchema,
  canonProposalListResponseSchema,
  canonProposalSchema,
  characterSchema,
  conversationListResponseSchema,
  conversationSchema,
  messageListResponseSchema,
  messageSchema,
  replyResponseSchema,
  storySchema,
  universeSchema,
  worldSchema,
} from "@narrative/contracts";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";
import type { AiConfig, ServerConfig } from "../src/config.js";

const apps: FastifyInstance[] = [];

const configuredAi: AiConfig = {
  apiKey: "sk-test-secret-key",
  baseUrl: "https://ai.example.test/v1",
  model: "narrative-test-model",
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

async function seedContext(app: FastifyInstance) {
  const universeRes = await app.inject({
    method: "POST",
    url: API_ROUTES.universes,
    payload: { name: "Stormlight", description: "A stormbound cosmos" },
  });
  expect(universeRes.statusCode).toBe(201);
  const universe = universeSchema.parse(universeRes.json());

  const worldRes = await app.inject({
    method: "POST",
    url: API_ROUTES.worlds,
    payload: {
      universeId: universe.id,
      name: "Roshar",
      description: "A world of highstorms and spren.",
      canonVersion: 1,
    },
  });
  expect(worldRes.statusCode).toBe(201);
  const world = worldSchema.parse(worldRes.json());

  const characterRes = await app.inject({
    method: "POST",
    url: API_ROUTES.characters,
    payload: {
      worldId: world.id,
      name: "Kaladin",
      description: "A windrunner protecting his bridge crew.",
      personality: { traits: ["protective"], temperament: "melancholic" },
      attributes: { rank: 4 },
      currentState: { status: "active", conditions: ["determined"] },
    },
  });
  expect(characterRes.statusCode).toBe(201);
  const character = characterSchema.parse(characterRes.json());

  const storyRes = await app.inject({
    method: "POST",
    url: API_ROUTES.stories,
    payload: {
      worldId: world.id,
      name: "The Way of Kings",
      description: "A stormlit tale of oaths and bridges.",
      status: "in_progress",
    },
  });
  expect(storyRes.statusCode).toBe(201);
  const story = storySchema.parse(storyRes.json());

  return { universe, world, character, story };
}

function chatCompletionResponse(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe("conversation REST API", () => {
  it("supports multiple persistent conversations per character, manual messages and archiving", async () => {
    const app = await createApp();
    const { world, character, story } = await seedContext(app);

    const createFirst = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: {
        worldId: world.id,
        characterId: character.id,
        storyId: story.id,
        title: "Bridge Four watch",
        scene: "Dusk on the Shattered Plains.",
      },
    });
    expect(createFirst.statusCode).toBe(201);
    const first = conversationSchema.parse(createFirst.json());
    expect(first.status).toBe("active");
    expect(first.version).toBe(1);
    expect(first.archivedAt).toBeNull();
    expect(first.storyId).toBe(story.id);

    const createSecond = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: {
        worldId: world.id,
        characterId: character.id,
        title: "A second conversation",
      },
    });
    expect(createSecond.statusCode).toBe(201);
    const second = conversationSchema.parse(createSecond.json());
    expect(second.scene).toBe("");
    expect(second.storyId).toBeNull();

    const listRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}?worldId=${world.id}&characterId=${character.id}`,
    });
    expect(listRes.statusCode).toBe(200);
    const listed = conversationListResponseSchema.parse(listRes.json());
    expect(listed.total).toBe(2);
    expect(listed.items.map((item) => item.id).sort()).toEqual([first.id, second.id].sort());

    const updateRes = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.conversations}/${first.id}`,
      payload: {
        title: "Bridge Four watch, revised",
        scene: "First light after the highstorm.",
        expectedVersion: 1,
      },
    });
    expect(updateRes.statusCode).toBe(200);
    const updated = conversationSchema.parse(updateRes.json());
    expect(updated.title).toBe("Bridge Four watch, revised");
    expect(updated.version).toBe(2);

    const staleUpdate = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.conversations}/${first.id}`,
      payload: { title: "Stale edit", expectedVersion: 1 },
    });
    expect(staleUpdate.statusCode).toBe(409);
    expect(apiErrorResponseSchema.parse(staleUpdate.json()).error.code).toBe("CONFLICT");

    const userMessageRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${first.id}/messages`,
      payload: { role: "user", content: "The storm is coming." },
    });
    expect(userMessageRes.statusCode).toBe(201);
    const userMessage = messageSchema.parse(userMessageRes.json());
    expect(userMessage.sequence).toBe(1);
    expect(userMessage.authorName).toBe("You");

    const assistantMessageRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${first.id}/messages`,
      payload: {
        role: "assistant",
        authorName: character.name,
        content: "Then we hold the bridge.",
      },
    });
    expect(assistantMessageRes.statusCode).toBe(201);
    const assistantMessage = messageSchema.parse(assistantMessageRes.json());
    expect(assistantMessage.sequence).toBe(2);
    expect(assistantMessage.authorName).toBe(character.name);

    const messagesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${first.id}/messages?order=asc`,
    });
    expect(messagesRes.statusCode).toBe(200);
    const messages = messageListResponseSchema.parse(messagesRes.json());
    expect(messages.total).toBe(2);
    expect(messages.items.map((message) => message.sequence)).toEqual([1, 2]);
    expect(messages.items[0]?.content).toBe("The storm is coming.");
    expect(messages.items[1]?.content).toBe("Then we hold the bridge.");

    const archiveRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${first.id}/archive`,
    });
    expect(archiveRes.statusCode).toBe(200);
    const archived = conversationSchema.parse(archiveRes.json());
    expect(archived.status).toBe("archived");
    expect(archived.archivedAt).not.toBeNull();

    const defaultListRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}?worldId=${world.id}`,
    });
    expect(conversationListResponseSchema.parse(defaultListRes.json()).total).toBe(1);

    const includeArchivedRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}?worldId=${world.id}&includeArchived=true`,
    });
    expect(conversationListResponseSchema.parse(includeArchivedRes.json()).total).toBe(2);

    const appendArchived = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${first.id}/messages`,
      payload: { role: "user", content: "Too late." },
    });
    expect(appendArchived.statusCode).toBe(409);
    expect(apiErrorResponseSchema.parse(appendArchived.json()).error.code).toBe("CONFLICT");

    const replyArchived = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${first.id}/replies`,
    });
    expect(replyArchived.statusCode).toBe(409);
    expect(apiErrorResponseSchema.parse(replyArchived.json()).error.code).toBe("CONFLICT");

    const storedMessagesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${first.id}/messages?order=asc`,
    });
    expect(messageListResponseSchema.parse(storedMessagesRes.json()).total).toBe(2);
  });

  it("reports honest AI status and keeps manual chat usable when AI is unconfigured", async () => {
    const app = await createApp();
    const { world, character } = await seedContext(app);

    const statusRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(statusRes.statusCode).toBe(200);
    expect(aiStatusResponseSchema.parse(statusRes.json())).toEqual({
      configured: false,
      provider: null,
      model: null,
    });

    const createdRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: { worldId: world.id, characterId: character.id, title: "Manual scene" },
    });
    const conversation = conversationSchema.parse(createdRes.json());

    const manualRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
      payload: { role: "user", content: "I write this myself." },
    });
    expect(manualRes.statusCode).toBe(201);

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(503);
    const error = apiErrorResponseSchema.parse(replyRes.json());
    expect(error.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.error.details).toMatchObject({ reason: "AI_NOT_CONFIGURED" });
    expect(replyRes.body).not.toContain("sk-test-secret-key");

    const messagesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
    });
    const messages = messageListResponseSchema.parse(messagesRes.json());
    expect(messages.total).toBe(1);
    expect(messages.items[0]?.role).toBe("user");
  });

  it("generates a context-aware AI reply and applies canon only after explicit confirmation", async () => {
    let nextContent = "";
    const fetchMock = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit): Promise<Response> =>
        chatCompletionResponse(nextContent),
    );

    const app = await createApp({
      ai: configuredAi,
      aiFetch: fetchMock as unknown as typeof fetch,
    });
    const { universe, world, character, story } = await seedContext(app);

    nextContent = JSON.stringify({
      reply: "I will hold the bridge until the storm passes.",
      canonProposal: {
        summary: "Kaladin swears a new ideal during the highstorm.",
        changes: [
          {
            kind: "update_world_description",
            description: "Highstorms now answer spoken oaths.",
          },
          {
            kind: "update_character_description",
            characterId: character.id,
            description: "Kaladin has sworn the third ideal.",
          },
          {
            kind: "update_character_status",
            characterId: character.id,
            status: "radiant",
          },
          {
            kind: "update_story_description",
            storyId: story.id,
            description: "The story now follows the Shattered Plains.",
          },
        ],
      },
    });

    const statusRes = await app.inject({ method: "GET", url: API_ROUTES.aiStatus });
    expect(aiStatusResponseSchema.parse(statusRes.json())).toEqual({
      configured: true,
      provider: "openai-compatible",
      model: "narrative-test-model",
    });
    expect(statusRes.body).not.toContain(configuredAi.apiKey);

    const createdRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: {
        worldId: world.id,
        characterId: character.id,
        storyId: story.id,
        title: "The highstorm",
        scene: "The bridge crew shelters beneath the rock.",
      },
    });
    const conversation = conversationSchema.parse(createdRes.json());

    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
      payload: { role: "user", content: "Kaladin, the storm is here." },
    });

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(201);
    const reply = replyResponseSchema.parse(replyRes.json());
    expect(reply.message.role).toBe("assistant");
    expect(reply.message.authorName).toBe(character.name);
    expect(reply.message.content).toBe("I will hold the bridge until the storm passes.");
    expect(reply.message.metadata).toEqual({
      source: "ai",
      model: "narrative-test-model",
    });
    expect(reply.proposal).not.toBeNull();
    expect(reply.proposal?.status).toBe("pending");
    expect(reply.proposal?.version).toBe(1);
    expect(reply.proposal?.changes).toHaveLength(4);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = fetchMock.mock.calls[0] ?? [];
    expect(requestUrl).toBe("https://ai.example.test/v1/chat/completions");
    expect(requestInit?.method).toBe("POST");
    const requestHeaders = requestInit?.headers as Record<string, string>;
    expect(requestHeaders.authorization).toBe(`Bearer ${configuredAi.apiKey}`);
    expect(requestHeaders["content-type"]).toBe("application/json");
    const requestBody = JSON.parse(String(requestInit?.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };
    expect(requestBody.model).toBe(configuredAi.model);
    expect(requestBody.messages[0]?.role).toBe("system");
    const userPrompt = requestBody.messages[1]?.content ?? "";
    expect(userPrompt).toContain(universe.name);
    expect(userPrompt).toContain(world.name);
    expect(userPrompt).toContain(character.name);
    expect(userPrompt).toContain(story.name);
    expect(userPrompt).toContain("Kaladin, the storm is here.");
    expect(String(requestInit?.body)).not.toContain(configuredAi.apiKey);
    expect(replyRes.body).not.toContain(configuredAi.apiKey);

    const proposalsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conversation.id}/proposals`,
    });
    const proposalList = canonProposalListResponseSchema.parse(proposalsRes.json());
    expect(proposalList.total).toBe(1);
    expect(proposalList.items[0]?.id).toBe(reply.proposal?.id);

    const worldBefore = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );
    const characterBefore = characterSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.characters}/${character.id}` })).json(),
    );
    const storyBefore = storySchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.stories}/${story.id}` })).json(),
    );
    expect(worldBefore.description).toBe(world.description);
    expect(characterBefore.description).toBe(character.description);
    expect(characterBefore.currentState.status).toBe("active");
    expect(storyBefore.description).toBe(story.description);

    const proposal = reply.proposal;
    expect(proposal).not.toBeNull();
    if (proposal === null) return;

    const fetchedProposal = await app.inject({
      method: "GET",
      url: `${API_ROUTES.canonProposals}/${proposal.id}`,
    });
    expect(canonProposalSchema.parse(fetchedProposal.json()).status).toBe("pending");

    const staleConfirm = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${proposal.id}/confirm`,
      payload: { expectedVersion: 99 },
    });
    expect(staleConfirm.statusCode).toBe(409);

    const confirmRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${proposal.id}/confirm`,
      payload: { expectedVersion: proposal.version },
    });
    expect(confirmRes.statusCode).toBe(200);
    const decision = canonProposalDecisionResponseSchema.parse(confirmRes.json());
    expect(decision.proposal.status).toBe("confirmed");
    expect(decision.proposal.version).toBe(proposal.version + 1);
    expect(decision.proposal.resolvedAt).not.toBeNull();
    expect(decision.appliedChanges).toHaveLength(4);

    const worldAfter = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );
    const characterAfter = characterSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.characters}/${character.id}` })).json(),
    );
    const storyAfter = storySchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.stories}/${story.id}` })).json(),
    );
    expect(worldAfter.description).toBe("Highstorms now answer spoken oaths.");
    expect(characterAfter.description).toBe("Kaladin has sworn the third ideal.");
    expect(characterAfter.currentState.status).toBe("radiant");
    expect(storyAfter.description).toBe("The story now follows the Shattered Plains.");

    const repeatedConfirm = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${proposal.id}/confirm`,
      payload: { expectedVersion: decision.proposal.version },
    });
    expect(repeatedConfirm.statusCode).toBe(409);
  });

  it("rejects a pending proposal without changing canon and refuses later confirmation", async () => {
    const app = await createApp({
      ai: configuredAi,
      aiFetch: (async () =>
        chatCompletionResponse(
          JSON.stringify({
            reply: "The wind remembers your name.",
            canonProposal: {
              summary: "The world description changes.",
              changes: [
                {
                  kind: "update_world_description",
                  description: "A rejected change that must not apply.",
                },
              ],
            },
          }),
        )) as unknown as typeof fetch,
    });
    const context = await seedContext(app);

    const createdRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: {
        worldId: context.world.id,
        characterId: context.character.id,
        title: "Rejected proposal scene",
      },
    });
    const conversation = conversationSchema.parse(createdRes.json());
    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(201);
    const proposal = replyResponseSchema.parse(replyRes.json()).proposal;
    expect(proposal).not.toBeNull();
    if (proposal === null) return;

    const staleReject = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${proposal.id}/reject`,
      payload: { expectedVersion: 7 },
    });
    expect(staleReject.statusCode).toBe(409);

    const rejectRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${proposal.id}/reject`,
      payload: { expectedVersion: proposal.version },
    });
    expect(rejectRes.statusCode).toBe(200);
    const rejected = canonProposalSchema.parse(rejectRes.json());
    expect(rejected.status).toBe("rejected");
    expect(rejected.version).toBe(proposal.version + 1);
    expect(rejected.resolvedAt).not.toBeNull();

    const worldAfter = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${context.world.id}` })).json(),
    );
    expect(worldAfter.description).toBe(context.world.description);

    const confirmAfterReject = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${proposal.id}/confirm`,
      payload: { expectedVersion: rejected.version },
    });
    expect(confirmAfterReject.statusCode).toBe(409);
  });

  it("drops proposals with invalid targets while keeping the AI reply and without changing canon", async () => {
    const app = await createApp({
      ai: configuredAi,
      aiFetch: (async () =>
        chatCompletionResponse(
          JSON.stringify({
            reply: "A reply unaffected by the invalid proposal.",
            canonProposal: {
              summary: "Updates a missing character.",
              changes: [
                {
                  kind: "update_character_description",
                  characterId: randomUUID(),
                  description: "This target does not exist.",
                },
              ],
            },
          }),
        )) as unknown as typeof fetch,
    });
    const { world, character } = await seedContext(app);
    const createdRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: { worldId: world.id, characterId: character.id, title: "Invalid proposal scene" },
    });
    const conversation = conversationSchema.parse(createdRes.json());

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode, replyRes.body).toBe(201);
    const reply = replyResponseSchema.parse(replyRes.json());
    expect(reply.message.content).toBe("A reply unaffected by the invalid proposal.");
    expect(reply.proposal).toBeNull();

    const proposalsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conversation.id}/proposals`,
    });
    expect(canonProposalListResponseSchema.parse(proposalsRes.json()).total).toBe(0);

    const messagesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
    });
    expect(messageListResponseSchema.parse(messagesRes.json()).total).toBe(1);
  });

  it("sanitizes AI provider failures and does not persist partial replies", async () => {
    const secretUpstreamBody = "upstream leaked sk-test-secret-key and internal stack details";
    const app = await createApp({
      ai: configuredAi,
      aiFetch: (async () =>
        new Response(secretUpstreamBody, { status: 500 })) as unknown as typeof fetch,
    });
    const { world, character } = await seedContext(app);
    const createdRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: { worldId: world.id, characterId: character.id, title: "Provider failure scene" },
    });
    const conversation = conversationSchema.parse(createdRes.json());

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(503);
    const error = apiErrorResponseSchema.parse(replyRes.json());
    expect(error.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.error.message).toBe("The AI provider rejected the reply request.");
    expect(error.error.details).toMatchObject({
      reason: "AI_PROVIDER_ERROR",
      upstreamStatus: 500,
    });
    expect(replyRes.body).not.toContain("sk-test-secret-key");
    expect(replyRes.body).not.toContain("internal stack details");

    const messagesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
    });
    expect(messageListResponseSchema.parse(messagesRes.json()).total).toBe(0);

    const proposalsRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.canonProposals}?conversationId=${conversation.id}`,
    });
    expect(canonProposalListResponseSchema.parse(proposalsRes.json()).total).toBe(0);
  });

  it("rejects unreadable AI replies with a sanitized service unavailable response", async () => {
    const app = await createApp({
      ai: configuredAi,
      aiFetch: (async () => chatCompletionResponse("this is not json")) as unknown as typeof fetch,
    });
    const { world, character } = await seedContext(app);
    const createdRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: { worldId: world.id, characterId: character.id, title: "Invalid AI output scene" },
    });
    const conversation = conversationSchema.parse(createdRes.json());

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(503);
    const error = apiErrorResponseSchema.parse(replyRes.json());
    expect(error.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.error.details).toMatchObject({ reason: "AI_INVALID_RESPONSE" });

    const messagesRes = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
    });
    expect(messageListResponseSchema.parse(messagesRes.json()).total).toBe(0);
  });
});
