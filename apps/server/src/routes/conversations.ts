import {
  API_ROUTES,
  aiGenerationListQuerySchema,
  aiGenerationListResponseSchema,
  aiGenerationSchema,
  aiStatusResponseSchema,
  canonProposalDecisionResponseSchema,
  canonProposalListQuerySchema,
  canonProposalListResponseSchema,
  canonProposalSchema,
  cancelGenerationResponseSchema,
  conversationListQuerySchema,
  conversationListResponseSchema,
  conversationSchema,
  createConversationRequestSchema,
  createMessageRequestSchema,
  entityIdSchema,
  messageListQuerySchema,
  messageListResponseSchema,
  messageSchema,
  narrativeContextSchema,
  replyResponseSchema,
  replyStreamRequestSchema,
  resolveCanonProposalRequestSchema,
  updateConversationRequestSchema,
  updateMessageRequestSchema,
  type AiGenerationListQuery,
  type ReplyStreamEvent,
} from "@narrative/contracts";
import {
  assertConversationActive,
  DomainError,
  isActiveGenerationStatus,
  type AiGeneration,
  type Message,
} from "@narrative/domain";
import type { NarrativeStorage } from "@narrative/storage";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  AiStreamCancelledError,
  type AiProvider,
  type AiProviderInfo,
  type AiReplyContext,
} from "../ai.js";
import { ServiceUnavailableError } from "../errors.js";
import { ActiveGenerationRegistry, type ActiveGenerationEntry } from "../generation-registry.js";
import { buildNarrativeContext } from "../narrative-context.js";
import { idParamsSchema, parseContract, unwrapResult } from "./http.js";

const generationParamsSchema = z.strictObject({
  id: entityIdSchema,
  generationId: entityIdSchema,
});

const messageParamsSchema = z.strictObject({
  id: entityIdSchema,
  messageId: entityIdSchema,
});

async function loadReplyContext(
  storage: NarrativeStorage,
  ai: AiProvider,
  conversationId: string,
): Promise<AiReplyContext> {
  const provider = await ai.getProviderInfo();
  const built = await buildNarrativeContext(storage, conversationId, {
    provider,
    persistSummary: true,
  });
  return built.context;
}

function toGenerationDto(generation: AiGeneration | null) {
  return generation === null ? null : aiGenerationSchema.parse(generation);
}

