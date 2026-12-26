import {
  API_ROUTES,
  characterListQuerySchema,
  characterListResponseSchema,
  characterSchema,
  createCharacterRequestSchema,
  createEventRequestSchema,
  createLocationRequestSchema,
  createRelationshipRequestSchema,
  createSessionRequestSchema,
  createStoryRequestSchema,
  createUniverseRequestSchema,
  createWorldRequestSchema,
  eventListQuerySchema,
  eventListResponseSchema,
  eventSchema,
  locationListQuerySchema,
  locationListResponseSchema,
  locationSchema,
  relationshipListQuerySchema,
  relationshipListResponseSchema,
  relationshipSchema,
  sessionListQuerySchema,
  sessionListResponseSchema,
  sessionSchema,
  storyListQuerySchema,
  storyListResponseSchema,
  storySchema,
  transitionSessionRequestSchema,
  universeListQuerySchema,
  universeListResponseSchema,
  universeSchema,
  updateCharacterRequestSchema,
  updateLocationRequestSchema,
  updateRelationshipRequestSchema,
  updateSessionRequestSchema,
  updateStoryRequestSchema,
  updateUniverseRequestSchema,
  updateWorldRequestSchema,
  worldListQuerySchema,
  worldListResponseSchema,
  worldSchema,
} from "@narrative/contracts";
import { assertEventImmutable } from "@narrative/domain";
import type { Paginated, Result, StorageRepositories } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import type { ZodType } from "zod";
import { idParamsSchema, parseContract, unwrapResult } from "./http.js";

interface ArchivableCrudRouteConfig<TEntity, TCreate, TUpdate, TListQuery> {
  readonly basePath: string;
  readonly entitySchema: ZodType<TEntity>;
  readonly createSchema: ZodType<TCreate>;
  readonly updateSchema: ZodType<TUpdate>;
  readonly listQuerySchema: ZodType<TListQuery>;
  readonly listResponseSchema: ZodType<Paginated<TEntity>>;
  readonly repository: {
    create(input: TCreate): Promise<Result<TEntity>>;
    getById(id: string): Promise<Result<TEntity>>;
    list(query: TListQuery): Promise<Result<Paginated<TEntity>>>;
    update(id: string, input: TUpdate): Promise<Result<TEntity>>;
    archive(id: string): Promise<Result<TEntity>>;
  };
}

function registerArchivableCrudRoutes<TEntity, TCreate, TUpdate, TListQuery>(
  app: FastifyInstance,
  config: ArchivableCrudRouteConfig<TEntity, TCreate, TUpdate, TListQuery>,
): void {
  app.post(config.basePath, async (request, reply) => {
    const body = parseContract(config.createSchema, request.body, "Request body");
    const created = unwrapResult(await config.repository.create(body));
    return reply.code(201).send(config.entitySchema.parse(created));
  });

  app.get(config.basePath, async (request, reply) => {
    const query = parseContract(config.listQuerySchema, request.query, "Query parameters");
    const listed = unwrapResult(await config.repository.list(query));
    return reply.code(200).send(config.listResponseSchema.parse(listed));
  });

  app.get(`${config.basePath}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const entity = unwrapResult(await config.repository.getById(id));
    return reply.code(200).send(config.entitySchema.parse(entity));
  });

  app.patch(`${config.basePath}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(config.updateSchema, request.body, "Request body");
    const updated = unwrapResult(await config.repository.update(id, body));
    return reply.code(200).send(config.entitySchema.parse(updated));
  });

  app.post(`${config.basePath}/:id/archive`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const archived = unwrapResult(await config.repository.archive(id));
    return reply.code(200).send(config.entitySchema.parse(archived));
  });
}

