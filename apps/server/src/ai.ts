import {
  aiReplyPayloadSchema,
  type AiProviderModelsResponse,
  type AiProviderTestResponse,
  type AiReplyPayload,
  type AiStatusResponse,
} from "@narrative/contracts";
import type {
  AiProvider as StoredAiProvider,
  AiProviderCapabilities,
  AiProviderType,
  Character,
  Conversation,
  Message,
  Story,
  Universe,
  World,
} from "@narrative/domain";
import { defaultAiProviderCapabilities } from "@narrative/domain";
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
  /** Pre-built layered narrative prompt (2.1). Falls back to the 2.0 builder when absent. */
  readonly systemContext?: string;
}

/** Resolved connection parameters for one provider (stored or environment). */
export interface AiConnection {
  readonly providerType: AiProviderType;
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly model: string;
  readonly temperature: number;
  readonly maxTokens: number | null;
  readonly topP: number | null;
  readonly contextWindow: number | null;
  readonly capabilities: AiProviderCapabilities;
}

export type AiStreamTransport = "stream" | "non_stream";

export interface AiProviderInfo {
  readonly configured: boolean;
  readonly providerId: string | null;
  readonly providerName: string | null;
  readonly providerType: AiProviderType | null;
  readonly model: string | null;
  readonly source: "stored" | "environment" | null;
  readonly capabilities: AiProviderCapabilities | null;
  readonly contextWindow: number | null;
  readonly baseUrl: string | null;
  readonly maxTokens: number | null;
  readonly temperature: number | null;
  readonly topP: number | null;
}

export interface AiStreamOptions {
  readonly signal?: AbortSignal;
  /** Called once the transport is known (real SSE stream or full non-streaming JSON). */
  readonly onTransportResolved?: (
    transport: AiStreamTransport,
    info: AiProviderInfo,
  ) => Promise<void> | void;
  /** Called for each progressive text fragment; `content` is the accumulated text. */
  readonly onDelta?: (delta: string, content: string) => Promise<void> | void;
}

export interface AiStreamResult {
  readonly transport: AiStreamTransport;
  readonly reply: string;
  readonly canonProposal: AiReplyPayload["canonProposal"] | null;
  readonly providerInfo: AiProviderInfo;
}

export type AiReplyPayloadNormalized = {
  readonly reply: string;
  readonly canonProposal: AiReplyPayload["canonProposal"] | null;
};

export interface AiConnectionInfo {
  readonly connection: AiConnection;
  readonly info: AiProviderInfo;
}

export interface AiProvider {
  getStatus(): Promise<AiStatusResponse>;
  getProviderInfo(): Promise<AiProviderInfo>;
  generateReply(context: AiReplyContext): Promise<AiReplyPayload>;
  generateReplyStream(context: AiReplyContext, options?: AiStreamOptions): Promise<AiStreamResult>;
  testConnection(
    connection: AiConnection,
    options?: { readonly probeCapabilities?: boolean },
  ): Promise<AiProviderTestResponse>;
  listModels(connection: AiConnection): Promise<AiProviderModelsResponse>;
}

export class AiStreamCancelledError extends Error {
  constructor() {
    super("The AI reply generation was cancelled.");
    this.name = "AiStreamCancelledError";
  }
}

