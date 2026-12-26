import { LOCATION_TYPES } from "@narrative/domain/values";
import { z } from "zod";
import {
  createPaginatedResponseSchema,
  descriptionSchema,
  entityIdSchema,
  hasAtLeastOneDefinedKey,
  includeArchivedQuerySchema,
  jsonObjectSchema,
  nameSchema,
  nullableEntityIdSchema,
  nullableTimestampSchema,
  paginationQuerySchema,
  timestampSchema,
} from "./primitives.js";

export const locationTypeSchema = z.enum(LOCATION_TYPES);
export type LocationTypeDto = z.infer<typeof locationTypeSchema>;

export const locationSchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema,
  locationType: locationTypeSchema,
  parentId: nullableEntityIdSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: nullableTimestampSchema,
  version: z.number().int().min(1),
});

export type LocationDto = z.infer<typeof locationSchema>;

export const createLocationRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  worldId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema.optional(),
  locationType: locationTypeSchema,
  parentId: nullableEntityIdSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateLocationRequest = z.infer<typeof createLocationRequestSchema>;

const LOCATION_UPDATE_FIELDS = [
  "name",
  "description",
  "locationType",
  "parentId",
  "metadata",
] as const;

export const updateLocationRequestSchema = z
  .strictObject({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    locationType: locationTypeSchema.optional(),
    parentId: nullableEntityIdSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: z.number().int().min(1),
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, LOCATION_UPDATE_FIELDS), {
    message: `At least one of ${LOCATION_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateLocationRequest = z.infer<typeof updateLocationRequestSchema>;

export const locationListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  includeArchived: includeArchivedQuerySchema.optional(),
});

export type LocationListQuery = z.infer<typeof locationListQuerySchema>;

export const locationListResponseSchema = createPaginatedResponseSchema(locationSchema);

export type LocationListResponse = z.infer<typeof locationListResponseSchema>;
