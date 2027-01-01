import { type Clock, readClock, systemClock } from "./clock.js";
import { createCanonScope, type CanonScope } from "./continuity.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  CANON_PROPOSAL_STATUSES,
  CONVERSATION_STATUSES,
  MAX_AUTHOR_NAME_LENGTH,
  MAX_CANON_PROPOSAL_CHANGES,
  MAX_CANON_SUMMARY_LENGTH,
  MAX_CONVERSATION_TITLE_LENGTH,
  MAX_MESSAGE_CONTENT_LENGTH,
  MAX_SCENE_LENGTH,
  MESSAGE_ROLES,
  type CanonChangeKind,
  type CanonProposalStatus,
  type ConversationStatus,
  type MessageRole,
} from "./values.js";
import {
  assertExpectedVersion,
  assertString,
  assertUpdateFields,
  assertVersionMatches,
  normalizeDescription,
  validationError,
} from "./validation.js";

export { CANON_PROPOSAL_STATUSES, CONVERSATION_STATUSES, MESSAGE_ROLES };
export type { CanonChangeKind, CanonProposalStatus, ConversationStatus, MessageRole };

export interface Conversation {
  readonly id: string;
  readonly worldId: string;
  readonly continuityId: string;
  readonly characterId: string;
  readonly storyId: string | null;
  readonly title: string;
  readonly scene: string;
  readonly status: ConversationStatus;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateConversationInput {
  readonly id?: string;
  readonly worldId: string;
  readonly continuityId?: string;
  readonly characterId: string;
  readonly storyId?: string | null;
  readonly title: string;
  readonly scene?: string;
  readonly metadata?: JsonObject;
}

export interface UpdateConversationInput {
  readonly title?: string;
  readonly storyId?: string | null;
  readonly scene?: string;
  readonly metadata?: JsonObject;
  readonly expectedVersion?: number;
}

export interface Message {
  readonly id: string;
  readonly conversationId: string;
  readonly sequence: number;
  readonly role: MessageRole;
  readonly authorName: string;
  readonly content: string;
  readonly metadata: JsonObject;
  readonly createdAt: string;
}

export interface CreateMessageInput {
  readonly id?: string;
  readonly conversationId: string;
  readonly role: MessageRole;
  readonly authorName?: string;
  readonly content: string;
  readonly metadata?: JsonObject;
}

export interface UpdateMessageInput {
  readonly content?: string;
  readonly metadata?: JsonObject;
}

export type CanonChange =
  | {
      readonly kind: "update_world_description";
      readonly description: string;
    }
  | {
      readonly kind: "update_character_description";
      readonly characterId: string;
      readonly description: string;
    }
  | {
      readonly kind: "update_character_status";
      readonly characterId: string;
      readonly status: string;
    }
  | {
      readonly kind: "update_story_description";
      readonly storyId: string;
      readonly description: string;
    };

export interface CanonProposalDraft {
  readonly summary: string;
  readonly changes: readonly CanonChange[];
}

export interface CanonProposal {
  readonly id: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly originContinuityId: string;
  readonly scope: CanonScope;
  readonly messageId: string;
  readonly summary: string;
  readonly changes: readonly CanonChange[];
  readonly status: CanonProposalStatus;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
  readonly version: number;
}

export interface CreateCanonProposalInput extends CanonProposalDraft {
  readonly id?: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly messageId: string;
  readonly originContinuityId?: string;
  readonly scope?: {
    readonly type: "world" | "continuity";
    readonly worldId?: string;
    readonly continuityId?: string | null;
  };
}

const CONVERSATION_UPDATE_FIELDS = ["title", "storyId", "scene", "metadata"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeConversationStatus(value: unknown): ConversationStatus {
  if (typeof value === "string" && (CONVERSATION_STATUSES as readonly string[]).includes(value)) {
    return value as ConversationStatus;
  }
  throw validationError(`status must be one of: ${CONVERSATION_STATUSES.join(", ")}`, {
    field: "status",
  });
}

function normalizeMessageRole(value: unknown): MessageRole {
  if (typeof value === "string" && (MESSAGE_ROLES as readonly string[]).includes(value)) {
    return value as MessageRole;
  }
  throw validationError(`role must be one of: ${MESSAGE_ROLES.join(", ")}`, { field: "role" });
}

function normalizeConversationTitle(value: unknown): string {
  return assertString(value, "title", {
    minLength: 1,
    maxLength: MAX_CONVERSATION_TITLE_LENGTH,
    trim: true,
  });
}

function normalizeScene(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw validationError("scene must be a string", { field: "scene" });
  }
  return assertString(value.trim(), "scene", {
    minLength: 0,
    maxLength: MAX_SCENE_LENGTH,
  });
}

function normalizeMessageContent(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError("content must be a string", { field: "content" });
  }
  return assertString(value.trim(), "content", {
    minLength: 1,
    maxLength: MAX_MESSAGE_CONTENT_LENGTH,
  });
}

