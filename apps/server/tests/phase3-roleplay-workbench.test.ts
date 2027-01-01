import {
  API_ROUTES,
  canonProposalSchema,
  characterSchema,
  conversationContextRoute,
  conversationMessageRoute,
  conversationSchema,
  messageListResponseSchema,
  messageSchema,
  narrativeContextSchema,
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
  apiKey: "sk-test-secret-key",
  baseUrl: "https://ai.example.test/v1",
  model: "roleplay-test-model",
};

async function createApp(
  options: { readonly aiFetch?: typeof fetch } = {},
): Promise<FastifyInstance> {
  const config: ServerConfig = {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    corsOrigins: [],
    storage: { driver: "sqlite", filename: ":memory:" },
    ...(options.aiFetch !== undefined ? { ai: configuredAi } : {}),
  };
  const app = await buildApp({
    config,
    logger: false,
    ...(options.aiFetch !== undefined ? { aiFetch: options.aiFetch } : {}),
  });
  apps.push(app);
  return app;
}

async function seedWorldAndCharacter(app: FastifyInstance, metadata: Record<string, unknown> = {}) {
  const universe = universeSchema.parse(
    (
      await app.inject({
        method: "POST",
        url: API_ROUTES.universes,
        payload: { name: "Tidewater", description: "A stormy archipelago." },
      })
    ).json(),
  );
  const world = worldSchema.parse(
    (
      await app.inject({
        method: "POST",
        url: API_ROUTES.worlds,
        payload: {
          universeId: universe.id,
          name: "Lantern Coast",
          description: "Harbors, bells and tidal charts.",
          canonVersion: 1,
        },
      })
    ).json(),
  );
  const character = characterSchema.parse(
    (
      await app.inject({
        method: "POST",
        url: API_ROUTES.characters,
        payload: {
          worldId: world.id,
          name: "Mara",
          description: "A harbor cartographer.",
          metadata,
        },
      })
    ).json(),
  );
  return { universe, world, character };
}

