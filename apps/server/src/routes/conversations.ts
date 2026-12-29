import {
  API_ROUTES,
  aiStatusResponseSchema,
  canonProposalDecisionResponseSchema,
  canonProposalListQuerySchema,
  canonProposalListResponseSchema,
  canonProposalSchema,
  conversationListQuerySchema,
  conversationListResponseSchema,
  conversationSchema,
  createConversationRequestSchema,
  createMessageRequestSchema,
  messageListQuerySchema,
  messageListResponseSchema,
  messageSchema,
  replyResponseSchema,
  resolveCanonProposalRequestSchema,
  updateConversationRequestSchema,
} from "@narrative/contracts";
import { assertConversationActive } from "@narrative/domain";
import { MAX_PAGE_LIMIT, type NarrativeStorage } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import type { AiProvider, AiReplyContext } from "../ai.js";
import { idParamsSchema, parseContract, unwrapResult } from "./http.js";

async function loadReplyContext(
  storage: NarrativeStorage,
  conversationId: string,
): Promise<AiReplyContext> {
  const repositories = storage.repositories;
  const conversation = unwrapResult(await repositories.conversations.getById(conversationId));
  assertConversationActive(conversation);

  const [world, character] = await Promise.all([
    repositories.worlds.getById(conversation.worldId),
    repositories.characters.getById(conversation.characterId),
  ]);
  const worldValue = unwrapResult(world);
  const characterValue = unwrapResult(character);
  const universeValue = unwrapResult(await repositories.universes.getById(worldValue.universeId));

  const story =
    conversation.storyId === null
      ? null
      : unwrapResult(await repositories.stories.getById(conversation.storyId));

  const recent = unwrapResult(
    await repositories.messages.list({
      conversationId,
      limit: MAX_PAGE_LIMIT,
      offset: 0,
      order: "desc",
    }),
  );
  if (recent.items.length === 0) {
    return {
      conversation,
      world: worldValue,
      universe: universeValue,
      character: characterValue,
      story,
      messages: [],
    };
  }

  return {
    conversation,
    world: worldValue,
    universe: universeValue,
    character: characterValue,
    story,
    messages: [...recent.items].reverse(),
  };
}

export function registerConversationRoutes(
  app: FastifyInstance,
  storage: NarrativeStorage,
  ai: AiProvider,
): void {
  const repositories = storage.repositories;

  app.get(API_ROUTES.aiStatus, async (_request, reply) => {
    return reply.code(200).send(aiStatusResponseSchema.parse(await ai.getStatus()));
  });

  app.post(API_ROUTES.conversations, async (request, reply) => {
    const body = parseContract(createConversationRequestSchema, request.body, "Request body");
    const created = unwrapResult(await repositories.conversations.create(body));
    return reply.code(201).send(conversationSchema.parse(created));
  });

  app.get(API_ROUTES.conversations, async (request, reply) => {
    const query = parseContract(conversationListQuerySchema, request.query, "Query parameters");
    const listed = unwrapResult(await repositories.conversations.list(query));
    return reply.code(200).send(conversationListResponseSchema.parse(listed));
  });

  app.get(`${API_ROUTES.conversations}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const conversation = unwrapResult(await repositories.conversations.getById(id));
    return reply.code(200).send(conversationSchema.parse(conversation));
  });

  app.patch(`${API_ROUTES.conversations}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(updateConversationRequestSchema, request.body, "Request body");
    const updated = unwrapResult(await repositories.conversations.update(id, body));
    return reply.code(200).send(conversationSchema.parse(updated));
  });

  app.post(`${API_ROUTES.conversations}/:id/archive`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const archived = unwrapResult(await repositories.conversations.archive(id));
    return reply.code(200).send(conversationSchema.parse(archived));
  });

  app.get(`${API_ROUTES.conversations}/:id/messages`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const query = parseContract(messageListQuerySchema, request.query, "Query parameters");
    const listed = unwrapResult(await repositories.messages.list({ ...query, conversationId: id }));
    return reply.code(200).send(messageListResponseSchema.parse(listed));
  });

  app.post(`${API_ROUTES.conversations}/:id/messages`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(createMessageRequestSchema, request.body, "Request body");
    const created = unwrapResult(
      await repositories.messages.append({ ...body, conversationId: id }),
    );
    return reply.code(201).send(messageSchema.parse(created));
  });

  app.get(`${API_ROUTES.conversations}/:id/proposals`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const query = parseContract(canonProposalListQuerySchema, request.query, "Query parameters");
    unwrapResult(await repositories.conversations.getById(id));
    const listed = unwrapResult(
      await repositories.canonProposals.list({ ...query, conversationId: id }),
    );
    return reply.code(200).send(canonProposalListResponseSchema.parse(listed));
  });

  app.post(`${API_ROUTES.conversations}/:id/replies`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const context = await loadReplyContext(storage, id);
    const status = await ai.getStatus();
    const payload = await ai.generateReply(context);

    const result = await storage.transaction(async (tx) => {
      const message = unwrapResult(
        await tx.messages.append({
          conversationId: id,
          role: "assistant",
          authorName: context.character.name,
          content: payload.reply,
          metadata: { source: "ai", model: status.model ?? "unknown" },
        }),
      );

      let proposal = null;
      if (payload.canonProposal !== null && payload.canonProposal !== undefined) {
        const createdProposal = await tx.canonProposals.create({
          conversationId: id,
          worldId: context.conversation.worldId,
          messageId: message.id,
          summary: payload.canonProposal.summary,
          changes: payload.canonProposal.changes,
        });
        if (createdProposal.ok) {
          proposal = createdProposal.value;
        } else if (
          createdProposal.error.code !== "INVALID_REFERENCE" &&
          createdProposal.error.code !== "VALIDATION_ERROR"
        ) {
          throw createdProposal.error;
        }
      }

      return { message, proposal };
    });

    return reply.code(201).send(replyResponseSchema.parse(result));
  });

  app.get(API_ROUTES.canonProposals, async (request, reply) => {
    const query = parseContract(canonProposalListQuerySchema, request.query, "Query parameters");
    const listed = unwrapResult(await repositories.canonProposals.list(query));
    return reply.code(200).send(canonProposalListResponseSchema.parse(listed));
  });

  app.get(`${API_ROUTES.canonProposals}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const proposal = unwrapResult(await repositories.canonProposals.getById(id));
    return reply.code(200).send(canonProposalSchema.parse(proposal));
  });

  app.post(`${API_ROUTES.canonProposals}/:id/confirm`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(resolveCanonProposalRequestSchema, request.body, "Request body");
    const decision = unwrapResult(
      await repositories.canonProposals.confirm(id, body.expectedVersion),
    );
    return reply.code(200).send(canonProposalDecisionResponseSchema.parse(decision));
  });

  app.post(`${API_ROUTES.canonProposals}/:id/reject`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const body = parseContract(resolveCanonProposalRequestSchema, request.body, "Request body");
    const proposal = unwrapResult(
      await repositories.canonProposals.reject(id, body.expectedVersion),
    );
    return reply.code(200).send(canonProposalSchema.parse(proposal));
  });
}
