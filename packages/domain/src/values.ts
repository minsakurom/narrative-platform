/**
 * Pure domain value sets and limits. This module has no runtime dependencies
 * and is re-exported as `@narrative/domain/values` so transport contracts and
 * clients can reuse the same enumerations without bundling domain behavior.
 */

export type JsonPrimitive = string | number | boolean | null;
export type JsonArray = readonly JsonValue[];
export interface JsonObject {
  readonly [key: string]: JsonValue;
}
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export const ENTITY_TYPES = [
  "universe",
  "world",
  "character",
  "location",
  "relationship",
  "story",
  "session",
  "event",
] as const;

export type EntityType = (typeof ENTITY_TYPES)[number];

export const RELATIONSHIP_TYPES = ["ally", "rival", "family", "mentor", "knows", "self"] as const;

export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export interface RelationshipTypeDefinition {
  readonly type: RelationshipType;
  readonly description: string;
  readonly directed: boolean;
  readonly allowedSourceTypes: readonly EntityType[];
  readonly allowedTargetTypes: readonly EntityType[];
  readonly allowsSelfReference: boolean;
}

/**
 * Relationship type registry. Adding support for new endpoint entity types or
 * relationship semantics is an additive change here; the storage columns are
 * already polymorphic (`source_entity_type`, `target_entity_type`).
 */
export const RELATIONSHIP_TYPE_DEFINITIONS: Readonly<
  Record<RelationshipType, RelationshipTypeDefinition>
> = {
  ally: {
    type: "ally",
    description: "A symmetric alliance between two characters.",
    directed: false,
    allowedSourceTypes: ["character"],
    allowedTargetTypes: ["character"],
    allowsSelfReference: false,
  },
  rival: {
    type: "rival",
    description: "A symmetric rivalry between two characters.",
    directed: false,
    allowedSourceTypes: ["character"],
    allowedTargetTypes: ["character"],
    allowsSelfReference: false,
  },
  family: {
    type: "family",
    description: "A symmetric family relationship between two characters.",
    directed: false,
    allowedSourceTypes: ["character"],
    allowedTargetTypes: ["character"],
    allowsSelfReference: false,
  },
  mentor: {
    type: "mentor",
    description: "A directed mentorship from the source character to the target character.",
    directed: true,
    allowedSourceTypes: ["character"],
    allowedTargetTypes: ["character"],
    allowsSelfReference: false,
  },
  knows: {
    type: "knows",
    description: "A directed acquaintanceship from the source character to the target character.",
    directed: true,
    allowedSourceTypes: ["character"],
    allowedTargetTypes: ["character"],
    allowsSelfReference: false,
  },
  self: {
    type: "self",
    description:
      "An explicit self-relationship permitted between a character and itself (e.g. self-reflection).",
    directed: false,
    allowedSourceTypes: ["character"],
    allowedTargetTypes: ["character"],
    allowsSelfReference: true,
  },
};

export const LOCATION_TYPES = [
  "region",
  "settlement",
  "building",
  "room",
  "landmark",
  "other",
] as const;

export type LocationType = (typeof LOCATION_TYPES)[number];

export const STORY_STATUSES = ["draft", "in_progress", "completed", "archived"] as const;

export type StoryStatus = (typeof STORY_STATUSES)[number];

export const SESSION_STATUSES = ["Created", "Active", "Paused", "Completed", "Archived"] as const;

export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SESSION_TRANSITIONS: Readonly<Record<SessionStatus, readonly SessionStatus[]>> = {
  Created: ["Active", "Archived"],
  Active: ["Paused", "Completed", "Archived"],
  Paused: ["Active", "Completed", "Archived"],
  Completed: ["Archived"],
  Archived: [],
};

export const EVENT_SCHEMA_VERSION = 1;
/** Upper bound of the 32-bit aggregate event sequence stored by adapters. */
export const MAX_EVENT_SEQUENCE = 2_147_483_647;

