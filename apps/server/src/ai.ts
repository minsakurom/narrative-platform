import {
  aiReplyPayloadSchema,
  type AiProviderModelsResponse,
  type AiProviderTestResponse,
  type AiReplyPayload,
  type AiStatusResponse,
} from "@narrative/contracts";
import type {
  AiProvider as StoredAiProvider,
  AiProviderType,
  Character,
  Conversation,
  Message,
  Story,
  Universe,
  World,
} from "@narrative/domain";
import type { NarrativeStorage } from "@narrative/storage";
import type { AiConfig } from "./config.js";
import { ServiceUnavailableError } from "./errors.js";

/** Narrative context assembled server-side for an AI roleplay reply. */
export interface AiReplyContext {
  readonly conversation: Conversation;
  readonly world: World;
  readonly universe: Universe;
  readonly character: Character;
  readonly story: Story | null;
  readonly messages: readonly Message[];
}

/** Resolved connection parameters for one provider (stored or environment). */
export interface AiConnection {
  readonly providerType: AiProviderType;
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly model: string;
  readonly temperature: number;
  readonly maxTokens: number | null;
}

export interface AiProvider {
  getStatus(): Promise<AiStatusResponse>;
  generateReply(context: AiReplyContext): Promise<AiReplyPayload>;
  testConnection(connection: AiConnection): Promise<AiProviderTestResponse>;
  listModels(connection: AiConnection): Promise<AiProviderModelsResponse>;
}

export function connectionFromStoredProvider(provider: StoredAiProvider): AiConnection {
  return {
    providerType: provider.providerType,
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    temperature: provider.temperature,
    maxTokens: provider.maxTokens,
  };
}

export interface CreateAiProviderOptions {
  /** Optional server-only environment fallback; never sent to clients. */
  readonly config?: AiConfig;
  /** Storage used to resolve the active stored provider per request. */
  readonly storage?: NarrativeStorage;
  /** Optional transport override, primarily for deterministic tests. */
  readonly fetchFn?: typeof fetch;
}

const AI_REQUEST_TIMEOUT_MS = 45_000;
const AI_DISCOVERY_TIMEOUT_MS = 15_000;

const NARRATIVE_AI_SYSTEM_PROMPT = [
  "You are a roleplay narrative assistant. Reply in the voice of the given character and stay consistent with the supplied world, universe, character and story canon.",
  "Return ONLY a single JSON object with this shape:",
  '{"reply":"<in-character reply>","canonProposal":null}',
  "You may optionally set canonProposal to propose persistent canon edits, but only when the scene clearly establishes one:",
  '{"reply":"<in-character reply>","canonProposal":{"summary":"<short rationale>","changes":[{"kind":"update_world_description","description":"..."}|{"kind":"update_character_description","characterId":"<exact character UUID from context>","description":"..."}|{"kind":"update_character_status","characterId":"<exact character UUID from context>","status":"<short status>"}|{"kind":"update_story_description","storyId":"<exact story UUID from context>","description":"..."}]}}',
  "Never claim that canon has been updated. Proposals are pending until the user explicitly confirms them.",
  "Use exact entity identifiers from the provided context. If no canon edit is warranted, set canonProposal to null. Do not include markdown fences or any text outside the JSON object.",
].join("\n");

function buildNarrativePrompt(context: AiReplyContext): string {
  const transcript = context.messages.map((message, index) => ({
    sequence: message.sequence,
    role: message.role,
    authorName: message.authorName,
    content: message.content,
    createdAt: message.createdAt,
    index,
  }));

  const payload = {
    conversation: {
      id: context.conversation.id,
      title: context.conversation.title,
      scene: context.conversation.scene,
      metadata: context.conversation.metadata,
    },
    universe: {
      id: context.universe.id,
      name: context.universe.name,
      description: context.universe.description,
      metadata: context.universe.metadata,
    },
    world: {
      id: context.world.id,
      name: context.world.name,
      description: context.world.description,
      worldConfiguration: context.world.worldConfiguration,
      metadata: context.world.metadata,
    },
    character: {
      id: context.character.id,
      name: context.character.name,
      description: context.character.description,
      personality: context.character.personality,
      currentState: context.character.currentState,
      attributes: context.character.attributes,
    },
    story:
      context.story === null
        ? null
        : {
            id: context.story.id,
            name: context.story.name,
            description: context.story.description,
            status: context.story.status,
            metadata: context.story.metadata,
          },
    messages: transcript.map(({ index: _index, ...message }) => message),
  };

  return [
    "Continue the roleplay conversation using only this stored narrative context:",
    JSON.stringify(payload),
  ].join("\n\n");
}

