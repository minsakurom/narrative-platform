import {
  normalizeAiProviderCapabilities,
  type AiGeneration,
  type AiGenerationTransport,
  type AiProvider,
  type AiProviderCapabilities,
  type AiProviderType as AiProviderTypeAlias,
  type CanonScope,
  type ContinuityStatus,
  type ContinuityType,
  type GenerationStatus,
  type InheritanceMode,
  type InheritanceSourceType,
  type MemoryInheritance,
  type MemoryKind,
  type MemoryScope,
  type NarrativeContinuity,
  type NarrativeMemory,
  type CanonChange,
  type CanonProposal,
  type CanonProposalStatus,
  type Character,
  type CharacterState,
  type Conversation,
  type ConversationStatus,
  type EntityType,
  type Event,
  type JsonObject,
  type Location,
  type LocationType,
  type Message,
  type MessageRole,
  type PersonalityProfile,
  type RelatedEntityRef,
  type Relationship,
  type RelationshipType,
  type Session,
  type SessionStatus,
  type Story,
  type StoryStatus,
  type Universe,
  type World,
} from "@narrative/domain";

export interface UniverseRow {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface WorldRow {
  readonly id: string;
  readonly universeId: string;
  readonly name: string;
  readonly description: string;
  readonly canonVersion: number;
  readonly worldConfigurationJson: string | JsonObject;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CharacterRow {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly personalityJson: string | PersonalityProfile;
  readonly attributesJson: string | JsonObject;
  readonly currentStateJson: string | CharacterState;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface LocationRow {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly locationType: string;
  readonly parentId: string | null;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface RelationshipRow {
  readonly id: string;
  readonly worldId: string;
  readonly sourceEntityType: string;
  readonly sourceEntityId: string;
  readonly targetEntityType: string;
  readonly targetEntityId: string;
  readonly relationshipType: string;
  readonly directed: boolean | number;
  readonly attributesJson: string | JsonObject;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface StoryRow {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly status: string;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly version: number;
}

export interface SessionRow {
  readonly id: string;
  readonly storyId: string;
  readonly worldId: string;
  readonly status: string;
  readonly configJson: string | JsonObject;
  readonly currentStateJson: string | JsonObject;
  readonly createdAt: string;
  readonly startedAt: string | null;
  readonly modifiedAt: string;
  readonly version: number;
}

export interface EventRow {
  readonly id: string;
  readonly worldId: string;
  readonly eventType: string;
  readonly payloadJson: string | JsonObject;
  readonly occurredAt: string;
  readonly recordedAt: string;
  readonly relatedEntitiesJson: string | readonly RelatedEntityRef[];
  readonly sessionId: string | null;
  readonly schemaVersion: number;
  readonly sequence?: number;
  readonly causedByEventId?: string | null;
}

function parseJsonField<T>(raw: string | T): T {
  if (typeof raw === "string") {
    return JSON.parse(raw) as T;
  }
  return raw;
}

export function mapUniverseRow(row: UniverseRow): Universe {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export function mapWorldRow(row: WorldRow): World {
  return {
    id: row.id,
    universeId: row.universeId,
    name: row.name,
    description: row.description,
    canonVersion: row.canonVersion,
    worldConfiguration: parseJsonField<JsonObject>(row.worldConfigurationJson),
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export function mapCharacterRow(row: CharacterRow): Character {
  return {
    id: row.id,
    worldId: row.worldId,
    name: row.name,
    description: row.description,
    personality: parseJsonField<PersonalityProfile>(row.personalityJson),
    attributes: parseJsonField<JsonObject>(row.attributesJson),
    currentState: parseJsonField<CharacterState>(row.currentStateJson),
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export function mapLocationRow(row: LocationRow): Location {
  return {
    id: row.id,
    worldId: row.worldId,
    name: row.name,
    description: row.description,
    locationType: row.locationType as LocationType,
    parentId: row.parentId,
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export function mapRelationshipRow(row: RelationshipRow): Relationship {
  return {
    id: row.id,
    worldId: row.worldId,
    sourceEntityType: row.sourceEntityType as EntityType,
    sourceEntityId: row.sourceEntityId,
    targetEntityType: row.targetEntityType as EntityType,
    targetEntityId: row.targetEntityId,
    relationshipType: row.relationshipType as RelationshipType,
    directed: Boolean(row.directed),
    attributes: parseJsonField<JsonObject>(row.attributesJson),
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export function mapStoryRow(row: StoryRow): Story {
  return {
    id: row.id,
    worldId: row.worldId,
    name: row.name,
    description: row.description,
    status: row.status as StoryStatus,
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    version: row.version,
  };
}

export function mapSessionRow(row: SessionRow): Session {
  return {
    id: row.id,
    storyId: row.storyId,
    worldId: row.worldId,
    status: row.status as SessionStatus,
    config: parseJsonField<JsonObject>(row.configJson),
    currentState: parseJsonField<JsonObject>(row.currentStateJson),
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    modifiedAt: row.modifiedAt,
    version: row.version,
  };
}

export interface ConversationRow {
  readonly id: string;
  readonly worldId: string;
  readonly continuityId: string;
  readonly characterId: string;
  readonly storyId: string | null;
  readonly title: string;
  readonly scene: string;
  readonly status: string;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface MessageRow {
  readonly id: string;
  readonly conversationId: string;
  readonly sequence: number;
  readonly role: string;
  readonly authorName: string;
  readonly content: string;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
}

export interface CanonProposalRow {
  readonly id: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly originContinuityId: string;
  readonly scopeType?: string;
  readonly continuityId?: string | null;
  readonly messageId: string;
  readonly summary: string;
  readonly changesJson: string | readonly CanonChange[];
  readonly status: string;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
  readonly version: number;
}

export function mapConversationRow(row: ConversationRow): Conversation {
  return {
    id: row.id,
    worldId: row.worldId,
    continuityId: row.continuityId,
    characterId: row.characterId,
    storyId: row.storyId,
    title: row.title,
    scene: row.scene,
    status: row.status as ConversationStatus,
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export function mapMessageRow(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversationId,
    sequence: row.sequence,
    role: row.role as MessageRole,
    authorName: row.authorName,
    content: row.content,
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
  };
}

export function mapCanonProposalRow(row: CanonProposalRow): CanonProposal {
  const scopeType = row.scopeType === "continuity" ? "continuity" : "world";
  const scope: CanonScope = {
    type: scopeType,
    worldId: row.worldId,
    continuityId: scopeType === "continuity" ? (row.continuityId ?? null) : null,
  };
  return {
    id: row.id,
    conversationId: row.conversationId,
    worldId: row.worldId,
    originContinuityId: row.originContinuityId,
    scope,
    messageId: row.messageId,
    summary: row.summary,
    changes: parseJsonField<readonly CanonChange[]>(row.changesJson),
    status: row.status as CanonProposalStatus,
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt,
    version: row.version,
  };
}

export interface AiProviderRow {
  readonly id: string;
  readonly name: string;
  readonly providerType: string;
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly model: string;
  readonly temperature: number;
  readonly maxTokens: number | null;
  readonly topP?: number | null;
  readonly contextWindow?: number | null;
  readonly capabilitiesJson?: string | JsonObject;
  readonly lastTestedAt?: string | null;
  readonly lastTestStatus?: string | null;
  readonly lastTestMessage?: string | null;
  readonly lastTestLatencyMs?: number | null;
  readonly discoveredModelsJson?: string | readonly string[];
  readonly isActive: number | boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export function mapAiProviderRow(row: AiProviderRow): AiProvider {
  const providerType = row.providerType as AiProviderTypeAlias;
  const parsedCapabilities =
    row.capabilitiesJson === undefined
      ? {}
      : parseJsonField<Record<string, unknown>>(row.capabilitiesJson);
  const capabilities: AiProviderCapabilities = normalizeAiProviderCapabilities(
    parsedCapabilities,
    providerType,
  );
  const parsedModels =
    row.discoveredModelsJson === undefined
      ? []
      : parseJsonField<readonly string[]>(row.discoveredModelsJson);
  return {
    id: row.id,
    name: row.name,
    providerType,
    baseUrl: row.baseUrl,
    apiKey: row.apiKey,
    model: row.model,
    temperature: row.temperature,
    maxTokens: row.maxTokens,
    topP: row.topP ?? null,
    contextWindow: row.contextWindow ?? null,
    capabilities,
    lastTestedAt: row.lastTestedAt ?? null,
    lastTestStatus:
      row.lastTestStatus === "ok" || row.lastTestStatus === "failed" ? row.lastTestStatus : null,
    lastTestMessage: row.lastTestMessage ?? null,
    lastTestLatencyMs: row.lastTestLatencyMs ?? null,
    discoveredModels: Array.isArray(parsedModels)
      ? parsedModels.filter((entry): entry is string => typeof entry === "string")
      : [],
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

export interface AiGenerationRow {
  readonly id: string;
  readonly conversationId: string;
  readonly providerId: string | null;
  readonly providerName: string | null;
  readonly providerType: string | null;
  readonly model: string;
  readonly transport: string;
  readonly status: string;
  readonly partialContent: string;
  readonly finalMessageId: string | null;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly finishedAt: string | null;
  readonly version: number;
}

export function mapAiGenerationRow(row: AiGenerationRow): AiGeneration {
  return {
    id: row.id,
    conversationId: row.conversationId,
    providerId: row.providerId,
    providerName: row.providerName,
    providerType: row.providerType as AiProviderTypeAlias | null,
    model: row.model,
    transport: row.transport as AiGenerationTransport,
    status: row.status as GenerationStatus,
    partialContent: row.partialContent,
    finalMessageId: row.finalMessageId,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    finishedAt: row.finishedAt,
    version: row.version,
  };
}

export interface NarrativeMemoryRow {
  readonly id: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly continuityId?: string;
  readonly characterId: string;
  readonly kind: string;
  readonly content: string;
  readonly keywordsJson: string | readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
  readonly scope?: string;
  readonly shared?: boolean | number;
  readonly sharedAt?: string | null;
  readonly sharingJustification?: string | null;
  readonly experiencedByCharacterId?: string;
  readonly rememberedByCharacterId?: string;
  readonly metadataJson?: string | JsonObject;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export function mapNarrativeMemoryRow(row: NarrativeMemoryRow): NarrativeMemory {
  const parsedKeywords =
    typeof row.keywordsJson === "string"
      ? parseJsonField<readonly string[]>(row.keywordsJson)
      : row.keywordsJson;
  const scope: MemoryScope = row.scope === "collective" ? "collective" : "individual";
  const shared = Boolean(row.shared);
  return {
    id: row.id,
    conversationId: row.conversationId,
    worldId: row.worldId,
    continuityId: row.continuityId ?? row.worldId,
    characterId: row.characterId,
    kind: row.kind as MemoryKind,
    content: row.content,
    keywords: Array.isArray(parsedKeywords)
      ? parsedKeywords.filter((entry): entry is string => typeof entry === "string")
      : [],
    coveredFromSequence: row.coveredFromSequence,
    coveredToSequence: row.coveredToSequence,
    messageCount: row.messageCount,
    scope,
    shared,
    sharedAt: row.sharedAt ?? null,
    sharingJustification: row.sharingJustification ?? null,
    experiencedByCharacterId: row.experiencedByCharacterId ?? row.characterId,
    rememberedByCharacterId: row.rememberedByCharacterId ?? row.characterId,
    metadata: row.metadataJson === undefined ? {} : parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

export interface ContinuityRow {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly type: string;
  readonly status: string;
  readonly parentContinuityId: string | null;
  readonly inheritanceMode: string;
  readonly memoryPolicyJson: string | JsonObject;
  readonly canonPolicyJson: string | JsonObject;
  readonly metadataJson: string | JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export function mapContinuityRow(row: ContinuityRow): NarrativeContinuity {
  const memoryPolicyRaw = parseJsonField<Record<string, unknown>>(row.memoryPolicyJson);
  const canonPolicyRaw = parseJsonField<Record<string, unknown>>(row.canonPolicyJson);
  return {
    id: row.id,
    worldId: row.worldId,
    name: row.name,
    description: row.description,
    type: row.type as ContinuityType,
    status: row.status as ContinuityStatus,
    parentContinuityId: row.parentContinuityId,
    inheritanceMode: row.inheritanceMode as InheritanceMode,
    memoryPolicy: {
      individualMemory: memoryPolicyRaw.individualMemory !== false,
      collectiveMemory: memoryPolicyRaw.collectiveMemory === true,
      crossConversationRetrieval: memoryPolicyRaw.crossConversationRetrieval !== false,
    },
    canonPolicy: {
      inheritWorldCanon: canonPolicyRaw.inheritWorldCanon !== false,
      allowContinuityCanon: canonPolicyRaw.allowContinuityCanon !== false,
    },
    metadata: parseJsonField<JsonObject>(row.metadataJson),
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    archivedAt: row.archivedAt,
    version: row.version,
  };
}

export interface MemoryInheritanceRow {
  readonly id: string;
  readonly sourceContinuityId: string;
  readonly targetContinuityId: string;
  readonly sourceMemoryId: string | null;
  readonly sourceCanonRecordId: string | null;
  readonly sourceType: string;
  readonly inheritedSnapshotJson: string | JsonObject;
  readonly selectedBy: string;
  readonly selectedAt: string;
  readonly createdAt: string;
}

export function mapMemoryInheritanceRow(row: MemoryInheritanceRow): MemoryInheritance {
  return {
    id: row.id,
    sourceContinuityId: row.sourceContinuityId,
    targetContinuityId: row.targetContinuityId,
    sourceMemoryId: row.sourceMemoryId,
    sourceCanonRecordId: row.sourceCanonRecordId,
    sourceType: row.sourceType as InheritanceSourceType,
    inheritedSnapshot: parseJsonField<JsonObject>(row.inheritedSnapshotJson),
    selectedBy: row.selectedBy,
    selectedAt: row.selectedAt,
    createdAt: row.createdAt,
  };
}

export function mapEventRow(row: EventRow): Event {
  return {
    id: row.id,
    worldId: row.worldId,
    eventType: row.eventType,
    payload: parseJsonField<JsonObject>(row.payloadJson),
    occurredAt: row.occurredAt,
    recordedAt: row.recordedAt,
    relatedEntities: parseJsonField<readonly RelatedEntityRef[]>(row.relatedEntitiesJson),
    sessionId: row.sessionId,
    schemaVersion: row.schemaVersion,
    sequence: row.sequence ?? 0,
    causedByEventId: row.causedByEventId ?? null,
  };
}
