import type {
  AiProvider,
  CreateAiProviderInput,
  UpdateAiProviderInput,
  CanonChange,
  CanonProposal,
  CanonProposalStatus,
  Character,
  Conversation,
  ConversationStatus,
  CreateCanonProposalInput,
  CreateCharacterInput,
  CreateConversationInput,
  CreateEventInput,
  CreateLocationInput,
  CreateMessageInput,
  CreateRelationshipInput,
  CreateSessionInput,
  CreateStoryInput,
  CreateUniverseInput,
  CreateWorldInput,
  EntityType,
  Event,
  Location,
  Message,
  Relationship,
  Session,
  SessionStatus,
  Story,
  StoryStatus,
  TransitionSessionInput,
  Universe,
  UpdateCharacterInput,
  UpdateConversationInput,
  UpdateLocationInput,
  UpdateRelationshipInput,
  UpdateSessionInput,
  UpdateStoryInput,
  UpdateUniverseInput,
  UpdateWorldInput,
  World,
} from "@narrative/domain";
import { domainError, type Result } from "./result.js";

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

export interface PageQuery {
  readonly limit?: number;
  readonly offset?: number;
}

export interface Paginated<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
  readonly hasMore: boolean;
}

export interface UniverseListQuery extends PageQuery {
  readonly includeArchived?: boolean;
}

export interface WorldListQuery extends PageQuery {
  readonly universeId?: string;
  readonly includeArchived?: boolean;
}

export interface CharacterListQuery extends PageQuery {
  readonly worldId?: string;
  readonly includeArchived?: boolean;
}

export interface LocationListQuery extends PageQuery {
  readonly worldId?: string;
  readonly includeArchived?: boolean;
}

export interface RelationshipListQuery extends PageQuery {
  readonly worldId?: string;
  readonly includeArchived?: boolean;
}

export interface StoryListQuery extends PageQuery {
  readonly worldId?: string;
  readonly status?: StoryStatus;
}

export interface SessionListQuery extends PageQuery {
  readonly storyId?: string;
  readonly worldId?: string;
  readonly status?: SessionStatus;
}

export interface EventListQuery extends PageQuery {
  readonly worldId?: string;
  readonly sessionId?: string;
  readonly eventType?: string;
}

export interface ConversationListQuery extends PageQuery {
  readonly worldId?: string;
  readonly characterId?: string;
  readonly status?: ConversationStatus;
  readonly includeArchived?: boolean;
}

export interface MessageListQuery extends PageQuery {
  readonly conversationId: string;
  readonly order?: "asc" | "desc";
}

export interface CanonProposalListQuery extends PageQuery {
  readonly conversationId?: string;
  readonly worldId?: string;
  readonly status?: CanonProposalStatus;
}

export interface CanonProposalDecision {
  readonly proposal: CanonProposal;
  readonly appliedChanges: readonly CanonChange[];
}

export interface UniverseRepository {
  create(input: CreateUniverseInput): Promise<Result<Universe>>;
  getById(id: string): Promise<Result<Universe>>;
  list(query: UniverseListQuery): Promise<Result<Paginated<Universe>>>;
  update(id: string, input: UpdateUniverseInput): Promise<Result<Universe>>;
  archive(id: string): Promise<Result<Universe>>;
}

export interface WorldRepository {
  create(input: CreateWorldInput): Promise<Result<World>>;
  getById(id: string): Promise<Result<World>>;
  list(query: WorldListQuery): Promise<Result<Paginated<World>>>;
  update(id: string, input: UpdateWorldInput): Promise<Result<World>>;
  archive(id: string): Promise<Result<World>>;
}

export interface CharacterRepository {
  create(input: CreateCharacterInput): Promise<Result<Character>>;
  getById(id: string): Promise<Result<Character>>;
  list(query: CharacterListQuery): Promise<Result<Paginated<Character>>>;
  update(id: string, input: UpdateCharacterInput): Promise<Result<Character>>;
  archive(id: string): Promise<Result<Character>>;
}

export interface LocationRepository {
  create(input: CreateLocationInput): Promise<Result<Location>>;
  getById(id: string): Promise<Result<Location>>;
  list(query: LocationListQuery): Promise<Result<Paginated<Location>>>;
  update(id: string, input: UpdateLocationInput): Promise<Result<Location>>;
  archive(id: string): Promise<Result<Location>>;
}

export interface RelationshipRepository {
  create(input: CreateRelationshipInput): Promise<Result<Relationship>>;
  getById(id: string): Promise<Result<Relationship>>;
  list(query: RelationshipListQuery): Promise<Result<Paginated<Relationship>>>;
  update(id: string, input: UpdateRelationshipInput): Promise<Result<Relationship>>;
  archive(id: string): Promise<Result<Relationship>>;
}

