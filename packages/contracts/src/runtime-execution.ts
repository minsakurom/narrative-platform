import { z } from "zod";
import { API_PREFIX } from "./constants.js";
import { eventSchema } from "./event.js";
import {
  entityIdSchema,
  jsonObjectSchema,
  nonEmptyTrimmedSchema,
  timestampSchema,
  versionSchema,
} from "./primitives.js";
import { sessionSchema } from "./session.js";
import { storySchema } from "./story.js";
import { worldSchema } from "./world.js";

export const ACTOR_KINDS = ["human", "ai", "simulation", "system"] as const;

export const actorKindSchema = z.enum(ACTOR_KINDS);
export type ActorKindDto = z.infer<typeof actorKindSchema>;

export const actorSchema = z.strictObject({
  kind: actorKindSchema,
  id: nonEmptyTrimmedSchema.max(128),
});
export type ActorDto = z.infer<typeof actorSchema>;

export const SESSION_LIFECYCLE_ACTIONS = [
  "start",
  "continue",
  "pause",
  "resume",
  "finish",
  "archive",
] as const;

export const sessionLifecycleActionSchema = z.enum(SESSION_LIFECYCLE_ACTIONS);
export type SessionLifecycleActionDto = z.infer<typeof sessionLifecycleActionSchema>;

const idempotencyKeySchema = z.string().trim().min(1).max(200);

export const sessionLifecycleRequestSchema = z.strictObject({
  expectedVersion: versionSchema,
  commandId: entityIdSchema.optional(),
  actor: actorSchema.optional(),
  causedByEventId: entityIdSchema.optional(),
  reason: z.string().trim().min(1).max(200).optional(),
  note: z.string().trim().min(1).max(2000).optional(),
});
export type SessionLifecycleRequest = z.infer<typeof sessionLifecycleRequestSchema>;

export const interactionRequestSchema = z.strictObject({
  type: nonEmptyTrimmedSchema.max(128),
  payload: jsonObjectSchema,
  commandId: entityIdSchema.optional(),
  actor: actorSchema.optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
  causedByEventId: entityIdSchema.nullable().optional(),
});
export type InteractionRequest = z.infer<typeof interactionRequestSchema>;

export const executionStatusSchema = z.enum(["completed", "replayed"]);
export type ExecutionStatusDto = z.infer<typeof executionStatusSchema>;

export const executionSummarySchema = z.strictObject({
  executionId: entityIdSchema,
  commandId: entityIdSchema,
  commandType: nonEmptyTrimmedSchema.max(128),
  status: executionStatusSchema,
  controlMode: nonEmptyTrimmedSchema.max(64),
  stages: z.array(nonEmptyTrimmedSchema.max(64)),
  startedAt: timestampSchema,
  completedAt: timestampSchema,
});
export type ExecutionSummaryDto = z.infer<typeof executionSummarySchema>;

export const publicationReportSchema = z.strictObject({
  delivered: z.number().int().min(0),
  failed: z.number().int().min(0),
  pending: z.number().int().min(0),
});
export type PublicationReportDto = z.infer<typeof publicationReportSchema>;

export const sessionLifecycleResponseSchema = z.strictObject({
  session: sessionSchema,
  events: z.array(eventSchema),
  execution: executionSummarySchema,
  publication: publicationReportSchema,
});
export type SessionLifecycleResponse = z.infer<typeof sessionLifecycleResponseSchema>;

export const interactionResponseSchema = z.strictObject({
  replayed: z.boolean(),
  interactionType: nonEmptyTrimmedSchema.max(128),
  session: sessionSchema,
  events: z.array(eventSchema),
  execution: executionSummarySchema,
  publication: publicationReportSchema,
});
export type InteractionResponse = z.infer<typeof interactionResponseSchema>;

export const sessionRecoveryResponseSchema = z.strictObject({
  session: sessionSchema,
  story: storySchema,
  world: worldSchema,
  events: z.array(eventSchema),
  nextSequence: z.number().int().min(1),
  unsequencedEventCount: z.number().int().min(0),
  sequenceContiguous: z.boolean(),
  consistent: z.boolean(),
  notes: z.array(z.string()),
});
export type SessionRecoveryResponse = z.infer<typeof sessionRecoveryResponseSchema>;

export function sessionLifecycleRoute(
  sessionId: string,
  action: SessionLifecycleActionDto,
): string {
  return `${API_PREFIX}/sessions/${sessionId}/${action}`;
}

export function sessionInteractionsRoute(sessionId: string): string {
  return `${API_PREFIX}/sessions/${sessionId}/interactions`;
}

export function sessionRecoveryRoute(sessionId: string): string {
  return `${API_PREFIX}/sessions/${sessionId}/recovery`;
}