export function registerDomainRoutes(
  app: FastifyInstance,
  repositories: StorageRepositories,
): void {
  registerArchivableCrudRoutes(app, {
    basePath: API_ROUTES.universes,
    entitySchema: universeSchema,
    createSchema: createUniverseRequestSchema,
    updateSchema: updateUniverseRequestSchema,
    listQuerySchema: universeListQuerySchema,
    listResponseSchema: universeListResponseSchema,
    repository: repositories.universes,
  });

  registerArchivableCrudRoutes(app, {
    basePath: API_ROUTES.worlds,
    entitySchema: worldSchema,
    createSchema: createWorldRequestSchema,
    updateSchema: updateWorldRequestSchema,
    listQuerySchema: worldListQuerySchema,
    listResponseSchema: worldListResponseSchema,
    repository: repositories.worlds,
  });

  registerArchivableCrudRoutes(app, {
    basePath: API_ROUTES.characters,
    entitySchema: characterSchema,
    createSchema: createCharacterRequestSchema,
    updateSchema: updateCharacterRequestSchema,
    listQuerySchema: characterListQuerySchema,
    listResponseSchema: characterListResponseSchema,
    repository: repositories.characters,
  });

  registerArchivableCrudRoutes(app, {
    basePath: API_ROUTES.locations,
    entitySchema: locationSchema,
    createSchema: createLocationRequestSchema,
    updateSchema: updateLocationRequestSchema,
    listQuerySchema: locationListQuerySchema,
    listResponseSchema: locationListResponseSchema,
    repository: repositories.locations,
  });

  registerArchivableCrudRoutes(app, {
    basePath: API_ROUTES.relationships,
    entitySchema: relationshipSchema,
    createSchema: createRelationshipRequestSchema,
    updateSchema: updateRelationshipRequestSchema,
    listQuerySchema: relationshipListQuerySchema,
    listResponseSchema: relationshipListResponseSchema,
    repository: repositories.relationships,
  });

  registerArchivableCrudRoutes(app, {
    basePath: API_ROUTES.stories,
    entitySchema: storySchema,
    createSchema: createStoryRequestSchema,
    updateSchema: updateStoryRequestSchema,
    listQuerySchema: storyListQuerySchema,
    listResponseSchema: storyListResponseSchema,
    repository: repositories.stories,
  });

  // Sessions have lifecycle transitions instead of archive
  app.post(API_ROUTES.sessions, async (request, reply) => {
    const body = parseContract(createSessionRequestSchema, request.body, "Request body");
    const created = unwrapResult(await repositories.sessions.create(body));
    return reply.code(201).send(sessionSchema.parse(created));
  });

  app.get(API_ROUTES.sessions, async (request, reply) => {
    const query = parseContract(sessionListQuerySchema, request.query, "Query parameters");
    const listed = unwrapResult(await repositories.sessions.list(query));
    return reply.code(200).send(sessionListResponseSchema.parse(listed));
  });

  app.get(`${API_ROUTES.sessions}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const session = unwrapResult(await repositories.sessions.getById(id));
    return reply.code(200).send(sessionSchema.parse(session));
  });

  app.patch(`${API_ROUTES.sessions}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(updateSessionRequestSchema, request.body, "Request body");
    const updated = unwrapResult(await repositories.sessions.update(id, body));
    return reply.code(200).send(sessionSchema.parse(updated));
  });

  app.post(`${API_ROUTES.sessions}/:id/transition`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(transitionSessionRequestSchema, request.body, "Request body");
    const transitioned = unwrapResult(await repositories.sessions.transition(id, body));
    return reply.code(200).send(sessionSchema.parse(transitioned));
  });

  // Events are append-only immutable history
  app.post(API_ROUTES.events, async (request, reply) => {
    const body = parseContract(createEventRequestSchema, request.body, "Request body");
    const created = unwrapResult(await repositories.events.append(body));
    return reply.code(201).send(eventSchema.parse(created));
  });

  app.get(API_ROUTES.events, async (request, reply) => {
    const query = parseContract(eventListQuerySchema, request.query, "Query parameters");
    const listed = unwrapResult(await repositories.events.list(query));
    return reply.code(200).send(eventListResponseSchema.parse(listed));
  });

  app.get(`${API_ROUTES.events}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const event = unwrapResult(await repositories.events.getById(id));
    return reply.code(200).send(eventSchema.parse(event));
  });

  for (const method of ["PATCH", "PUT", "DELETE"] as const) {
    app.route({
      method,
      url: `${API_ROUTES.events}/:id`,
      handler: async (request) => {
        const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
        unwrapResult(await repositories.events.getById(id));
        assertEventImmutable(method === "DELETE" ? "delete" : "modify");
      },
    });
  }
}
