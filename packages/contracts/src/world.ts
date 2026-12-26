import { z } from "zod";
import {
  canonVersionSchema,
  createPaginatedResponseSchema,
  descriptionSchema,
  entityIdSchema,
  expectedVersionSchema,
  hasAtLeastOneDefinedKey,
  includeArchivedQuerySchema,
  jsonObjectSchema,
  nameSchema,
  nullableTimestampSchema,
  paginationQuerySchema,
  timestampSchema,
  versionSchema,
} from "./primitives.js";

export const worldSchema = z.strictObject({
  id: entityIdSchema,
  universeId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema,
  canonVersion: canonVersionSchema,
  worldConfiguration: jsonObjectSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: nullableTimestampSchema,
  version: versionSchema,
});

export type WorldDto = z.infer<typeof worldSchema>;

export const createWorldRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  universeId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema.optional(),
  canonVersion: canonVersionSchema.optional(),
  worldConfiguration: jsonObjectSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateWorldRequest = z.infer<typeof createWorldRequestSchema>;

const WORLD_UPDATE_FIELDS = [
  "name",
  "description",
  "canonVersion",
  "worldConfiguration",
  "metadata",
] as const;

export const updateWorldRequestSchema = z
  .strictObject({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    canonVersion: canonVersionSchema.optional(),
    worldConfiguration: jsonObjectSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, WORLD_UPDATE_FIELDS), {
    message: `At least one of ${WORLD_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateWorldRequest = z.infer<typeof updateWorldRequestSchema>;

export const worldListQuerySchema = paginationQuerySchema.extend({
  universeId: entityIdSchema.optional(),
  includeArchived: includeArchivedQuerySchema.optional(),
});

export type WorldListQuery = z.infer<typeof worldListQuerySchema>;

export const worldListResponseSchema = createPaginatedResponseSchema(worldSchema);

export type WorldListResponse = z.infer<typeof worldListResponseSchema>;
