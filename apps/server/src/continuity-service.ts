import type {
  CreateContinuityMemoryRequest,
  CreateContinuityRequest,
  ForkContinuityRequest,
  InheritContinuityRequest,
  InheritableItemDto,
  NarrativeMemoryRecordDto,
  PatchMemoryPolicyRequest,
  UpdateContinuityRequest,
  UpdateMemorySharingRequest,
} from "@narrative/contracts";
import {
  assertContinuityActive,
  assertConversationActive,
  DomainError,
  type CanonProposal,
  type JsonObject,
  type MemoryInheritance,
  type MemoryScope,
  type NarrativeContinuity,
  type NarrativeMemory,
} from "@narrative/domain";
import type {
  ContinuityListQuery,
  NarrativeStorage,
  Paginated,
  StorageRepositories,
} from "@narrative/storage";
import { extractKeywords } from "./narrative-context.js";
import { unwrapResult } from "./routes/http.js";

export interface LineageResult {
  readonly continuity: NarrativeContinuity;
  readonly ancestors: NarrativeContinuity[];
  readonly descendants: NarrativeContinuity[];
}

export interface ForkResult {
  readonly continuity: NarrativeContinuity;
  readonly inheritances: MemoryInheritance[];
}

export interface InheritResult {
  readonly targetContinuityId: string;
  readonly inheritances: MemoryInheritance[];
}

export interface InheritableItemsResult {
  readonly continuityId: string;
  readonly items: InheritableItemDto[];
}

export interface InheritedMemoriesResult {
  readonly continuityId: string;
  readonly items: MemoryInheritance[];
  readonly total: number;
}

function invalidReference(message: string, details?: Record<string, unknown>): DomainError {
  return new DomainError(
    "INVALID_REFERENCE",
    message,
    details === undefined ? undefined : { details },
  );
}

async function requireContinuity(
  repositories: StorageRepositories,
  id: string,
): Promise<NarrativeContinuity> {
  return unwrapResult(await repositories.continuities.getById(id));
}

async function requireActiveContinuity(
  repositories: StorageRepositories,
  id: string,
  operation: string,
): Promise<NarrativeContinuity> {
  const continuity = await requireContinuity(repositories, id);
  assertContinuityActive(continuity, operation);
  return continuity;
}

async function requireConversationTitle(
  repositories: StorageRepositories,
  conversationId: string,
): Promise<string> {
  const conversation = await repositories.conversations.getById(conversationId);
  return conversation.ok ? conversation.value.title : "Unknown conversation";
}

async function toMemoryRecord(
  repositories: StorageRepositories,
  memory: NarrativeMemory,
): Promise<NarrativeMemoryRecordDto> {
  return {
    id: memory.id,
    conversationId: memory.conversationId,
    conversationTitle: await requireConversationTitle(repositories, memory.conversationId),
    worldId: memory.worldId,
    continuityId: memory.continuityId,
    characterId: memory.characterId,
    kind: memory.kind,
    content: memory.content,
    keywords: [...memory.keywords],
    coveredFromSequence: memory.coveredFromSequence,
    coveredToSequence: memory.coveredToSequence,
    messageCount: memory.messageCount,
    scope: memory.scope,
    shared: memory.shared,
    sharedAt: memory.sharedAt,
    sharingJustification: memory.sharingJustification,
    experiencedByCharacterId: memory.experiencedByCharacterId,
    rememberedByCharacterId: memory.rememberedByCharacterId,
    metadata: memory.metadata,
    createdAt: memory.createdAt,
    updatedAt: memory.updatedAt,
    version: memory.version,
    nonCanon: true,
  };
}