export interface StoryRepository {
  create(input: CreateStoryInput): Promise<Result<Story>>;
  getById(id: string): Promise<Result<Story>>;
  list(query: StoryListQuery): Promise<Result<Paginated<Story>>>;
  update(id: string, input: UpdateStoryInput): Promise<Result<Story>>;
  archive(id: string): Promise<Result<Story>>;
}

export interface SessionRepository {
  create(input: CreateSessionInput): Promise<Result<Session>>;
  getById(id: string): Promise<Result<Session>>;
  list(query: SessionListQuery): Promise<Result<Paginated<Session>>>;
  update(id: string, input: UpdateSessionInput): Promise<Result<Session>>;
  transition(id: string, input: TransitionSessionInput): Promise<Result<Session>>;
}

/**
 * Append-only event log port. Update and delete are intentionally absent from
 * the interface: committed events are immutable history.
 */
export interface EventRepository {
  append(input: CreateEventInput): Promise<Result<Event>>;
  getById(id: string): Promise<Result<Event>>;
  list(query: EventListQuery): Promise<Result<Paginated<Event>>>;
}

export interface ConversationRepository {
  create(input: CreateConversationInput): Promise<Result<Conversation>>;
  getById(id: string): Promise<Result<Conversation>>;
  list(query: ConversationListQuery): Promise<Result<Paginated<Conversation>>>;
  update(id: string, input: UpdateConversationInput): Promise<Result<Conversation>>;
  archive(id: string): Promise<Result<Conversation>>;
}

/**
 * Append-only roleplay conversation history. Committed messages are never
 * rewritten; each append receives the next sequence number for its conversation.
 */
export interface MessageRepository {
  append(input: CreateMessageInput): Promise<Result<Message>>;
  getById(id: string): Promise<Result<Message>>;
  list(query: MessageListQuery): Promise<Result<Paginated<Message>>>;
}

/**
 * Canon proposals stay pending until explicitly confirmed or rejected. Confirm
 * applies every proposed change and marks the proposal resolved atomically.
 */
export interface CanonProposalRepository {
  create(input: CreateCanonProposalInput): Promise<Result<CanonProposal>>;
  getById(id: string): Promise<Result<CanonProposal>>;
  list(query: CanonProposalListQuery): Promise<Result<Paginated<CanonProposal>>>;
  confirm(id: string, expectedVersion?: number): Promise<Result<CanonProposalDecision>>;
  reject(id: string, expectedVersion?: number): Promise<Result<CanonProposal>>;
}

export interface AiProviderRepository {
  create(input: CreateAiProviderInput): Promise<Result<AiProvider>>;
  getById(id: string): Promise<Result<AiProvider>>;
  list(): Promise<Result<readonly AiProvider[]>>;
  update(id: string, input: UpdateAiProviderInput): Promise<Result<AiProvider>>;
  delete(id: string): Promise<Result<AiProvider>>;
  setActive(id: string): Promise<Result<AiProvider>>;
  getActive(): Promise<Result<AiProvider | null>>;
}

export interface StorageRepositories {
  readonly universes: UniverseRepository;
  readonly worlds: WorldRepository;
  readonly characters: CharacterRepository;
  readonly locations: LocationRepository;
  readonly relationships: RelationshipRepository;
  readonly stories: StoryRepository;
  readonly sessions: SessionRepository;
  readonly events: EventRepository;
  readonly conversations: ConversationRepository;
  readonly messages: MessageRepository;
  readonly canonProposals: CanonProposalRepository;
  readonly aiProviders: AiProviderRepository;
}

export interface AppliedMigration {
  readonly version: number;
  readonly name: string;
  readonly checksum: string;
  readonly appliedAt: string;
}

export type StorageDriver = "sqlite" | "postgresql";

export interface NarrativeStorage {
  readonly driver: StorageDriver;
  readonly repositories: StorageRepositories;
  readonly appliedMigrations: readonly AppliedMigration[];
  transaction<T>(callback: (repositories: StorageRepositories) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface PaginationWindow {
  readonly limit: number;
  readonly offset: number;
}

export function resolvePagination(query: PageQuery): Result<PaginationWindow> {
  const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
  const offset = query.offset ?? 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_LIMIT) {
    return {
      ok: false,
      error: domainError(
        "VALIDATION_ERROR",
        `limit must be an integer between 1 and ${MAX_PAGE_LIMIT}`,
      ),
    };
  }
  if (!Number.isInteger(offset) || offset < 0) {
    return {
      ok: false,
      error: domainError("VALIDATION_ERROR", "offset must be a non-negative integer"),
    };
  }
  return { ok: true, value: { limit, offset } };
}

export type RepositoryEndpointReference = {
  readonly entityType: EntityType;
  readonly entityId: string;
};