export function connectionFromStoredProvider(provider: StoredAiProvider): AiConnection {
  return {
    providerType: provider.providerType,
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    temperature: provider.temperature,
    maxTokens: provider.maxTokens,
    topP: provider.topP,
    contextWindow: provider.contextWindow,
    capabilities: provider.capabilities,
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
const AI_STREAM_TIMEOUT_MS = 120_000;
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
  if (context.systemContext !== undefined && context.systemContext.length > 0) {
    return context.systemContext;
  }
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

function contentPartsToString(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return null;
  const parts: string[] = [];
  for (const part of value) {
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

function normalizeProviderPayload(rawContent: string): AiReplyPayloadNormalized {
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

function requestHeaders(
  connection: Pick<AiConnection, "apiKey">,
  withJsonBody: boolean,
  accept = "application/json",
): Record<string, string> {
  return {
    accept,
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

/**
 * Incrementally extracts the decoded `reply` string value from a streaming JSON
 * envelope. Escapes and multi-byte JSON unicode escapes are decoded only when
 * complete; incomplete trailing escapes are held until more text arrives.
 */
export function extractReplyJsonPrefix(raw: string): string {
  const match = /"reply"\s*:\s*"/.exec(raw);
  if (match === null) return "";
  let index = match.index + match[0].length;
  let output = "";
  while (index < raw.length) {
    const character = raw[index]!;
    if (character === '"') break;
    if (character === "\\") {
      if (index + 1 >= raw.length) break;
      const escape = raw[index + 1]!;
      switch (escape) {
        case '"':
          output += '"';
          index += 2;
          break;
        case "\\":
          output += "\\";
          index += 2;
          break;
        case "/":
          output += "/";
          index += 2;
          break;
        case "b":
          output += "\b";
          index += 2;
          break;
        case "f":
          output += "\f";
          index += 2;
          break;
        case "n":
          output += "\n";
          index += 2;
          break;
        case "r":
          output += "\r";
          index += 2;
          break;
        case "t":
          output += "\t";
          index += 2;
          break;
        case "u": {
          const hex = raw.slice(index + 2, index + 6);
          if (hex.length < 4) {
            return output;
          }
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            output += escape;
            index += 2;
            break;
          }
          output += String.fromCharCode(Number.parseInt(hex, 16));
          index += 6;
          break;
        }
        default:
          output += escape;
          index += 2;
          break;
      }
      continue;
    }
    output += character;
    index += 1;
  }
  return output;
}

class ReplyStreamExtractor {
  private raw = "";
  private mode: "undecided" | "json" | "plain" = "undecided";
  private emitted = "";

  push(chunk: string): string {
    this.raw += chunk;
    if (this.mode === "undecided") {
      const first = this.raw.trimStart()[0];
      if (first === undefined) return "";
      this.mode = first === "{" || first === "`" ? "json" : "plain";
    }
    if (this.mode === "plain") {
      const delta = this.raw.slice(this.emitted.length);
      this.emitted = this.raw;
      return delta;
    }
    const decoded = extractReplyJsonPrefix(this.raw);
    if (decoded.length > this.emitted.length && decoded.startsWith(this.emitted)) {
      const delta = decoded.slice(this.emitted.length);
      this.emitted = decoded;
      return delta;
    }
    return "";
  }

  finish(): { reply: string; canonProposal: AiReplyPayload["canonProposal"] | null } {
    if (this.mode === "plain" || this.mode === "undecided") {
      const reply = this.raw.trim();
      if (reply.length === 0) {
        throw new ServiceUnavailableError(
          "The AI provider response did not contain assistant text.",
          "AI_INVALID_RESPONSE",
        );
      }
      return { reply, canonProposal: null };
    }
    return normalizeProviderPayload(this.raw);
  }
}

function extractStreamDelta(body: unknown): string | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  if (record.error !== undefined && record.error !== null) {
    throw new ServiceUnavailableError(
      "The AI provider reported an error while streaming.",
      "AI_PROVIDER_ERROR",
    );
  }
  const choices = record.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0];
    if (typeof first === "object" && first !== null) {
      const choice = first as Record<string, unknown>;
      const delta = choice.delta;
      if (typeof delta === "object" && delta !== null) {
        const content = (delta as Record<string, unknown>).content;
        const text = contentPartsToString(content);
        if (text !== null) return text;
      }
      const message = choice.message;
      if (typeof message === "object" && message !== null) {
        const content = contentPartsToString((message as Record<string, unknown>).content);
        if (content !== null) return content;
      }
      const text = choice.text;
      if (typeof text === "string") return text;
    }
  }
  const message = record.message;
  if (typeof message === "object" && message !== null) {
    const content = contentPartsToString((message as Record<string, unknown>).content);
    if (content !== null) return content;
  }
  if (typeof record.response === "string") return record.response;
  return null;
}

function buildChatRequestBody(
  connection: AiConnection,
  context: AiReplyContext,
  stream: boolean,
): Record<string, unknown> {
  const capabilities = connection.capabilities;
  const body: Record<string, unknown> = {
    model: connection.model,
    messages: [
      { role: "system", content: NARRATIVE_AI_SYSTEM_PROMPT },
      { role: "user", content: buildNarrativePrompt(context) },
    ],
  };
  if (capabilities.temperature) {
    body.temperature = connection.temperature;
  }
  if (connection.maxTokens !== null && capabilities.maxTokens) {
    body.max_tokens = connection.maxTokens;
  }
  if (connection.topP !== null && capabilities.topP) {
    body.top_p = connection.topP;
  }
  if (stream) body.stream = true;
  return body;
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
      topP: null,
      contextWindow: null,
      capabilities: defaultAiProviderCapabilities("openai-compatible"),
    };
  }

  function infoForStored(provider: StoredAiProvider): AiProviderInfo {
    return {
      configured: true,
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.providerType,
      model: provider.model,
      source: "stored",
      capabilities: provider.capabilities,
      contextWindow: provider.contextWindow,
      baseUrl: provider.baseUrl,
      maxTokens: provider.maxTokens,
      temperature: provider.temperature,
      topP: provider.topP,
    };
  }

  function infoForEnvironment(connection: AiConnection): AiProviderInfo {
    return {
      configured: true,
      providerId: null,
      providerName: null,
      providerType: "openai-compatible",
      model: connection.model,
      source: "environment",
      capabilities: connection.capabilities,
      contextWindow: connection.contextWindow,
      baseUrl: connection.baseUrl,
      maxTokens: connection.maxTokens,
      temperature: connection.temperature,
      topP: connection.topP,
    };
  }

  async function resolveConnection(): Promise<AiConnectionInfo | null> {
    const stored = await loadStoredActive();
    if (stored !== null) {
      return { connection: connectionForStored(stored), info: infoForStored(stored) };
    }
    const environment = connectionForEnvironment();
    if (environment !== null) {
      return { connection: environment, info: infoForEnvironment(environment) };
    }
    return null;
  }

  function ensureFetch(): void {
    if (typeof fetchFn !== "function") {
      throw new ServiceUnavailableError(
        "The AI provider transport is unavailable.",
        "AI_TRANSPORT_UNAVAILABLE",
      );
    }
  }

  async function fetchModels(connection: AiConnection): Promise<string[]> {
    ensureFetch();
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

  async function probeChatCapabilities(
    connection: AiConnection,
  ): Promise<
    { ok: true; streaming: boolean } | { ok: false; streaming: boolean; message: string }
  > {
    const endpoint = `${connection.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, AI_DISCOVERY_TIMEOUT_MS);
    const basePayload = {
      model: connection.model,
      messages: [{ role: "user", content: "Reply with the single word: ok" }],
      max_tokens: 16,
    };
    try {
      const streamingResponse = await fetchFn(endpoint, {
        method: "POST",
        headers: requestHeaders(connection, true, "text/event-stream, application/json"),
        body: JSON.stringify({ ...basePayload, stream: true }),
        signal: controller.signal,
      });
      const contentType = streamingResponse.headers.get("content-type")?.toLowerCase() ?? "";
      if (streamingResponse.ok) {
        if (contentType.includes("text/event-stream")) {
          const reader = streamingResponse.body?.getReader();
          if (reader !== undefined) {
            let sawData = false;
            const decoder = new TextDecoder();
            try {
              for (let count = 0; count < 8; count += 1) {
                const chunk = await reader.read();
                if (chunk.done) break;
                const text = decoder.decode(chunk.value, { stream: true });
                if (/^\s*data:\s*\{/m.test(text)) {
                  sawData = true;
                  break;
                }
              }
            } finally {
              await reader.cancel().catch(() => undefined);
            }
            return { ok: true, streaming: sawData };
          }
          return { ok: true, streaming: false };
        }
        // The provider accepted the request but answered with a plain JSON body.
        await streamingResponse.body?.cancel().catch(() => undefined);
        return { ok: true, streaming: false };
      }
      await streamingResponse.body?.cancel().catch(() => undefined);
      if (streamingResponse.status === 400 || streamingResponse.status === 422) {
        // Retry once without streaming to confirm the chat endpoint works.
        const plainResponse = await fetchFn(endpoint, {
          method: "POST",
          headers: requestHeaders(connection, true),
          body: JSON.stringify(basePayload),
          signal: controller.signal,
        });
        if (plainResponse.ok) {
          await plainResponse.body?.cancel().catch(() => undefined);
          return { ok: true, streaming: false };
        }
        await plainResponse.body?.cancel().catch(() => undefined);
        return {
          ok: false,
          streaming: false,
          message: "The AI provider rejected the chat capability probe.",
        };
      }
      return {
        ok: false,
        streaming: false,
        message: "The AI provider rejected the chat capability probe.",
      };
    } catch {
      return {
        ok: false,
        streaming: false,
        message: timedOut
          ? "The AI provider timed out during the chat capability probe."
          : "The AI provider could not be reached.",
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function readSseStream(
    response: Response,
    onContent: (chunk: string) => Promise<void>,
    shouldStop: () => boolean,
  ): Promise<void> {
    const reader = response.body?.getReader();
    if (reader === undefined) {
      throw new ServiceUnavailableError(
        "The AI provider returned an unreadable stream.",
        "AI_INVALID_RESPONSE",
      );
    }
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;
    let streamError: ServiceUnavailableError | null = null;

    const processBlock = async (block: string): Promise<void> => {
      const dataLines: string[] = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
      if (dataLines.length === 0) return;
      const data = dataLines.join("\n").trim();
      if (data.length === 0) return;
      if (data === "[DONE]") {
        finished = true;
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(data) as unknown;
      } catch {
        return;
      }
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        const errorField = (parsed as Record<string, unknown>).error;
        if (errorField !== undefined && errorField !== null) {
          streamError = new ServiceUnavailableError(
            "The AI provider reported an error while streaming.",
            "AI_PROVIDER_ERROR",
          );
          finished = true;
          return;
        }
      }
      const delta = extractStreamDelta(parsed);
      if (delta !== null && delta.length > 0) {
        await onContent(delta);
      }
    };

    try {
      while (!finished && !shouldStop()) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        for (;;) {
          const separator = /\r?\n\r?\n/.exec(buffer);
          if (separator === null) break;
          const block = buffer.slice(0, separator.index);
          buffer = buffer.slice(separator.index + separator[0].length);
          await processBlock(block);
          if (finished || streamError !== null) break;
        }
      }
      if (!finished && streamError === null && !shouldStop()) {
        buffer += decoder.decode();
        if (buffer.trim().length > 0) {
          await processBlock(buffer);
        }
      }
    } finally {
      if (finished || streamError !== null || shouldStop()) {
        await reader.cancel().catch(() => undefined);
      }
      reader.releaseLock?.();
    }
    if (streamError !== null) throw streamError;
  }

  async function requestCompletion(
    fetchImpl: typeof fetch,
    connection: AiConnection,
    context: AiReplyContext,
    stream: boolean,
    signal: AbortSignal,
  ): Promise<Response> {
    const endpoint = `${connection.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    return fetchImpl(endpoint, {
      method: "POST",
      headers: requestHeaders(
        connection,
        true,
        stream ? "text/event-stream, application/json" : "application/json",
      ),
      body: JSON.stringify(buildChatRequestBody(connection, context, stream)),
      signal,
    });
  }

  async function handleNonStreamingResponse(
    response: Response,
    info: AiProviderInfo,
    options: AiStreamOptions | undefined,
  ): Promise<AiStreamResult> {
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
    const payload = normalizeProviderPayload(content);
    await options?.onTransportResolved?.("non_stream", info);
    if (options?.onDelta !== undefined) {
      await options.onDelta(payload.reply, payload.reply);
    }
    return {
      transport: "non_stream",
      reply: payload.reply,
      canonProposal: payload.canonProposal,
      providerInfo: info,
    };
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

    getProviderInfo: async () => {
      const resolved = await resolveConnection();
      if (resolved !== null) return resolved.info;
      return {
        configured: false,
        providerId: null,
        providerName: null,
        providerType: null,
        model: null,
        source: null,
        capabilities: null,
        contextWindow: null,
        baseUrl: null,
        maxTokens: null,
        temperature: null,
        topP: null,
      };
    },

    generateReply: async (context) => {
      const resolved = await resolveConnection();
      if (resolved === null) {
        throw new ServiceUnavailableError(
          "AI reply generation is not configured on the server. Manual roleplay writing remains available.",
          "AI_NOT_CONFIGURED",
        );
      }
      const connection = resolved.connection;
      ensureFetch();
      const controller = new AbortController();
      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, AI_REQUEST_TIMEOUT_MS);
      let response: Response;
      try {
        response = await requestCompletion(fetchFn, connection, context, false, controller.signal);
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

    generateReplyStream: async (context, streamOptions = {}) => {
      const resolved = await resolveConnection();
      if (resolved === null) {
        throw new ServiceUnavailableError(
          "AI reply generation is not configured on the server. Manual roleplay writing remains available.",
          "AI_NOT_CONFIGURED",
        );
      }
      ensureFetch();
      const { connection, info } = resolved;
      const externalSignal = streamOptions.signal;
      if (externalSignal?.aborted) {
        throw new AiStreamCancelledError();
      }
      const controller = new AbortController();
      let timedOut = false;
      let responseStarted = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, AI_STREAM_TIMEOUT_MS);
      const onExternalAbort = (): void => {
        controller.abort();
      };
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

      try {
        // Providers that were probed as non-streaming go straight to the plain
        // JSON request; nobody pretends to stream text progressively.
        let response: Response;
        let streamRequested = connection.capabilities.streaming;
        try {
          response = await requestCompletion(
            fetchFn,
            connection,
            context,
            streamRequested,
            controller.signal,
          );
        } catch {
          if (externalSignal?.aborted === true) throw new AiStreamCancelledError();
          if (timedOut) {
            throw new ServiceUnavailableError(
              "The AI provider timed out while processing the reply.",
              "AI_REQUEST_TIMEOUT",
              { timedOut: true },
            );
          }
          throw new ServiceUnavailableError(
            "The AI provider could not be reached.",
            "AI_PROVIDER_UNREACHABLE",
            { timedOut: false },
          );
        }

        if (streamRequested && (response.status === 400 || response.status === 422)) {
          // The provider rejected `stream: true`: retry once without streaming.
          await response.body?.cancel().catch(() => undefined);
          streamRequested = false;
          try {
            response = await requestCompletion(
              fetchFn,
              connection,
              context,
              false,
              controller.signal,
            );
          } catch {
            if (externalSignal?.aborted === true) throw new AiStreamCancelledError();
            if (timedOut) {
              throw new ServiceUnavailableError(
                "The AI provider timed out while processing the reply.",
                "AI_REQUEST_TIMEOUT",
                { timedOut: true },
              );
            }
            throw new ServiceUnavailableError(
              "The AI provider could not be reached.",
              "AI_PROVIDER_UNREACHABLE",
              { timedOut: false },
            );
          }
        }

        if (!response.ok) {
          throw new ServiceUnavailableError(
            "The AI provider rejected the reply request.",
            "AI_PROVIDER_ERROR",
            { upstreamStatus: response.status },
          );
        }
        responseStarted = true;

        const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
        if (!streamRequested || !contentType.includes("text/event-stream")) {
          return await handleNonStreamingResponse(response, info, streamOptions);
        }

        await streamOptions.onTransportResolved?.("stream", info);
        const extractor = new ReplyStreamExtractor();
        let content = "";
        await readSseStream(
          response,
          async (chunk) => {
            const delta = extractor.push(chunk);
            if (delta.length > 0) {
              content += delta;
              await streamOptions.onDelta?.(delta, content);
            }
          },
          () => controller.signal.aborted,
        );
        if (externalSignal?.aborted === true) throw new AiStreamCancelledError();
        const final = extractor.finish();
        if (final.reply.startsWith(content) && final.reply.length > content.length) {
          const suffix = final.reply.slice(content.length);
          content = final.reply;
          await streamOptions.onDelta?.(suffix, content);
        }
        return {
          transport: "stream",
          reply: final.reply,
          canonProposal: final.canonProposal,
          providerInfo: info,
        };
      } catch (error) {
        if (externalSignal?.aborted === true) {
          throw new AiStreamCancelledError();
        }
        if (error instanceof AiStreamCancelledError) throw error;
        if (timedOut) {
          throw new ServiceUnavailableError(
            "The AI provider timed out while streaming the reply.",
            "AI_REQUEST_TIMEOUT",
            { timedOut: true },
          );
        }
        if (error instanceof ServiceUnavailableError) throw error;
        throw new ServiceUnavailableError(
          responseStarted
            ? "The AI provider stream was interrupted."
            : "The AI provider could not be reached.",
          responseStarted ? "AI_STREAM_INTERRUPTED" : "AI_PROVIDER_UNREACHABLE",
          { timedOut: false },
        );
      } finally {
        clearTimeout(timeoutId);
        externalSignal?.removeEventListener("abort", onExternalAbort);
      }
    },

    testConnection: async (connection, testOptions = {}) => {
      const startedAt = Date.now();
      const probedAt = new Date().toISOString();
      try {
        const models = await fetchModels(connection);
        let capabilities: AiProviderCapabilities = {
          ...connection.capabilities,
          probedAt,
        };
        if (testOptions.probeCapabilities === true) {
          ensureFetch();
          const probe = await probeChatCapabilities(connection);
          if (!probe.ok) {
            return {
              ok: false,
              models,
              message: probe.message,
              latencyMs: Date.now() - startedAt,
              capabilities: { ...connection.capabilities, streaming: false, probedAt },
            };
          }
          capabilities = {
            ...connection.capabilities,
            streaming: probe.streaming,
            probedAt,
          };
        }
        return {
          ok: true,
          models,
          message: "Connection successful.",
          latencyMs: Date.now() - startedAt,
          capabilities,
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