async function mapMemoryPage(
  repositories: StorageRepositories,
  page: Paginated<NarrativeMemory>,
): Promise<Paginated<NarrativeMemoryRecordDto>> {
  const titles = new Map<string, string>();
  const items: NarrativeMemoryRecordDto[] = [];
  for (const memory of page.items) {
    let title = titles.get(memory.conversationId);
    if (title === undefined) {
      title = await requireConversationTitle(repositories, memory.conversationId);
      titles.set(memory.conversationId, title);
    }
    items.push({
      id: memory.id,
      conversationId: memory.conversationId,
      conversationTitle: title,
      worldId: memory.worldId,
      continuityId: memory.continuityId,
      characterId: memory.characterId,
      kind: memory.kind,
      content: memory.content,
      keywords: [...memory.keywords],
      coveredFromSequence: memory.coveredFromSequence,
      coveredToSequence: memory.coveredToSequence,
      messageCount: memory.messageCount,
      scope: memory.scope,
      shared: memory.shared,
      sharedAt: memory.sharedAt,
      sharingJustification: memory.sharingJustification,
      experiencedByCharacterId: memory.experiencedByCharacterId,
      rememberedByCharacterId: memory.rememberedByCharacterId,
      metadata: memory.metadata,
      createdAt: memory.createdAt,
      updatedAt: memory.updatedAt,
      version: memory.version,
      nonCanon: true,
    });
  }
  return { ...page, items };
}

async function listAllContinuities(
  repositories: StorageRepositories,
  query: ContinuityListQuery,
): Promise<NarrativeContinuity[]> {
  const collected: NarrativeContinuity[] = [];
  let offset = 0;
  for (let pageIndex = 0; pageIndex < 20; pageIndex += 1) {
    const page = unwrapResult(
      await repositories.continuities.list({ ...query, limit: 100, offset }),
    );
    collected.push(...page.items);
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return collected;
}

async function listAllMemories(
  repositories: StorageRepositories,
  continuity: NarrativeContinuity,
): Promise<NarrativeMemory[]> {
  const collected: NarrativeMemory[] = [];
  let offset = 0;
  for (let pageIndex = 0; pageIndex < 20; pageIndex += 1) {
    const page = unwrapResult(
      await repositories.memories.list({
        worldId: continuity.worldId,
        continuityId: continuity.id,
        limit: 100,
        offset,
      }),
    );
    collected.push(...page.items);
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return collected;
}

async function listAllInheritances(
  repositories: StorageRepositories,
  targetContinuityId: string,
): Promise<MemoryInheritance[]> {
  const collected: MemoryInheritance[] = [];
  let offset = 0;
  for (let pageIndex = 0; pageIndex < 20; pageIndex += 1) {
    const page = unwrapResult(
      await repositories.memoryInheritances.listByTarget({
        targetContinuityId,
        limit: 100,
        offset,
      }),
    );
    collected.push(...page.items);
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return collected;
}

async function listAllConfirmedProposals(
  repositories: StorageRepositories,
  query: Parameters<StorageRepositories["canonProposals"]["list"]>[0],
): Promise<CanonProposal[]> {
  const collected: CanonProposal[] = [];
  let offset = 0;
  for (let pageIndex = 0; pageIndex < 20; pageIndex += 1) {
    const page = unwrapResult(
      await repositories.canonProposals.list({ ...query, limit: 100, offset }),
    );
    collected.push(...page.items);
    offset += page.items.length;
    if (page.items.length === 0 || offset >= page.total) break;
  }
  return collected;
}

async function applicableConfirmedProposals(
  repositories: StorageRepositories,
  continuity: NarrativeContinuity,
): Promise<CanonProposal[]> {
  const worldProposals = continuity.canonPolicy.inheritWorldCanon
    ? await listAllConfirmedProposals(repositories, {
        worldId: continuity.worldId,
        scopeType: "world",
        status: "confirmed",
      })
    : [];
  const continuityProposals = continuity.canonPolicy.allowContinuityCanon
    ? await listAllConfirmedProposals(repositories, {
        worldId: continuity.worldId,
        continuityId: continuity.id,
        scopeType: "continuity",
        status: "confirmed",
      })
    : [];
  const byId = new Map<string, CanonProposal>();
  for (const proposal of [...worldProposals, ...continuityProposals]) {
    if (proposal.status !== "confirmed" || proposal.resolvedAt === null) continue;
    if (proposal.worldId !== continuity.worldId) continue;
    if (proposal.scope.type === "world") {
      if (!continuity.canonPolicy.inheritWorldCanon) continue;
    } else if (
      !continuity.canonPolicy.allowContinuityCanon ||
      proposal.scope.continuityId !== continuity.id
    ) {
      continue;
    }
    byId.set(proposal.id, proposal);
  }
  return [...byId.values()].sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
  );
}

export async function createContinuity(
  storage: NarrativeStorage,
  worldId: string,
  body: CreateContinuityRequest,
): Promise<NarrativeContinuity> {
  const repositories = storage.repositories;
  const world = unwrapResult(await repositories.worlds.getById(worldId));
  if (world.archivedAt !== null) {
    throw new DomainError("INVALID_TRANSITION", `World ${worldId} is archived`, {
      details: { worldId },
    });
  }
  return unwrapResult(
    await repositories.continuities.create({
      ...(body.id !== undefined ? { id: body.id } : {}),
      worldId,
      name: body.name,
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.type !== undefined ? { type: body.type } : {}),
      ...(body.memoryPolicy !== undefined ? { memoryPolicy: body.memoryPolicy } : {}),
      ...(body.canonPolicy !== undefined ? { canonPolicy: body.canonPolicy } : {}),
      ...(body.metadata !== undefined ? { metadata: body.metadata } : {}),
    }),
  );
}

export async function updateContinuity(
  storage: NarrativeStorage,
  continuityId: string,
  body: UpdateContinuityRequest,
): Promise<NarrativeContinuity> {
  const repositories = storage.repositories;
  return unwrapResult(
    await repositories.continuities.update(continuityId, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.inheritanceMode !== undefined ? { inheritanceMode: body.inheritanceMode } : {}),
      ...(body.memoryPolicy !== undefined ? { memoryPolicy: body.memoryPolicy } : {}),
      ...(body.canonPolicy !== undefined ? { canonPolicy: body.canonPolicy } : {}),
      ...(body.metadata !== undefined ? { metadata: body.metadata } : {}),
      expectedVersion: body.expectedVersion,
    }),
  );
}

