import {
  API_ROUTES,
  SESSION_LIFECYCLE_ACTIONS,
  interactionRequestSchema,
  interactionResponseSchema,
  sessionLifecycleRequestSchema,
  sessionLifecycleResponseSchema,
  sessionRecoveryResponseSchema,
} from "@narrative/contracts";
import type {
  InteractionInput,
  NarrativeRuntime,
  SessionLifecycleInput,
} from "@narrative/narrative-runtime";
import type { FastifyInstance } from "fastify";
import { idParamsSchema, parseContract } from "./http.js";

/** Default actor attributed to commands arriving through the HTTP API. */
export const HTTP_API_ACTOR = Object.freeze({ kind: "human", id: "http-api" } as const);

export function registerRuntimeRoutes(app: FastifyInstance, runtime: NarrativeRuntime): void {
  for (const action of SESSION_LIFECYCLE_ACTIONS) {
    app.post(`${API_ROUTES.sessions}/:id/${action}`, async (request, reply) => {
      const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
      const body = parseContract(sessionLifecycleRequestSchema, request.body, "Request body");
      const input: SessionLifecycleInput = {
        sessionId: id,
        action,
        expectedVersion: body.expectedVersion,
        actor: body.actor ?? HTTP_API_ACTOR,
        ...(body.commandId !== undefined ? { commandId: body.commandId } : {}),
        ...(body.causedByEventId !== undefined ? { causedByEventId: body.causedByEventId } : {}),
        ...(body.reason !== undefined ? { reason: body.reason } : {}),
        ...(body.note !== undefined ? { note: body.note } : {}),
      };
      const result = await runtime.executeLifecycle(input);
      return reply.code(200).send(sessionLifecycleResponseSchema.parse(result));
    });
  }

  app.post(`${API_ROUTES.sessions}/:id/interactions`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(interactionRequestSchema, request.body, "Request body");
    const input: InteractionInput = {
      sessionId: id,
      type: body.type,
      payload: body.payload,
      actor: body.actor ?? HTTP_API_ACTOR,
      ...(body.commandId !== undefined ? { commandId: body.commandId } : {}),
      ...(body.idempotencyKey !== undefined ? { idempotencyKey: body.idempotencyKey } : {}),
      ...(body.causedByEventId !== undefined ? { causedByEventId: body.causedByEventId } : {}),
    };
    const result = await runtime.executeInteraction(input);
    return reply.code(200).send(interactionResponseSchema.parse(result));
  });

  app.get(`${API_ROUTES.sessions}/:id/recovery`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const result = await runtime.recoverSession(id);
    return reply.code(200).send(sessionRecoveryResponseSchema.parse(result));
  });
}
