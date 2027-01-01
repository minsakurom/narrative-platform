import {
  API_ROUTES,
  aiGenerationListResponseSchema,
  aiProviderListResponseSchema,
  aiProviderModelsResponseSchema,
  aiProviderSchema,
  aiProviderTestResponseSchema,
  aiStatusResponseSchema,
  cancelGenerationResponseSchema,
  createAiProviderRequestSchema,
  updateAiProviderRequestSchema,
  apiErrorResponseSchema,
  canonProposalDecisionResponseSchema,
  canonProposalListResponseSchema,
  canonProposalSchema,
  characterListResponseSchema,
  characterSchema,
  clientConfigSchema,
  conversationCancelGenerationRoute,
  conversationContextRoute,
  conversationGenerationsRoute,
  conversationListResponseSchema,
  conversationMessageRoute,
  conversationMessagesRoute,
  conversationProposalsRoute,
  conversationReplyRoute,
  conversationReplyStreamRoute,
  conversationRestoreRoute,
  conversationSchema,
  continuityForkRoute,
  continuityInheritRoute,
  continuityInheritableItemsRoute,
  continuityInheritedMemoriesRoute,
  continuityLineageResponseSchema,
  continuityLineageRoute,
  continuityListResponseSchema,
  continuityMemoriesRoute,
  continuityMemoryPolicyRoute,
  continuitySchema,
  createContinuityMemoryRequestSchema,
  createContinuityRequestSchema,
  forkContinuityRequestSchema,
  forkContinuityResponseSchema,
  inheritContinuityRequestSchema,
  inheritContinuityResponseSchema,
  inheritableItemsResponseSchema,
  inheritedMemoriesResponseSchema,
  memorySharingRoute,
  narrativeContextSchema,
  narrativeMemoryListResponseSchema,
  narrativeMemoryRecordSchema,
  patchMemoryPolicyRequestSchema,
  replyStreamEventSchema,
  replyStreamRequestSchema,
  createCharacterRequestSchema,
  createConversationRequestSchema,
  createEventRequestSchema,
  createLocationRequestSchema,
  createMessageRequestSchema,
  createRelationshipRequestSchema,
  createSessionRequestSchema,
  createStoryRequestSchema,
  createUniverseRequestSchema,
  createWorldRequestSchema,
  eventListResponseSchema,
  eventSchema,
  healthResponseSchema,
  interactionResponseSchema,
  locationListResponseSchema,
  locationSchema,
  messageListResponseSchema,
  messageSchema,
  relationshipListResponseSchema,
  relationshipSchema,
  replyResponseSchema,
  resolveCanonProposalRequestSchema,
  sessionInteractionsRoute,
  sessionLifecycleResponseSchema,
  sessionLifecycleRoute,
  sessionListResponseSchema,
  sessionRecoveryResponseSchema,
  sessionRecoveryRoute,
  sessionSchema,
  storyListResponseSchema,
  storySchema,
  systemInfoResponseSchema,
  transitionSessionRequestSchema,
  universeListResponseSchema,
  universeSchema,
  updateCharacterRequestSchema,
  updateContinuityRequestSchema,
  updateConversationRequestSchema,
  updateLocationRequestSchema,
  updateMemorySharingRequestSchema,
  updateMessageRequestSchema,
  updateRelationshipRequestSchema,
  updateSessionRequestSchema,
  updateStoryRequestSchema,
  updateUniverseRequestSchema,
  updateWorldRequestSchema,
  worldListResponseSchema,
  worldSchema,
  type AiGenerationListResponse,
  type AiProviderDto,
  type AiProviderListResponse,
  type AiProviderModelsResponse,
  type AiProviderTestResponse,
  type AiStatusResponse,
  type ApiErrorResponse,
  type CancelGenerationResponse,
  type NarrativeContextDto,
  type CanonProposalDecisionResponse,
  type CanonProposalDto,
  type CanonProposalListResponse,
  type CharacterDto,
  type CharacterListResponse,
  type ClientConfig,
  type ClientConfigInput,
  type ContinuityDto,
  type ContinuityLineageResponse,
  type ContinuityListResponse,
  type ConversationDto,
  type ConversationListResponse,
  type CreateContinuityMemoryRequest,
  type CreateContinuityRequest,
  type ForkContinuityRequest,
  type ForkContinuityResponse,
  type InheritContinuityRequest,
  type InheritContinuityResponse,
  type InheritableItemsResponse,
  type InheritedMemoriesResponse,
  type NarrativeMemoryListResponse,
  type NarrativeMemoryRecordDto,
  type PatchMemoryPolicyRequest,
  type UpdateContinuityRequest,
  type UpdateMemorySharingRequest,
  type CreateAiProviderRequest,
  type CreateCharacterRequest,
  type CreateConversationRequest,
  type CreateEventRequest,
  type CreateLocationRequest,
  type CreateMessageRequest,
  type CreateRelationshipRequest,
  type CreateSessionRequest,
  type CreateStoryRequest,
  type CreateUniverseRequest,
  type CreateWorldRequest,
  type EventDto,
  type EventListResponse,
  type HealthResponse,
  type InteractionRequest,
  type InteractionResponse,
  type LocationDto,
  type LocationListResponse,
  type MessageDto,
  type MessageListResponse,
  type RelationshipDto,
  type RelationshipListResponse,
  type ReplyResponse,
  type ReplyStreamEvent,
  type ReplyStreamRequest,
  type ResolveCanonProposalRequest,
  type SessionDto,
  type SessionLifecycleActionDto,
  type SessionLifecycleRequest,
  type SessionLifecycleResponse,
  type SessionListResponse,
  type SessionRecoveryResponse,
  type StoryDto,
  type StoryListResponse,
  type SystemInfoResponse,
  type TransitionSessionRequest,
  type UniverseDto,
  type UniverseListResponse,
  type UpdateAiProviderRequest,
  type UpdateCharacterRequest,
  type UpdateConversationRequest,
  type UpdateLocationRequest,
  type UpdateMessageRequest,
  type UpdateRelationshipRequest,
  type UpdateSessionRequest,
  type UpdateStoryRequest,
  type UpdateUniverseRequest,
  type UpdateWorldRequest,
  type WorldDto,
  type WorldListResponse,
} from "@narrative/contracts";
import type { ZodType } from "zod";
import { ApiClientError } from "./errors.js";
import { joinApiUrl, normalizeBaseUrl } from "./url.js";