export async function patchMemoryPolicy(
  storage: NarrativeStorage,
  continuityId: string,
  body: PatchMemoryPolicyRequest,
): Promise<NarrativeContinuity> {
  const repositories = storage.repositories;
  return unwrapResult(
    await repositories.continuities.update(continuityId, {
      memoryPolicy: {
        ...(body.individualMemory !== undefined ? { individualMemory: body.individualMemory } : {}),
        ...(body.collectiveMemory !== undefined ? { collectiveMemory: body.collectiveMemory } : {}),
        ...(body.crossConversationRetrieval !== undefined
          ? { crossConversationRetrieval: body.crossConversationRetrieval }
          : {}),
      },
      expectedVersion: body.expectedVersion,
    }),
  );
}

interface SelectionSnapshot {
  readonly sourceMemoryId: string | null;
  readonly sourceCanonRecordId: string | null;
  readonly sourceType: "individual_memory" | "collective_memory" | "canon_event";
  readonly inheritedSnapshot: JsonObject;
}

async function buildSelectionSnapshot(
  repositories: StorageRepositories,
  source: NarrativeContinuity,
  selection: {
    readonly sourceType: "individual_memory" | "collective_memory" | "canon_event";
    readonly sourceMemoryId?: string | null;
    readonly sourceCanonRecordId?: string | null;
  },
  now: string,
): Promise<SelectionSnapshot> {
  if (selection.sourceType === "canon_event") {
    if (
      selection.sourceCanonRecordId === undefined ||
      selection.sourceCanonRecordId === null ||
      (selection.sourceMemoryId !== undefined && selection.sourceMemoryId !== null)
    ) {
      throw new DomainError(
        "VALIDATION_ERROR",
        "canon_event selections require sourceCanonRecordId and forbid sourceMemoryId",
        { details: { sourceType: selection.sourceType } },
      );
    }
    const proposal = unwrapResult(
      await repositories.canonProposals.getById(selection.sourceCanonRecordId),
    );
    if (
      proposal.worldId !== source.worldId ||
      proposal.status !== "confirmed" ||
      proposal.resolvedAt === null
    ) {
      throw invalidReference(
        "Inherited canon events must be confirmed canon records in the source continuity world",
        { sourceCanonRecordId: proposal.id, sourceContinuityId: source.id },
      );
    }
    if (
      proposal.scope.type === "continuity" &&
      (proposal.scope.continuityId !== source.id || !source.canonPolicy.allowContinuityCanon)
    ) {
      throw invalidReference(
        "Continuity-scoped canon records can only be inherited from their own continuity",
        { sourceCanonRecordId: proposal.id, sourceContinuityId: source.id },
      );
    }
    if (proposal.scope.type === "world" && !source.canonPolicy.inheritWorldCanon) {
      throw invalidReference(
        "The source continuity does not inherit world canon and cannot pass it on",
        { sourceCanonRecordId: proposal.id, sourceContinuityId: source.id },
      );
    }
    const conversationTitle = await requireConversationTitle(repositories, proposal.conversationId);
    return {
      sourceMemoryId: null,
      sourceCanonRecordId: proposal.id,
      sourceType: "canon_event",
      inheritedSnapshot: {
        sourceType: "canon_event",
        sourceCanonRecordId: proposal.id,
        sourceContinuityId: source.id,
        sourceWorldId: source.worldId,
        originContinuityId: proposal.originContinuityId,
        sourceConversationId: proposal.conversationId,
        sourceConversationTitle: conversationTitle,
        scope: {
          type: proposal.scope.type,
          worldId: proposal.scope.worldId,
          continuityId: proposal.scope.continuityId,
        },
        summary: proposal.summary,
        changes: proposal.changes.map((change) => ({ ...change })),
        confirmedAt: proposal.resolvedAt,
        nonCanon: false,
        canon: true,
      },
    };
  }

  if (
    selection.sourceMemoryId === undefined ||
    selection.sourceMemoryId === null ||
    (selection.sourceCanonRecordId !== undefined && selection.sourceCanonRecordId !== null)
  ) {
    throw new DomainError(
      "VALIDATION_ERROR",
      "Memory selections require sourceMemoryId and forbid sourceCanonRecordId",
      { details: { sourceType: selection.sourceType } },
    );
  }
  const memory = unwrapResult(await repositories.memories.getById(selection.sourceMemoryId));
  const expectedScope: MemoryScope =
    selection.sourceType === "collective_memory" ? "collective" : "individual";
  if (
    memory.worldId !== source.worldId ||
    memory.continuityId !== source.id ||
    memory.scope !== expectedScope ||
    (expectedScope === "collective" && !memory.shared)
  ) {
    throw invalidReference(
      "Inherited memories must belong to the source continuity with a compatible sharing modality",
      {
        sourceMemoryId: memory.id,
        sourceContinuityId: source.id,
        expectedSourceType: selection.sourceType,
      },
    );
  }
  const conversationTitle = await requireConversationTitle(repositories, memory.conversationId);
  return {
    sourceMemoryId: memory.id,
    sourceCanonRecordId: null,
    sourceType: selection.sourceType,
    inheritedSnapshot: {
      sourceType: selection.sourceType,
      sourceMemoryId: memory.id,
      sourceContinuityId: source.id,
      sourceWorldId: source.worldId,
      sourceConversationId: memory.conversationId,
      sourceConversationTitle: conversationTitle,
      sourceCharacterId: memory.characterId,
      experiencedByCharacterId: memory.experiencedByCharacterId,
      rememberedByCharacterId: memory.rememberedByCharacterId,
      scope: memory.scope,
      shared: memory.shared,
      sharedAt: memory.sharedAt,
      sharingJustification: memory.sharingJustification,
      kind: memory.kind,
      content: memory.content,
      keywords: [...memory.keywords],
      coveredFromSequence: memory.coveredFromSequence,
      coveredToSequence: memory.coveredToSequence,
      messageCount: memory.messageCount,
      metadata: memory.metadata,
      sourceCreatedAt: memory.createdAt,
      sourceUpdatedAt: memory.updatedAt,
      sourceVersion: memory.version,
      snapshottedAt: now,
      nonCanon: true,
    },
  };
}

