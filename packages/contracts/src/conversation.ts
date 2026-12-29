import {
  CANON_CHANGE_KINDS,
  CANON_PROPOSAL_STATUSES,
  CONVERSATION_STATUSES,
  MAX_AUTHOR_NAME_LENGTH,
  MAX_CANON_PROPOSAL_CHANGES,
  MAX_CANON_SUMMARY_LENGTH,
  MAX_CONVERSATION_TITLE_LENGTH,
  MAX_MESSAGE_CONTENT_LENGTH,
  MAX_SCENE_LENGTH,
  MESSAGE_ROLES,
} from "@narrative/domain/values";
import { z } from "zod";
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

export {
  CANON_CHANGE_KINDS,
  CANON_PROPOSAL_STATUSES,
  CONVERSATION_STATUSES,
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

export const conversationTitleSchema = z.string().trim().min(1).max(MAX_CONVERSATION_TITLE_LENGTH);
export const sceneSchema = z.string().max(MAX_SCENE_LENGTH);
export const messageContentSchema = z.string().trim().min(1).max(MAX_MESSAGE_CONTENT_LENGTH);
export const authorNameSchema = z.string().trim().min(1).max(MAX_AUTHOR_NAME_LENGTH);
const canonSummarySchema = z.string().trim().min(1).max(MAX_CANON_SUMMARY_LENGTH);

export const conversationSchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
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

export { nameSchema as conversationNameSchema };

export function conversationMessagesRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/messages`;
}

export function conversationReplyRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/replies`;
}

export function conversationProposalsRoute(conversationId: string): string {
  return `${API_PREFIX}/conversations/${encodeURIComponent(conversationId)}/proposals`;
}

export function canonProposalConfirmRoute(proposalId: string): string {
  return `${API_PREFIX}/canon-proposals/${encodeURIComponent(proposalId)}/confirm`;
}

export function canonProposalRejectRoute(proposalId: string): string {
  return `${API_PREFIX}/canon-proposals/${encodeURIComponent(proposalId)}/reject`;
}
