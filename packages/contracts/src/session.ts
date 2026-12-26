import { SESSION_STATUSES } from "@narrative/domain/values";
import { z } from "zod";
import {
  createPaginatedResponseSchema,
  entityIdSchema,
  expectedVersionSchema,
  hasAtLeastOneDefinedKey,
  jsonObjectSchema,
  nullableTimestampSchema,
  paginationQuerySchema,
  timestampSchema,
  versionSchema,
} from "./primitives.js";

export const sessionStatusSchema = z.enum(SESSION_STATUSES);
export type SessionStatusDto = z.infer<typeof sessionStatusSchema>;

export const sessionSchema = z.strictObject({
  id: entityIdSchema,
  storyId: entityIdSchema,
  worldId: entityIdSchema,
  status: sessionStatusSchema,
  config: jsonObjectSchema,
  currentState: jsonObjectSchema,
  createdAt: timestampSchema,
  startedAt: nullableTimestampSchema,
  modifiedAt: timestampSchema,
  version: versionSchema,
});

export type SessionDto = z.infer<typeof sessionSchema>;

export const createSessionRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  storyId: entityIdSchema,
  worldId: entityIdSchema,
  config: jsonObjectSchema.optional(),
  currentState: jsonObjectSchema.optional(),
});

export type CreateSessionRequest = z.infer<typeof createSessionRequestSchema>;

const SESSION_UPDATE_FIELDS = ["config", "currentState"] as const;

export const updateSessionRequestSchema = z
  .strictObject({
    config: jsonObjectSchema.optional(),
    currentState: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, SESSION_UPDATE_FIELDS), {
    message: `At least one of ${SESSION_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateSessionRequest = z.infer<typeof updateSessionRequestSchema>;

export const transitionSessionRequestSchema = z.strictObject({
  status: sessionStatusSchema,
  expectedVersion: expectedVersionSchema,
});

export type TransitionSessionRequest = z.infer<typeof transitionSessionRequestSchema>;

export const sessionListQuerySchema = paginationQuerySchema.extend({
  storyId: entityIdSchema.optional(),
  worldId: entityIdSchema.optional(),
  status: sessionStatusSchema.optional(),
});

export type SessionListQuery = z.infer<typeof sessionListQuerySchema>;

export const sessionListResponseSchema = createPaginatedResponseSchema(sessionSchema);

export type SessionListResponse = z.infer<typeof sessionListResponseSchema>;