async function materializeSelections(
  repositories: StorageRepositories,
  source: NarrativeContinuity,
  target: NarrativeContinuity,
  selections: readonly {
    readonly sourceType: "individual_memory" | "collective_memory" | "canon_event";
    readonly sourceMemoryId?: string | null;
    readonly sourceCanonRecordId?: string | null;
  }[],
  selectedBy: string,
): Promise<MemoryInheritance[]> {
  const result: MemoryInheritance[] = [];
  const seenKeys = new Set<string>();
  const now = new Date().toISOString();
  for (const selection of selections) {
    const snapshot = await buildSelectionSnapshot(repositories, source, selection, now);
    const dedupeKey = [
      target.id,
      source.id,
      snapshot.sourceType,
      snapshot.sourceMemoryId ?? "",
      snapshot.sourceCanonRecordId ?? "",
    ].join("|");
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    const inheritance = unwrapResult(
      await repositories.memoryInheritances.create({
        sourceContinuityId: source.id,
        targetContinuityId: target.id,
        sourceMemoryId: snapshot.sourceMemoryId,
        sourceCanonRecordId: snapshot.sourceCanonRecordId,
        sourceType: snapshot.sourceType,
        inheritedSnapshot: snapshot.inheritedSnapshot,
        selectedBy,
      }),
    );
    result.push(inheritance);
  }
  return result;
}

