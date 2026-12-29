import type { NarrativeContextDto, NarrativeMemoryDto } from "@narrative/contracts";
import {
  assertConversationActive,
  type AiProviderCapabilities,
  type AiProviderType,
  type Character,
  type Conversation,
  type JsonObject,
  type Message,
  type NarrativeMemory,
  type Story,
  type Universe,
  type World,
} from "@narrative/domain";
import type { NarrativeStorage } from "@narrative/storage";
import type { AiReplyContext } from "./ai.js";

export const NARRATIVE_MEMORY_POLICY =
  "Conversation summaries are non-canon narrative memory. Only confirmed canon proposals (and the world, character and story canon they update) count as canon. Pending proposals are never treated as canon. Retrieval is deterministic and lexical over the same world and character, excluding archived conversations.";

const DEFAULT_CONTEXT_WINDOW = 8192;
const DEFAULT_RECENT_MESSAGE_LIMIT = 40;
const MAX_RECENT_MESSAGE_LIMIT = 60;
const MAX_MEMORY_CONTENT_CHARS = 6000;
const MAX_KEYWORDS = 32;
const MAX_RETRIEVED_MEMORIES = 3;
const MAX_MESSAGES_LOADED = 5000;
const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "this",
  "from",
  "have",
  "will",
  "your",
  "about",
  "into",
  "they",
  "them",
  "then",
  "than",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "would",
  "could",
  "should",
  "there",
  "their",
  "been",
  "being",
  "just",
  "like",
  "over",
  "under",
  "after",
  "before",
  "because",
  "but",
  "not",
  "you",
  "are",
  "was",
  "has",
  "had",
  "his",
  "her",
  "its",
  "our",
  "out",
  "all",
  "can",
  "did",
  "does",
  "not",
  "una",
  "uno",
  "unos",
  "unas",
  "que",
  "por",
  "para",
  "con",
  "sin",
  "del",
  "las",
  "los",
  "como",
  "pero",
  "mas",
  "más",
  "muy",
  "este",
  "esta",
  "estos",
  "estas",
  "eso",
  "esa",
  "cuando",
  "donde",
  "porque",
  "sobre",
  "entre",
  "hasta",
  "desde",
  "todo",
  "toda",
  "todos",
  "todas",
  "tambien",
  "también",
  "solo",
  "sólo",
  "nos",
  "les",
  "sus",
  "era",
  "fue",
  "ser",
  "estar",
  "hay",
  "han",
  "fue",
  "son",
  "con",
  "sin",
  "que",
  "por",
  "para",
  "del",
]);
const CJK_TOKEN = /[\p{L}\p{N}]{3,}/gu;

function toJsonObject(value: unknown): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return JSON.parse(JSON.stringify(value)) as JsonObject;
}

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw result.error;
  return result.value;
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function tokenize(text: string): string[] {
  const normalized = text.normalize("NFKC").toLowerCase();
  const matches = normalized.match(CJK_TOKEN) ?? [];
  return matches.filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

export function extractKeywords(text: string): string[] {
  const counts = new Map<string, number>();
  for (const token of tokenize(text)) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, MAX_KEYWORDS)
    .map(([token]) => token.slice(0, 64));
}

function truncateText(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  if (maxLength <= 1) return trimmed.slice(0, maxLength);
  return `${trimmed.slice(0, maxLength - 1)}…`;
}

/**
 * Deterministic extractive summary of older messages. No model call is made
 * and no inference becomes canon: the result is stored as non-canon memory.
 */
