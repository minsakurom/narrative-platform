import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  API_ROUTES,
  aiGenerationListResponseSchema,
  aiProviderSchema,
  aiProviderTestResponseSchema,
  cancelGenerationResponseSchema,
  characterSchema,
  conversationCancelGenerationRoute,
  conversationContextRoute,
  conversationGenerationsRoute,
  conversationReplyStreamRoute,
  conversationRestoreRoute,
  conversationSchema,
  messageListResponseSchema,
  narrativeContextSchema,
  replyStreamEventSchema,
  storySchema,
  universeSchema,
  worldSchema,
  type ReplyStreamEvent,
} from "@narrative/contracts";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createSqliteStorage } from "@narrative/storage";
import { buildApp } from "../src/app.js";
import type { ServerConfig } from "../src/config.js";

const apps: FastifyInstance[] = [];
const tempDirs: string[] = [];

function createTempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "narrative-p21-"));
  tempDirs.push(dir);
  return join(dir, "narrative.db");
}

async function createApp(
  options: {
    readonly filename?: string;
    readonly aiFetch?: typeof fetch;
    readonly corsOrigins?: readonly string[];
  } = {},
): Promise<FastifyInstance> {
  const config: ServerConfig = {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    corsOrigins: options.corsOrigins ?? [],
    storage: { driver: "sqlite", filename: options.filename ?? ":memory:" },
  };
  const app = await buildApp({
    config,
    logger: false,
    ...(options.aiFetch !== undefined ? { aiFetch: options.aiFetch } : {}),
  });
  apps.push(app);
  return app;
}

function parseSseBlocks(raw: string): ReplyStreamEvent[] {
  const events: ReplyStreamEvent[] = [];
  for (const block of raw.split(/\r?\n\r?\n/)) {
    const dataLines = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart());
    if (dataLines.length === 0) continue;
    events.push(replyStreamEventSchema.parse(JSON.parse(dataLines.join("\n"))));
  }
  return events;
}

