import {
  CANON_CHANGE_KINDS,
  CANON_PROPOSAL_STATUSES,
  CONVERSATION_STATUSES,
  GENERATION_STATUSES,
  MAX_AUTHOR_NAME_LENGTH,
  MAX_CANON_PROPOSAL_CHANGES,
  MAX_CANON_SUMMARY_LENGTH,
  MAX_CONVERSATION_TITLE_LENGTH,
  MAX_MEMORY_CONTENT_LENGTH,
  MAX_MESSAGE_CONTENT_LENGTH,
  MAX_SCENE_LENGTH,
  MEMORY_KINDS,
  MESSAGE_ROLES,
} from "@narrative/domain/values";
import { z } from "zod";
import {
  canonScopeSchema,
  memoryPolicySchema,
  memoryScopeSchema,
  sharingJustificationSchema,
} from "./continuity.js";
import {
  createPaginatedResponseSchema,
  descriptionSchema,
  entityIdSchema,
  expectedVersionSchema,
  hasAtLeastOneDefinedKey,
  jsonObjectSchema,
  nameSchema,
  paginationQuerySchema,
  timestampSchema,
  versionSchema,
} from "./primitives.js";
import { API_PREFIX } from "./constants.js";
import { aiProviderCapabilitiesSchema, aiProviderTypeSchema } from "./ai-provider.js";

export {
  CANON_CHANGE_KINDS,
  CANON_PROPOSAL_STATUSES,
  CONVERSATION_STATUSES,
  GENERATION_STATUSES,
  MEMORY_KINDS,
  MESSAGE_ROLES,
} from "@narrative/domain/values";

export const conversationStatusSchema = z.enum(CONVERSATION_STATUSES);
export type ConversationStatusDto = z.infer<typeof conversationStatusSchema>;

export const messageRoleSchema = z.enum(MESSAGE_ROLES);
export type MessageRoleDto = z.infer<typeof messageRoleSchema>;

export const canonProposalStatusSchema = z.enum(CANON_PROPOSAL_STATUSES);
export type CanonProposalStatusDto = z.infer<typeof canonProposalStatusSchema>;

export const canonChangeKindSchema = z.enum(CANON_CHANGE_KINDS);
export type CanonChangeKindDto = z.infer<typeof canonChangeKindSchema>;

export const generationStatusSchema = z.enum(GENERATION_STATUSES);
export type GenerationStatusDto = z.infer<typeof generationStatusSchema>;

export const memoryKindSchema = z.enum(MEMORY_KINDS);
export type MemoryKindDto = z.infer<typeof memoryKindSchema>;

export const conversationTitleSchema = z.string().trim().min(1).max(MAX_CONVERSATION_TITLE_LENGTH);
export const sceneSchema = z.string().max(MAX_SCENE_LENGTH);
export const messageContentSchema = z.string().trim().min(1).max(MAX_MESSAGE_CONTENT_LENGTH);
export const authorNameSchema = z.string().trim().min(1).max(MAX_AUTHOR_NAME_LENGTH);
const canonSummarySchema = z.string().trim().min(1).max(MAX_CANON_SUMMARY_LENGTH);

export const conversationSchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  continuityId: entityIdSchema,
  characterId: entityIdSchema,
  storyId: entityIdSchema.nullable(),
  title: conversationTitleSchema,
  scene: sceneSchema,
  status: conversationStatusSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: timestampSchema.nullable(),
  version: versionSchema,
});

export type ConversationDto = z.infer<typeof conversationSchema>;

export const createConversationRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  worldId: entityIdSchema,
  continuityId: entityIdSchema.optional(),
  characterId: entityIdSchema,
  storyId: entityIdSchema.nullable().optional(),
  title: conversationTitleSchema,
  scene: sceneSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateConversationRequest = z.infer<typeof createConversationRequestSchema>;

const CONVERSATION_UPDATE_FIELDS = ["title", "storyId", "scene", "metadata"] as const;