function extractMessageContent(body: unknown): string | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const choices = (body as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0];
  if (typeof first !== "object" || first === null) return null;
  const message = (first as { message?: unknown }).message;
  if (typeof message !== "object" || message === null) return null;
  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part === "string") {
      parts.push(part);
    } else if (typeof part === "object" && part !== null) {
      const text = (part as { text?: unknown }).text;
      if (typeof text === "string") parts.push(text);
    }
  }
  return parts.length > 0 ? parts.join("") : null;
}

/** Extracts available model identifiers from OpenAI-compatible and Ollama payloads. */
export function extractModelIds(body: unknown): string[] {
  const ids = new Set<string>();
  if (typeof body !== "object" || body === null) return [];
  const data = (body as { data?: unknown }).data;
  if (Array.isArray(data)) {
    for (const entry of data) {
      if (typeof entry === "object" && entry !== null) {
        const id = (entry as { id?: unknown }).id;
        if (typeof id === "string" && id.trim().length > 0) ids.add(id.trim());
      }
    }
  }
  const models = (body as { models?: unknown }).models;
  if (Array.isArray(models)) {
    for (const entry of models) {
      if (typeof entry === "string" && entry.trim().length > 0) {
        ids.add(entry.trim());
      } else if (typeof entry === "object" && entry !== null) {
        const name = (entry as { name?: unknown; model?: unknown }).name;
        const model = (entry as { name?: unknown; model?: unknown }).model;
        if (typeof name === "string" && name.trim().length > 0) ids.add(name.trim());
        else if (typeof model === "string" && model.trim().length > 0) ids.add(model.trim());
      }
    }
  }
  return [...ids].sort((left, right) => left.localeCompare(right));
}

function tryParseJson(candidate: string): unknown | undefined {
  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Parses model output tolerantly: plain JSON, fenced JSON and JSON embedded in
 * brief prose are all accepted. Invalid output is rejected rather than guessed.
 */
function parseJsonObjectFromModelOutput(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;

  const direct = tryParseJson(trimmed);
  if (direct !== undefined) return direct;

  const fenceMatch = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(trimmed);
  if (fenceMatch?.[1] !== undefined) {
    const fenced = tryParseJson(fenceMatch[1].trim());
    if (fenced !== undefined) return fenced;
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return tryParseJson(trimmed.slice(firstBrace, lastBrace + 1));
  }
  return undefined;
}

function normalizeProviderPayload(rawContent: string): AiReplyPayload {
  const parsedJson = parseJsonObjectFromModelOutput(rawContent);
  if (parsedJson === undefined) {
    throw new ServiceUnavailableError(
      "The AI provider returned a response that was not valid JSON.",
      "AI_INVALID_RESPONSE",
    );
  }
  const parsed = aiReplyPayloadSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new ServiceUnavailableError(
      "The AI provider returned a response that did not match the reply contract.",
      "AI_INVALID_RESPONSE",
    );
  }
  return {
    reply: parsed.data.reply,
    canonProposal: parsed.data.canonProposal ?? null,
  };
}

function requestHeaders(connection: Pick<AiConnection, "apiKey">, withJsonBody: boolean): Record<string, string> {
  return {
    accept: "application/json",
    ...(withJsonBody ? { "content-type": "application/json" } : {}),
    ...(connection.apiKey !== null && connection.apiKey.length > 0
      ? { authorization: `Bearer ${connection.apiKey}` }
      : {}),
  };
}

function statusFromStored(provider: StoredAiProvider): AiStatusResponse {
  return {
    configured: true,
    provider: provider.providerType === "ollama" ? "ollama" : "openai-compatible",
    model: provider.model,
    providerId: provider.id,
    providerName: provider.name,
    providerType: provider.providerType,
    source: "stored",
  };
}