async function seedWorldAndCharacter(
  app: FastifyInstance,
  names: { universe: string; world: string; character: string; story?: string },
) {
  const uni = universeSchema.parse(
    (
      await app.inject({
        method: "POST",
        url: API_ROUTES.universes,
        payload: { name: names.universe, description: `${names.universe} cosmos` },
      })
    ).json(),
  );
  const world = worldSchema.parse(
    (
      await app.inject({
        method: "POST",
        url: API_ROUTES.worlds,
        payload: {
          universeId: uni.id,
          name: names.world,
          description: `${names.world} lore`,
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
          name: names.character,
          description: `${names.character} bio`,
        },
      })
    ).json(),
  );
  const story =
    names.story === undefined
      ? null
      : storySchema.parse(
          (
            await app.inject({
              method: "POST",
              url: API_ROUTES.stories,
              payload: { worldId: world.id, name: names.story, status: "in_progress" },
            })
          ).json(),
        );
  return { uni, world, character, story };
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("Phase 2.1 Chat Engine, AI Integration and Narrative Memory", () => {
  it("streams progressive SSE deltas, avoids duplicates, supports non-stream fallback, restore and delete", async () => {
    const secretKey = "sk-phase21-secret-stream-key";
    let mode: "sse" | "json" = "sse";
    const capturedBodies: Array<Record<string, unknown>> = [];

    const aiFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/models")) {
        return new Response(
          JSON.stringify({ data: [{ id: "model-alpha" }, { id: "model-beta" }] }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      const reqBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      capturedBodies.push(reqBody);
      const messages = reqBody.messages as Array<{ role: string; content: string }>;
      const userPrompt = messages[1]?.content ?? "";
      if (userPrompt.includes("Reply with the single word: ok")) {
        if (mode === "json") {
          return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        const probeStream = new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({ choices: [{ delta: { content: "ok" } }] })}\n\ndata: [DONE]\n\n`,
              ),
            );
            controller.close();
          },
        });
        return new Response(probeStream, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }

      if (mode === "json") {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: "Fallback non-streaming answer.",
                    canonProposal: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      const chunks = [
        `{"reply":"Saludo `,
        `progresivo desde `,
        `el stream.","canonProposal":null}`,
      ];
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          for (const part of chunks) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`,
              ),
            );
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }) as typeof fetch;

    const app = await createApp({ aiFetch });
    const providerRes = await app.inject({
      method: "POST",
      url: API_ROUTES.aiProviders,
      payload: {
        name: "Stream Provider",
        providerType: "openai-compatible",
        baseUrl: "https://mock-ai.local/v1",
        apiKey: secretKey,
        model: "model-alpha",
        temperature: 0.4,
        topP: 0.85,
        maxTokens: 512,
        contextWindow: 4096,
      },
    });
    expect(providerRes.statusCode).toBe(201);
    const provider = aiProviderSchema.parse(providerRes.json());
    expect(provider.topP).toBe(0.85);
    expect(provider.contextWindow).toBe(4096);

    const probeRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.aiProviders}/${provider.id}/test`,
      payload: { probeCapabilities: true },
    });
    expect(probeRes.statusCode).toBe(200);
    const probe = aiProviderTestResponseSchema.parse(probeRes.json());
    expect(probe.ok).toBe(true);
    expect(probe.capabilities?.streaming).toBe(true);
    expect(probe.models).toEqual(["model-alpha", "model-beta"]);

    const { world, character, story } = await seedWorldAndCharacter(app, {
      universe: "Cosmere",
      world: "Scadrial",
      character: "Vin",
      story: "Final Empire",
    });

    const convRes = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: {
        worldId: world.id,
        characterId: character.id,
        storyId: story?.id ?? null,
        title: "Mists of Luthadel",
      },
    });
    const conv = conversationSchema.parse(convRes.json());

    const streamRes = await app.inject({
      method: "POST",
      url: conversationReplyStreamRoute(conv.id),
      payload: { content: "What happens in the mist?" },
    });
    expect(streamRes.statusCode).toBe(200);
    expect(streamRes.headers["content-type"]).toContain("text/event-stream");
    expect(streamRes.body).not.toContain(secretKey);

    const sseEvents = parseSseBlocks(streamRes.body);
    expect(sseEvents[0]?.type).toBe("start");
    const deltas = sseEvents.filter((e) => e.type === "delta");
    expect(deltas.length).toBeGreaterThanOrEqual(2);
    const done = sseEvents.at(-1);
    expect(done?.type).toBe("done");
    if (done?.type === "done") {
      expect(done.message.content).toBe("Saludo progresivo desde el stream.");
      expect(done.generation.status).toBe("completed");
    }

    const lastRequest = capturedBodies.at(-1);
    expect(lastRequest?.top_p).toBe(0.85);
    expect(lastRequest?.max_tokens).toBe(512);
    expect(lastRequest?.stream).toBe(true);

    // Non-stream JSON fallback does not fabricate deltas
    mode = "json";
    const jsonStreamRes = await app.inject({
      method: "POST",
      url: conversationReplyStreamRoute(conv.id),
      payload: { content: "Second line" },
    });
    const fallbackEvents = parseSseBlocks(jsonStreamRes.body);
    expect(fallbackEvents[0]).toMatchObject({ type: "start", transport: "non_stream" });
    expect(fallbackEvents.at(-1)).toMatchObject({ type: "done" });

    // Archive and restore conversation cleanly
    const archiveRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${conv.id}/archive`,
    });
    expect(archiveRes.statusCode).toBe(200);
    expect(conversationSchema.parse(archiveRes.json()).status).toBe("archived");

    const restoreRes = await app.inject({
      method: "POST",
      url: conversationRestoreRoute(conv.id),
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(conversationSchema.parse(restoreRes.json()).status).toBe("active");

    // Delete removes conversation + messages + generations + memories
    const deleteRes = await app.inject({
      method: "DELETE",
      url: `${API_ROUTES.conversations}/${conv.id}`,
    });
    expect(deleteRes.statusCode).toBe(200);
    const getDeleted = await app.inject({
      method: "GET",
      url: `${API_ROUTES.conversations}/${conv.id}`,
    });
    expect(getDeleted.statusCode).toBe(404);
  });

  it("cancels live streaming generation without duplicate messages and recovers interrupted generations on restart", async () => {
    const dbPath = createTempDbPath();
    let releaseSecondChunk!: () => void;
    const secondChunkGate = new Promise<void>((resolve) => {
      releaseSecondChunk = resolve;
    });

    const aiFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ choices: [{ delta: { content: '{"reply":"Partial fragment before cancel' } }] })}\n\n`,
            ),
          );
          init?.signal?.addEventListener("abort", () => {
            controller.close();
          });
          await secondChunkGate;
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }) as typeof fetch;

    const app = await createApp({ filename: dbPath, aiFetch });
    await app.inject({
      method: "POST",
      url: API_ROUTES.aiProviders,
      payload: {
        name: "Slow Provider",
        providerType: "ollama",
        baseUrl: "http://127.0.0.1:11434/v1",
        model: "llama3.2",
      },
    });
    const { world, character } = await seedWorldAndCharacter(app, {
      universe: "Restart Cosmos",
      world: "Haven",
      character: "Lyra",
    });
    const conv = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: world.id, characterId: character.id, title: "Cancel scene" },
        })
      ).json(),
    );

    await app.listen({ host: "127.0.0.1", port: 0 });
    const address = app.server.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const streamResponse = await fetch(`${baseUrl}${conversationReplyStreamRoute(conv.id)}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/event-stream" },
      body: JSON.stringify({ content: "Tell me a long tale" }),
    });
    expect(streamResponse.status).toBe(200);
    const reader = streamResponse.body!.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = "";
    let startedGenerationId = "";

    while (!sseBuffer.includes("Partial fragment")) {
      const chunk = await reader.read();
      if (chunk.done) break;
      sseBuffer += decoder.decode(chunk.value, { stream: true });
      const parsed = parseSseBlocks(sseBuffer);
      const startEvt = parsed.find((e) => e.type === "start");
      if (startEvt?.type === "start") {
        startedGenerationId = startEvt.generation.id;
      }
    }
    expect(startedGenerationId).not.toBe("");

    const cancelRes = await app.inject({
      method: "POST",
      url: conversationCancelGenerationRoute(conv.id, startedGenerationId),
    });
    expect(cancelRes.statusCode).toBe(200);
    const cancelPayload = cancelGenerationResponseSchema.parse(cancelRes.json());
    expect(cancelPayload.generation.status).toBe("cancelled");
    expect(cancelPayload.message?.content).toBe("Partial fragment before cancel");
    expect(cancelPayload.message?.metadata.incomplete).toBe(true);
    releaseSecondChunk();
    await reader.cancel().catch(() => undefined);

    const msgList = messageListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}/${conv.id}/messages`,
        })
      ).json(),
    );
    expect(msgList.total).toBe(2); // 1 user + 1 partial cancelled assistant message, zero duplicates

    // Simulate orphaned in-flight streaming generation left on disk before restart
    const orphanStorage = await createSqliteStorage({ filename: dbPath });
    const orphan = await orphanStorage.repositories.generations.create({
      conversationId: conv.id,
      providerId: null,
      providerName: "Crash Mock",
      providerType: "ollama",
      model: "llama3.2",
      transport: "stream",
    });
    expect(orphan.ok).toBe(true);
    if (orphan.ok) {
      await orphanStorage.repositories.generations.updateProgress(
        orphan.value.id,
        "Unsaved partial interrupted",
      );
    }
    await orphanStorage.close();

    const restarted = await createApp({ filename: dbPath });
    const gensBefore = aiGenerationListResponseSchema.parse(
      (
        await restarted.inject({
          method: "GET",
          url: conversationGenerationsRoute(conv.id),
        })
      ).json(),
    );
    const recoveredOrphan = gensBefore.items.find((g) => orphan.ok && g.id === orphan.value.id);
    expect(recoveredOrphan?.status).toBe("interrupted");
    expect(recoveredOrphan?.partialContent).toBe("Unsaved partial interrupted");
  });

  it("separates canon from narrative memory, avoids world/character/archived leaks and survives restart", async () => {
    const dbPath = createTempDbPath();
    const app = await createApp({ filename: dbPath });

    const { world: worldA, character: charA } = await seedWorldAndCharacter(app, {
      universe: "U1",
      world: "Aethel",
      character: "Kael",
      story: "Broken Citadel",
    });
    const charB = characterSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.characters,
          payload: { worldId: worldA.id, name: "Mira", description: "Other character in Aethel" },
        })
      ).json(),
    );
    const { world: worldB, character: charWorldB } = await seedWorldAndCharacter(app, {
      universe: "U2",
      world: "Boreal",
      character: "Soren",
    });

    // Other active conversation for Kael in Aethel about obsidian key
    const kaelPrev = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: worldA.id, characterId: charA.id, title: "Vault Expedition" },
        })
      ).json(),
    );
    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${kaelPrev.id}/messages`,
      payload: { role: "user", content: "We hid the obsidian compass inside the sunken vault." },
    });

    // Archived conversation for Kael (must NEVER leak into retrieved memories)
    const kaelArchived = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: worldA.id, characterId: charA.id, title: "Archived Secret" },
        })
      ).json(),
    );
    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${kaelArchived.id}/messages`,
      payload: { role: "user", content: "Obsidian compass secret must not appear." },
    });
    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${kaelArchived.id}/archive`,
    });

    // Other character in same world (must NOT leak)
    const miraConv = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: worldA.id, characterId: charB.id, title: "Mira Notes" },
        })
      ).json(),
    );
    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${miraConv.id}/messages`,
      payload: { role: "user", content: "Mira also talked about the obsidian compass." },
    });

    // Other world conversation (must NOT leak)
    const borealConv = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: worldB.id, characterId: charWorldB.id, title: "Boreal Notes" },
        })
      ).json(),
    );
    await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${borealConv.id}/messages`,
      payload: { role: "user", content: "Boreal obsidian compass is unrelated." },
    });

    // Kael's current conversation exceeding a tiny context budget (test sliding window + summary)
    const kaelCurrent = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: worldA.id, characterId: charA.id, title: "Current Scene" },
        })
      ).json(),
    );
    await app.inject({
      method: "POST",
      url: API_ROUTES.aiProviders,
      payload: {
        name: "Budget Test",
        providerType: "openai-compatible",
        baseUrl: "https://mock.local/v1",
        model: "m",
        contextWindow: 1024,
      },
    });
    for (let i = 1; i <= 8; i += 1) {
      await app.inject({
        method: "POST",
        url: `${API_ROUTES.conversations}/${kaelCurrent.id}/messages`,
        payload: {
          role: i % 2 === 1 ? "user" : "assistant",
          content: `Turn ${i}: ${"Long chronicle fragment ".repeat(14)} obsidian compass clue ${i}.`,
        },
      });
    }

    const ctxRes = await app.inject({
      method: "GET",
      url: conversationContextRoute(kaelCurrent.id),
    });
    expect(ctxRes.statusCode).toBe(200);
    const ctx = narrativeContextSchema.parse(ctxRes.json());

    // Current summary covers ONLY older messages, never duplicating recentHistory sequences
    expect(ctx.layers.narrativeMemory.currentSummary).not.toBeNull();
    const minRecentSeq = Math.min(...ctx.layers.recentHistory.map((m) => m.sequence));
    expect(ctx.layers.narrativeMemory.currentSummary!.coveredToSequence).toBeLessThan(minRecentSeq);

    // Cross-conversation memory includes ONLY kaelPrev, excluding archived/Mira/Boreal
    const retrievedIds = ctx.layers.narrativeMemory.retrieved.map((m) => m.conversationId);
    expect(retrievedIds).toContain(kaelPrev.id);
    expect(retrievedIds).not.toContain(kaelArchived.id);
    expect(retrievedIds).not.toContain(miraConv.id);
    expect(retrievedIds).not.toContain(borealConv.id);
    expect(ctx.layers.narrativeMemory.retrieved.every((m) => m.nonCanon === true)).toBe(true);
    expect(ctx.layers.confirmedCanon.confirmedProposals).toEqual([]);

    // Reopen app from disk to verify persisted narrative memories survive server restart
    await app.close();
    const reopened = await createApp({ filename: dbPath });
    const ctxAfterRestart = narrativeContextSchema.parse(
      (
        await reopened.inject({
          method: "GET",
          url: conversationContextRoute(kaelCurrent.id),
        })
      ).json(),
    );
    expect(ctxAfterRestart.layers.narrativeMemory.currentSummary?.id).toBe(
      ctx.layers.narrativeMemory.currentSummary?.id,
    );
    expect(ctxAfterRestart.layers.narrativeMemory.retrieved.map((m) => m.conversationId)).toContain(
      kaelPrev.id,
    );
  });

  it("keeps CORS headers on hijacked SSE streaming replies over real HTTP", async () => {
    const aiFetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/models")) {
        return new Response(JSON.stringify({ data: [{ id: "model-alpha" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          for (const part of ['{"reply":"Harbor ', 'reply.","canonProposal":null}']) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`,
              ),
            );
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }) as typeof fetch;

    const origin = "http://127.0.0.1:4173";
    const app = await createApp({ aiFetch, corsOrigins: [origin] });
    const seeded = await seedWorldAndCharacter(app, {
      universe: "Harbor Cosmos",
      world: "Harbor World",
      character: "Mara",
    });
    const providerRes = await app.inject({
      method: "POST",
      url: API_ROUTES.aiProviders,
      payload: {
        name: "CORS Stream Provider",
        providerType: "openai-compatible",
        baseUrl: "https://mock-ai.local/v1",
        model: "model-alpha",
      },
    });
    expect(providerRes.statusCode).toBe(201);
    const conversation = conversationSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.conversations,
          payload: { worldId: seeded.world.id, characterId: seeded.character.id, title: "CORS" },
        })
      ).json(),
    );

    const baseUrl = await app.listen({ host: "127.0.0.1", port: 0 });
    const response = await fetch(`${baseUrl}${conversationReplyStreamRoute(conversation.id)}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ content: "Hello from the browser origin" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("x-request-id")).toBeTruthy();
    const events = parseSseBlocks(await response.text());
    expect(events[0]?.type).toBe("start");
    expect(events.at(-1)?.type).toBe("done");
  });
});