export const updateConversationRequestSchema = z
  .strictObject({
    title: conversationTitleSchema.optional(),
    storyId: entityIdSchema.nullable().optional(),
    scene: sceneSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, CONVERSATION_UPDATE_FIELDS), {
    message: `At least one of ${CONVERSATION_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateConversationRequest = z.infer<typeof updateConversationRequestSchema>;

export const conversationListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  continuityId: entityIdSchema.optional(),
  characterId: entityIdSchema.optional(),
  status: conversationStatusSchema.optional(),
  includeArchived: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type ConversationListQuery = z.infer<typeof conversationListQuerySchema>;

export const conversationListResponseSchema = createPaginatedResponseSchema(conversationSchema);
export type ConversationListResponse = z.infer<typeof conversationListResponseSchema>;

export const messageSchema = z.strictObject({
  id: entityIdSchema,
  conversationId: entityIdSchema,
  sequence: z.number().int().min(1),
  role: messageRoleSchema,
  authorName: authorNameSchema,
  content: messageContentSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
});

export type MessageDto = z.infer<typeof messageSchema>;

export const createMessageRequestSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  authorName: authorNameSchema.optional(),
  content: messageContentSchema,
  metadata: jsonObjectSchema.optional(),
});

export type CreateMessageRequest = z.infer<typeof createMessageRequestSchema>;

const MESSAGE_UPDATE_FIELDS = ["content", "metadata"] as const;

export const updateMessageRequestSchema = z
  .strictObject({
    content: messageContentSchema.optional(),
    metadata: jsonObjectSchema.optional(),
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, MESSAGE_UPDATE_FIELDS), {
    message: `At least one of ${MESSAGE_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateMessageRequest = z.infer<typeof updateMessageRequestSchema>;

export const messageListQuerySchema = paginationQuerySchema.extend({
  order: z.enum(["asc", "desc"]).optional(),
});

export type MessageListQuery = z.infer<typeof messageListQuerySchema>;

export const messageListResponseSchema = createPaginatedResponseSchema(messageSchema);
export type MessageListResponse = z.infer<typeof messageListResponseSchema>;

export const canonChangeSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("update_world_description"),
    description: descriptionSchema,
  }),
  z.strictObject({
    kind: z.literal("update_character_description"),
    characterId: entityIdSchema,
    description: descriptionSchema,
  }),
  z.strictObject({
    kind: z.literal("update_character_status"),
    characterId: entityIdSchema,
    status: z.string().trim().min(1).max(64),
  }),
  z.strictObject({
    kind: z.literal("update_story_description"),
    storyId: entityIdSchema,
    description: descriptionSchema,
  }),
]);

export type CanonChangeDto = z.infer<typeof canonChangeSchema>;

export const canonProposalDraftSchema = z.strictObject({
  summary: canonSummarySchema,
  changes: z.array(canonChangeSchema).min(1).max(MAX_CANON_PROPOSAL_CHANGES),
});

export type CanonProposalDraftDto = z.infer<typeof canonProposalDraftSchema>;

export const canonProposalSchema = z.strictObject({
  id: entityIdSchema,
  conversationId: entityIdSchema,
  worldId: entityIdSchema,
  originContinuityId: entityIdSchema,
  scope: canonScopeSchema,
  messageId: entityIdSchema,
  summary: canonSummarySchema,
  changes: z.array(canonChangeSchema).min(1).max(MAX_CANON_PROPOSAL_CHANGES),
  status: canonProposalStatusSchema,
  createdAt: timestampSchema,
  resolvedAt: timestampSchema.nullable(),
  version: versionSchema,
});

export type CanonProposalDto = z.infer<typeof canonProposalSchema>;

export const canonProposalListQuerySchema = paginationQuerySchema.extend({
  conversationId: entityIdSchema.optional(),
  worldId: entityIdSchema.optional(),
  status: canonProposalStatusSchema.optional(),
});

export type CanonProposalListQuery = z.infer<typeof canonProposalListQuerySchema>;

export const canonProposalListResponseSchema = createPaginatedResponseSchema(canonProposalSchema);
export type CanonProposalListResponse = z.infer<typeof canonProposalListResponseSchema>;

export const resolveCanonProposalRequestSchema = z.strictObject({
  expectedVersion: expectedVersionSchema,
});

export type ResolveCanonProposalRequest = z.infer<typeof resolveCanonProposalRequestSchema>;