function chatCompletion(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe("roleplay workbench API", () => {
  it("injects character cards, lorebook matches, persona, preset and author note into context and prompt", async () => {
    let prompt = "";
    const aiFetch = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        messages: Array<{ role: string; content: string }>;
      };
      prompt = body.messages[1]?.content ?? "";
      return chatCompletion(JSON.stringify({ reply: "The bell answers.", canonProposal: null }));
    });

    const app = await createApp({ aiFetch: aiFetch as unknown as typeof fetch });
    const { world, character } = await seedWorldAndCharacter(app, {
      scenario: "Dusk at the tidal charts.",
      firstMessage: "You hear the harbor bell.",
      exampleDialogue: "{{user}}: Is the tide turning?\nMara: It always does.",
      creatorNotes: "Keep Mara observant and dry-witted.",
      tags: ["sailor", "storm"],
    });
    const updatedWorld = worldSchema.parse(
      (
        await app.inject({
          method: "PATCH",
          url: `${API_ROUTES.worlds}/${world.id}`,
          payload: {
            metadata: {
              lorebook: [
                {
                  id: "const-tide",
                  keys: [],
                  content: "The moon pulls the tide.",
                  constant: true,
                  enabled: true,
                  priority: 0,
                },
                {
                  id: "harbor-bell",
                  keys: ["harbor"],
                  content: "The harbor bell rings at dusk.",
                  constant: false,
                  enabled: true,
                  priority: 5,
                  caseSensitive: false,
                },
                {
                  id: "disabled-entry",
                  keys: ["harbor"],
                  content: "This disabled entry must not be injected.",
                  enabled: false,
                },
                {
                  id: "unrelated-entry",
                  keys: ["volcano"],
                  content: "This unrelated entry must not be injected.",
                  enabled: true,
                },
              ],
            },
            expectedVersion: world.version,
          },
        })
      ).json(),
    );
    expect(updatedWorld.metadata["lorebook"]).toBeDefined();

    const conversation = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: {
            worldId: world.id,
            characterId: character.id,
            title: "Beacon Watch",
            scene: "The lantern room above the harbor.",
            metadata: {
              persona: { name: "Aria", description: "A cartographer with salt-stung eyes." },
              preset: {
                name: "Salt and lanterns",
                systemPrompt: "Keep replies tense and atmospheric.",
                authorNote: "A storm is approaching the harbor.",
              },
              quickReplies: [{ id: "qr-roll", label: "Roll d20", content: "/roll d20" }],
            },
          },
        })
      ).json(),
    );

    const appended = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
      payload: { role: "user", content: "We row toward the harbor." },
    });
    expect(appended.statusCode).toBe(201);

    const contextRes = await app.inject({
      method: "GET",
      url: conversationContextRoute(conversation.id),
    });
    expect(contextRes.statusCode).toBe(200);
    const context = narrativeContextSchema.parse(contextRes.json());
    expect(context.layers.characterIdentity).toMatchObject({
      scenario: "Dusk at the tidal charts.",
      firstMessage: "You hear the harbor bell.",
      exampleDialogue: "{{user}}: Is the tide turning?\nMara: It always does.",
      creatorNotes: "Keep Mara observant and dry-witted.",
      tags: ["sailor", "storm"],
    });
    expect(context.layers.lorebook.map((entry) => entry.id)).toEqual(["const-tide", "harbor-bell"]);
    expect(context.layers.roleplay).toEqual({
      persona: { name: "Aria", description: "A cartographer with salt-stung eyes." },
      preset: {
        name: "Salt and lanterns",
        systemPrompt: "Keep replies tense and atmospheric.",
        authorNote: "A storm is approaching the harbor.",
      },
    });

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(201);
    expect(replyResponseSchema.parse(replyRes.json()).message.content).toBe("The bell answers.");
    expect(aiFetch).toHaveBeenCalledTimes(1);
    expect(prompt).toContain("Dusk at the tidal charts.");
    expect(prompt).toContain("You hear the harbor bell.");
    expect(prompt).toContain("Keep Mara observant and dry-witted.");
    expect(prompt).toContain("Keep replies tense and atmospheric.");
    expect(prompt).toContain("A cartographer with salt-stung eyes.");
    expect(prompt).toContain("A storm is approaching the harbor.");
    expect(prompt).toContain("The moon pulls the tide.");
    expect(prompt).toContain("The harbor bell rings at dusk.");
    expect(prompt).not.toContain("This disabled entry must not be injected.");
    expect(prompt).not.toContain("This unrelated entry must not be injected.");
  });

  it("edits and deletes messages, bumps conversation versions, cleans proposals and rejects archived edits", async () => {
    const aiFetch = vi.fn(async () =>
      chatCompletion(
        JSON.stringify({
          reply: "The beacon flares.",
          canonProposal: {
            summary: "The harbor bell cracks.",
            changes: [{ kind: "update_world_description", description: "The bell is cracked." }],
          },
        }),
      ),
    );
    const app = await createApp({ aiFetch: aiFetch as unknown as typeof fetch });
    const { world, character } = await seedWorldAndCharacter(app);
    const conversation = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: {
            worldId: world.id,
            characterId: character.id,
            title: "Edit and delete",
            scene: "Harbor at night.",
          },
        })
      ).json(),
    );

    const original = messageSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: `${API_ROUTES.conversations}/${conversation.id}/messages`,
          payload: { role: "user", content: "Original line." },
        })
      ).json(),
    );
    const afterAppend = conversationSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}/${conversation.id}`,
        })
      ).json(),
    );
    expect(afterAppend.version).toBeGreaterThan(conversation.version);

    const editedRes = await app.inject({
      method: "PATCH",
      url: conversationMessageRoute(conversation.id, original.id),
      payload: {
        content: "Edited line.",
        metadata: { swipes: ["Original line.", "Edited line."], swipeIndex: 1 },
      },
    });
    expect(editedRes.statusCode).toBe(200);
    const edited = messageSchema.parse(editedRes.json());
    expect(edited.content).toBe("Edited line.");
    expect(edited.metadata).toEqual({
      swipes: ["Original line.", "Edited line."],
      swipeIndex: 1,
    });
    expect(edited.sequence).toBe(original.sequence);
    const afterEdit = conversationSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}/${conversation.id}`,
        })
      ).json(),
    );
    expect(afterEdit.version).toBe(afterAppend.version + 1);

    const emptyPatch = await app.inject({
      method: "PATCH",
      url: conversationMessageRoute(conversation.id, original.id),
      payload: {},
    });
    expect(emptyPatch.statusCode).toBe(400);

    const replyRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/replies`,
    });
    expect(replyRes.statusCode).toBe(201);
    const reply = replyResponseSchema.parse(replyRes.json());
    expect(reply.proposal).not.toBeNull();
    const proposal = reply.proposal;
    if (proposal === null) return;
    expect(canonProposalSchema.parse(proposal).status).toBe("pending");

    const beforeDelete = conversationSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}/${conversation.id}`,
        })
      ).json(),
    );
    const deletedRes = await app.inject({
      method: "DELETE",
      url: conversationMessageRoute(conversation.id, reply.message.id),
    });
    expect(deletedRes.statusCode).toBe(200);
    expect(messageSchema.parse(deletedRes.json()).id).toBe(reply.message.id);

    const deletedAgain = await app.inject({
      method: "DELETE",
      url: conversationMessageRoute(conversation.id, reply.message.id),
    });
    expect(deletedAgain.statusCode).toBe(404);

    const proposalAfterDelete = await app.inject({
      method: "GET",
      url: `${API_ROUTES.canonProposals}/${proposal.id}`,
    });
    expect(proposalAfterDelete.statusCode).toBe(404);

    const listed = messageListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}/${conversation.id}/messages?limit=100`,
        })
      ).json(),
    );
    expect(listed.items.map((message) => message.id)).not.toContain(reply.message.id);
    expect(listed.items[0]?.content).toBe("Edited line.");
    const afterDelete = conversationSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}/${conversation.id}`,
        })
      ).json(),
    );
    expect(afterDelete.version).toBe(beforeDelete.version + 1);

    const otherConversation = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: {
            worldId: world.id,
            characterId: character.id,
            title: "Other thread",
            scene: "Elsewhere.",
          },
        })
      ).json(),
    );
    const mismatched = await app.inject({
      method: "PATCH",
      url: conversationMessageRoute(otherConversation.id, original.id),
      payload: { content: "Wrong thread." },
    });
    expect(mismatched.statusCode).toBe(404);

    const archiveRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conversation.id}/archive`,
    });
    expect(archiveRes.statusCode).toBe(200);
    const archivedEdit = await app.inject({
      method: "PATCH",
      url: conversationMessageRoute(conversation.id, original.id),
      payload: { content: "Archived edit." },
    });
    expect(archivedEdit.statusCode).toBe(409);
    const archivedDelete = await app.inject({
      method: "DELETE",
      url: conversationMessageRoute(conversation.id, original.id),
    });
    expect(archivedDelete.statusCode).toBe(409);
  });
});