export async function forkContinuity(
  storage: NarrativeStorage,
  sourceContinuityId: string,
  body: ForkContinuityRequest,
): Promise<ForkResult> {
  return storage.transaction(async (tx) => {
    const repositories = tx;
    const source = await requireActiveContinuity(repositories, sourceContinuityId, "be forked");
    const world = unwrapResult(await repositories.worlds.getById(source.worldId));
    if (world.archivedAt !== null) {
      throw new DomainError("INVALID_TRANSITION", `World ${source.worldId} is archived`, {
        details: { worldId: source.worldId },
      });
    }
    const continuity = unwrapResult(
      await repositories.continuities.create({
        worldId: source.worldId,
        name: body.name,
        ...(body.description !== undefined ? { description: body.description } : {}),
        type: body.type ?? "alternate",
        parentContinuityId: source.id,
        inheritanceMode: "selected_snapshot",
        ...(body.memoryPolicy !== undefined ? { memoryPolicy: body.memoryPolicy } : {}),
        ...(body.canonPolicy !== undefined ? { canonPolicy: body.canonPolicy } : {}),
        ...(body.metadata !== undefined ? { metadata: body.metadata } : {}),
      }),
    );
    const inheritances = await materializeSelections(
      repositories,
      source,
      continuity,
      body.selectedItems ?? [],
      body.selectedBy ?? "user",
    );
    return { continuity, inheritances };
  });
}

export async function inheritContinuity(
  storage: NarrativeStorage,
  targetContinuityId: string,
  body: InheritContinuityRequest,
): Promise<InheritResult> {
  return storage.transaction(async (tx) => {
    const repositories = tx;
    const target = await requireActiveContinuity(
      repositories,
      targetContinuityId,
      "receive inherited memories",
    );
    const source = await requireActiveContinuity(
      repositories,
      body.sourceContinuityId,
      "provide inherited memories",
    );
    if (source.worldId !== target.worldId) {
      throw invalidReference(
        "Inheritance source and target continuities must belong to the same world",
        {
          sourceContinuityId: source.id,
          sourceWorldId: source.worldId,
          targetContinuityId: target.id,
          targetWorldId: target.worldId,
        },
      );
    }
    if (source.id === target.id) {
      throw new DomainError("VALIDATION_ERROR", "A continuity cannot inherit from itself", {
        details: { continuityId: source.id },
      });
    }
    const inheritances = await materializeSelections(
      repositories,
      source,
      target,
      body.items,
      body.selectedBy ?? "user",
    );
    return { targetContinuityId: target.id, inheritances };
  });
}