export const canonProposalDecisionResponseSchema = z.strictObject({
  proposal: canonProposalSchema,
  appliedChanges: z.array(canonChangeSchema),
});

export type CanonProposalDecisionResponse = z.infer<typeof canonProposalDecisionResponseSchema>;

export const replyResponseSchema = z.strictObject({
  message: messageSchema,
  proposal: canonProposalSchema.nullable(),
});

export type ReplyResponse = z.infer<typeof replyResponseSchema>;

/**
 * Provider-side response contract. It is intentionally tolerant of extra
 * properties because language models may add benign keys; every persisted
 * field is still normalized by the domain before storage.
 */
export const aiReplyPayloadSchema = z.object({
  reply: z.string().trim().min(1).max(MAX_MESSAGE_CONTENT_LENGTH),
  canonProposal: canonProposalDraftSchema.nullable().optional(),
});

export type AiReplyPayload = z.infer<typeof aiReplyPayloadSchema>;

export const aiStatusResponseSchema = z.strictObject({
  configured: z.boolean(),
  provider: z.enum(["openai-compatible", "ollama"]).nullable(),
  model: z.string().min(1).nullable(),
  providerId: entityIdSchema.optional(),
  providerName: z.string().min(1).max(120).optional(),
  providerType: z.enum(["openai", "openai-compatible", "ollama"]).optional(),
  source: z.enum(["stored", "environment"]).optional(),
});

export type AiStatusResponse = z.infer<typeof aiStatusResponseSchema>;

export const aiGenerationSchema = z.strictObject({
  id: entityIdSchema,
  conversationId: entityIdSchema,
  providerId: entityIdSchema.nullable(),
  providerName: z.string().max(120).nullable(),
  providerType: aiProviderTypeSchema.nullable(),
  model: z.string().min(1).max(200),
  transport: z.enum(["stream", "non_stream"]),
  status: generationStatusSchema,
  partialContent: z.string().max(MAX_MEMORY_CONTENT_LENGTH * 4),
  finalMessageId: entityIdSchema.nullable(),
  errorCode: z.string().max(500).nullable(),
  errorMessage: z.string().max(500).nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  finishedAt: timestampSchema.nullable(),
  version: versionSchema,
});

export type AiGenerationDto = z.infer<typeof aiGenerationSchema>;

export const aiGenerationListQuerySchema = paginationQuerySchema;
export type AiGenerationListQuery = z.infer<typeof aiGenerationListQuerySchema>;

export const aiGenerationListResponseSchema = createPaginatedResponseSchema(aiGenerationSchema);
export type AiGenerationListResponse = z.infer<typeof aiGenerationListResponseSchema>;

export const cancelGenerationResponseSchema = z.strictObject({
  generation: aiGenerationSchema,
  message: messageSchema.nullable(),
});
export type CancelGenerationResponse = z.infer<typeof cancelGenerationResponseSchema>;

export const narrativeMemoryRecordSchema = z.strictObject({
  id: entityIdSchema,
  conversationId: entityIdSchema,
  conversationTitle: z.string().min(1),
  worldId: entityIdSchema,
  continuityId: entityIdSchema,
  characterId: entityIdSchema,
  kind: memoryKindSchema,
  content: z.string().min(1).max(MAX_MEMORY_CONTENT_LENGTH),
  keywords: z.array(z.string().max(64)),
  coveredFromSequence: z.number().int().min(1),
  coveredToSequence: z.number().int().min(1),
  messageCount: z.number().int().min(1),
  scope: memoryScopeSchema,
  shared: z.boolean(),
  sharedAt: timestampSchema.nullable(),
  sharingJustification: sharingJustificationSchema,
  experiencedByCharacterId: entityIdSchema,
  rememberedByCharacterId: entityIdSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  version: versionSchema,
  nonCanon: z.literal(true),
});

export type NarrativeMemoryRecordDto = z.infer<typeof narrativeMemoryRecordSchema>;

export const narrativeMemorySchema = narrativeMemoryRecordSchema.extend({
  source: z.enum(["current", "other_conversation", "collective", "inherited"]),
  accessedByCharacterId: entityIdSchema.nullable(),
});

export type NarrativeMemoryDto = z.infer<typeof narrativeMemorySchema>;