export interface RequestOptions {
  readonly signal?: AbortSignal;
}

export interface ReplyStreamHandlers {
  readonly onStart?: (event: Extract<ReplyStreamEvent, { type: "start" }>) => Promise<void> | void;
  readonly onDelta?: (event: Extract<ReplyStreamEvent, { type: "delta" }>) => Promise<void> | void;
  readonly onDone?: (event: Extract<ReplyStreamEvent, { type: "done" }>) => Promise<void> | void;
  readonly onCancelled?: (
    event: Extract<ReplyStreamEvent, { type: "cancelled" }>,
  ) => Promise<void> | void;
  readonly onError?: (event: Extract<ReplyStreamEvent, { type: "error" }>) => Promise<void> | void;
}

export interface CreateApiClientOptions {
  /** Override the fetch implementation (primarily for tests or custom runtimes). */
  readonly fetchFn?: typeof fetch;
}

type QueryValue = string | number | boolean | undefined;

interface PaginationQuery {
  readonly limit?: number;
  readonly offset?: number;
}

export interface UniverseListQuery extends PaginationQuery {
  readonly includeArchived?: boolean;
}

export interface WorldListQuery extends PaginationQuery {
  readonly universeId?: string;
  readonly includeArchived?: boolean;
}

export interface CharacterListQuery extends PaginationQuery {
  readonly worldId?: string;
  readonly includeArchived?: boolean;
}

export interface LocationListQuery extends PaginationQuery {
  readonly worldId?: string;
  readonly includeArchived?: boolean;
}

export interface RelationshipListQuery extends PaginationQuery {
  readonly worldId?: string;
  readonly includeArchived?: boolean;
}

export interface StoryListQuery extends PaginationQuery {
  readonly worldId?: string;
}

export interface SessionListQuery extends PaginationQuery {
  readonly storyId?: string;
  readonly worldId?: string;
  readonly status?: SessionDto["status"];
}

export interface EventListQuery extends PaginationQuery {
  readonly worldId?: string;
  readonly sessionId?: string;
  readonly eventType?: string;
}

export interface ConversationListQuery extends PaginationQuery {
  readonly worldId?: string;
  readonly continuityId?: string;
  readonly characterId?: string;
  readonly status?: ConversationDto["status"];
  readonly includeArchived?: boolean;
}

export interface WorldContinuityListQuery extends PaginationQuery {
  readonly type?: ContinuityDto["type"];
  readonly status?: ContinuityDto["status"];
  readonly includeArchived?: boolean;
}

export interface ContinuityMemoryListQuery extends PaginationQuery {
  readonly characterId?: string;
  readonly conversationId?: string;
  readonly scope?: "individual" | "collective";
  readonly shared?: boolean;
}

export interface MessageListQuery extends PaginationQuery {
  readonly order?: "asc" | "desc";
}

export interface CanonProposalListQuery extends PaginationQuery {
  readonly conversationId?: string;
  readonly worldId?: string;
  readonly status?: CanonProposalDto["status"];
}

