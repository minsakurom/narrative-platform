import { z } from "zod";
import {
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

export const universeSchema = z.strictObject({
  id: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: nullableTimestampSchema,
  version: versionSchema,
});

export type UniverseDto = z.infer<typeof universeSchema>;

export const createUniverseRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  name: nameSchema,
  description: descriptionSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateUniverseRequest = z.infer<typeof createUniverseRequestSchema>;

const UNIVERSE_UPDATE_FIELDS = ["name", "description", "metadata"] as const;

export const updateUniverseRequestSchema = z
  .strictObject({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, UNIVERSE_UPDATE_FIELDS), {
    message: `At least one of ${UNIVERSE_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateUniverseRequest = z.infer<typeof updateUniverseRequestSchema>;

export const universeListQuerySchema = paginationQuerySchema.extend({
  includeArchived: includeArchivedQuerySchema.optional(),
});

export type UniverseListQuery = z.infer<typeof universeListQuerySchema>;

export const universeListResponseSchema = createPaginatedResponseSchema(universeSchema);

export type UniverseListResponse = z.infer<typeof universeListResponseSchema>;