export const narrativeMemoryListResponseSchema = createPaginatedResponseSchema(
  narrativeMemoryRecordSchema,
);
export type NarrativeMemoryListResponse = z.infer<typeof narrativeMemoryListResponseSchema>;

export const memoryLayerSchema = z.strictObject({
  currentSummary: narrativeMemorySchema.nullable(),
  retrieved: z.array(narrativeMemorySchema),
  collective: z.array(narrativeMemorySchema),
  policy: z.string(),
  policies: memoryPolicySchema,
  individualMemoryEnabled: z.boolean(),
  collectiveMemoryEnabled: z.boolean(),
  crossConversationRetrievalEnabled: z.boolean(),
});

export const canonLayerSchema = z.strictObject({
  worldDescription: z.string(),
  characterDescription: z.string(),
  characterStatus: z.string().nullable(),
  storyDescription: z.string().nullable(),
  confirmedProposals: z.array(
    z.strictObject({
      id: entityIdSchema,
      summary: z.string(),
      changes: z.array(canonChangeSchema),
      resolvedAt: timestampSchema,
      scope: canonScopeSchema,
      originContinuityId: entityIdSchema,
    }),
  ),
  inheritedCanon: z.array(
    z.strictObject({
      inheritanceId: entityIdSchema,
      sourceContinuityId: entityIdSchema,
      sourceCanonRecordId: entityIdSchema.nullable(),
      snapshot: jsonObjectSchema,
      selectedAt: timestampSchema,
    }),
  ),
});

export const storySceneLayerSchema = z.strictObject({
  conversationTitle: z.string(),
  scene: z.string(),
  story: z
    .strictObject({
      id: entityIdSchema,
      name: z.string(),
      description: z.string(),
      status: z.string(),
    })
    .nullable(),
});

export const inheritedMemoryLayerSchema = z.strictObject({
  items: z.array(
    z.strictObject({
      inheritanceId: entityIdSchema,
      sourceContinuityId: entityIdSchema,
      sourceMemoryId: entityIdSchema.nullable(),
      sourceType: z.string(),
      snapshot: jsonObjectSchema,
      selectedAt: timestampSchema,
    }),
  ),
});

export const narrativeContextSchema = z.strictObject({
  conversationId: entityIdSchema,
  continuityId: entityIdSchema,
  generatedAt: timestampSchema,
  layers: z.strictObject({
    characterIdentity: z.strictObject({
      characterId: entityIdSchema,
      name: z.string(),
      description: z.string(),
      personality: jsonObjectSchema,
      currentState: jsonObjectSchema,
      scenario: z.string(),
      firstMessage: z.string(),
      exampleDialogue: z.string(),
      creatorNotes: z.string(),
      tags: z.array(z.string()),
    }),
    universe: z.strictObject({
      universeId: entityIdSchema,
      name: z.string(),
      description: z.string(),
    }),
    world: z.strictObject({
      worldId: entityIdSchema,
      name: z.string(),
      description: z.string(),
      canonVersion: z.number().int().min(1),
      worldConfiguration: jsonObjectSchema,
    }),
    continuity: z.strictObject({
      id: entityIdSchema,
      worldId: entityIdSchema,
      name: z.string(),
      description: z.string(),
      type: z.string(),
      status: z.string(),
      parentContinuityId: entityIdSchema.nullable(),
      inheritanceMode: z.string(),
      memoryPolicy: memoryPolicySchema,
      canonPolicy: z.strictObject({
        inheritWorldCanon: z.boolean(),
        allowContinuityCanon: z.boolean(),
      }),
    }),
    canon: canonLayerSchema,
    confirmedCanon: canonLayerSchema,
    storyScene: storySceneLayerSchema,
    currentStoryScene: storySceneLayerSchema,
    relevantRelationships: z.array(
      z.strictObject({
        id: entityIdSchema,
        relationshipType: z.string(),
        sourceEntityType: z.string(),
        sourceEntityId: entityIdSchema,
        targetEntityType: z.string(),
        targetEntityId: entityIdSchema,
        directed: z.boolean(),
        attributes: jsonObjectSchema,
      }),
    ),
    inheritedMemory: inheritedMemoryLayerSchema,
    localAndSharedMemory: memoryLayerSchema,
    narrativeMemory: memoryLayerSchema,
    lorebook: z.array(
      z.strictObject({
        id: z.string().min(1).max(160),
        keys: z.array(z.string()),
        content: z.string(),
        constant: z.boolean(),
        priority: z.number().int(),
      }),
    ),
    roleplay: z.strictObject({
      persona: z.strictObject({
        name: z.string(),
        description: z.string(),
      }),
      preset: z.strictObject({
        name: z.string(),
        systemPrompt: z.string(),
        authorNote: z.string(),
      }),
    }),
    recentHistory: z.array(messageSchema),
  }),
  budget: z.strictObject({
    contextWindow: z.number().int().min(1).nullable(),
    estimatedTokens: z.number().int().min(0),
    recentMessageCount: z.number().int().min(0),
    summarizedMessageCount: z.number().int().min(0),
    summaryCoveredThroughSequence: z.number().int().min(1).nullable(),
  }),
  provider: z.strictObject({
    configured: z.boolean(),
    providerId: entityIdSchema.nullable(),
    providerName: z.string().nullable(),
    providerType: aiProviderTypeSchema.nullable(),
    model: z.string().nullable(),
    source: z.enum(["stored", "environment"]).nullable(),
    capabilities: aiProviderCapabilitiesSchema.nullable(),
  }),
});