function defaultAuthorName(role: MessageRole): string {
  switch (role) {
    case "user":
      return "You";
    case "assistant":
      return "Assistant";
    case "system":
      return "System";
  }
}

function normalizeAuthorName(value: unknown, role: MessageRole): string {
  if (value === undefined || value === null) {
    return defaultAuthorName(role);
  }
  return assertString(value, "authorName", {
    minLength: 1,
    maxLength: MAX_AUTHOR_NAME_LENGTH,
    trim: true,
  });
}

export function normalizeCanonChange(value: unknown, field = "change"): CanonChange {
  if (!isRecord(value)) {
    throw validationError(`${field} must be an object`, { field });
  }
  const kind = value.kind;
  if (typeof kind !== "string") {
    throw validationError(`${field}.kind is required`, { field: `${field}.kind` });
  }
  switch (kind) {
    case "update_world_description":
      return {
        kind,
        description: normalizeDescription(value.description, `${field}.description`),
      };
    case "update_character_description":
      return {
        kind,
        characterId: assertEntityId(value.characterId, `${field}.characterId`),
        description: normalizeDescription(value.description, `${field}.description`),
      };
    case "update_character_status":
      return {
        kind,
        characterId: assertEntityId(value.characterId, `${field}.characterId`),
        status: assertString(value.status, `${field}.status`, {
          minLength: 1,
          maxLength: 64,
          trim: true,
        }),
      };
    case "update_story_description":
      return {
        kind,
        storyId: assertEntityId(value.storyId, `${field}.storyId`),
        description: normalizeDescription(value.description, `${field}.description`),
      };
    default:
      throw validationError(
        `${field}.kind must be one of: update_world_description, update_character_description, update_character_status, update_story_description`,
        { field: `${field}.kind` },
      );
  }
}

export function normalizeCanonChanges(value: unknown, field = "changes"): readonly CanonChange[] {
  if (!Array.isArray(value)) {
    throw validationError(`${field} must be an array`, { field });
  }
  if (value.length === 0 || value.length > MAX_CANON_PROPOSAL_CHANGES) {
    throw validationError(
      `${field} must contain between 1 and ${MAX_CANON_PROPOSAL_CHANGES} items`,
      { field },
    );
  }
  return value.map((item, index) => normalizeCanonChange(item, `${field}.${index}`));
}

export function normalizeCanonDraft(value: unknown, field = "proposal"): CanonProposalDraft {
  if (!isRecord(value)) {
    throw validationError(`${field} must be an object`, { field });
  }
  return {
    summary: assertString(value.summary, `${field}.summary`, {
      minLength: 1,
      maxLength: MAX_CANON_SUMMARY_LENGTH,
      trim: true,
    }),
    changes: normalizeCanonChanges(value.changes, `${field}.changes`),
  };
}