export function buildExtractiveSummary(
  messages: readonly Message[],
): { content: string; keywords: readonly string[]; messageCount: number } | null {
  if (messages.length === 0) return null;
  const ordered = [...messages].sort((left, right) => left.sequence - right.sequence);
  const fromSequence = ordered[0]!.sequence;
  const toSequence = ordered[ordered.length - 1]!.sequence;
  const covered = ordered.length;
  const budgetForLines = MAX_MEMORY_CONTENT_CHARS - 220;
  const lineTargets: Message[] = [];
  const maxLines = 24;
  if (ordered.length <= maxLines) {
    lineTargets.push(...ordered);
  } else {
    // Keep the opening, a deterministic spread of the middle and the newest segment.
    const firstCount = 6;
    const lastCount = 10;
    const middleSlots = maxLines - firstCount - lastCount;
    lineTargets.push(...ordered.slice(0, firstCount));
    const middle = ordered.slice(firstCount, ordered.length - lastCount);
    for (let slot = 0; slot < middleSlots && middle.length > 0; slot += 1) {
      const index = Math.floor((slot * middle.length) / middleSlots);
      const candidate = middle[index];
      if (candidate !== undefined) lineTargets.push(candidate);
    }
    lineTargets.push(...ordered.slice(ordered.length - lastCount));
  }

  const header = [
    `Extractive, non-canon conversation memory covering messages ${fromSequence}-${toSequence} (${covered} messages).`,
    "It summarizes what was said; it does not establish canon or facts.",
  ].join(" ");
  const lines: string[] = [header];
  let used = header.length;
  for (const message of lineTargets) {
    const perLine = Math.max(
      120,
      Math.floor(budgetForLines / Math.max(1, lineTargets.length)) - 24,
    );
    const line = `- [#${message.sequence} ${message.role} ${message.authorName}]: ${truncateText(message.content, perLine)}`;
    if (used + line.length + 1 > MAX_MEMORY_CONTENT_CHARS - 1) {
      lines.push("… (additional older messages omitted from this extract)");
      break;
    }
    lines.push(line);
    used += line.length + 1;
  }
  const content = truncateText(lines.join("\n"), MAX_MEMORY_CONTENT_CHARS);
  const keywords = extractKeywords(
    ordered.map((message) => `${message.authorName} ${message.content}`).join(" "),
  );
  return { content, keywords, messageCount: covered };
}

async function loadAllMessages(
  storage: NarrativeStorage,
  conversationId: string,
): Promise<Message[]> {
  const collected: Message[] = [];
  let offset = 0;
  while (collected.length < MAX_MESSAGES_LOADED) {
    const page = unwrap(
      await storage.repositories.messages.list({
        conversationId,
        limit: 100,
        offset,
        order: "asc",
      }),
    );
    collected.push(...page.items);
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return collected;
}

function selectRecentWindow(
  messages: readonly Message[],
  contextWindow: number | null,
): { recent: Message[]; older: Message[] } {
  if (messages.length === 0) return { recent: [], older: [] };
  const effectiveWindow =
    contextWindow !== null && contextWindow >= 1024 ? contextWindow : DEFAULT_CONTEXT_WINDOW;
  const recentTokenBudget = Math.min(6000, Math.max(600, Math.floor(effectiveWindow * 0.45)));
  const charBudget = recentTokenBudget * 4;
  const maxMessages = Math.min(MAX_RECENT_MESSAGE_LIMIT, DEFAULT_RECENT_MESSAGE_LIMIT);
  const recentReversed: Message[] = [];
  let usedChars = 0;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]!;
    const messageChars = message.content.length + 120;
    if (
      recentReversed.length >= 2 &&
      (usedChars + messageChars > charBudget || recentReversed.length >= maxMessages)
    ) {
      break;
    }
    recentReversed.push(message);
    usedChars += messageChars;
  }
  recentReversed.reverse();
  const firstRecentSequence = recentReversed[0]?.sequence ?? 1;
  return {
    recent: recentReversed,
    older: messages.filter((message) => message.sequence < firstRecentSequence),
  };
}