export type NarrativeContextDto = z.infer<typeof narrativeContextSchema>;

export const replyStreamRequestSchema = z.strictObject({
  content: messageContentSchema.optional(),
});

export type ReplyStreamRequest = z.infer<typeof replyStreamRequestSchema>;

export const replyStreamStartEventSchema = z.strictObject({
  type: z.literal("start"),
  generation: aiGenerationSchema,
  transport: z.enum(["stream", "non_stream"]),
});

export const replyStreamDeltaEventSchema = z.strictObject({
  type: z.literal("delta"),
  generationId: entityIdSchema,
  delta: z.string(),
  content: z.string(),
});

export const replyStreamDoneEventSchema = z.strictObject({
  type: z.literal("done"),
  generation: aiGenerationSchema,
  message: messageSchema,
  proposal: canonProposalSchema.nullable(),
});

export const replyStreamCancelledEventSchema = z.strictObject({
  type: z.literal("cancelled"),
  generation: aiGenerationSchema,
  message: messageSchema.nullable(),
});

export const replyStreamErrorEventSchema = z.strictObject({
  type: z.literal("error"),
  generationId: entityIdSchema.nullable(),
  code: z.string(),
  message: z.string(),
  reason: z.string().nullable(),
});

export const replyStreamEventSchema = z.discriminatedUnion("type", [
  replyStreamStartEventSchema,
  replyStreamDeltaEventSchema,
  replyStreamDoneEventSchema,
  replyStreamCancelledEventSchema,
  replyStreamErrorEventSchema,
]);

export type ReplyStreamEvent = z.infer<typeof replyStreamEventSchema>;

export { nameSchema as conversationNameSchema };

export function conversationMessagesRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/messages`;
}

export function conversationMessageRoute(conversationId: string, messageId: string): string {
  return `${conversationMessagesRoute(conversationId)}/${encodeURIComponent(messageId)}`;
}

export function conversationReplyRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/replies`;
}

export function conversationReplyStreamRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/replies/stream`;
}

export function conversationProposalsRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/proposals`;
}

export function conversationArchiveRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/archive`;
}

export function conversationRestoreRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/restore`;
}

export function conversationContextRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/context`;
}

export function conversationGenerationsRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/generations`;
}

export function conversationCancelGenerationRoute(
  conversationId: string,
  generationId: string,
): string {
  return `${conversationGenerationsRoute(conversationId)}/${encodeURIComponent(generationId)}/cancel`;
}

export function canonProposalConfirmRoute(proposalId: string): string {
  return `${API_PREFIX}/canon-proposals/${encodeURIComponent(proposalId)}/confirm`;
}

export function canonProposalRejectRoute(proposalId: string): string {
  return `${API_PREFIX}/canon-proposals/${encodeURIComponent(proposalId)}/reject`;
}
