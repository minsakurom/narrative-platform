import { STORY_STATUSES } from "@narrative/domain/values";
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

export const storyStatusSchema = z.enum(STORY_STATUSES);
export type StoryStatusDto = z.infer<typeof storyStatusSchema>;

export const storySchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema,
  status: storyStatusSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  version: versionSchema,
});

export type StoryDto = z.infer<typeof storySchema>;

export const createStoryRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  worldId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema.optional(),
  status: storyStatusSchema
    .refine((status) => status !== "archived", {
      message: "A story cannot be created with archived status",
    })
    .optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateStoryRequest = z.infer<typeof createStoryRequestSchema>;

const STORY_UPDATE_FIELDS = ["name", "description", "status", "metadata"] as const;

export const updateStoryRequestSchema = z
  .strictObject({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    status: storyStatusSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, STORY_UPDATE_FIELDS), {
    message: `At least one of ${STORY_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateStoryRequest = z.infer<typeof updateStoryRequestSchema>;

export const storyListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  status: storyStatusSchema.optional(),
});

export type StoryListQuery = z.infer<typeof storyListQuerySchema>;

export const storyListResponseSchema = createPaginatedResponseSchema(storySchema);

export type StoryListResponse = z.infer<typeof storyListResponseSchema>;
