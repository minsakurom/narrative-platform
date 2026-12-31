import {
  API_ROUTES,
  continuityLineageResponseSchema,
  continuityListQuerySchema,
  continuityListResponseSchema,
  continuityMemoryListQuerySchema,
  continuitySchema,
  createContinuityMemoryRequestSchema,
  createContinuityRequestSchema,
  entityIdSchema,
  forkContinuityRequestSchema,
  forkContinuityResponseSchema,
  inheritContinuityRequestSchema,
  inheritContinuityResponseSchema,
  inheritableItemsResponseSchema,
  inheritedMemoriesResponseSchema,
  narrativeMemoryListResponseSchema,
  narrativeMemoryRecordSchema,
  patchMemoryPolicyRequestSchema,
  updateContinuityRequestSchema,
  updateMemorySharingRequestSchema,
} from "@narrative/contracts";
import type { NarrativeStorage } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  createContinuity,
  createContinuityMemory,
  forkContinuity,
  getLineage,
  inheritContinuity,
  listContinuityMemories,
  listInheritableItems,
  listInheritedMemories,
  patchMemoryPolicy,
  updateContinuity,
  updateMemorySharing,
} from "../continuity-service.js";
import { idParamsSchema, parseContract, unwrapResult } from "./http.js";

const worldParamsSchema = z.strictObject({
  worldId: entityIdSchema,
});

export function registerContinuityRoutes(app: FastifyInstance, storage: NarrativeStorage): void {
  const repositories = storage.repositories;

  app.get(`${API_ROUTES.worlds}/:worldId/continuities`, async (request, reply) => {
    const { worldId } = parseContract(worldParamsSchema, request.params, "Route parameters");
    const query = parseContract(continuityListQuerySchema, request.query, "Query parameters");
    unwrapResult(await repositories.worlds.getById(worldId));
    const listed = unwrapResult(await repositories.continuities.list({ ...query, worldId }));
    return reply.code(200).send(continuityListResponseSchema.parse(listed));
  });

  app.post(`${API_ROUTES.worlds}/:worldId/continuities`, async (request, reply) => {
    const { worldId } = parseContract(worldParamsSchema, request.params, "Route parameters");
    const body = parseContract(createContinuityRequestSchema, request.body, "Request body");
    const created = await createContinuity(storage, worldId, body);
    return reply.code(201).send(continuitySchema.parse(created));
  });

  app.get(`${API_ROUTES.continuities}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const continuity = unwrapResult(await repositories.continuities.getById(id));
    return reply.code(200).send(continuitySchema.parse(continuity));
  });

  app.patch(`${API_ROUTES.continuities}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(updateContinuityRequestSchema, request.body, "Request body");
    const updated = await updateContinuity(storage, id, body);
    return reply.code(200).send(continuitySchema.parse(updated));
  });

  app.patch(`${API_ROUTES.continuities}/:id/memory-policy`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(patchMemoryPolicyRequestSchema, request.body, "Request body");
    const updated = await patchMemoryPolicy(storage, id, body);
    return reply.code(200).send(continuitySchema.parse(updated));
  });

  app.post(`${API_ROUTES.continuities}/:id/fork`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(forkContinuityRequestSchema, request.body, "Request body");
    const result = await forkContinuity(storage, id, body);
    return reply.code(201).send(forkContinuityResponseSchema.parse(result));
  });

  app.get(`${API_ROUTES.continuities}/:id/lineage`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const lineage = await getLineage(storage, id);
    return reply.code(200).send(continuityLineageResponseSchema.parse(lineage));
  });

  app.get(`${API_ROUTES.continuities}/:id/memories`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const query = parseContract(continuityMemoryListQuerySchema, request.query, "Query parameters");
    const listed = await listContinuityMemories(storage, id, query);
    return reply.code(200).send(narrativeMemoryListResponseSchema.parse(listed));
  });

  app.post(`${API_ROUTES.continuities}/:id/memories`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(createContinuityMemoryRequestSchema, request.body, "Request body");
    const created = await createContinuityMemory(storage, id, body);
    return reply.code(201).send(narrativeMemoryRecordSchema.parse(created));
  });

  app.get(`${API_ROUTES.continuities}/:id/inheritable-items`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const result = await listInheritableItems(storage, id);
    return reply.code(200).send(inheritableItemsResponseSchema.parse(result));
  });

  app.post(`${API_ROUTES.continuities}/:id/inherit`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(inheritContinuityRequestSchema, request.body, "Request body");
    const result = await inheritContinuity(storage, id, body);
    return reply.code(200).send(inheritContinuityResponseSchema.parse(result));
  });

  app.get(`${API_ROUTES.continuities}/:id/inherited-memories`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const result = await listInheritedMemories(storage, id);
    return reply.code(200).send(inheritedMemoriesResponseSchema.parse(result));
  });

  app.patch(`${API_ROUTES.memories}/:id/sharing`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(updateMemorySharingRequestSchema, request.body, "Request body");
    const updated = await updateMemorySharing(storage, id, body);
    return reply.code(200).send(narrativeMemoryRecordSchema.parse(updated));
  });
}