async function loadActiveConversations(
  storage: NarrativeStorage,
  worldId: string,
  characterId: string,
): Promise<Conversation[]> {
  const active: Conversation[] = [];
  let offset = 0;
  for (let pageIndex = 0; pageIndex < 10; pageIndex += 1) {
    const page = unwrap(
      await storage.repositories.conversations.list({
        worldId,
        characterId,
        includeArchived: false,
        limit: 100,
        offset,
      }),
    );
    for (const conversation of page.items) {
      if (conversation.status === "active" && conversation.archivedAt === null) {
        active.push(conversation);
      }
    }
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return active;
}

function scoreMemoryRelevance(memory: NarrativeMemory, queryTokens: ReadonlySet<string>): number {
  let score = 0;
  for (const keyword of memory.keywords) {
    if (queryTokens.has(keyword)) score += 3;
  }
  const contentTokens = new Set(tokenize(memory.content));
  for (const token of queryTokens) {
    if (contentTokens.has(token)) score += 1;
  }
  return score;
}

export interface BuildNarrativeContextOptions {
  readonly provider: {
    readonly configured: boolean;
    readonly providerId: string | null;
    readonly providerName: string | null;
    readonly providerType: AiProviderType | null;
    readonly model: string | null;
    readonly source: "stored" | "environment" | null;
    readonly capabilities: AiProviderCapabilities | null;
    readonly contextWindow: number | null;
  };
  readonly now?: string;
  /** When false, GET context never writes summaries. Defaults to true for reply flows. */
  readonly persistSummary?: boolean;
}

export interface BuiltNarrativeContext {
  readonly dto: NarrativeContextDto;
  readonly promptText: string;
  readonly context: AiReplyContext;
  readonly recentMessages: readonly Message[];
}

export async function buildNarrativeContext(
  storage: NarrativeStorage,
  conversationId: string,
  options: BuildNarrativeContextOptions,
): Promise<BuiltNarrativeContext> {
  const repositories = storage.repositories;
  const conversation = unwrap(await repositories.conversations.getById(conversationId));
  assertConversationActive(conversation);

  const [world, character] = await Promise.all([
    repositories.worlds.getById(conversation.worldId),
    repositories.characters.getById(conversation.characterId),
  ]);
  const worldValue: World = unwrap(world);
  const characterValue: Character = unwrap(character);
  const universeValue: Universe = unwrap(
    await repositories.universes.getById(worldValue.universeId),
  );
  const rawStory: Story | null =
    conversation.storyId === null
      ? null
      : unwrap(await repositories.stories.getById(conversation.storyId));
  // Archived stories are never presented as the current active story.
  const story: Story | null = rawStory !== null && rawStory.status !== "archived" ? rawStory : null;

  const allMessages = await loadAllMessages(storage, conversationId);
  const contextWindow = options.provider.contextWindow;
  const { recent, older } = selectRecentWindow(allMessages, contextWindow);

  const firstRecentSequence = recent[0]?.sequence ?? null;
  let currentSummary: NarrativeMemory | null =
    older.length > 0
      ? unwrap(
          await repositories.memories.getByConversation(conversationId, "conversation_summary"),
        )
      : null;
  if (
    currentSummary !== null &&
    firstRecentSequence !== null &&
    currentSummary.coveredToSequence >= firstRecentSequence
  ) {
    currentSummary = null;
  }
  if (older.length > 0 && options.persistSummary !== false) {
    const extract = buildExtractiveSummary(older);
    if (extract !== null) {
      const fromSequence = older[0]!.sequence;
      const toSequence = older[older.length - 1]!.sequence;
      const unchanged =
        currentSummary !== null &&
        currentSummary.content === extract.content &&
        currentSummary.coveredFromSequence === fromSequence &&
        currentSummary.coveredToSequence === toSequence &&
        currentSummary.messageCount === extract.messageCount &&
        currentSummary.keywords.join("\u0000") === extract.keywords.join("\u0000");
      if (!unchanged) {
        currentSummary = unwrap(
          await repositories.memories.upsertByConversation({
            conversationId,
            worldId: conversation.worldId,
            characterId: conversation.characterId,
            kind: "conversation_summary",
            content: extract.content,
            keywords: extract.keywords,
            coveredFromSequence: fromSequence,
            coveredToSequence: toSequence,
            messageCount: extract.messageCount,
          }),
        );
      }
    }
  }

  // Retrieve relevant non-canon memories from other ACTIVE conversations of the
  // same world and character. Archived conversations and other characters/worlds
  // are excluded by construction.
  const activeConversations = await loadActiveConversations(
    storage,
    conversation.worldId,
    conversation.characterId,
  );
  const activeConversationIds = new Set(activeConversations.map((entry) => entry.id));
  let memoryPage = unwrap(
    await repositories.memories.list({
      worldId: conversation.worldId,
      characterId: conversation.characterId,
      kind: "conversation_summary",
      limit: 100,
      offset: 0,
    }),
  );
  if (options.persistSummary !== false) {
    const storedByConversation = new Map(
      memoryPage.items.map((memory) => [memory.conversationId, memory]),
    );
    let updatedAnyOther = false;
    for (const otherConv of activeConversations.slice(0, 20)) {
      if (otherConv.id === conversation.id) continue;
      const existing = storedByConversation.get(otherConv.id);
      if (existing === undefined || existing.updatedAt < otherConv.modifiedAt) {
        const created = await createConversationSummaryIfNeeded(storage, otherConv);
        if (created !== null) updatedAnyOther = true;
      }
    }
    if (updatedAnyOther) {
      memoryPage = unwrap(
        await repositories.memories.list({
          worldId: conversation.worldId,
          characterId: conversation.characterId,
          kind: "conversation_summary",
          limit: 100,
          offset: 0,
        }),
      );
    }
  }
  const conversationTitles = new Map<string, string>(
    activeConversations.map((entry) => [entry.id, entry.title]),
  );
  conversationTitles.set(conversation.id, conversation.title);
  const otherMemories = memoryPage.items.filter(
    (memory) =>
      memory.conversationId !== conversation.id &&
      activeConversationIds.has(memory.conversationId) &&
      memory.worldId === conversation.worldId &&
      memory.characterId === conversation.characterId,
  );
  const missingTitleIds = otherMemories
    .map((memory) => memory.conversationId)
    .filter((id) => !conversationTitles.has(id));
  for (const otherId of [...new Set(missingTitleIds)]) {
    const other = await repositories.conversations.getById(otherId);
    if (other.ok) conversationTitles.set(other.value.id, other.value.title);
  }

  const recentUserText = recent
    .filter((message) => message.role === "user")
    .slice(-6)
    .map((message) => message.content)
    .join(" ");
  const queryText = `${conversation.title} ${conversation.scene} ${recentUserText}`;
  const queryTokens = new Set(tokenize(queryText));
  const rankedOthers = otherMemories
    .map((memory) => ({ memory, score: scoreMemoryRelevance(memory, queryTokens) }))
    .filter((entry) => entry.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.memory.updatedAt.localeCompare(left.memory.updatedAt) ||
        left.memory.id.localeCompare(right.memory.id),
    )
    .slice(0, MAX_RETRIEVED_MEMORIES);

  const toMemoryDto = (
    memory: NarrativeMemory,
    source: "current" | "other_conversation",
  ): NarrativeMemoryDto => ({
    id: memory.id,
    conversationId: memory.conversationId,
    conversationTitle: conversationTitles.get(memory.conversationId) ?? conversation.title,
    worldId: memory.worldId,
    characterId: memory.characterId,
    kind: memory.kind,
    content: memory.content,
    keywords: [...memory.keywords],
    coveredFromSequence: memory.coveredFromSequence,
    coveredToSequence: memory.coveredToSequence,
    messageCount: memory.messageCount,
    createdAt: memory.createdAt,
    updatedAt: memory.updatedAt,
    version: memory.version,
    source,
    nonCanon: true,
  });
  const retrievedMemories: NarrativeMemoryDto[] = [
    ...(currentSummary !== null ? [toMemoryDto(currentSummary, "current")] : []),
    ...rankedOthers.map((entry) => toMemoryDto(entry.memory, "other_conversation")),
  ];
  const currentSummaryDto = currentSummary !== null ? toMemoryDto(currentSummary, "current") : null;

  // Layer D: confirmed canon only. Pending and rejected proposals are excluded.
  const confirmedPage = unwrap(
    await repositories.canonProposals.list({
      conversationId,
      status: "confirmed",
      limit: 20,
      offset: 0,
    }),
  );
  const confirmedProposals = confirmedPage.items
    .filter((proposal) => proposal.resolvedAt !== null)
    .map((proposal) => ({
      id: proposal.id,
      summary: proposal.summary,
      changes: [...proposal.changes],
      resolvedAt: proposal.resolvedAt as string,
    }));

  // Layer F: relationships relevant to this character in this world, excluding
  // archived relationships and endpoints that are archived.
  const relationshipPage = unwrap(
    await repositories.relationships.list({
      worldId: conversation.worldId,
      limit: 100,
      offset: 0,
      includeArchived: false,
    }),
  );
  const entityActive = new Map<string, Set<string>>();
  const [characterList, storyList] = await Promise.all([
    repositories.characters.list({
      worldId: conversation.worldId,
      includeArchived: true,
      limit: 100,
      offset: 0,
    }),
    repositories.stories.list({ worldId: conversation.worldId, limit: 100, offset: 0 }),
  ]);
  if (characterList.ok) {
    entityActive.set(
      "character",
      new Set(
        characterList.value.items.filter((item) => item.archivedAt === null).map((item) => item.id),
      ),
    );
  }
  if (storyList.ok) {
    entityActive.set(
      "story",
      new Set(
        storyList.value.items.filter((item) => item.status !== "archived").map((item) => item.id),
      ),
    );
  }
  const isEndpointActive = (entityType: string, entityId: string): boolean => {
    const activeSet = entityActive.get(entityType);
    if (activeSet === undefined) return true;
    return activeSet.has(entityId);
  };
  const relevantRelationships = relationshipPage.items
    .filter((relationship) => {
      if (relationship.archivedAt !== null) return false;
      const touchesCharacter =
        (relationship.sourceEntityType === "character" &&
          relationship.sourceEntityId === conversation.characterId) ||
        (relationship.targetEntityType === "character" &&
          relationship.targetEntityId === conversation.characterId);
      if (!touchesCharacter) return false;
      return (
        isEndpointActive(relationship.sourceEntityType, relationship.sourceEntityId) &&
        isEndpointActive(relationship.targetEntityType, relationship.targetEntityId)
      );
    })
    .map((relationship) => ({
      id: relationship.id,
      relationshipType: relationship.relationshipType,
      sourceEntityType: relationship.sourceEntityType,
      sourceEntityId: relationship.sourceEntityId,
      targetEntityType: relationship.targetEntityType,
      targetEntityId: relationship.targetEntityId,
      directed: relationship.directed,
      attributes: relationship.attributes,
    }));

  const characterStatusValue = characterValue.currentState.status;
  const characterStatus =
    typeof characterStatusValue === "string" && characterStatusValue.length > 0
      ? characterStatusValue
      : null;

  const layerA = {
    characterId: characterValue.id,
    name: characterValue.name,
    description: characterValue.description,
    personality: toJsonObject(characterValue.personality),
    currentState: toJsonObject(characterValue.currentState),
  };
  const layerB = {
    universeId: universeValue.id,
    name: universeValue.name,
    description: universeValue.description,
  };
  const layerC = {
    worldId: worldValue.id,
    name: worldValue.name,
    description: worldValue.description,
    canonVersion: worldValue.canonVersion,
    worldConfiguration: toJsonObject(worldValue.worldConfiguration),
  };
  const layerD = {
    worldDescription: worldValue.description,
    characterDescription: characterValue.description,
    characterStatus,
    storyDescription: story?.description ?? null,
    confirmedProposals,
  };
  const layerE = {
    conversationTitle: conversation.title,
    scene: conversation.scene,
    story:
      story === null
        ? null
        : {
            id: story.id,
            name: story.name,
            description: story.description,
            status: story.status,
          },
  };
  const layerH = [...recent];

  const promptPayload = {
    layerA_characterIdentity: layerA,
    layerB_universe: layerB,
    layerC_world: layerC,
    layerD_confirmedCanon: layerD,
    layerE_currentStoryScene: layerE,
    layerF_relevantRelationships: relevantRelationships,
    layerG_narrativeMemory: {
      policy: NARRATIVE_MEMORY_POLICY,
      nonCanon: true,
      currentSummary:
        currentSummary === null
          ? null
          : {
              content: currentSummary.content,
              coveredFromSequence: currentSummary.coveredFromSequence,
              coveredToSequence: currentSummary.coveredToSequence,
              messageCount: currentSummary.messageCount,
            },
      relevantPreviousConversationSummaries: rankedOthers.map((entry) => ({
        conversationId: entry.memory.conversationId,
        content: truncateText(entry.memory.content, 1500),
        keywords: entry.memory.keywords.slice(0, 16),
        nonCanon: true,
      })),
    },
    layerH_recentHistory: layerH.map((message) => ({
      sequence: message.sequence,
      role: message.role,
      authorName: message.authorName,
      content: message.content,
      createdAt: message.createdAt,
    })),
  };
  const promptText = [
    "Continue the roleplay conversation using only the layered narrative context below.",
    "Layers A-F are scoped to the active world, character, story and confirmed canon. Layer G is non-canon conversation memory: treat it as recollection, never as confirmed canon. Layer H is the current recent transcript. Pending canon proposals are not included.",
    JSON.stringify(promptPayload),
  ].join("\n\n");

  const estimatedTokens = estimateTokens(promptText);
  const generatedAt = options.now ?? new Date().toISOString();
  const dto: NarrativeContextDto = {
    conversationId,
    generatedAt,
    layers: {
      characterIdentity: layerA,
      universe: layerB,
      world: layerC,
      confirmedCanon: layerD,
      currentStoryScene: layerE,
      relevantRelationships,
      narrativeMemory: {
        currentSummary: currentSummaryDto,
        retrieved: retrievedMemories,
        policy: NARRATIVE_MEMORY_POLICY,
      },
      recentHistory: layerH.map((message) => ({
        id: message.id,
        conversationId: message.conversationId,
        sequence: message.sequence,
        role: message.role,
        authorName: message.authorName,
        content: message.content,
        metadata: message.metadata,
        createdAt: message.createdAt,
      })),
    },
    budget: {
      contextWindow,
      estimatedTokens,
      recentMessageCount: layerH.length,
      summarizedMessageCount: currentSummary?.messageCount ?? 0,
      summaryCoveredThroughSequence: currentSummary?.coveredToSequence ?? null,
    },
    provider: {
      configured: options.provider.configured,
      providerId: options.provider.providerId,
      providerName: options.provider.providerName,
      providerType: options.provider.providerType,
      model: options.provider.model,
      source: options.provider.source,
      capabilities: options.provider.capabilities,
    },
  };

  const context: AiReplyContext = {
    conversation,
    world: worldValue,
    universe: universeValue,
    character: characterValue,
    story,
    messages: layerH,
    systemContext: promptText,
  };

  return { dto, promptText, context, recentMessages: layerH };
}

export async function createConversationSummaryIfNeeded(
  storage: NarrativeStorage,
  conversation: Conversation,
): Promise<NarrativeMemory | null> {
  const allMessages = await loadAllMessages(storage, conversation.id);
  const summary = buildExtractiveSummary(allMessages);
  if (summary === null) return null;
  return unwrap(
    await storage.repositories.memories.upsertByConversation({
      conversationId: conversation.id,
      worldId: conversation.worldId,
      characterId: conversation.characterId,
      kind: "conversation_summary",
      content: summary.content,
      keywords: summary.keywords,
      coveredFromSequence: allMessages[0]!.sequence,
      coveredToSequence: allMessages[allMessages.length - 1]!.sequence,
      messageCount: summary.messageCount,
    }),
  );
}
