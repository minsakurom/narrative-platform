import { RELATIONSHIP_TYPES } from "@narrative/domain/values";
import { z } from "zod";
import {
  createPaginatedResponseSchema,
  entityIdSchema,
  entityTypeSchema,
  hasAtLeastOneDefinedKey,
  includeArchivedQuerySchema,
  jsonObjectSchema,
  nullableTimestampSchema,
  paginationQuerySchema,
  timestampSchema,
} from "./primitives.js";

export const relationshipTypeSchema = z.enum(RELATIONSHIP_TYPES);
export type RelationshipTypeDto = z.infer<typeof relationshipTypeSchema>;

export const relationshipSchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  sourceEntityType: entityTypeSchema,
  sourceEntityId: entityIdSchema,
  targetEntityType: entityTypeSchema,
  targetEntityId: entityIdSchema,
  relationshipType: relationshipTypeSchema,
  directed: z.boolean(),
  attributes: jsonObjectSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: nullableTimestampSchema,
  version: z.number().int().min(1),
});

export type RelationshipDto = z.infer<typeof relationshipSchema>;

export const createRelationshipRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  worldId: entityIdSchema,
  relationshipType: relationshipTypeSchema,
  sourceEntityType: entityTypeSchema.optional(),
  sourceEntityId: entityIdSchema,
  targetEntityType: entityTypeSchema.optional(),
  targetEntityId: entityIdSchema,
  attributes: jsonObjectSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateRelationshipRequest = z.infer<typeof createRelationshipRequestSchema>;

const RELATIONSHIP_UPDATE_FIELDS = ["attributes", "metadata"] as const;

export const updateRelationshipRequestSchema = z
  .strictObject({
    attributes: jsonObjectSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: z.number().int().min(1),
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, RELATIONSHIP_UPDATE_FIELDS), {
    message: `At least one of ${RELATIONSHIP_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateRelationshipRequest = z.infer<typeof updateRelationshipRequestSchema>;

export const relationshipListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  includeArchived: includeArchivedQuerySchema.optional(),
});

export type RelationshipListQuery = z.infer<typeof relationshipListQuerySchema>;

export const relationshipListResponseSchema = createPaginatedResponseSchema(relationshipSchema);

export type RelationshipListResponse = z.infer<typeof relationshipListResponseSchema>;