export function registerConversationRoutes(
  app: FastifyInstance,
  storage: NarrativeStorage,
  ai: AiProvider,
  generationRegistry: ActiveGenerationRegistry = new ActiveGenerationRegistry(),
): void {
  const repositories = storage.repositories;

  async function messageForGeneration(
    generation: AiGeneration,
  ): Promise<ReturnType<typeof messageSchema.parse> | null> {
    if (generation.finalMessageId === null) return null;
    const message = unwrapResult(await repositories.messages.getById(generation.finalMessageId));
    return messageSchema.parse(message);
  }

  async function persistIncompleteMessage(
    tx: Parameters<Parameters<NarrativeStorage["transaction"]>[0]>[0],
    input: {
      readonly conversationId: string;
      readonly authorName: string;
      readonly model: string;
      readonly generationId: string;
      readonly content: string;
      readonly status: "cancelled" | "failed";
    },
  ): Promise<Message | null> {
    if (input.content.trim().length === 0) return null;
    const appended = await tx.messages.append({
      conversationId: input.conversationId,
      role: "assistant",
      authorName: input.authorName,
      content: input.content.trim(),
      metadata: {
        source: "ai",
        model: input.model,
        generationId: input.generationId,
        incomplete: true,
        generationStatus: input.status,
      },
    });
    if (!appended.ok) throw appended.error;
    return appended.value;
  }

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

  app.post(`${API_ROUTES.conversations}/:id/restore`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const restored = unwrapResult(await repositories.conversations.restore(id));
    return reply.code(200).send(conversationSchema.parse(restored));
  });

  app.delete(`${API_ROUTES.conversations}/:id`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const removed = unwrapResult(await repositories.conversations.remove(id));
    return reply.code(200).send(conversationSchema.parse(removed));
  });

  app.get(`${API_ROUTES.conversations}/:id/context`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const provider = await ai.getProviderInfo();
    const built = await buildNarrativeContext(storage, id, {
      provider,
      persistSummary: true,
    });
    return reply.code(200).send(narrativeContextSchema.parse(built.dto));
  });

  app.get(`${API_ROUTES.conversations}/:id/generations`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const query = parseContract<AiGenerationListQuery>(
      aiGenerationListQuerySchema,
      request.query,
      "Query parameters",
    );
    unwrapResult(await repositories.conversations.getById(id));
    const listed = unwrapResult(
      await repositories.generations.list({ ...query, conversationId: id }),
    );
    return reply.code(200).send(aiGenerationListResponseSchema.parse(listed));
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

  app.patch(`${API_ROUTES.conversations}/:id/messages/:messageId`, async (request, reply) => {
    const { id, messageId } = parseContract(
      messageParamsSchema,
      request.params,
      "Route parameters",
    );
    const body = parseContract(updateMessageRequestSchema, request.body, "Request body");
    const existing = unwrapResult(await repositories.messages.getById(messageId));
    if (existing.conversationId !== id) {
      throw new DomainError("NOT_FOUND", `Message ${messageId} was not found`, {
        details: { messageId, conversationId: id },
      });
    }
    const updated = unwrapResult(await repositories.messages.update(messageId, body));
    return reply.code(200).send(messageSchema.parse(updated));
  });

  app.delete(`${API_ROUTES.conversations}/:id/messages/:messageId`, async (request, reply) => {
    const { id, messageId } = parseContract(
      messageParamsSchema,
      request.params,
      "Route parameters",
    );
    const existing = unwrapResult(await repositories.messages.getById(messageId));
    if (existing.conversationId !== id) {
      throw new DomainError("NOT_FOUND", `Message ${messageId} was not found`, {
        details: { messageId, conversationId: id },
      });
    }
    const removed = unwrapResult(await repositories.messages.remove(messageId));
    return reply.code(200).send(messageSchema.parse(removed));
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
    const context = await loadReplyContext(storage, ai, id);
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

  app.post(`${API_ROUTES.conversations}/:id/replies/stream`, async (request, reply) => {
    const { id } = parseContract(idParamsSchema, request.params, "Route parameters");
    const rawBody = request.body === undefined || request.body === null ? {} : request.body;
    const body = parseContract(replyStreamRequestSchema, rawBody, "Request body");

    const conversation = unwrapResult(await repositories.conversations.getById(id));
    assertConversationActive(conversation);
    const providerInfo = await ai.getProviderInfo();
    if (!providerInfo.configured) {
      throw new ServiceUnavailableError(
        "AI reply generation is not configured on the server. Manual roleplay writing remains available.",
        "AI_NOT_CONFIGURED",
      );
    }
    if (body.content !== undefined) {
      unwrapResult(
        await repositories.messages.append({
          conversationId: id,
          role: "user",
          content: body.content,
        }),
      );
    }
    const built = await buildNarrativeContext(storage, id, {
      provider: providerInfo,
      persistSummary: true,
    });

    reply.hijack();
    const raw = reply.raw;
    // Hijacking bypasses Fastify's send pipeline, so copy headers already set
    // by hooks (CORS and request id) onto the raw response explicitly.
    const inheritedHeaders: Record<string, string | number | string[]> = {};
    for (const [name, value] of Object.entries(reply.getHeaders())) {
      if (value !== undefined) inheritedHeaders[name] = value;
    }
    raw.writeHead(200, {
      ...inheritedHeaders,
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
      "x-request-id": request.id,
    });

    let finished = false;
    let generation: AiGeneration | null = null;
    let activeEntry: ActiveGenerationEntry | null = null;
    let partialContent = "";
    let lastProgressAt = 0;
    const controller = new AbortController();

    const writeEvent = (event: ReplyStreamEvent): void => {
      if (raw.writableEnded || raw.destroyed) return;
      raw.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    };
    const onRawClose = (): void => {
      if (!finished) controller.abort();
    };
    raw.on("close", onRawClose);

    const run = async (): Promise<void> => {
      try {
        const result = await ai.generateReplyStream(built.context, {
          signal: controller.signal,
          onTransportResolved: async (transport, info: AiProviderInfo) => {
            const created = unwrapResult(
              await repositories.generations.create({
                conversationId: id,
                providerId: info.providerId,
                providerName: info.providerName,
                providerType: info.providerType,
                model: info.model ?? "unknown",
                transport,
              }),
            );
            generation = created;
            activeEntry = generationRegistry.register(created.id, id, controller);
            writeEvent({
              type: "start",
              generation: aiGenerationSchema.parse(created),
              transport,
            });
          },
          onDelta: async (delta, content) => {
            if (generation === null) return;
            partialContent = content;
            const now = Date.now();
            if (generation.status === "pending" || now - lastProgressAt >= 250) {
              lastProgressAt = now;
              const updated = unwrapResult(
                await repositories.generations.updateProgress(generation.id, content),
              );
              generation = updated;
            }
            writeEvent({
              type: "delta",
              generationId: generation.id,
              delta,
              content,
            });
          },
        });

        if (generation === null) {
          throw new ServiceUnavailableError(
            "The AI provider did not start a reply generation.",
            "AI_INVALID_RESPONSE",
          );
        }
        const generationId = generation.id;
        partialContent = result.reply;
        const completed = await storage.transaction(async (tx) => {
          const message = unwrapResult(
            await tx.messages.append({
              conversationId: id,
              role: "assistant",
              authorName: built.context.character.name,
              content: result.reply,
              metadata: {
                source: "ai",
                model: result.providerInfo.model ?? "unknown",
                generationId,
              },
            }),
          );
          let proposal = null;
          if (result.canonProposal !== null && result.canonProposal !== undefined) {
            const createdProposal = await tx.canonProposals.create({
              conversationId: id,
              worldId: built.context.conversation.worldId,
              messageId: message.id,
              summary: result.canonProposal.summary,
              changes: result.canonProposal.changes,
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
          const finalized = unwrapResult(
            await tx.generations.finalize(generationId, {
              status: "completed",
              partialContent: result.reply,
              finalMessageId: message.id,
            }),
          );
          return { generation: finalized, message, proposal };
        });
        generation = completed.generation;
        writeEvent({
          type: "done",
          generation: aiGenerationSchema.parse(completed.generation),
          message: messageSchema.parse(completed.message),
          proposal:
            completed.proposal === null ? null : canonProposalSchema.parse(completed.proposal),
        });
        finished = true;
      } catch (error) {
        const cancelled = error instanceof AiStreamCancelledError || controller.signal.aborted;
        if (cancelled) {
          try {
            if (generation !== null) {
              const generationId = generation.id;
              const persisted = await storage.transaction(async (tx) => {
                const partialMessage = await persistIncompleteMessage(tx, {
                  conversationId: id,
                  authorName: built.context.character.name,
                  model: generation!.model,
                  generationId,
                  content: partialContent,
                  status: "cancelled",
                });
                const finalized = unwrapResult(
                  await tx.generations.finalize(generationId, {
                    status: "cancelled",
                    partialContent,
                    finalMessageId: partialMessage?.id ?? null,
                    errorCode: "AI_GENERATION_CANCELLED",
                    errorMessage: "The generation was cancelled.",
                  }),
                );
                return { generation: finalized, message: partialMessage };
              });
              generation = persisted.generation;
              writeEvent({
                type: "cancelled",
                generation: aiGenerationSchema.parse(persisted.generation),
                message: persisted.message === null ? null : messageSchema.parse(persisted.message),
              });
            }
          } catch {
            // Persistence failures on cancellation must not crash the server.
          }
          finished = true;
          return;
        }

        const reason = error instanceof ServiceUnavailableError ? error.reason : "AI_REPLY_FAILED";
        const message =
          error instanceof ServiceUnavailableError
            ? error.message
            : "The AI reply could not be generated.";
        try {
          if (generation === null) {
            const tentativeTransport =
              providerInfo.capabilities?.streaming === false ? "non_stream" : "stream";
            const created = await repositories.generations.create({
              conversationId: id,
              providerId: providerInfo.providerId,
              providerName: providerInfo.providerName,
              providerType: providerInfo.providerType,
              model: providerInfo.model ?? "unknown",
              transport: tentativeTransport,
            });
            if (created.ok) {
              generation = created.value;
              activeEntry = generationRegistry.register(created.value.id, id, controller);
            }
          }
          if (generation !== null) {
            const generationId = generation.id;
            const failed = await storage.transaction(async (tx) => {
              const partialMessage = await persistIncompleteMessage(tx, {
                conversationId: id,
                authorName: built.context.character.name,
                model: generation!.model,
                generationId,
                content: partialContent,
                status: "failed",
              });
              const finalized = unwrapResult(
                await tx.generations.finalize(generationId, {
                  status: "failed",
                  partialContent,
                  finalMessageId: partialMessage?.id ?? null,
                  errorCode: reason,
                  errorMessage: message,
                }),
              );
              return finalized;
            });
            generation = failed;
          }
        } catch {
          // Sanitized error event still reports the failure.
        }
        finished = true;
        writeEvent({
          type: "error",
          generationId: generation?.id ?? null,
          code: reason,
          message,
          reason,
        });
      } finally {
        if (activeEntry !== null) generationRegistry.settle(activeEntry.generationId);
        else if (generation !== null) generationRegistry.settle(generation.id);
        raw.off("close", onRawClose);
        if (!raw.writableEnded) raw.end();
      }
    };

    void run();
    return reply;
  });

  app.post(
    `${API_ROUTES.conversations}/:id/generations/:generationId/cancel`,
    async (request, reply) => {
      const params = parseContract(generationParamsSchema, request.params, "Route parameters");
      const conversation = unwrapResult(await repositories.conversations.getById(params.id));
      let generation = unwrapResult(await repositories.generations.getById(params.generationId));
      if (generation.conversationId !== conversation.id) {
        throw new DomainError("NOT_FOUND", `AI generation ${params.generationId} was not found`, {
          details: { generationId: params.generationId },
        });
      }

      if (isActiveGenerationStatus(generation.status)) {
        const entry = generationRegistry.get(params.generationId);
        if (entry !== null) {
          generationRegistry.cancel(params.generationId);
          await entry.done;
        }
        generation = unwrapResult(await repositories.generations.getById(params.generationId));
        if (isActiveGenerationStatus(generation.status)) {
          // No live handler owns this generation (e.g. it was left active):
          // finalize it deterministically here.
          const character = unwrapResult(
            await repositories.characters.getById(conversation.characterId),
          );
          const generationId = generation.id;
          const model = generation.model;
          const existingPartial = generation.partialContent;
          const finalized = await storage.transaction(async (tx) => {
            const partialMessage = await persistIncompleteMessage(tx, {
              conversationId: conversation.id,
              authorName: character.name,
              model,
              generationId,
              content: existingPartial,
              status: "cancelled",
            });
            const updated = unwrapResult(
              await tx.generations.finalize(generationId, {
                status: "cancelled",
                partialContent: existingPartial,
                finalMessageId: partialMessage?.id ?? null,
                errorCode: "AI_GENERATION_CANCELLED",
                errorMessage: "The generation was cancelled.",
              }),
            );
            return { generation: updated, message: partialMessage };
          });
          generation = finalized.generation;
          return reply.code(200).send(
            cancelGenerationResponseSchema.parse({
              generation: aiGenerationSchema.parse(generation),
              message: finalized.message === null ? null : messageSchema.parse(finalized.message),
            }),
          );
        }
      }

      const message = await messageForGeneration(generation);
      return reply.code(200).send(
        cancelGenerationResponseSchema.parse({
          generation: aiGenerationSchema.parse(generation),
          message,
        }),
      );
    },
  );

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

  void toGenerationDto;
}
