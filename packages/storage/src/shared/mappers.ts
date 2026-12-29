import {
  type AiProvider,
  type AiProviderType,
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
  return {
    id: row.id,
    conversationId: row.conversationId,
    worldId: row.worldId,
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
  readonly isActive: number | boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export function mapAiProviderRow(row: AiProviderRow): AiProvider {
  return {
    id: row.id,
    name: row.name,
    providerType: row.providerType as AiProviderType,
    baseUrl: row.baseUrl,
    apiKey: row.apiKey,
    model: row.model,
    temperature: row.temperature,
    maxTokens: row.maxTokens,
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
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