export function createAiProvider(options: CreateAiProviderOptions): AiProvider {
  const config = options.config;
  const storage = options.storage;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  async function loadStoredActive(): Promise<StoredAiProvider | null> {
    if (storage === undefined) return null;
    const result = await storage.repositories.aiProviders.getActive();
    return result.ok ? result.value : null;
  }

  function connectionForStored(provider: StoredAiProvider): AiConnection {
    return connectionFromStoredProvider(provider);
  }

  function connectionForEnvironment(): AiConnection | null {
    if (config === undefined) return null;
    return {
      providerType: "openai-compatible",
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      model: config.model,
      temperature: 0.7,
      maxTokens: null,
    };
  }

  async function resolveConnection(): Promise<AiConnection | null> {
    const stored = await loadStoredActive();
    if (stored !== null) return connectionForStored(stored);
    return connectionForEnvironment();
  }

  async function fetchModels(connection: AiConnection): Promise<string[]> {
    if (typeof fetchFn !== "function") {
      throw new ServiceUnavailableError(
        "The AI provider transport is unavailable.",
        "AI_TRANSPORT_UNAVAILABLE",
      );
    }
    const endpoint = `${connection.baseUrl.replace(/\/+$/, "")}/models`;
    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, AI_DISCOVERY_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetchFn(endpoint, {
        method: "GET",
        headers: requestHeaders(connection, false),
        signal: controller.signal,
      });
    } catch {
      throw new ServiceUnavailableError(
        "The AI provider could not be reached.",
        "AI_PROVIDER_UNREACHABLE",
        { timedOut },
      );
    } finally {
      clearTimeout(timeoutId);
    }
    if (!response.ok) {
      throw new ServiceUnavailableError(
        "The AI provider rejected the model discovery request.",
        "AI_PROVIDER_ERROR",
        { upstreamStatus: response.status },
      );
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new ServiceUnavailableError(
        "The AI provider returned an unreadable model list.",
        "AI_INVALID_RESPONSE",
      );
    }
    return extractModelIds(body);
  }

  return {
    getStatus: async () => {
      const stored = await loadStoredActive();
      if (stored !== null) return statusFromStored(stored);
      if (config !== undefined) {
        return {
          configured: true,
          provider: "openai-compatible",
          model: config.model,
        };
      }
      return { configured: false, provider: null, model: null };
    },

    generateReply: async (context) => {
      const connection = await resolveConnection();
      if (connection === null) {
        throw new ServiceUnavailableError(
          "AI reply generation is not configured on the server. Manual roleplay writing remains available.",
          "AI_NOT_CONFIGURED",
        );
      }
      if (typeof fetchFn !== "function") {
        throw new ServiceUnavailableError(
          "The AI provider transport is unavailable.",
          "AI_TRANSPORT_UNAVAILABLE",
        );
      }
      const controller = new AbortController();
      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, AI_REQUEST_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetchFn(`${connection.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
          method: "POST",
          headers: requestHeaders(connection, true),
          body: JSON.stringify({
            model: connection.model,
            temperature: connection.temperature,
            ...(connection.maxTokens !== null ? { max_tokens: connection.maxTokens } : {}),
            messages: [
              { role: "system", content: NARRATIVE_AI_SYSTEM_PROMPT },
              { role: "user", content: buildNarrativePrompt(context) },
            ],
          }),
          signal: controller.signal,
        });
      } catch {
        throw new ServiceUnavailableError(
          "The AI provider could not be reached.",
          "AI_PROVIDER_UNREACHABLE",
          { timedOut },
        );
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        // Do not forward upstream bodies: they may echo authorization context or
        // model internals. A sanitized status is enough for operators.
        throw new ServiceUnavailableError(
          "The AI provider rejected the reply request.",
          "AI_PROVIDER_ERROR",
          { upstreamStatus: response.status },
        );
      }

      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new ServiceUnavailableError(
          "The AI provider returned an unreadable response.",
          "AI_INVALID_RESPONSE",
        );
      }
      const content = extractMessageContent(body);
      if (content === null) {
        throw new ServiceUnavailableError(
          "The AI provider response did not contain assistant text.",
          "AI_INVALID_RESPONSE",
        );
      }
      return normalizeProviderPayload(content);
    },

    testConnection: async (connection) => {
      const startedAt = Date.now();
      try {
        const models = await fetchModels(connection);
        return {
          ok: true,
          models,
          message: "Connection successful.",
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        const message =
          error instanceof ServiceUnavailableError
            ? error.message
            : "The AI provider could not be reached.";
        return {
          ok: false,
          models: [],
          message,
          latencyMs: Date.now() - startedAt,
        };
      }
    },

    listModels: async (connection) => {
      const models = await fetchModels(connection);
      return { models };
    },
  };
}