export async function getLineage(
  storage: NarrativeStorage,
  continuityId: string,
): Promise<LineageResult> {
  const repositories = storage.repositories;
  const continuity = await requireContinuity(repositories, continuityId);
  const all = await listAllContinuities(repositories, {
    worldId: continuity.worldId,
    includeArchived: true,
  });
  const byId = new Map(all.map((entry) => [entry.id, entry]));
  const ancestors: NarrativeContinuity[] = [];
  const visited = new Set<string>([continuity.id]);
  let cursor = continuity.parentContinuityId;
  while (cursor !== null && ancestors.length < 100 && !visited.has(cursor)) {
    visited.add(cursor);
    let parent = byId.get(cursor);
    if (parent === undefined) {
      const loaded = await repositories.continuities.getById(cursor);
      if (!loaded.ok) break;
      parent = loaded.value;
    }
    ancestors.push(parent);
    cursor = parent.parentContinuityId;
  }
  ancestors.reverse();
  const descendants = all
    .filter((entry) => {
      if (entry.id === continuity.id) return false;
      let cursorParent = entry.parentContinuityId;
      const seen = new Set<string>();
      while (cursorParent !== null && !seen.has(cursorParent)) {
        if (cursorParent === continuity.id) return true;
        seen.add(cursorParent);
        cursorParent = byId.get(cursorParent)?.parentContinuityId ?? null;
      }
      return false;
    })
    .sort(
      (left, right) =>
        left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
    );
  return { continuity, ancestors, descendants };
}

export async function listContinuityMemories(
  storage: NarrativeStorage,
  continuityId: string,
  query: {
    readonly characterId?: string;
    readonly conversationId?: string;
    readonly scope?: MemoryScope;
    readonly shared?: boolean;
    readonly limit?: number;
    readonly offset?: number;
  },
): Promise<Paginated<NarrativeMemoryRecordDto>> {
  const repositories = storage.repositories;
  const continuity = await requireContinuity(repositories, continuityId);
  const page = unwrapResult(
    await repositories.memories.list({
      worldId: continuity.worldId,
      continuityId: continuity.id,
      ...(query.characterId !== undefined ? { characterId: query.characterId } : {}),
      ...(query.conversationId !== undefined ? { conversationId: query.conversationId } : {}),
      ...(query.scope !== undefined ? { scope: query.scope } : {}),
      ...(query.shared !== undefined ? { shared: query.shared } : {}),
      limit: query.limit,
      offset: query.offset,
    }),
  );
  // Defensive continuity filter: every returned row must belong to this continuity.
  const filtered = page.items.filter(
    (memory) => memory.worldId === continuity.worldId && memory.continuityId === continuity.id,
  );
  return mapMemoryPage(repositories, { ...page, items: filtered });
}

export async function createContinuityMemory(
  storage: NarrativeStorage,
  continuityId: string,
  body: CreateContinuityMemoryRequest,
): Promise<NarrativeMemoryRecordDto> {
  const repositories = storage.repositories;
  const continuity = await requireActiveContinuity(
    repositories,
    continuityId,
    "accept new memories",
  );
  const conversation = unwrapResult(await repositories.conversations.getById(body.conversationId));
  assertConversationActive(conversation);
  if (
    conversation.worldId !== continuity.worldId ||
    conversation.continuityId !== continuity.id ||
    conversation.characterId !== body.characterId
  ) {
    throw invalidReference(
      "Memory conversation and character must belong to the target continuity and world",
      {
        continuityId: continuity.id,
        conversationId: body.conversationId,
        characterId: body.characterId,
      },
    );
  }
  const created = unwrapResult(
    await repositories.memories.create({
      conversationId: body.conversationId,
      worldId: continuity.worldId,
      continuityId: continuity.id,
      characterId: body.characterId,
      kind: "conversation_summary",
      content: body.content,
      keywords: body.keywords ?? extractKeywords(body.content),
      coveredFromSequence: body.coveredFromSequence,
      coveredToSequence: body.coveredToSequence,
      messageCount: body.messageCount,
      ...(body.scope !== undefined ? { scope: body.scope } : {}),
      ...(body.shared !== undefined ? { shared: body.shared } : {}),
      ...(body.sharingJustification !== undefined
        ? { sharingJustification: body.sharingJustification }
        : {}),
      ...(body.experiencedByCharacterId !== undefined
        ? { experiencedByCharacterId: body.experiencedByCharacterId }
        : {}),
      ...(body.metadata !== undefined ? { metadata: body.metadata } : {}),
    }),
  );
  return toMemoryRecord(repositories, created);
}

