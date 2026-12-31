import {
  API_ROUTES,
  apiErrorResponseSchema,
  canonProposalDecisionResponseSchema,
  canonProposalSchema,
  characterSchema,
  continuityLineageResponseSchema,
  continuityListResponseSchema,
  continuitySchema,
  conversationContextRoute,
  conversationListResponseSchema,
  conversationSchema,
  createContinuityMemoryRequestSchema,
  forkContinuityResponseSchema,
  inheritContinuityResponseSchema,
  inheritableItemsResponseSchema,
  inheritedMemoriesResponseSchema,
  memorySharingRoute,
  messageSchema,
  narrativeContextSchema,
  narrativeMemoryListResponseSchema,
  narrativeMemoryRecordSchema,
  storySchema,
  universeSchema,
  worldSchema,
} from "@narrative/contracts";
import { createSqliteStorage, type NarrativeStorage } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import type { ServerConfig } from "../src/config.js";

const apps: FastifyInstance[] = [];
const storages: NarrativeStorage[] = [];

async function createApp(): Promise<{ app: FastifyInstance; storage: NarrativeStorage }> {
  const storage = await createSqliteStorage({ filename: ":memory:" });
  storages.push(storage);
  const config: ServerConfig = {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    corsOrigins: [],
    storage: { driver: "sqlite", filename: ":memory:" },
  };
  const app = await buildApp({ config, logger: false, storage });
  apps.push(app);
  return { app, storage };
}

interface SeedOptions {
  readonly universe?: string;
  readonly world?: string;
  readonly characters?: readonly string[];
}

async function seed(app: FastifyInstance, options: SeedOptions = {}) {
  const universe = universeSchema.parse(
    (
      await app.inject({
        method: "POST",
        url: API_ROUTES.universes,
        payload: {
          name: options.universe ?? "Continuity Cosmos",
          description: "A multiverse for continuity tests.",
        },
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
          name: options.world ?? "Continuity Prime",
          description: "Prime world lore.",
          canonVersion: 1,
        },
      })
    ).json(),
  );
  const characterIds: string[] = [];
  for (const name of options.characters ?? ["Aria"]) {
    const character = characterSchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.characters,
          payload: { worldId: world.id, name, description: `${name} description` },
        })
      ).json(),
    );
    characterIds.push(character.id);
  }
  return { universe, world, characterIds };
}