function buildQuery(path: string, query: Readonly<Record<string, QueryValue>> | undefined): string {
  if (query === undefined) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  const serialized = params.toString();
  return serialized.length > 0 ? `${path}?${serialized}` : path;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Framework-agnostic HTTP client for the Narrative Platform API.
 * Uses only standard `fetch`, `AbortController` and `URL` APIs so the same
 * implementation runs in browsers, Electron main processes and React Native.
 */
export class NarrativeApiClient {
  readonly config: ClientConfig;
  private readonly fetchFn: typeof fetch;

  constructor(config: ClientConfigInput, options: CreateApiClientOptions = {}) {
    const parsed = clientConfigSchema.safeParse(config);
    if (!parsed.success) {
      throw new ApiClientError("Invalid API client configuration", {
        kind: "config",
        details: parsed.error.issues,
      });
    }

    const fetchFn = options.fetchFn ?? globalThis.fetch;
    if (typeof fetchFn !== "function") {
      throw new ApiClientError("No fetch implementation is available in this runtime", {
        kind: "config",
      });
    }

    this.config = {
      apiBaseUrl: normalizeBaseUrl(parsed.data.apiBaseUrl),
      timeoutMs: parsed.data.timeoutMs,
    };
    this.fetchFn = fetchFn;
  }

  getHealth(options: RequestOptions = {}): Promise<HealthResponse> {
    return this.request(API_ROUTES.health, healthResponseSchema, options);
  }

  getSystemInfo(options: RequestOptions = {}): Promise<SystemInfoResponse> {
    return this.request(API_ROUTES.systemInfo, systemInfoResponseSchema, options);
  }

  listUniverses(
    query: UniverseListQuery = {},
    options: RequestOptions = {},
  ): Promise<UniverseListResponse> {
    return this.request(
      buildQuery(API_ROUTES.universes, {
        limit: query.limit,
        offset: query.offset,
        includeArchived: query.includeArchived,
      }),
      universeListResponseSchema,
      options,
    );
  }

  createUniverse(input: CreateUniverseRequest, options: RequestOptions = {}): Promise<UniverseDto> {
    const body = createUniverseRequestSchema.parse(input);
    return this.request(API_ROUTES.universes, universeSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getUniverse(id: string, options: RequestOptions = {}): Promise<UniverseDto> {
    return this.request(
      `${API_ROUTES.universes}/${encodePathSegment(id)}`,
      universeSchema,
      options,
    );
  }

  updateUniverse(
    id: string,
    input: UpdateUniverseRequest,
    options: RequestOptions = {},
  ): Promise<UniverseDto> {
    const body = updateUniverseRequestSchema.parse(input);
    return this.request(`${API_ROUTES.universes}/${encodePathSegment(id)}`, universeSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  archiveUniverse(id: string, options: RequestOptions = {}): Promise<UniverseDto> {
    return this.request(
      `${API_ROUTES.universes}/${encodePathSegment(id)}/archive`,
      universeSchema,
      { ...options, method: "POST" },
    );
  }

  listWorlds(query: WorldListQuery = {}, options: RequestOptions = {}): Promise<WorldListResponse> {
    return this.request(
      buildQuery(API_ROUTES.worlds, {
        limit: query.limit,
        offset: query.offset,
        universeId: query.universeId,
        includeArchived: query.includeArchived,
      }),
      worldListResponseSchema,
      options,
    );
  }

  createWorld(input: CreateWorldRequest, options: RequestOptions = {}): Promise<WorldDto> {
    const body = createWorldRequestSchema.parse(input);
    return this.request(API_ROUTES.worlds, worldSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getWorld(id: string, options: RequestOptions = {}): Promise<WorldDto> {
    return this.request(`${API_ROUTES.worlds}/${encodePathSegment(id)}`, worldSchema, options);
  }

  updateWorld(
    id: string,
    input: UpdateWorldRequest,
    options: RequestOptions = {},
  ): Promise<WorldDto> {
    const body = updateWorldRequestSchema.parse(input);
    return this.request(`${API_ROUTES.worlds}/${encodePathSegment(id)}`, worldSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  archiveWorld(id: string, options: RequestOptions = {}): Promise<WorldDto> {
    return this.request(`${API_ROUTES.worlds}/${encodePathSegment(id)}/archive`, worldSchema, {
      ...options,
      method: "POST",
    });
  }

  listCharacters(
    query: CharacterListQuery = {},
    options: RequestOptions = {},
  ): Promise<CharacterListResponse> {
    return this.request(
      buildQuery(API_ROUTES.characters, {
        limit: query.limit,
        offset: query.offset,
        worldId: query.worldId,
        includeArchived: query.includeArchived,
      }),
      characterListResponseSchema,
      options,
    );
  }

  createCharacter(
    input: CreateCharacterRequest,
    options: RequestOptions = {},
  ): Promise<CharacterDto> {
    const body = createCharacterRequestSchema.parse(input);
    return this.request(API_ROUTES.characters, characterSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getCharacter(id: string, options: RequestOptions = {}): Promise<CharacterDto> {
    return this.request(
      `${API_ROUTES.characters}/${encodePathSegment(id)}`,
      characterSchema,
      options,
    );
  }

  updateCharacter(
    id: string,
    input: UpdateCharacterRequest,
    options: RequestOptions = {},
  ): Promise<CharacterDto> {
    const body = updateCharacterRequestSchema.parse(input);
    return this.request(`${API_ROUTES.characters}/${encodePathSegment(id)}`, characterSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  archiveCharacter(id: string, options: RequestOptions = {}): Promise<CharacterDto> {
    return this.request(
      `${API_ROUTES.characters}/${encodePathSegment(id)}/archive`,
      characterSchema,
      { ...options, method: "POST" },
    );
  }

  listLocations(
    query: LocationListQuery = {},
    options: RequestOptions = {},
  ): Promise<LocationListResponse> {
    return this.request(
      buildQuery(API_ROUTES.locations, {
        limit: query.limit,
        offset: query.offset,
        worldId: query.worldId,
        includeArchived: query.includeArchived,
      }),
      locationListResponseSchema,
      options,
    );
  }

  createLocation(input: CreateLocationRequest, options: RequestOptions = {}): Promise<LocationDto> {
    const body = createLocationRequestSchema.parse(input);
    return this.request(API_ROUTES.locations, locationSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getLocation(id: string, options: RequestOptions = {}): Promise<LocationDto> {
    return this.request(
      `${API_ROUTES.locations}/${encodePathSegment(id)}`,
      locationSchema,
      options,
    );
  }

  updateLocation(
    id: string,
    input: UpdateLocationRequest,
    options: RequestOptions = {},
  ): Promise<LocationDto> {
    const body = updateLocationRequestSchema.parse(input);
    return this.request(`${API_ROUTES.locations}/${encodePathSegment(id)}`, locationSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  archiveLocation(id: string, options: RequestOptions = {}): Promise<LocationDto> {
    return this.request(
      `${API_ROUTES.locations}/${encodePathSegment(id)}/archive`,
      locationSchema,
      { ...options, method: "POST" },
    );
  }

  listRelationships(
    query: RelationshipListQuery = {},
    options: RequestOptions = {},
  ): Promise<RelationshipListResponse> {
    return this.request(
      buildQuery(API_ROUTES.relationships, {
        limit: query.limit,
        offset: query.offset,
        worldId: query.worldId,
        includeArchived: query.includeArchived,
      }),
      relationshipListResponseSchema,
      options,
    );
  }

  createRelationship(
    input: CreateRelationshipRequest,
    options: RequestOptions = {},
  ): Promise<RelationshipDto> {
    const body = createRelationshipRequestSchema.parse(input);
    return this.request(API_ROUTES.relationships, relationshipSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getRelationship(id: string, options: RequestOptions = {}): Promise<RelationshipDto> {
    return this.request(
      `${API_ROUTES.relationships}/${encodePathSegment(id)}`,
      relationshipSchema,
      options,
    );
  }

  updateRelationship(
    id: string,
    input: UpdateRelationshipRequest,
    options: RequestOptions = {},
  ): Promise<RelationshipDto> {
    const body = updateRelationshipRequestSchema.parse(input);
    return this.request(
      `${API_ROUTES.relationships}/${encodePathSegment(id)}`,
      relationshipSchema,
      { ...options, method: "PATCH", body },
    );
  }

  archiveRelationship(id: string, options: RequestOptions = {}): Promise<RelationshipDto> {
    return this.request(
      `${API_ROUTES.relationships}/${encodePathSegment(id)}/archive`,
      relationshipSchema,
      { ...options, method: "POST" },
    );
  }

  listStories(
    query: StoryListQuery = {},
    options: RequestOptions = {},
  ): Promise<StoryListResponse> {
    return this.request(
      buildQuery(API_ROUTES.stories, {
        limit: query.limit,
        offset: query.offset,
        worldId: query.worldId,
      }),
      storyListResponseSchema,
      options,
    );
  }

  createStory(input: CreateStoryRequest, options: RequestOptions = {}): Promise<StoryDto> {
    const body = createStoryRequestSchema.parse(input);
    return this.request(API_ROUTES.stories, storySchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getStory(id: string, options: RequestOptions = {}): Promise<StoryDto> {
    return this.request(`${API_ROUTES.stories}/${encodePathSegment(id)}`, storySchema, options);
  }

  updateStory(
    id: string,
    input: UpdateStoryRequest,
    options: RequestOptions = {},
  ): Promise<StoryDto> {
    const body = updateStoryRequestSchema.parse(input);
    return this.request(`${API_ROUTES.stories}/${encodePathSegment(id)}`, storySchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  archiveStory(id: string, options: RequestOptions = {}): Promise<StoryDto> {
    return this.request(`${API_ROUTES.stories}/${encodePathSegment(id)}/archive`, storySchema, {
      ...options,
      method: "POST",
    });
  }

  listSessions(
    query: SessionListQuery = {},
    options: RequestOptions = {},
  ): Promise<SessionListResponse> {
    return this.request(
      buildQuery(API_ROUTES.sessions, {
        limit: query.limit,
        offset: query.offset,
        storyId: query.storyId,
        worldId: query.worldId,
        status: query.status,
      }),
      sessionListResponseSchema,
      options,
    );
  }

  createSession(input: CreateSessionRequest, options: RequestOptions = {}): Promise<SessionDto> {
    const body = createSessionRequestSchema.parse(input);
    return this.request(API_ROUTES.sessions, sessionSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getSession(id: string, options: RequestOptions = {}): Promise<SessionDto> {
    return this.request(`${API_ROUTES.sessions}/${encodePathSegment(id)}`, sessionSchema, options);
  }

  updateSession(
    id: string,
    input: UpdateSessionRequest,
    options: RequestOptions = {},
  ): Promise<SessionDto> {
    const body = updateSessionRequestSchema.parse(input);
    return this.request(`${API_ROUTES.sessions}/${encodePathSegment(id)}`, sessionSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  transitionSession(
    id: string,
    input: TransitionSessionRequest,
    options: RequestOptions = {},
  ): Promise<SessionDto> {
    const body = transitionSessionRequestSchema.parse(input);
    return this.request(
      `${API_ROUTES.sessions}/${encodePathSegment(id)}/transition`,
      sessionSchema,
      { ...options, method: "POST", body },
    );
  }

  listEvents(query: EventListQuery = {}, options: RequestOptions = {}): Promise<EventListResponse> {
    return this.request(
      buildQuery(API_ROUTES.events, {
        limit: query.limit,
        offset: query.offset,
        worldId: query.worldId,
        sessionId: query.sessionId,
        eventType: query.eventType,
      }),
      eventListResponseSchema,
      options,
    );
  }

  getEvent(id: string, options: RequestOptions = {}): Promise<EventDto> {
    return this.request(`${API_ROUTES.events}/${encodePathSegment(id)}`, eventSchema, options);
  }

  createEvent(input: CreateEventRequest, options: RequestOptions = {}): Promise<EventDto> {
    const body = createEventRequestSchema.parse(input);
    return this.request(API_ROUTES.events, eventSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  executeSessionLifecycle(
    sessionId: string,
    action: SessionLifecycleActionDto,
    input: SessionLifecycleRequest,
    options: RequestOptions = {},
  ): Promise<SessionLifecycleResponse> {
    return this.request(sessionLifecycleRoute(sessionId, action), sessionLifecycleResponseSchema, {
      ...options,
      method: "POST",
      body: input,
    });
  }

  executeSessionInteraction(
    sessionId: string,
    input: InteractionRequest,
    options: RequestOptions = {},
  ): Promise<InteractionResponse> {
    return this.request(sessionInteractionsRoute(sessionId), interactionResponseSchema, {
      ...options,
      method: "POST",
      body: input,
    });
  }

  recoverSession(
    sessionId: string,
    options: RequestOptions = {},
  ): Promise<SessionRecoveryResponse> {
    return this.request(sessionRecoveryRoute(sessionId), sessionRecoveryResponseSchema, options);
  }

  getAiStatus(options: RequestOptions = {}): Promise<AiStatusResponse> {
    return this.request(API_ROUTES.aiStatus, aiStatusResponseSchema, options);
  }

  listAiProviders(options: RequestOptions = {}): Promise<AiProviderListResponse> {
    return this.request(API_ROUTES.aiProviders, aiProviderListResponseSchema, options);
  }

  getAiProvider(id: string, options: RequestOptions = {}): Promise<AiProviderDto> {
    return this.request(
      `${API_ROUTES.aiProviders}/${encodePathSegment(id)}`,
      aiProviderSchema,
      options,
    );
  }

  createAiProvider(
    input: CreateAiProviderRequest,
    options: RequestOptions = {},
  ): Promise<AiProviderDto> {
    const body = createAiProviderRequestSchema.parse(input);
    return this.request(API_ROUTES.aiProviders, aiProviderSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  updateAiProvider(
    id: string,
    input: UpdateAiProviderRequest,
    options: RequestOptions = {},
  ): Promise<AiProviderDto> {
    const body = updateAiProviderRequestSchema.parse(input);
    return this.request(`${API_ROUTES.aiProviders}/${encodePathSegment(id)}`, aiProviderSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  deleteAiProvider(id: string, options: RequestOptions = {}): Promise<AiProviderDto> {
    return this.request(`${API_ROUTES.aiProviders}/${encodePathSegment(id)}`, aiProviderSchema, {
      ...options,
      method: "DELETE",
    });
  }

  activateAiProvider(id: string, options: RequestOptions = {}): Promise<AiProviderDto> {
    return this.request(
      `${API_ROUTES.aiProviders}/${encodePathSegment(id)}/activate`,
      aiProviderSchema,
      { ...options, method: "POST" },
    );
  }

  testAiProvider(
    id: string,
    options: RequestOptions & { readonly probeCapabilities?: boolean } = {},
  ): Promise<AiProviderTestResponse> {
    const { probeCapabilities, ...requestOptions } = options;
    const body = probeCapabilities === undefined ? undefined : { probeCapabilities };
    return this.request(
      `${API_ROUTES.aiProviders}/${encodePathSegment(id)}/test`,
      aiProviderTestResponseSchema,
      {
        ...requestOptions,
        method: "POST",
        ...(body !== undefined ? { body } : {}),
      },
    );
  }

  listAiProviderModels(
    id: string,
    options: RequestOptions = {},
  ): Promise<AiProviderModelsResponse> {
    return this.request(
      `${API_ROUTES.aiProviders}/${encodePathSegment(id)}/models`,
      aiProviderModelsResponseSchema,
      options,
    );
  }

  listConversations(
    query: ConversationListQuery = {},
    options: RequestOptions = {},
  ): Promise<ConversationListResponse> {
    return this.request(
      buildQuery(API_ROUTES.conversations, {
        limit: query.limit,
        offset: query.offset,
        worldId: query.worldId,
        continuityId: query.continuityId,
        characterId: query.characterId,
        status: query.status,
        includeArchived: query.includeArchived,
      }),
      conversationListResponseSchema,
      options,
    );
  }

  createConversation(
    input: CreateConversationRequest,
    options: RequestOptions = {},
  ): Promise<ConversationDto> {
    const body = createConversationRequestSchema.parse(input);
    return this.request(API_ROUTES.conversations, conversationSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getConversation(id: string, options: RequestOptions = {}): Promise<ConversationDto> {
    return this.request(
      `${API_ROUTES.conversations}/${encodePathSegment(id)}`,
      conversationSchema,
      options,
    );
  }

  updateConversation(
    id: string,
    input: UpdateConversationRequest,
    options: RequestOptions = {},
  ): Promise<ConversationDto> {
    const body = updateConversationRequestSchema.parse(input);
    return this.request(
      `${API_ROUTES.conversations}/${encodePathSegment(id)}`,
      conversationSchema,
      { ...options, method: "PATCH", body },
    );
  }

  archiveConversation(id: string, options: RequestOptions = {}): Promise<ConversationDto> {
    return this.request(
      `${API_ROUTES.conversations}/${encodePathSegment(id)}/archive`,
      conversationSchema,
      { ...options, method: "POST" },
    );
  }

  restoreConversation(id: string, options: RequestOptions = {}): Promise<ConversationDto> {
    return this.request(conversationRestoreRoute(id), conversationSchema, {
      ...options,
      method: "POST",
    });
  }

  deleteConversation(id: string, options: RequestOptions = {}): Promise<ConversationDto> {
    return this.request(
      `${API_ROUTES.conversations}/${encodePathSegment(id)}`,
      conversationSchema,
      {
        ...options,
        method: "DELETE",
      },
    );
  }

  getConversationContext(id: string, options: RequestOptions = {}): Promise<NarrativeContextDto> {
    return this.request(conversationContextRoute(id), narrativeContextSchema, options);
  }

  listWorldContinuities(
    worldId: string,
    query: WorldContinuityListQuery = {},
    options: RequestOptions = {},
  ): Promise<ContinuityListResponse> {
    return this.request(
      buildQuery(`${API_ROUTES.worlds}/${encodePathSegment(worldId)}/continuities`, {
        limit: query.limit,
        offset: query.offset,
        type: query.type,
        status: query.status,
        includeArchived: query.includeArchived,
      }),
      continuityListResponseSchema,
      options,
    );
  }

  createContinuity(
    worldId: string,
    input: CreateContinuityRequest,
    options: RequestOptions = {},
  ): Promise<ContinuityDto> {
    const body = createContinuityRequestSchema.parse(input);
    return this.request(
      `${API_ROUTES.worlds}/${encodePathSegment(worldId)}/continuities`,
      continuitySchema,
      { ...options, method: "POST", body },
    );
  }

  getContinuity(id: string, options: RequestOptions = {}): Promise<ContinuityDto> {
    return this.request(
      `${API_ROUTES.continuities}/${encodePathSegment(id)}`,
      continuitySchema,
      options,
    );
  }

  updateContinuity(
    id: string,
    input: UpdateContinuityRequest,
    options: RequestOptions = {},
  ): Promise<ContinuityDto> {
    const body = updateContinuityRequestSchema.parse(input);
    return this.request(`${API_ROUTES.continuities}/${encodePathSegment(id)}`, continuitySchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  patchContinuityMemoryPolicy(
    id: string,
    input: PatchMemoryPolicyRequest,
    options: RequestOptions = {},
  ): Promise<ContinuityDto> {
    const body = patchMemoryPolicyRequestSchema.parse(input);
    return this.request(continuityMemoryPolicyRoute(id), continuitySchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  forkContinuity(
    id: string,
    input: ForkContinuityRequest,
    options: RequestOptions = {},
  ): Promise<ForkContinuityResponse> {
    const body = forkContinuityRequestSchema.parse(input);
    return this.request(continuityForkRoute(id), forkContinuityResponseSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  getContinuityLineage(
    id: string,
    options: RequestOptions = {},
  ): Promise<ContinuityLineageResponse> {
    return this.request(continuityLineageRoute(id), continuityLineageResponseSchema, options);
  }

  listContinuityMemories(
    id: string,
    query: ContinuityMemoryListQuery = {},
    options: RequestOptions = {},
  ): Promise<NarrativeMemoryListResponse> {
    return this.request(
      buildQuery(continuityMemoriesRoute(id), {
        limit: query.limit,
        offset: query.offset,
        characterId: query.characterId,
        conversationId: query.conversationId,
        scope: query.scope,
        shared: query.shared,
      }),
      narrativeMemoryListResponseSchema,
      options,
    );
  }

  createContinuityMemory(
    id: string,
    input: CreateContinuityMemoryRequest,
    options: RequestOptions = {},
  ): Promise<NarrativeMemoryRecordDto> {
    const body = createContinuityMemoryRequestSchema.parse(input);
    return this.request(continuityMemoriesRoute(id), narrativeMemoryRecordSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  updateMemorySharing(
    memoryId: string,
    input: UpdateMemorySharingRequest,
    options: RequestOptions = {},
  ): Promise<NarrativeMemoryRecordDto> {
    const body = updateMemorySharingRequestSchema.parse(input);
    return this.request(memorySharingRoute(memoryId), narrativeMemoryRecordSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  listInheritableItems(
    id: string,
    options: RequestOptions = {},
  ): Promise<InheritableItemsResponse> {
    return this.request(
      continuityInheritableItemsRoute(id),
      inheritableItemsResponseSchema,
      options,
    );
  }

  inheritContinuity(
    id: string,
    input: InheritContinuityRequest,
    options: RequestOptions = {},
  ): Promise<InheritContinuityResponse> {
    const body = inheritContinuityRequestSchema.parse(input);
    return this.request(continuityInheritRoute(id), inheritContinuityResponseSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  listInheritedMemories(
    id: string,
    options: RequestOptions = {},
  ): Promise<InheritedMemoriesResponse> {
    return this.request(
      continuityInheritedMemoriesRoute(id),
      inheritedMemoriesResponseSchema,
      options,
    );
  }

  listConversationGenerations(
    id: string,
    query: PaginationQuery = {},
    options: RequestOptions = {},
  ): Promise<AiGenerationListResponse> {
    return this.request(
      buildQuery(conversationGenerationsRoute(id), {
        limit: query.limit,
        offset: query.offset,
      }),
      aiGenerationListResponseSchema,
      options,
    );
  }

  cancelGeneration(
    conversationId: string,
    generationId: string,
    options: RequestOptions = {},
  ): Promise<CancelGenerationResponse> {
    return this.request(
      conversationCancelGenerationRoute(conversationId, generationId),
      cancelGenerationResponseSchema,
      { ...options, method: "POST" },
    );
  }

  /**
   * Streams a reply as real Server-Sent Events. Each validated event is
   * dispatched to the matching handler; the terminal event is returned.
   */
  async streamConversationReply(
    conversationId: string,
    input: ReplyStreamRequest,
    handlers: ReplyStreamHandlers = {},
    options: RequestOptions = {},
  ): Promise<ReplyStreamEvent | null> {
    const body = replyStreamRequestSchema.parse(input);
    if (options.signal?.aborted) {
      throw new ApiClientError("Request was aborted", { kind: "aborted" });
    }
    const url = joinApiUrl(this.config.apiBaseUrl, conversationReplyStreamRoute(conversationId));
    const fetchFn = this.fetchFn;
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "POST",
        headers: {
          accept: "text/event-stream",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
        ...(options.signal !== undefined ? { signal: options.signal } : {}),
      });
    } catch (error) {
      throw this.translateFetchError(error, false, options.signal?.aborted ?? false);
    }

    if (!response.ok) {
      let rawBody: string;
      try {
        rawBody = await response.text();
      } catch {
        rawBody = "";
      }
      this.parseResponse(false, response.status, rawBody, replyStreamEventSchema);
      throw new ApiClientError(`Request failed with HTTP ${response.status}`, {
        kind: "http",
        status: response.status,
      });
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.includes("text/event-stream")) {
      let rawBody: string;
      try {
        rawBody = await response.text();
      } catch (error) {
        throw this.translateFetchError(error, false, options.signal?.aborted ?? false);
      }
      this.parseResponse(false, response.status, rawBody, replyStreamEventSchema);
      return null;
    }

    const reader = response.body?.getReader();
    if (reader === undefined) {
      throw new ApiClientError("The stream response has no readable body", {
        kind: "contract",
        status: response.status,
      });
    }
    const decoder = new TextDecoder();
    let buffer = "";
    let terminal: ReplyStreamEvent | null = null;

    const dispatch = async (block: string): Promise<void> => {
      const dataLines: string[] = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
      if (dataLines.length === 0) return;
      const rawData = dataLines.join("\n").trim();
      if (rawData.length === 0) return;
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawData) as unknown;
      } catch {
        throw new ApiClientError("Server stream event is not valid JSON", {
          kind: "contract",
          status: response.status,
        });
      }
      const parsed = replyStreamEventSchema.safeParse(parsedJson);
      if (!parsed.success) {
        throw new ApiClientError("Server stream event does not match the expected contract", {
          kind: "contract",
          status: response.status,
          details: parsed.error.issues,
        });
      }
      const event = parsed.data;
      if (event.type === "start") {
        await handlers.onStart?.(event);
      } else if (event.type === "delta") {
        await handlers.onDelta?.(event);
      } else if (event.type === "done") {
        terminal = event;
        await handlers.onDone?.(event);
      } else if (event.type === "cancelled") {
        terminal = event;
        await handlers.onCancelled?.(event);
      } else {
        terminal = event;
        await handlers.onError?.(event);
      }
    };

    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        for (;;) {
          const separator = /\r?\n\r?\n/.exec(buffer);
          if (separator === null) break;
          const block = buffer.slice(0, separator.index);
          buffer = buffer.slice(separator.index + separator[0].length);
          await dispatch(block);
        }
        if (terminal !== null) {
          await reader.cancel().catch(() => undefined);
          break;
        }
      }
      if (terminal === null) {
        buffer += decoder.decode();
        if (buffer.trim().length > 0) await dispatch(buffer);
      }
    } catch (error) {
      if (error instanceof ApiClientError) throw error;
      throw this.translateFetchError(error, false, options.signal?.aborted ?? false);
    } finally {
      reader.releaseLock?.();
    }
    return terminal;
  }

  listConversationMessages(
    conversationId: string,
    query: MessageListQuery = {},
    options: RequestOptions = {},
  ): Promise<MessageListResponse> {
    return this.request(
      buildQuery(conversationMessagesRoute(conversationId), {
        limit: query.limit,
        offset: query.offset,
        order: query.order,
      }),
      messageListResponseSchema,
      options,
    );
  }

  appendConversationMessage(
    conversationId: string,
    input: CreateMessageRequest,
    options: RequestOptions = {},
  ): Promise<MessageDto> {
    const body = createMessageRequestSchema.parse(input);
    return this.request(conversationMessagesRoute(conversationId), messageSchema, {
      ...options,
      method: "POST",
      body,
    });
  }

  updateConversationMessage(
    conversationId: string,
    messageId: string,
    input: UpdateMessageRequest,
    options: RequestOptions = {},
  ): Promise<MessageDto> {
    const body = updateMessageRequestSchema.parse(input);
    return this.request(conversationMessageRoute(conversationId, messageId), messageSchema, {
      ...options,
      method: "PATCH",
      body,
    });
  }

  deleteConversationMessage(
    conversationId: string,
    messageId: string,
    options: RequestOptions = {},
  ): Promise<MessageDto> {
    return this.request(conversationMessageRoute(conversationId, messageId), messageSchema, {
      ...options,
      method: "DELETE",
    });
  }

  generateConversationReply(
    conversationId: string,
    options: RequestOptions = {},
  ): Promise<ReplyResponse> {
    return this.request(conversationReplyRoute(conversationId), replyResponseSchema, {
      ...options,
      method: "POST",
    });
  }

  listConversationProposals(
    conversationId: string,
    query: Pick<CanonProposalListQuery, "limit" | "offset" | "status"> = {},
    options: RequestOptions = {},
  ): Promise<CanonProposalListResponse> {
    return this.request(
      buildQuery(conversationProposalsRoute(conversationId), {
        limit: query.limit,
        offset: query.offset,
        status: query.status,
      }),
      canonProposalListResponseSchema,
      options,
    );
  }

  listCanonProposals(
    query: CanonProposalListQuery = {},
    options: RequestOptions = {},
  ): Promise<CanonProposalListResponse> {
    return this.request(
      buildQuery(API_ROUTES.canonProposals, {
        limit: query.limit,
        offset: query.offset,
        conversationId: query.conversationId,
        worldId: query.worldId,
        status: query.status,
      }),
      canonProposalListResponseSchema,
      options,
    );
  }

  getCanonProposal(id: string, options: RequestOptions = {}): Promise<CanonProposalDto> {
    return this.request(
      `${API_ROUTES.canonProposals}/${encodePathSegment(id)}`,
      canonProposalSchema,
      options,
    );
  }

  confirmCanonProposal(
    id: string,
    input: ResolveCanonProposalRequest,
    options: RequestOptions = {},
  ): Promise<CanonProposalDecisionResponse> {
    const body = resolveCanonProposalRequestSchema.parse(input);
    return this.request(
      `${API_ROUTES.canonProposals}/${encodePathSegment(id)}/confirm`,
      canonProposalDecisionResponseSchema,
      { ...options, method: "POST", body },
    );
  }

  rejectCanonProposal(
    id: string,
    input: ResolveCanonProposalRequest,
    options: RequestOptions = {},
  ): Promise<CanonProposalDto> {
    const body = resolveCanonProposalRequestSchema.parse(input);
    return this.request(
      `${API_ROUTES.canonProposals}/${encodePathSegment(id)}/reject`,
      canonProposalSchema,
      { ...options, method: "POST", body },
    );
  }

  private async request<T>(
    path: string,
    schema: ZodType<T>,
    options: RequestOptions & { readonly method?: string; readonly body?: unknown } = {},
  ): Promise<T> {
    if (options.signal?.aborted) {
      throw new ApiClientError("Request was aborted", { kind: "aborted" });
    }

    const url = joinApiUrl(this.config.apiBaseUrl, path);
    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.config.timeoutMs);

    const onExternalAbort = (): void => {
      controller.abort();
    };
    options.signal?.addEventListener("abort", onExternalAbort, { once: true });

    try {
      // Call fetch as a standalone function. Capturing it as a class field and
      // invoking `this.fetchFn(...)` would bind the client instance as `this`,
      // which browsers reject with "Illegal invocation" (and causes every request
      // to fail before it is sent).
      const fetchFn = this.fetchFn;
      const hasBody = options.body !== undefined;
      let response: Response;
      try {
        response = await fetchFn(url, {
          method: options.method ?? "GET",
          headers: {
            accept: "application/json",
            ...(hasBody ? { "content-type": "application/json" } : {}),
          },
          ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
          signal: controller.signal,
        });
      } catch (error) {
        throw this.translateFetchError(error, timedOut, options.signal?.aborted ?? false);
      }

      let rawBody: string;
      try {
        rawBody = await response.text();
      } catch (error) {
        throw this.translateFetchError(error, timedOut, options.signal?.aborted ?? false);
      }

      return this.parseResponse(response.ok, response.status, rawBody, schema);
    } finally {
      clearTimeout(timeoutId);
      options.signal?.removeEventListener("abort", onExternalAbort);
    }
  }

  private translateFetchError(
    error: unknown,
    timedOut: boolean,
    externallyAborted: boolean,
  ): ApiClientError {
    if (timedOut) {
      return new ApiClientError(`Request timed out after ${this.config.timeoutMs} ms`, {
        kind: "timeout",
        cause: error,
      });
    }
    if (externallyAborted) {
      return new ApiClientError("Request was aborted", { kind: "aborted", cause: error });
    }
    return new ApiClientError("Unable to reach the Narrative Platform server", {
      kind: "network",
      cause: error,
    });
  }

  private parseResponse<T>(ok: boolean, status: number, rawBody: string, schema: ZodType<T>): T {
    let payload: unknown;
    let hasJsonBody = false;
    if (rawBody.trim().length > 0) {
      try {
        payload = JSON.parse(rawBody);
        hasJsonBody = true;
      } catch {
        hasJsonBody = false;
      }
    }

    if (!ok) {
      const parsedError = apiErrorResponseSchema.safeParse(payload);
      if (parsedError.success) {
        const apiError = parsedError.data.error;
        throw new ApiClientError(apiError.message, {
          kind: "http",
          status,
          code: apiError.code,
          apiError,
        });
      }
      throw new ApiClientError(`Request failed with HTTP ${status}`, { kind: "http", status });
    }

    if (!hasJsonBody) {
      const message =
        rawBody.trim().length === 0
          ? "Server returned an empty response body"
          : "Server returned a response that is not valid JSON";
      throw new ApiClientError(message, { kind: "contract", status });
    }

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiClientError("Server response does not match the expected contract", {
        kind: "contract",
        status,
        details: parsed.error.issues,
      });
    }
    return parsed.data;
  }
}

export function createNarrativeApiClient(
  config: ClientConfigInput,
  options: CreateApiClientOptions = {},
): NarrativeApiClient {
  return new NarrativeApiClient(config, options);
}

/** Extracts the API error from a caught value when it came from a valid error response. */
export function getApiErrorResponse(error: unknown): ApiErrorResponse | null {
  if (error instanceof ApiClientError && error.apiError !== undefined) {
    return { error: error.apiError };
  }
  return null;
}