/** Canonical UUID shape accepted for every entity identifier. */
export const ENTITY_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const MAX_NAME_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 10_000;
export const MAX_LIST_ITEMS = 100;
export const MAX_LIST_ITEM_LENGTH = 200;
export const MAX_CANON_VERSION = 1_000_000;
export const MAX_SCHEMA_VERSION = 1_000;
export const MAX_PERSONALITY_LIST_ITEMS = 50;
export const MAX_CONDITIONS = 50;

export const CONVERSATION_STATUSES = ["active", "archived"] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const MESSAGE_ROLES = ["user", "assistant", "system"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

export const CANON_PROPOSAL_STATUSES = ["pending", "confirmed", "rejected"] as const;
export type CanonProposalStatus = (typeof CANON_PROPOSAL_STATUSES)[number];

export const CANON_CHANGE_KINDS = [
  "update_world_description",
  "update_character_description",
  "update_character_status",
  "update_story_description",
] as const;
export type CanonChangeKind = (typeof CANON_CHANGE_KINDS)[number];

export const MAX_CONVERSATION_TITLE_LENGTH = 200;
export const MAX_SCENE_LENGTH = 4_000;
export const MAX_MESSAGE_CONTENT_LENGTH = 16_000;
export const MAX_AUTHOR_NAME_LENGTH = 200;
export const MAX_CANON_SUMMARY_LENGTH = 1_000;
export const MAX_CANON_PROPOSAL_CHANGES = 10;
export const MAX_MESSAGE_SEQUENCE = 2_147_483_647;

export const AI_PROVIDER_TYPES = ["openai", "openai-compatible", "ollama"] as const;
export type AiProviderTypeValue = (typeof AI_PROVIDER_TYPES)[number];
export const MIN_AI_TEMPERATURE = 0;
export const MAX_AI_TEMPERATURE = 2;
export const MIN_AI_MAX_TOKENS = 64;
export const MAX_AI_MAX_TOKENS = 32_768;
export const MIN_AI_TOP_P = 0;
export const MAX_AI_TOP_P = 1;
export const MIN_AI_CONTEXT_WINDOW = 256;
export const MAX_AI_CONTEXT_WINDOW = 10_000_000;
export const MAX_AI_TEST_MESSAGE_LENGTH = 500;
export const MAX_AI_DISCOVERED_MODELS = 500;

/** Lifecycle of one AI reply generation (streaming or non-streaming). */
export const GENERATION_STATUSES = [
  "pending",
  "streaming",
  "completed",
  "cancelled",
  "failed",
  "interrupted",
] as const;
export type GenerationStatus = (typeof GENERATION_STATUSES)[number];

export const MEMORY_KINDS = ["conversation_summary"] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];
export const MAX_MEMORY_CONTENT_LENGTH = 6_000;
export const MAX_MEMORY_KEYWORDS = 64;
export const MAX_MEMORY_KEYWORD_LENGTH = 64;

/** Narrative continuity (Phase 2.2). A world has exactly one `main` continuity. */
export const CONTINUITY_TYPES = ["main", "alternate", "experimental"] as const;
export type ContinuityType = (typeof CONTINUITY_TYPES)[number];
export const CONTINUITY_STATUSES = ["active", "archived"] as const;
export type ContinuityStatus = (typeof CONTINUITY_STATUSES)[number];
export const INHERITANCE_MODES = ["isolated", "selected_snapshot"] as const;
export type InheritanceMode = (typeof INHERITANCE_MODES)[number];
export const MAX_CONTINUITY_NAME_LENGTH = 200;
export const MAX_INHERITANCE_SELECTED_BY_LENGTH = 200;

/** Memory modality and collective sharing. */
export const MEMORY_SCOPES = ["individual", "collective"] as const;
export type MemoryScope = (typeof MEMORY_SCOPES)[number];

/** Multi-level canon scope. */
export const CANON_SCOPE_TYPES = ["world", "continuity"] as const;
export type CanonScopeType = (typeof CANON_SCOPE_TYPES)[number];

/** Selectable kinds of elements for explicit continuity inheritance. */
export const INHERITANCE_SOURCE_TYPES = [
  "individual_memory",
  "collective_memory",
  "canon_event",
] as const;
export type InheritanceSourceType = (typeof INHERITANCE_SOURCE_TYPES)[number];