export function createConversation(
  input: CreateConversationInput,
  clock: Clock = systemClock,
): Conversation {
  const now = readClock(clock);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    continuityId:
      input.continuityId === undefined
        ? generateEntityId()
        : assertEntityId(input.continuityId, "continuityId"),
    characterId: assertEntityId(input.characterId, "characterId"),
    storyId:
      input.storyId === undefined || input.storyId === null
        ? null
        : assertEntityId(input.storyId, "storyId"),
    title: normalizeConversationTitle(input.title),
    scene: normalizeScene(input.scene),
    status: "active",
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function assertConversationActive(
  conversation: Pick<Conversation, "status" | "archivedAt">,
): void {
  if (conversation.status === "archived" || conversation.archivedAt !== null) {
    throw new DomainError(
      "INVALID_TRANSITION",
      "Conversation is archived and cannot accept changes",
      { details: { status: conversation.status, archivedAt: conversation.archivedAt } },
    );
  }
}

export function updateConversation(
  conversation: Conversation,
  update: UpdateConversationInput,
  clock: Clock = systemClock,
): Conversation {
  assertConversationActive(conversation);
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Conversation", conversation.version, expectedVersion);
  assertUpdateFields(update, "Conversation", CONVERSATION_UPDATE_FIELDS);

  return {
    ...conversation,
    title:
      update.title !== undefined ? normalizeConversationTitle(update.title) : conversation.title,
    storyId:
      update.storyId !== undefined
        ? update.storyId === null
          ? null
          : assertEntityId(update.storyId, "storyId")
        : conversation.storyId,
    scene: update.scene !== undefined ? normalizeScene(update.scene) : conversation.scene,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : conversation.metadata,
    modifiedAt: readClock(clock),
    version: conversation.version + 1,
  };
}

export function archiveConversation(
  conversation: Conversation,
  clock: Clock = systemClock,
): Conversation {
  if (conversation.status === "archived") {
    return conversation;
  }
  const now = readClock(clock);
  return {
    ...conversation,
    status: "archived",
    archivedAt: now,
    modifiedAt: now,
    version: conversation.version + 1,
  };
}

export function restoreConversation(
  conversation: Conversation,
  clock: Clock = systemClock,
): Conversation {
  if (conversation.status === "active" && conversation.archivedAt === null) {
    return conversation;
  }
  const now = readClock(clock);
  return {
    ...conversation,
    status: "active",
    archivedAt: null,
    modifiedAt: now,
    version: conversation.version + 1,
  };
}

export function createMessage(
  input: CreateMessageInput,
  sequence: number,
  clock: Clock = systemClock,
): Message {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw validationError("sequence must be a positive integer", { field: "sequence" });
  }
  const role = normalizeMessageRole(input.role);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    conversationId: assertEntityId(input.conversationId, "conversationId"),
    sequence,
    role,
    authorName: normalizeAuthorName(input.authorName, role),
    content: normalizeMessageContent(input.content),
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: readClock(clock),
  };
}

export function updateMessage(message: Message, update: UpdateMessageInput): Message {
  const hasContent = update.content !== undefined;
  const hasMetadata = update.metadata !== undefined;
  if (!hasContent && !hasMetadata) {
    throw validationError("At least one of content or metadata must be provided", {
      field: "update",
    });
  }
  return {
    ...message,
    content: hasContent ? normalizeMessageContent(update.content) : message.content,
    metadata: hasMetadata ? normalizeJsonObject(update.metadata, "metadata") : message.metadata,
  };
}

export function createCanonProposal(
  input: CreateCanonProposalInput,
  clock: Clock = systemClock,
): CanonProposal {
  const now = readClock(clock);
  const worldId = assertEntityId(input.worldId, "worldId");
  const draft = normalizeCanonDraft({
    summary: input.summary,
    changes: input.changes,
  });
  const scope = createCanonScope({
    type: input.scope?.type ?? "world",
    worldId: input.scope?.worldId ?? worldId,
    continuityId: input.scope?.continuityId ?? null,
  });
  if (scope.worldId !== worldId) {
    throw validationError("Canon proposal scope world must match proposal world", {
      field: "scope.worldId",
    });
  }
  const originContinuityId =
    input.originContinuityId !== undefined
      ? assertEntityId(input.originContinuityId, "originContinuityId")
      : (scope.continuityId ?? worldId);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    conversationId: assertEntityId(input.conversationId, "conversationId"),
    worldId,
    originContinuityId,
    scope,
    messageId: assertEntityId(input.messageId, "messageId"),
    summary: draft.summary,
    changes: draft.changes,
    status: "pending",
    createdAt: now,
    resolvedAt: null,
    version: 1,
  };
}

export function resolveCanonProposal(
  proposal: CanonProposal,
  target: "confirmed" | "rejected",
  clock: Clock = systemClock,
  expectedVersion?: number,
): CanonProposal {
  if (target !== "confirmed" && target !== "rejected") {
    throw validationError("target must be confirmed or rejected", { field: "target" });
  }
  const expected = assertExpectedVersion(expectedVersion);
  assertVersionMatches("CanonProposal", proposal.version, expected);
  if (proposal.status !== "pending") {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Canon proposal is already ${proposal.status} and cannot be resolved again`,
      { details: { status: proposal.status } },
    );
  }
  const now = readClock(clock);
  return {
    ...proposal,
    status: target,
    resolvedAt: now,
    version: proposal.version + 1,
  };
}

export { normalizeConversationStatus, normalizeMessageRole };
