import {
  CANON_SCOPE_TYPES,
  CONTINUITY_STATUSES,
  CONTINUITY_TYPES,
  INHERITANCE_MODES,
  INHERITANCE_SOURCE_TYPES,
  MAX_CONTINUITY_NAME_LENGTH,
  MEMORY_SCOPES,
} from "@narrative/domain/values";
import { z } from "zod";
import {
  createPaginatedResponseSchema,
  descriptionSchema,
  entityIdSchema,
  expectedVersionSchema,
  jsonObjectSchema,
  paginationQuerySchema,
  timestampSchema,
  versionSchema,
} from "./primitives.js";
import { API_PREFIX } from "./constants.js";

export {
  CANON_SCOPE_TYPES,
  CONTINUITY_STATUSES,
  CONTINUITY_TYPES,
  INHERITANCE_MODES,
  INHERITANCE_SOURCE_TYPES,
  MEMORY_SCOPES,
} from "@narrative/domain/values";

export const continuityTypeSchema = z.enum(CONTINUITY_TYPES);
export type ContinuityTypeDto = z.infer<typeof continuityTypeSchema>;

export const continuityStatusSchema = z.enum(CONTINUITY_STATUSES);
export type ContinuityStatusDto = z.infer<typeof continuityStatusSchema>;

export const inheritanceModeSchema = z.enum(INHERITANCE_MODES);
export type InheritanceModeDto = z.infer<typeof inheritanceModeSchema>;

export const inheritanceSourceTypeSchema = z.enum(INHERITANCE_SOURCE_TYPES);
export type InheritanceSourceTypeDto = z.infer<typeof inheritanceSourceTypeSchema>;

export const memoryScopeSchema = z.enum(MEMORY_SCOPES);
export type MemoryScopeDto = z.infer<typeof memoryScopeSchema>;

export const canonScopeTypeSchema = z.enum(CANON_SCOPE_TYPES);
export type CanonScopeTypeDto = z.infer<typeof canonScopeTypeSchema>;

export const continuityNameSchema = z.string().trim().min(1).max(MAX_CONTINUITY_NAME_LENGTH);
export const sharingJustificationSchema = z.string().trim().max(1_000).nullable();

export const canonScopeSchema = z.strictObject({
  type: canonScopeTypeSchema,
  worldId: entityIdSchema,
  continuityId: entityIdSchema.nullable(),
});
export type CanonScopeDto = z.infer<typeof canonScopeSchema>;

export const memoryPolicySchema = z.strictObject({
  individualMemory: z.boolean(),
  collectiveMemory: z.boolean(),
  crossConversationRetrieval: z.boolean(),
});
export type MemoryPolicyDto = z.infer<typeof memoryPolicySchema>;

export const memoryPolicyPatchSchema = z.strictObject({
  individualMemory: z.boolean().optional(),
  collectiveMemory: z.boolean().optional(),
  crossConversationRetrieval: z.boolean().optional(),
});
export type MemoryPolicyPatch = z.infer<typeof memoryPolicyPatchSchema>;

export const canonPolicySchema = z.strictObject({
  inheritWorldCanon: z.boolean(),
  allowContinuityCanon: z.boolean(),
});
export type CanonPolicyDto = z.infer<typeof canonPolicySchema>;

export const canonPolicyPatchSchema = z.strictObject({
  inheritWorldCanon: z.boolean().optional(),
  allowContinuityCanon: z.boolean().optional(),
});
export type CanonPolicyPatch = z.infer<typeof canonPolicyPatchSchema>;

export const continuitySchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  name: continuityNameSchema,
  description: descriptionSchema,
  type: continuityTypeSchema,
  status: continuityStatusSchema,
  parentContinuityId: entityIdSchema.nullable(),
  inheritanceMode: inheritanceModeSchema,
  memoryPolicy: memoryPolicySchema,
  canonPolicy: canonPolicySchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: timestampSchema.nullable(),
  version: versionSchema,
});
export type ContinuityDto = z.infer<typeof continuitySchema>;

export const continuityListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  type: continuityTypeSchema.optional(),
  status: continuityStatusSchema.optional(),
  includeArchived: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});