async function mainContinuityOf(app: FastifyInstance, worldId: string) {
  const listed = continuityListResponseSchema.parse(
    (
      await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${worldId}/continuities` })
    ).json(),
  );
  const main = listed.items.find((item) => item.type === "main");
  if (main === undefined) throw new Error("main continuity missing");
  return main;
}

async function createConversation(
  app: FastifyInstance,
  input: {
    readonly worldId: string;
    readonly characterId: string;
    readonly continuityId?: string;
    readonly storyId?: string;
    readonly title: string;
    readonly scene?: string;
  },
) {
  const res = await app.inject({
    method: "POST",
    url: API_ROUTES.conversations,
    payload: {
      worldId: input.worldId,
      characterId: input.characterId,
      ...(input.continuityId !== undefined ? { continuityId: input.continuityId } : {}),
      ...(input.storyId !== undefined ? { storyId: input.storyId } : {}),
      title: input.title,
      ...(input.scene !== undefined ? { scene: input.scene } : {}),
    },
  });
  expect(res.statusCode).toBe(201);
  return conversationSchema.parse(res.json());
}

async function appendMessage(
  app: FastifyInstance,
  conversationId: string,
  content: string,
  role: "user" | "assistant" = "user",
) {
  const res = await app.inject({
    method: "POST",
    url: `${API_ROUTES.conversations}/${conversationId}/messages`,
    payload: { role, content },
  });
  expect(res.statusCode).toBe(201);
  return messageSchema.parse(res.json());
}

async function getContext(app: FastifyInstance, conversationId: string) {
  const res = await app.inject({
    method: "GET",
    url: conversationContextRoute(conversationId),
  });
  expect(res.statusCode).toBe(200);
  return narrativeContextSchema.parse(res.json());
}

async function createMemory(
  app: FastifyInstance,
  continuityId: string,
  payload: Record<string, unknown>,
) {
  const body = createContinuityMemoryRequestSchema.parse(payload);
  const res = await app.inject({
    method: "POST",
    url: `${API_ROUTES.continuities}/${continuityId}/memories`,
    payload: body,
  });
  expect(res.statusCode, res.body).toBe(201);
  return narrativeMemoryRecordSchema.parse(res.json());
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  storages.splice(0);
});

describe("Phase 2.2 Narrative Continuity Engine", () => {
  it("creates exactly one main continuity per world, resolves conversation continuity and validates membership", async () => {
    const { app } = await createApp();
    const { world, characterIds } = await seed(app, { characters: ["Aria", "Bram"] });
    const other = await seed(app, {
      universe: "Other Cosmos",
      world: "Other World",
      characters: ["Cora"],
    });
    const main = await mainContinuityOf(app, world.id);

    expect(main.type).toBe("main");
    expect(main.status).toBe("active");
    expect(main.parentContinuityId).toBeNull();
    expect(main.inheritanceMode).toBe("isolated");
    expect(main.memoryPolicy).toEqual({
      individualMemory: true,
      collectiveMemory: false,
      crossConversationRetrieval: true,
    });
    expect(main.canonPolicy).toEqual({
      inheritWorldCanon: true,
      allowContinuityCanon: true,
    });

    const mainList = continuityListResponseSchema.parse(
      (
        await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}/continuities` })
      ).json(),
    );
    expect(mainList.items.filter((item) => item.type === "main")).toHaveLength(1);
    expect(mainList.total).toBe(1);

    const otherMain = await mainContinuityOf(app, other.world.id);
    expect(otherMain.id).not.toBe(main.id);
    expect(otherMain.worldId).toBe(other.world.id);

    const alternateRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.worlds}/${world.id}/continuities`,
      payload: { name: "What if the storm never came?", type: "alternate" },
    });
    expect(alternateRes.statusCode).toBe(201);
    const alternate = continuitySchema.parse(alternateRes.json());
    expect(alternate.type).toBe("alternate");
    expect(alternate.parentContinuityId).toBeNull();
    expect(alternate.inheritanceMode).toBe("selected_snapshot");
    expect(alternate.memoryPolicy).toEqual({
      individualMemory: true,
      collectiveMemory: false,
      crossConversationRetrieval: false,
    });

    const defaultConv = await createConversation(app, {
      worldId: world.id,
      characterId: characterIds[0]!,
      title: "Default continuity conversation",
    });
    expect(defaultConv.continuityId).toBe(main.id);

    const altConv = await createConversation(app, {
      worldId: world.id,
      characterId: characterIds[0]!,
      continuityId: alternate.id,
      title: "Alternate branch conversation",
    });
    expect(altConv.continuityId).toBe(alternate.id);

    const listMain = conversationListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}?worldId=${world.id}&continuityId=${main.id}`,
        })
      ).json(),
    );
    expect(listMain.items.map((item) => item.id)).toEqual([defaultConv.id]);
    const listAlt = conversationListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.conversations}?worldId=${world.id}&continuityId=${alternate.id}`,
        })
      ).json(),
    );
    expect(listAlt.items.map((item) => item.id)).toEqual([altConv.id]);

    // Continuity from another world cannot be referenced by a conversation.
    const crossWorld = await app.inject({
      method: "POST",
      url: API_ROUTES.conversations,
      payload: {
        worldId: world.id,
        continuityId: otherMain.id,
        characterId: characterIds[0]!,
        title: "Invalid cross-world continuity",
      },
    });
    expect(crossWorld.statusCode).toBe(422);
    expect(apiErrorResponseSchema.parse(crossWorld.json()).error.code).toBe("UNPROCESSABLE_ENTITY");

    // A second main continuity for the same world is rejected.
    const secondMain = await app.inject({
      method: "POST",
      url: `${API_ROUTES.worlds}/${world.id}/continuities`,
      payload: { name: "Second main", type: "main" },
    });
    expect(secondMain.statusCode).toBe(400);

    // Even if a domain-validated request slipped through, the repository keeps
    // the main uniqueness invariant at database level.
    const repositoryMain = await storages[0]!.repositories.continuities.create({
      worldId: world.id,
      name: "Repository main",
      type: "main",
    });
    expect(repositoryMain.ok).toBe(false);
    if (!repositoryMain.ok) {
      expect(repositoryMain.error.code).toBe("CONFLICT");
    }

    // Archiving an alternate continuity preserves conversations and memories.
    await appendMessage(app, altConv.id, "A memory anchored in the alternate branch.");
    const altMemory = await createMemory(app, alternate.id, {
      conversationId: altConv.id,
      characterId: characterIds[0]!,
      content: "The storm never came and the plains stayed green.",
      coveredFromSequence: 1,
      coveredToSequence: 1,
      messageCount: 1,
    });
    const archiveRes = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${alternate.id}`,
      payload: { status: "archived", expectedVersion: alternate.version },
    });
    expect(archiveRes.statusCode).toBe(200);
    const archived = continuitySchema.parse(archiveRes.json());
    expect(archived.status).toBe("archived");
    expect(archived.archivedAt).not.toBeNull();

    const preservedConversation = conversationSchema.parse(
      (
        await app.inject({ method: "GET", url: `${API_ROUTES.conversations}/${altConv.id}` })
      ).json(),
    );
    expect(preservedConversation.continuityId).toBe(alternate.id);
    const preservedMemories = narrativeMemoryListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${alternate.id}/memories`,
        })
      ).json(),
    );
    expect(preservedMemories.items.map((item) => item.id)).toContain(altMemory.id);

    // Archived continuity blocks new messages, memories and context builds.
    const blockedMessage = await app.inject({
      method: "POST",
      url: `${API_ROUTES.conversations}/${altConv.id}/messages`,
      payload: { role: "user", content: "Should not be accepted." },
    });
    expect(blockedMessage.statusCode).toBe(409);
    const blockedMemory = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${alternate.id}/memories`,
      payload: {
        conversationId: altConv.id,
        characterId: characterIds[0]!,
        content: "Blocked memory",
        coveredFromSequence: 1,
        coveredToSequence: 1,
        messageCount: 1,
      },
    });
    expect(blockedMemory.statusCode).toBe(409);
    const blockedContext = await app.inject({
      method: "GET",
      url: conversationContextRoute(altConv.id),
    });
    expect(blockedContext.statusCode).toBe(409);

    // The main continuity cannot be archived.
    const archiveMain = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${main.id}`,
      payload: { status: "archived", expectedVersion: main.version },
    });
    expect(archiveMain.statusCode).toBe(409);
  });

  it("builds the ten-layer context with strict isolation, collective memory policy and context budget", async () => {
    const { app } = await createApp();
    const { world, characterIds } = await seed(app, { characters: ["Aria", "Bram"] });
    const main = await mainContinuityOf(app, world.id);
    const alternateRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.worlds}/${world.id}/continuities`,
      payload: { name: "Mirror timeline" },
    });
    const alternate = continuitySchema.parse(alternateRes.json());
    const story = storySchema.parse(
      (
        await app.inject({
          method: "POST",
          url: API_ROUTES.stories,
          payload: {
            worldId: world.id,
            name: "Phoenix Chronicle",
            description: "A story about a phoenix signal.",
            status: "in_progress",
          },
        })
      ).json(),
    );

    const aria = characterIds[0]!;
    const bram = characterIds[1]!;
    const ariaMain1 = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      title: "Phoenix archive",
      scene: "The archive under the observatory.",
    });
    const ariaMain2 = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      storyId: story.id,
      title: "Phoenix follow-up",
      scene: "Returning to the phoenix signal.",
    });
    const bramMain = await createConversation(app, {
      worldId: world.id,
      characterId: bram,
      title: "Bram notes",
    });
    const bramMain2 = await createConversation(app, {
      worldId: world.id,
      characterId: bram,
      title: "Bram follow-up",
      scene: "Bram revisits the phoenix warning.",
    });
    const ariaAlt = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      continuityId: alternate.id,
      title: "Phoenix alternate",
    });

    await appendMessage(app, ariaMain1.id, "We found the phoenix signal in the archive.");
    await appendMessage(app, ariaMain2.id, "Tell me more about the phoenix signal.");
    await appendMessage(app, bramMain.id, "Bram heard about the phoenix signal too.");
    await appendMessage(app, ariaAlt.id, "In this timeline the phoenix signal is different.");

    const ariaMemory = await createMemory(app, main.id, {
      conversationId: ariaMain1.id,
      characterId: aria,
      content: "Aria discovered the phoenix signal hidden beneath the archive.",
      keywords: ["phoenix", "signal", "archive"],
      coveredFromSequence: 1,
      coveredToSequence: 1,
      messageCount: 1,
      metadata: { marker: "aria-main" },
    });
    const bramMemory = await createMemory(app, main.id, {
      conversationId: bramMain.id,
      characterId: bram,
      content: "Bram knows the phoenix signal is a warning from the archive.",
      keywords: ["phoenix", "signal", "warning"],
      coveredFromSequence: 1,
      coveredToSequence: 1,
      messageCount: 1,
      metadata: { marker: "bram-main" },
    });
    const altMemory = await createMemory(app, alternate.id, {
      conversationId: ariaAlt.id,
      characterId: aria,
      content: "In the mirror timeline the phoenix signal was never sent.",
      keywords: ["phoenix", "signal", "mirror"],
      coveredFromSequence: 1,
      coveredToSequence: 1,
      messageCount: 1,
      metadata: { marker: "aria-alt" },
    });

    const context = await getContext(app, ariaMain2.id);
    expect(context.continuityId).toBe(main.id);
    expect(context.layers.continuity).toMatchObject({
      id: main.id,
      worldId: world.id,
      type: "main",
      status: "active",
    });
    // Ten layers A-J exposed with both 2.2 names and 2.1 compatibility aliases.
    const layerKeys = [
      "characterIdentity",
      "universe",
      "world",
      "continuity",
      "canon",
      "storyScene",
      "relevantRelationships",
      "inheritedMemory",
      "localAndSharedMemory",
      "recentHistory",
    ];
    for (const key of layerKeys) {
      expect(context.layers).toHaveProperty(key);
    }
    expect(context.layers.confirmedCanon).toEqual(context.layers.canon);
    expect(context.layers.currentStoryScene).toEqual(context.layers.storyScene);
    expect(context.layers.narrativeMemory).toEqual(context.layers.localAndSharedMemory);
    expect(context.layers.storyScene.story?.id).toBe(story.id);
    expect(context.layers.recentHistory.map((message) => message.content)).toEqual([
      "Tell me more about the phoenix signal.",
    ]);
    expect(context.budget.recentMessageCount).toBe(1);
    expect(context.budget.estimatedTokens).toBeGreaterThan(0);

    // Individual memory retrieval is scoped to world + continuity + character.
    const retrieved = context.layers.localAndSharedMemory.retrieved;
    expect(retrieved.map((memory) => memory.id)).toContain(ariaMemory.id);
    expect(retrieved.every((memory) => memory.nonCanon === true)).toBe(true);
    expect(retrieved.every((memory) => memory.accessedByCharacterId === aria)).toBe(true);
    expect(retrieved.map((memory) => memory.id)).not.toContain(bramMemory.id);
    expect(retrieved.map((memory) => memory.id)).not.toContain(altMemory.id);
    expect(
      retrieved.every((memory) => memory.continuityId === main.id && memory.scope === "individual"),
    ).toBe(true);
    // Collective layer is empty while the policy is disabled and nothing is shared.
    expect(context.layers.localAndSharedMemory.collective).toEqual([]);
    expect(context.layers.localAndSharedMemory.individualMemoryEnabled).toBe(true);
    expect(context.layers.localAndSharedMemory.collectiveMemoryEnabled).toBe(false);

    // Sharing an individual memory is explicit and keeps experience/recall provenance.
    const shareRes = await app.inject({
      method: "PATCH",
      url: memorySharingRoute(ariaMemory.id),
      payload: {
        shared: true,
        justification: "Aria told Bram about the signal.",
        metadata: { sharedInScene: "camp" },
      },
    });
    expect(shareRes.statusCode).toBe(200);
    const shared = narrativeMemoryRecordSchema.parse(shareRes.json());
    expect(shared.scope).toBe("collective");
    expect(shared.shared).toBe(true);
    expect(shared.sharedAt).not.toBeNull();
    expect(shared.sharingJustification).toBe("Aria told Bram about the signal.");
    expect(shared.experiencedByCharacterId).toBe(aria);
    expect(shared.rememberedByCharacterId).toBe(aria);
    expect(shared.metadata.sharedInScene).toBe("camp");

    // Enabling the collective modality does not auto-publish anything: only
    // explicitly shared memories enter the collective layer, even for another character.
    const enableCollective = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${main.id}/memory-policy`,
      payload: { collectiveMemory: true, expectedVersion: main.version },
    });
    expect(enableCollective.statusCode).toBe(200);
    const mainWithCollective = continuitySchema.parse(enableCollective.json());
    expect(mainWithCollective.memoryPolicy).toEqual({
      individualMemory: true,
      collectiveMemory: true,
      crossConversationRetrieval: true,
    });

    const bramContext = await getContext(app, bramMain2.id);
    expect(bramContext.continuityId).toBe(main.id);
    const bramCollective = bramContext.layers.localAndSharedMemory.collective;
    expect(bramCollective.map((memory) => memory.id)).toEqual([ariaMemory.id]);
    expect(bramCollective[0]).toMatchObject({
      source: "collective",
      scope: "collective",
      shared: true,
      experiencedByCharacterId: aria,
      rememberedByCharacterId: aria,
      accessedByCharacterId: bram,
      continuityId: main.id,
      nonCanon: true,
    });
    // Bram's own individual memory still appears in his individual retrieval only.
    expect(bramContext.layers.localAndSharedMemory.retrieved.map((memory) => memory.id)).toContain(
      bramMemory.id,
    );
    expect(
      bramContext.layers.localAndSharedMemory.retrieved.map((memory) => memory.id),
    ).not.toContain(ariaMemory.id);
    // Alternate continuity context never sees main memories.
    const altContext = await getContext(app, ariaAlt.id);
    expect(altContext.continuityId).toBe(alternate.id);
    expect(altContext.layers.localAndSharedMemory.retrieved.map((memory) => memory.id)).toEqual([]);
    expect(altContext.layers.localAndSharedMemory.collective).toEqual([]);

    // Disabling the collective policy stops retrieval without destroying stored data.
    const disableCollective = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${main.id}/memory-policy`,
      payload: { collectiveMemory: false, expectedVersion: mainWithCollective.version },
    });
    const mainCollectiveOff = continuitySchema.parse(disableCollective.json());
    const bramContextOff = await getContext(app, bramMain2.id);
    expect(bramContextOff.layers.localAndSharedMemory.collective).toEqual([]);
    expect(bramContextOff.layers.localAndSharedMemory.collectiveMemoryEnabled).toBe(false);
    const storedAfterDisable = narrativeMemoryListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${main.id}/memories?scope=collective&shared=true`,
        })
      ).json(),
    );
    expect(storedAfterDisable.items.map((item) => item.id)).toEqual([ariaMemory.id]);

    // Disabling individual memory blocks retrieval while keeping the stored rows.
    const disableIndividual = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${main.id}/memory-policy`,
      payload: { individualMemory: false, expectedVersion: mainCollectiveOff.version },
    });
    expect(disableIndividual.statusCode).toBe(200);
    const mainIndividualOff = continuitySchema.parse(disableIndividual.json());
    const contextIndividualOff = await getContext(app, ariaMain2.id);
    expect(contextIndividualOff.layers.localAndSharedMemory.retrieved).toEqual([]);
    expect(contextIndividualOff.layers.localAndSharedMemory.currentSummary).toBeNull();
    expect(contextIndividualOff.layers.localAndSharedMemory.individualMemoryEnabled).toBe(false);
    const storedStillThere = narrativeMemoryListResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${main.id}/memories`,
        })
      ).json(),
    );
    expect(storedStillThere.items.map((item) => item.id)).toContain(bramMemory.id);

    // Re-enabling individual memory but disabling cross-conversation retrieval
    // keeps local summaries only, never other conversations' memories.
    const localOnly = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${main.id}/memory-policy`,
      payload: {
        individualMemory: true,
        collectiveMemory: true,
        crossConversationRetrieval: false,
        expectedVersion: mainIndividualOff.version,
      },
    });
    expect(localOnly.statusCode).toBe(200);
    const contextLocalOnly = await getContext(app, ariaMain2.id);
    expect(contextLocalOnly.layers.localAndSharedMemory.crossConversationRetrievalEnabled).toBe(
      false,
    );
    expect(
      contextLocalOnly.layers.localAndSharedMemory.retrieved.every(
        (memory) => memory.source === "current",
      ),
    ).toBe(true);

    // Permissions/shape validation on memory creation.
    const invalidCollective = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${main.id}/memories`,
      payload: {
        conversationId: ariaMain1.id,
        characterId: aria,
        content: "Invalid collective memory",
        coveredFromSequence: 1,
        coveredToSequence: 1,
        messageCount: 1,
        scope: "collective",
        shared: false,
      },
    });
    expect(invalidCollective.statusCode).toBe(400);

    const crossContinuityMemory = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${alternate.id}/memories`,
      payload: {
        conversationId: ariaMain1.id,
        characterId: aria,
        content: "Memory pointing at the wrong continuity",
        coveredFromSequence: 1,
        coveredToSequence: 1,
        messageCount: 1,
      },
    });
    expect(crossContinuityMemory.statusCode).toBe(422);

    const crossCharacterMemory = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${main.id}/memories`,
      payload: {
        conversationId: ariaMain1.id,
        characterId: bram,
        content: "Memory pointing at the wrong character",
        coveredFromSequence: 1,
        coveredToSequence: 1,
        messageCount: 1,
      },
    });
    expect(crossCharacterMemory.statusCode).toBe(422);
  });

  it("forks with explicit selection, immutable snapshots, deduplicated inheritance and lineage", async () => {
    const { app, storage } = await createApp();
    const { world, characterIds } = await seed(app, { characters: ["Aria"] });
    const aria = characterIds[0]!;
    const main = await mainContinuityOf(app, world.id);
    const mainConv = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      title: "Main timeline",
    });
    const userMessage = await appendMessage(app, mainConv.id, "The citadel stands.");
    const assistantMessage = await appendMessage(
      app,
      mainConv.id,
      "The citadel stands, and its bells ring.",
      "assistant",
    );
    void userMessage;

    const memory = await createMemory(app, main.id, {
      conversationId: mainConv.id,
      characterId: aria,
      content: "Aria remembers the citadel bells ringing at dawn.",
      keywords: ["citadel", "bells", "dawn"],
      coveredFromSequence: 1,
      coveredToSequence: 2,
      messageCount: 2,
      metadata: { rememberedBy: "Aria" },
    });
    const sharedMemory = await createMemory(app, main.id, {
      conversationId: mainConv.id,
      characterId: aria,
      content: "The whole village heard the citadel bells.",
      keywords: ["citadel", "bells", "village"],
      coveredFromSequence: 1,
      coveredToSequence: 2,
      messageCount: 2,
      scope: "collective",
      shared: true,
      sharingJustification: "Public event.",
    });

    const proposal = await storage.repositories.canonProposals.create({
      conversationId: mainConv.id,
      worldId: world.id,
      messageId: assistantMessage.id,
      summary: "The citadel bells ring at dawn.",
      changes: [{ kind: "update_world_description", description: "A world with a bell citadel." }],
    });
    expect(proposal.ok).toBe(true);
    if (!proposal.ok) throw proposal.error;
    const confirmed = await storage.repositories.canonProposals.confirm(proposal.value.id, 1);
    expect(confirmed.ok).toBe(true);
    const worldBefore = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );

    const inheritable = inheritableItemsResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${main.id}/inheritable-items`,
        })
      ).json(),
    );
    expect(inheritable.items.map((item) => item.sourceMemoryId)).toContain(memory.id);
    expect(inheritable.items.map((item) => item.sourceMemoryId)).toContain(sharedMemory.id);
    const canonItem = inheritable.items.find((item) => item.sourceType === "canon_event");
    expect(canonItem?.sourceCanonRecordId).toBe(proposal.value.id);
    expect(canonItem?.nonCanon).toBe(false);
    const memoryItem = inheritable.items.find((item) => item.sourceMemoryId === memory.id);
    expect(memoryItem?.nonCanon).toBe(true);

    const forkRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${main.id}/fork`,
      payload: {
        name: "Dawn branch",
        description: "A branch where the bells never rang.",
        selectedBy: "narrator",
        selectedItems: [
          { sourceType: "individual_memory", sourceMemoryId: memory.id },
          { sourceType: "collective_memory", sourceMemoryId: sharedMemory.id },
          { sourceType: "canon_event", sourceCanonRecordId: proposal.value.id },
        ],
      },
    });
    expect(forkRes.statusCode).toBe(201);
    const forked = forkContinuityResponseSchema.parse(forkRes.json());
    expect(forked.continuity.type).toBe("alternate");
    expect(forked.continuity.parentContinuityId).toBe(main.id);
    expect(forked.continuity.inheritanceMode).toBe("selected_snapshot");
    expect(forked.continuity.worldId).toBe(world.id);
    expect(forked.inheritances).toHaveLength(3);
    const inheritedMemory = forked.inheritances.find(
      (inheritance) => inheritance.sourceMemoryId === memory.id,
    );
    expect(inheritedMemory?.sourceType).toBe("individual_memory");
    expect(inheritedMemory?.sourceContinuityId).toBe(main.id);
    expect(inheritedMemory?.targetContinuityId).toBe(forked.continuity.id);
    expect(inheritedMemory?.selectedBy).toBe("narrator");
    expect(inheritedMemory?.selectedAt).toBeTruthy();
    expect(inheritedMemory?.inheritedSnapshot).toMatchObject({
      sourceMemoryId: memory.id,
      sourceContinuityId: main.id,
      sourceWorldId: world.id,
      sourceCharacterId: aria,
      experiencedByCharacterId: aria,
      content: memory.content,
      scope: "individual",
      shared: false,
      nonCanon: true,
    });
    expect(inheritedMemory?.inheritedSnapshot.snapshottedAt).toBeTruthy();

    // Snapshot immutability: mutating the source memory and the source canon
    // never changes the inherited snapshot.
    const shuffleSource = await app.inject({
      method: "PATCH",
      url: memorySharingRoute(memory.id),
      payload: { shared: true, justification: "Changed after fork." },
    });
    expect(shuffleSource.statusCode).toBe(200);
    const mutated = narrativeMemoryRecordSchema.parse(shuffleSource.json());
    expect(mutated.scope).toBe("collective");
    const updatedSource = await storage.repositories.memories.update(memory.id, {
      content: "The source memory was rewritten after the fork.",
      keywords: ["rewritten"],
      coveredFromSequence: 1,
      coveredToSequence: 2,
      messageCount: 2,
      scope: mutated.scope,
      shared: mutated.shared,
      sharingJustification: mutated.sharingJustification,
      metadata: mutated.metadata,
    });
    expect(updatedSource.ok).toBe(true);

    const inheritedList = inheritedMemoriesResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${forked.continuity.id}/inherited-memories`,
        })
      ).json(),
    );
    expect(inheritedList.total).toBe(3);
    const snapshotAfter = inheritedList.items.find(
      (inheritance) => inheritance.sourceMemoryId === memory.id,
    );
    expect(snapshotAfter?.inheritedSnapshot).toMatchObject({
      content: memory.content,
      scope: "individual",
      shared: false,
      nonCanon: true,
    });

    // Duplicate transfers are idempotent (same target/source/type/item).
    const repeatInherit = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${forked.continuity.id}/inherit`,
      payload: {
        sourceContinuityId: main.id,
        selectedBy: "another-user",
        items: [
          { sourceType: "collective_memory", sourceMemoryId: sharedMemory.id },
          { sourceType: "canon_event", sourceCanonRecordId: proposal.value.id },
        ],
      },
    });
    expect(repeatInherit.statusCode).toBe(200);
    const repeated = inheritContinuityResponseSchema.parse(repeatInherit.json());
    expect(repeated.inheritances.map((inheritance) => inheritance.id)).toEqual(
      expect.arrayContaining([
        forked.inheritances.find((inheritance) => inheritance.sourceMemoryId === sharedMemory.id)
          ?.id,
        forked.inheritances.find((inheritance) => inheritance.sourceType === "canon_event")?.id,
      ]),
    );
    const afterRepeat = inheritedMemoriesResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${forked.continuity.id}/inherited-memories`,
        })
      ).json(),
    );
    expect(afterRepeat.total).toBe(3);

    // Fork inherits nothing automatically: world canon is still inherited by
    // canon policy, but continuity-scoped canon is not. A second empty fork
    // receives zero memory inheritances.
    const emptyForkRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${main.id}/fork`,
      payload: { name: "Empty branch" },
    });
    expect(emptyForkRes.statusCode).toBe(201);
    const emptyFork = forkContinuityResponseSchema.parse(emptyForkRes.json());
    expect(emptyFork.inheritances).toEqual([]);
    const emptyInherited = inheritedMemoriesResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${emptyFork.continuity.id}/inherited-memories`,
        })
      ).json(),
    );
    expect(emptyInherited.total).toBe(0);

    // Fork context exposes inherited snapshots in layer H and inherited canon in layer E.
    const forkConv = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      continuityId: forked.continuity.id,
      title: "Dawn branch conversation",
    });
    await appendMessage(app, forkConv.id, "What do you remember about the bells?");
    const forkContext = await getContext(app, forkConv.id);
    expect(forkContext.continuityId).toBe(forked.continuity.id);
    const inheritedItems = forkContext.layers.inheritedMemory.items;
    expect(inheritedItems).toHaveLength(2);
    const inheritedMemoryItem = inheritedItems.find((item) => item.sourceMemoryId === memory.id);
    expect(inheritedMemoryItem).toMatchObject({
      sourceContinuityId: main.id,
      sourceType: "individual_memory",
    });
    expect(inheritedMemoryItem?.snapshot.content).toBe(memory.content);
    expect(forkContext.layers.canon.inheritedCanon).toHaveLength(1);
    expect(forkContext.layers.canon.inheritedCanon[0]).toMatchObject({
      sourceContinuityId: main.id,
      sourceCanonRecordId: proposal.value.id,
    });
    expect(forkContext.layers.canon.inheritedCanon[0]?.snapshot.summary).toBe(
      "The citadel bells ring at dawn.",
    );
    // Inherited memory stays non-canon and does not appear as confirmed canon.
    expect(
      forkContext.layers.canon.confirmedProposals.every(
        (item) => item.id !== memory.id && item.summary !== memory.content,
      ),
    ).toBe(true);
    // Main memories are not dynamically retrieved by the fork.
    expect(forkContext.layers.localAndSharedMemory.retrieved).toEqual([]);
    expect(forkContext.layers.localAndSharedMemory.collective).toEqual([]);
    // A later world-scope proposal in main still flows via world canon policy,
    // but continuity-scope canon from main does not.
    const mainAgain = await mainContinuityOf(app, world.id);
    const worldProposal = await storage.repositories.canonProposals.create({
      conversationId: mainConv.id,
      worldId: world.id,
      messageId: assistantMessage.id,
      scope: { type: "world", worldId: world.id, continuityId: null },
      summary: "World scope addition after fork.",
      changes: [{ kind: "update_world_description", description: "Updated world lore." }],
    });
    expect(worldProposal.ok).toBe(true);
    if (!worldProposal.ok) throw worldProposal.error;
    const worldProposalConfirmed = await storage.repositories.canonProposals.confirm(
      worldProposal.value.id,
      worldProposal.value.version,
    );
    expect(worldProposalConfirmed.ok).toBe(true);
    const worldAfter = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );
    expect(worldAfter.canonVersion).toBe(worldBefore.canonVersion + 1);
    const forkContextAfter = await getContext(app, forkConv.id);
    expect(forkContextAfter.layers.canon.confirmedProposals.map((item) => item.id)).toContain(
      worldProposal.value.id,
    );
    void mainAgain;

    // Lineage exposes ancestors and descendants within the world.
    const forkLineage = continuityLineageResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${forked.continuity.id}/lineage`,
        })
      ).json(),
    );
    expect(forkLineage.continuity.id).toBe(forked.continuity.id);
    expect(forkLineage.ancestors.map((item) => item.id)).toEqual([main.id]);
    expect(forkLineage.descendants).toEqual([]);
    const mainLineage = continuityLineageResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${main.id}/lineage`,
        })
      ).json(),
    );
    expect(mainLineage.ancestors).toEqual([]);
    expect(mainLineage.descendants.map((item) => item.id).sort()).toEqual(
      [forked.continuity.id, emptyFork.continuity.id].sort(),
    );

    // Inheritance from another world is rejected.
    const other = await seed(app, {
      universe: "Foreign Cosmos",
      world: "Foreign World",
      characters: ["Dax"],
    });
    const otherMain = await mainContinuityOf(app, other.world.id);
    const foreignInherit = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${forked.continuity.id}/inherit`,
      payload: {
        sourceContinuityId: otherMain.id,
        items: [{ sourceType: "individual_memory", sourceMemoryId: memory.id }],
      },
    });
    expect(foreignInherit.statusCode).toBe(422);
    // A continuity cannot inherit from itself, and an unrelated source cannot
    // pass off a memory that belongs to another continuity.
    const selfInherit = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${forked.continuity.id}/inherit`,
      payload: {
        sourceContinuityId: forked.continuity.id,
        items: [{ sourceType: "individual_memory", sourceMemoryId: memory.id }],
      },
    });
    expect(selfInherit.statusCode).toBe(400);
    const wrongSource = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${emptyFork.continuity.id}/inherit`,
      payload: {
        sourceContinuityId: forked.continuity.id,
        items: [{ sourceType: "individual_memory", sourceMemoryId: memory.id }],
      },
    });
    expect(wrongSource.statusCode).toBe(422);
  });

  it("separates world canon from continuity canon, excludes pending proposals and never promotes memories", async () => {
    const { app, storage } = await createApp();
    const { world, characterIds } = await seed(app, { characters: ["Aria"] });
    const aria = characterIds[0]!;
    const alternate = continuitySchema.parse(
      (
        await app.inject({
          method: "POST",
          url: `${API_ROUTES.worlds}/${world.id}/continuities`,
          payload: { name: "Canon alternate", type: "experimental" },
        })
      ).json(),
    );

    const mainConv = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      title: "Main canon conversation",
    });
    const altConv = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      continuityId: alternate.id,
      title: "Alternate canon conversation",
    });
    const mainAssistant = await appendMessage(app, mainConv.id, "Main reply", "assistant");
    const altAssistant = await appendMessage(app, altConv.id, "Alternate reply", "assistant");
    await appendMessage(app, altConv.id, "A memory in the alternate branch.");
    await appendMessage(app, altConv.id, "Another memory in the alternate branch.");

    const worldBefore = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );

    // Default scope for a proposal created from a non-main continuity is that
    // continuity, so confirming it never mutates the main world canon.
    const altProposal = await storage.repositories.canonProposals.create({
      conversationId: altConv.id,
      worldId: world.id,
      messageId: altAssistant.id,
      summary: "In this branch the citadel is a lighthouse.",
      changes: [
        { kind: "update_world_description", description: "The alternate world is a lighthouse." },
      ],
    });
    expect(altProposal.ok).toBe(true);
    if (!altProposal.ok) throw altProposal.error;
    expect(altProposal.value.originContinuityId).toBe(alternate.id);
    expect(altProposal.value.scope).toEqual({
      type: "continuity",
      worldId: world.id,
      continuityId: alternate.id,
    });
    expect(altProposal.value.status).toBe("pending");

    // Pending proposals never enter context in either continuity.
    const altContextPending = await getContext(app, altConv.id);
    expect(altContextPending.layers.canon.confirmedProposals).toEqual([]);
    const mainContextPending = await getContext(app, mainConv.id);
    expect(mainContextPending.layers.canon.confirmedProposals).toEqual([]);

    const confirmAlt = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${altProposal.value.id}/confirm`,
      payload: { expectedVersion: altProposal.value.version },
    });
    expect(confirmAlt.statusCode).toBe(200);
    const decisionAlt = canonProposalDecisionResponseSchema.parse(confirmAlt.json());
    expect(decisionAlt.proposal.status).toBe("confirmed");
    expect(decisionAlt.appliedChanges).toEqual([]);

    // World canon and entities are untouched by confirming continuity canon.
    const worldAfterAlt = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );
    expect(worldAfterAlt.canonVersion).toBe(worldBefore.canonVersion);
    expect(worldAfterAlt.description).toBe(worldBefore.description);

    const altContextConfirmed = await getContext(app, altConv.id);
    expect(altContextConfirmed.layers.canon.confirmedProposals).toHaveLength(1);
    expect(altContextConfirmed.layers.canon.confirmedProposals[0]).toMatchObject({
      id: altProposal.value.id,
      originContinuityId: alternate.id,
      scope: { type: "continuity", worldId: world.id, continuityId: alternate.id },
    });
    // Main context does not see the alternate continuity canon.
    const mainContextAfterAlt = await getContext(app, mainConv.id);
    expect(mainContextAfterAlt.layers.canon.confirmedProposals).toEqual([]);

    // Main continuity proposals default to world scope and apply 2.1 behavior.
    const worldProposal = await storage.repositories.canonProposals.create({
      conversationId: mainConv.id,
      worldId: world.id,
      messageId: mainAssistant.id,
      summary: "The citadel is real in the main world.",
      changes: [{ kind: "update_world_description", description: "Main world citadel lore." }],
    });
    expect(worldProposal.ok).toBe(true);
    if (!worldProposal.ok) throw worldProposal.error;
    expect(worldProposal.value.scope).toEqual({
      type: "world",
      worldId: world.id,
      continuityId: null,
    });
    // Pending world proposal is still excluded from context.
    const mainContextWithPendingWorld = await getContext(app, mainConv.id);
    expect(mainContextWithPendingWorld.layers.canon.confirmedProposals).toEqual([]);
    const confirmWorld = await app.inject({
      method: "POST",
      url: `${API_ROUTES.canonProposals}/${worldProposal.value.id}/confirm`,
      payload: { expectedVersion: worldProposal.value.version },
    });
    expect(confirmWorld.statusCode).toBe(200);
    const decisionWorld = canonProposalDecisionResponseSchema.parse(confirmWorld.json());
    expect(decisionWorld.appliedChanges).toHaveLength(1);
    const worldAfterWorld = worldSchema.parse(
      (await app.inject({ method: "GET", url: `${API_ROUTES.worlds}/${world.id}` })).json(),
    );
    expect(worldAfterWorld.canonVersion).toBe(worldBefore.canonVersion + 1);
    expect(worldAfterWorld.description).toBe("Main world citadel lore.");
    for (const context of [await getContext(app, mainConv.id), await getContext(app, altConv.id)]) {
      expect(context.layers.canon.confirmedProposals.map((item) => item.id)).toContain(
        worldProposal.value.id,
      );
    }

    // Disabling world canon inheritance for the alternate continuity removes
    // world proposals from its context; continuity canon remains.
    const currentAlt = continuitySchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.continuities}/${alternate.id}`,
        })
      ).json(),
    );
    const policyRes = await app.inject({
      method: "PATCH",
      url: `${API_ROUTES.continuities}/${alternate.id}`,
      payload: { canonPolicy: { inheritWorldCanon: false }, expectedVersion: currentAlt.version },
    });
    expect(policyRes.statusCode).toBe(200);
    const altIsolatedCanon = await getContext(app, altConv.id);
    expect(altIsolatedCanon.layers.canon.confirmedProposals.map((item) => item.id)).toEqual([
      altProposal.value.id,
    ]);

    // Memorizing something never creates or confirms canon by itself.
    const canonBefore = canonProposalSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.canonProposals}/${worldProposal.value.id}`,
        })
      ).json(),
    );
    const memory = await createMemory(app, alternate.id, {
      conversationId: altConv.id,
      characterId: aria,
      content: "Aria believes the lighthouse hides a secret.",
      keywords: ["lighthouse", "secret"],
      coveredFromSequence: 1,
      coveredToSequence: 2,
      messageCount: 2,
    });
    await app.inject({
      method: "PATCH",
      url: memorySharingRoute(memory.id),
      payload: { shared: true, justification: "Campfire story." },
    });
    const altMemoryContext = await getContext(app, altConv.id);
    expect(altMemoryContext.layers.canon.confirmedProposals.map((item) => item.id)).toEqual([
      altProposal.value.id,
    ]);
    expect(altMemoryContext.layers.inheritedMemory.items).toEqual([]);
    const canonAfter = canonProposalSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `${API_ROUTES.canonProposals}/${worldProposal.value.id}`,
        })
      ).json(),
    );
    expect(canonAfter).toEqual(canonBefore);
    const proposalsAfter = await storage.repositories.canonProposals.list({ worldId: world.id });
    expect(proposalsAfter.ok).toBe(true);
    if (proposalsAfter.ok) {
      expect(proposalsAfter.value.total).toBe(2);
      expect(proposalsAfter.value.items.filter((item) => item.status === "confirmed")).toHaveLength(
        2,
      );
    }
    // Alternate canon is still not inherited automatically by a fork: only
    // explicitly selected canon events are snapshotted.
    const forkRes = await app.inject({
      method: "POST",
      url: `${API_ROUTES.continuities}/${alternate.id}/fork`,
      payload: {
        name: "Alternate fork without snapshots",
        canonPolicy: { inheritWorldCanon: false },
      },
    });
    expect(forkRes.statusCode).toBe(201);
    const fork = forkContinuityResponseSchema.parse(forkRes.json());
    expect(fork.inheritances).toEqual([]);
    const forkConv = await createConversation(app, {
      worldId: world.id,
      characterId: aria,
      continuityId: fork.continuity.id,
      title: "Fork context",
    });
    await appendMessage(app, forkConv.id, "Hello from the fork.");
    const forkContext = await getContext(app, forkConv.id);
    expect(forkContext.layers.canon.inheritedCanon).toEqual([]);
    expect(forkContext.layers.canon.confirmedProposals).toEqual([]);
    expect(forkContext.layers.inheritedMemory.items).toEqual([]);
  });
});
