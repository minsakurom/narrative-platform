import { z } from "zod";
import {
  createPaginatedResponseSchema,
  entityIdSchema,
  entityReferenceSchema,
  jsonObjectSchema,
  nonEmptyTrimmedSchema,
  nullableEntityIdSchema,
  paginationQuerySchema,
  schemaVersionSchema,
  timestampSchema,
} from "./primitives.js";

const eventTypeSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9]*(?:\.[a-z0-9][a-z0-9_-]*)+$/,
    'eventType must be a namespaced lowercase identifier such as "character.created"',
  )
  .max(128);

export const eventSchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  eventType: eventTypeSchema,
  payload: jsonObjectSchema,
  occurredAt: timestampSchema,
  recordedAt: timestampSchema,
  relatedEntities: z.array(entityReferenceSchema),
  sessionId: nullableEntityIdSchema,
  schemaVersion: schemaVersionSchema,
  sequence: z.number().int().min(0),
  causedByEventId: nullableEntityIdSchema,
});

export type EventDto = z.infer<typeof eventSchema>;

export const createEventRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  worldId: entityIdSchema,
  eventType: eventTypeSchema,
  payload: jsonObjectSchema.optional(),
  occurredAt: timestampSchema,
  relatedEntities: z.array(entityReferenceSchema).optional(),
  sessionId: nullableEntityIdSchema.optional(),
  schemaVersion: schemaVersionSchema.optional(),
  causedByEventId: nullableEntityIdSchema.optional(),
});

export type CreateEventRequest = z.infer<typeof createEventRequestSchema>;

export const eventListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  sessionId: entityIdSchema.optional(),
  eventType: nonEmptyTrimmedSchema.optional(),
});

export type EventListQuery = z.infer<typeof eventListQuerySchema>;

export const eventListResponseSchema = createPaginatedResponseSchema(eventSchema);

export type EventListResponse = z.infer<typeof eventListResponseSchema>;