export type ContinuityListQueryDto = z.infer<typeof continuityListQuerySchema>;

export const continuityListResponseSchema = createPaginatedResponseSchema(continuitySchema);
export type ContinuityListResponse = z.infer<typeof continuityListResponseSchema>;

export const createContinuityRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  name: continuityNameSchema,
  description: descriptionSchema.optional(),
  type: z.enum(["alternate", "experimental"]).optional(),
  memoryPolicy: memoryPolicyPatchSchema.optional(),
  canonPolicy: canonPolicyPatchSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});
export type CreateContinuityRequest = z.infer<typeof createContinuityRequestSchema>;

const CONTINUITY_UPDATE_FIELDS = [
  "name",
  "description",
  "status",
  "inheritanceMode",
  "memoryPolicy",
  "canonPolicy",
  "metadata",
] as const;

export const updateContinuityRequestSchema = z
  .strictObject({
    name: continuityNameSchema.optional(),
    description: descriptionSchema.optional(),
    status: continuityStatusSchema.optional(),
    inheritanceMode: inheritanceModeSchema.optional(),
    memoryPolicy: memoryPolicyPatchSchema.optional(),
    canonPolicy: canonPolicyPatchSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => CONTINUITY_UPDATE_FIELDS.some((key) => value[key] !== undefined), {
    message: `At least one of ${CONTINUITY_UPDATE_FIELDS.join(", ")} must be provided`,
  });
export type UpdateContinuityRequest = z.infer<typeof updateContinuityRequestSchema>;

export const patchMemoryPolicyRequestSchema = memoryPolicyPatchSchema
  .extend({ expectedVersion: expectedVersionSchema })
  .refine(
    (value) =>
      value.individualMemory !== undefined ||
      value.collectiveMemory !== undefined ||
      value.crossConversationRetrieval !== undefined,
    { message: "At least one memory policy flag must be provided" },
  );
export type PatchMemoryPolicyRequest = z.infer<typeof patchMemoryPolicyRequestSchema>;

export const inheritanceSelectionSchema = z.strictObject({
  sourceType: inheritanceSourceTypeSchema,
  sourceMemoryId: entityIdSchema.nullable().optional(),
  sourceCanonRecordId: entityIdSchema.nullable().optional(),
});
export type InheritanceSelection = z.infer<typeof inheritanceSelectionSchema>;

export const forkContinuityRequestSchema = z.strictObject({
  name: continuityNameSchema,
  description: descriptionSchema.optional(),
  type: z.enum(["alternate", "experimental"]).optional(),
  memoryPolicy: memoryPolicyPatchSchema.optional(),
  canonPolicy: canonPolicyPatchSchema.optional(),
  selectedBy: z.string().trim().min(1).max(200).optional(),
  selectedItems: z.array(inheritanceSelectionSchema).max(100).optional(),
  metadata: jsonObjectSchema.optional(),
});
export type ForkContinuityRequest = z.infer<typeof forkContinuityRequestSchema>;

export const inheritContinuityRequestSchema = z.strictObject({
  sourceContinuityId: entityIdSchema,
  selectedBy: z.string().trim().min(1).max(200).optional(),
  items: z.array(inheritanceSelectionSchema).min(1).max(100),
});
export type InheritContinuityRequest = z.infer<typeof inheritContinuityRequestSchema>;

export const memoryInheritanceSchema = z.strictObject({
  id: entityIdSchema,
  sourceContinuityId: entityIdSchema,
  targetContinuityId: entityIdSchema,
  sourceMemoryId: entityIdSchema.nullable(),
  sourceCanonRecordId: entityIdSchema.nullable(),
  sourceType: inheritanceSourceTypeSchema,
  inheritedSnapshot: jsonObjectSchema,
  selectedBy: z.string().min(1).max(200),
  selectedAt: timestampSchema,
  createdAt: timestampSchema,
});
export type MemoryInheritanceDto = z.infer<typeof memoryInheritanceSchema>;

export const inheritedMemoriesResponseSchema = z.strictObject({
  continuityId: entityIdSchema,
  items: z.array(memoryInheritanceSchema),
  total: z.number().int().min(0),
});
export type InheritedMemoriesResponse = z.infer<typeof inheritedMemoriesResponseSchema>;

export const forkContinuityResponseSchema = z.strictObject({
  continuity: continuitySchema,
  inheritances: z.array(memoryInheritanceSchema),
});
export type ForkContinuityResponse = z.infer<typeof forkContinuityResponseSchema>;

export const inheritContinuityResponseSchema = z.strictObject({
  targetContinuityId: entityIdSchema,
  inheritances: z.array(memoryInheritanceSchema),
});
export type InheritContinuityResponse = z.infer<typeof inheritContinuityResponseSchema>;

export const inheritableItemSchema = z.strictObject({
  sourceType: inheritanceSourceTypeSchema,
  sourceMemoryId: entityIdSchema.nullable(),
  sourceCanonRecordId: entityIdSchema.nullable(),
  summary: z.string(),
  content: z.string(),
  characterId: entityIdSchema.nullable(),
  conversationId: entityIdSchema.nullable(),
  scope: z.enum(["individual", "collective"]).nullable(),
  shared: z.boolean().nullable(),
  resolvedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  nonCanon: z.boolean(),
});
export type InheritableItemDto = z.infer<typeof inheritableItemSchema>;

export const inheritableItemsResponseSchema = z.strictObject({
  continuityId: entityIdSchema,
  items: z.array(inheritableItemSchema),
});
export type InheritableItemsResponse = z.infer<typeof inheritableItemsResponseSchema>;

export const continuityLineageResponseSchema = z.strictObject({
  continuity: continuitySchema,
  ancestors: z.array(continuitySchema),
  descendants: z.array(continuitySchema),
});
export type ContinuityLineageResponse = z.infer<typeof continuityLineageResponseSchema>;

export const continuityMemoryListQuerySchema = paginationQuerySchema.extend({
  characterId: entityIdSchema.optional(),
  conversationId: entityIdSchema.optional(),
  scope: memoryScopeSchema.optional(),
  shared: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});
export type ContinuityMemoryListQuery = z.infer<typeof continuityMemoryListQuerySchema>;

export const createContinuityMemoryRequestSchema = z.strictObject({
  conversationId: entityIdSchema,
  characterId: entityIdSchema,
  content: z.string().trim().min(1).max(6_000),
  keywords: z.array(z.string().max(64)).max(64).optional(),
  coveredFromSequence: z.number().int().min(1),
  coveredToSequence: z.number().int().min(1),
  messageCount: z.number().int().min(1),
  scope: memoryScopeSchema.optional(),
  shared: z.boolean().optional(),
  sharingJustification: sharingJustificationSchema.optional(),
  experiencedByCharacterId: entityIdSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});
export type CreateContinuityMemoryRequest = z.infer<typeof createContinuityMemoryRequestSchema>;

export const updateMemorySharingRequestSchema = z.strictObject({
  shared: z.boolean(),
  justification: sharingJustificationSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});
export type UpdateMemorySharingRequest = z.infer<typeof updateMemorySharingRequestSchema>;

export function worldContinuitiesRoute(worldId: string): string {
  return `${API_PREFIX}/worlds/${encodeURIComponent(worldId)}/continuities`;
}

export function continuityRoute(continuityId: string): string {
  return `${API_PREFIX}/continuities/${encodeURIComponent(continuityId)}`;
}

export function continuityForkRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/fork`;
}

export function continuityLineageRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/lineage`;
}

export function continuityMemoriesRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/memories`;
}

export function continuityMemoryPolicyRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/memory-policy`;
}

export function continuityInheritableItemsRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/inheritable-items`;
}

export function continuityInheritRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/inherit`;
}

export function continuityInheritedMemoriesRoute(continuityId: string): string {
  return `${continuityRoute(continuityId)}/inherited-memories`;
}

export function memoryRoute(memoryId: string): string {
  return `${API_PREFIX}/memories/${encodeURIComponent(memoryId)}`;
}

export function memorySharingRoute(memoryId: string): string {
  return `${memoryRoute(memoryId)}/sharing`;
}