export async function updateMemorySharing(
  storage: NarrativeStorage,
  memoryId: string,
  body: UpdateMemorySharingRequest,
): Promise<NarrativeMemoryRecordDto> {
  const repositories = storage.repositories;
  const current = unwrapResult(await repositories.memories.getById(memoryId));
  await requireActiveContinuity(repositories, current.continuityId, "change memory sharing");
  const updated = unwrapResult(
    await repositories.memories.update(memoryId, {
      content: current.content,
      keywords: current.keywords,
      coveredFromSequence: current.coveredFromSequence,
      coveredToSequence: current.coveredToSequence,
      messageCount: current.messageCount,
      scope: body.shared ? "collective" : "individual",
      shared: body.shared,
      ...(body.justification !== undefined ? { sharingJustification: body.justification } : {}),
      ...(body.metadata !== undefined ? { metadata: body.metadata } : {}),
    }),
  );
  return toMemoryRecord(repositories, updated);
}

export async function listInheritableItems(
  storage: NarrativeStorage,
  continuityId: string,
): Promise<InheritableItemsResult> {
  const repositories = storage.repositories;
  const continuity = await requireContinuity(repositories, continuityId);
  const items: InheritableItemDto[] = [];
  const memories = await listAllMemories(repositories, continuity);
  for (const memory of memories) {
    if (memory.worldId !== continuity.worldId || memory.continuityId !== continuity.id) continue;
    if (memory.scope === "collective" && !memory.shared) continue;
    const sourceType = memory.scope === "collective" ? "collective_memory" : "individual_memory";
    const conversationTitle = await requireConversationTitle(repositories, memory.conversationId);
    items.push({
      sourceType,
      sourceMemoryId: memory.id,
      sourceCanonRecordId: null,
      summary: `${conversationTitle}: ${memory.content.slice(0, 120)}`,
      content: memory.content,
      characterId: memory.characterId,
      conversationId: memory.conversationId,
      scope: memory.scope,
      shared: memory.shared,
      resolvedAt: null,
      createdAt: memory.createdAt,
      updatedAt: memory.updatedAt,
      nonCanon: true,
    });
  }
  const proposals = await applicableConfirmedProposals(repositories, continuity);
  for (const proposal of proposals) {
    if (proposal.resolvedAt === null) continue;
    items.push({
      sourceType: "canon_event",
      sourceMemoryId: null,
      sourceCanonRecordId: proposal.id,
      summary: proposal.summary,
      content: proposal.summary,
      characterId: null,
      conversationId: proposal.conversationId,
      scope: null,
      shared: null,
      resolvedAt: proposal.resolvedAt,
      createdAt: proposal.createdAt,
      updatedAt: proposal.resolvedAt,
      nonCanon: false,
    });
  }
  return { continuityId: continuity.id, items };
}

export async function listInheritedMemories(
  storage: NarrativeStorage,
  continuityId: string,
): Promise<InheritedMemoriesResult> {
  const repositories = storage.repositories;
  const continuity = await requireContinuity(repositories, continuityId);
  const items = await listAllInheritances(repositories, continuity.id);
  return { continuityId: continuity.id, items, total: items.length };
}
