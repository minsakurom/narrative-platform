import { readClock, type Clock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { generateEntityId } from "./ids.js";
import {
  AI_PROVIDER_TYPES,
  MAX_AI_CONTEXT_WINDOW,
  MAX_AI_DISCOVERED_MODELS,
  MAX_AI_MAX_TOKENS,
  MAX_AI_TEMPERATURE,
  MAX_AI_TEST_MESSAGE_LENGTH,
  MAX_AI_TOP_P,
  MIN_AI_CONTEXT_WINDOW,
  MIN_AI_MAX_TOKENS,
  MIN_AI_TEMPERATURE,
  MIN_AI_TOP_P,
  type AiProviderTypeValue,
} from "./values.js";
import { isValidIsoTimestamp } from "./validation.js";

export type AiProviderType = AiProviderTypeValue;

export interface AiProviderCapabilities {
  readonly streaming: boolean;
  readonly temperature: boolean;
  readonly topP: boolean;
  readonly maxTokens: boolean;
  readonly modelDiscovery: boolean;
  readonly probedAt: string | null;
}

export function defaultAiProviderCapabilities(
  _providerType: AiProviderType,
): AiProviderCapabilities {
  return {
    streaming: true,
    temperature: true,
    topP: true,
    maxTokens: true,
    modelDiscovery: true,
    probedAt: null,
  };
}

export function normalizeAiProviderCapabilities(
  value: unknown,
  providerType: AiProviderType,
): AiProviderCapabilities {
  const defaults = defaultAiProviderCapabilities(providerType);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return defaults;
  }
  const record = value as Record<string, unknown>;
  const flag = (key: string, fallback: boolean): boolean =>
    typeof record[key] === "boolean" ? (record[key] as boolean) : fallback;
  const probedAt =
    typeof record.probedAt === "string" && isValidIsoTimestamp(record.probedAt)
      ? record.probedAt
      : null;
  return {
    streaming: flag("streaming", defaults.streaming),
    temperature: flag("temperature", defaults.temperature),
    topP: flag("topP", defaults.topP),
    maxTokens: flag("maxTokens", defaults.maxTokens),
    modelDiscovery: flag("modelDiscovery", defaults.modelDiscovery),
    probedAt,
  };
}

export const DEFAULT_AI_BASE_URLS: Readonly<Record<AiProviderType, string>> = {
  openai: "https://api.openai.com/v1",
  "openai-compatible": "https://api.openai.com/v1",
  ollama: "http://127.0.0.1:11434/v1",
};

export const DEFAULT_AI_TEMPERATURE = 0.7;
export const MAX_AI_PROVIDER_NAME_LENGTH = 120;
export const MAX_AI_MODEL_LENGTH = 200;
export const MAX_AI_BASE_URL_LENGTH = 2_000;
export const MAX_AI_API_KEY_LENGTH = 4_096;

export interface AiProvider {
  readonly id: string;
  readonly name: string;
  readonly providerType: AiProviderType;
  readonly baseUrl: string;
  /** Server-side secret. Never returned by HTTP APIs or logs. */
  readonly apiKey: string | null;
  readonly model: string;
  readonly temperature: number;
  readonly maxTokens: number | null;
  readonly topP: number | null;
  readonly contextWindow: number | null;
  readonly capabilities: AiProviderCapabilities;
  readonly lastTestedAt: string | null;
  readonly lastTestStatus: "ok" | "failed" | null;
  readonly lastTestMessage: string | null;
  readonly lastTestLatencyMs: number | null;
  readonly discoveredModels: readonly string[];
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface CreateAiProviderInput {
  readonly id?: string;
  readonly name: string;
  readonly providerType: AiProviderType;
  readonly baseUrl?: string;
  readonly apiKey?: string | null;
  readonly model: string;
  readonly temperature?: number;
  readonly maxTokens?: number | null;
  readonly topP?: number | null;
  readonly contextWindow?: number | null;
  readonly isActive?: boolean;
}

export interface UpdateAiProviderInput {
  readonly name?: string;
  readonly providerType?: AiProviderType;
  readonly baseUrl?: string;
  readonly apiKey?: string | null;
  readonly model?: string;
  readonly temperature?: number;
  readonly maxTokens?: number | null;
  readonly topP?: number | null;
  readonly contextWindow?: number | null;
  readonly isActive?: boolean;
  readonly expectedVersion?: number;
}

export interface AiProviderTestRecord {
  readonly testedAt: string;
  readonly status: "ok" | "failed";
  readonly message: string;
  readonly latencyMs: number | null;
  readonly models?: readonly string[];
}

export interface AiProviderProbeRecord extends AiProviderTestRecord {
  readonly capabilities: AiProviderCapabilities;
}

function validation(message: string, field: string): DomainError {
  return new DomainError("VALIDATION_ERROR", message, { details: { field } });
}

function normalizeName(value: unknown): string {
  if (typeof value !== "string") throw validation("Provider name is required", "name");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_AI_PROVIDER_NAME_LENGTH) {
    throw validation(
      `Provider name must be between 1 and ${MAX_AI_PROVIDER_NAME_LENGTH} characters`,
      "name",
    );
  }
  return trimmed;
}

function normalizeProviderType(value: unknown): AiProviderType {
  if (typeof value === "string" && (AI_PROVIDER_TYPES as readonly string[]).includes(value)) {
    return value as AiProviderType;
  }
  throw validation(`providerType must be one of: ${AI_PROVIDER_TYPES.join(", ")}`, "providerType");
}

export function normalizeAiBaseUrl(value: unknown): string {
  if (typeof value !== "string") throw validation("baseUrl is required", "baseUrl");
  const trimmed = value.trim().replace(/\/+$/, "");
  if (trimmed.length < 1 || trimmed.length > MAX_AI_BASE_URL_LENGTH) {
    throw validation("baseUrl has an invalid length", "baseUrl");
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw validation("baseUrl must be a valid http(s) URL", "baseUrl");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw validation("baseUrl must use http or https", "baseUrl");
  }
  if (url.username !== "" || url.password !== "") {
    throw validation("baseUrl must not contain embedded credentials", "baseUrl");
  }
  if (url.search !== "" || url.hash !== "") {
    throw validation("baseUrl must not contain a query string or fragment", "baseUrl");
  }
  return trimmed;
}

function normalizeModel(value: unknown): string {
  if (typeof value !== "string") throw validation("Model is required", "model");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_AI_MODEL_LENGTH) {
    throw validation(`Model must be between 1 and ${MAX_AI_MODEL_LENGTH} characters`, "model");
  }
  return trimmed;
}

function normalizeApiKey(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw validation("apiKey must be a string", "apiKey");
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_AI_API_KEY_LENGTH) {
    throw validation("apiKey is too long", "apiKey");
  }
  return trimmed;
}

function normalizeTemperature(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw validation("temperature must be a finite number", "temperature");
  }
  if (value < MIN_AI_TEMPERATURE || value > MAX_AI_TEMPERATURE) {
    throw validation(
      `temperature must be between ${MIN_AI_TEMPERATURE} and ${MAX_AI_TEMPERATURE}`,
      "temperature",
    );
  }
  return value;
}

function normalizeMaxTokens(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_AI_MAX_TOKENS ||
    value > MAX_AI_MAX_TOKENS
  ) {
    throw validation(
      `maxTokens must be an integer between ${MIN_AI_MAX_TOKENS} and ${MAX_AI_MAX_TOKENS} or null`,
      "maxTokens",
    );
  }
  return value;
}

function normalizeTopP(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw validation("topP must be a finite number or null", "topP");
  }
  if (value < MIN_AI_TOP_P || value > MAX_AI_TOP_P) {
    throw validation(`topP must be between ${MIN_AI_TOP_P} and ${MAX_AI_TOP_P} or null`, "topP");
  }
  return value;
}

function normalizeContextWindow(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_AI_CONTEXT_WINDOW ||
    value > MAX_AI_CONTEXT_WINDOW
  ) {
    throw validation(
      `contextWindow must be an integer between ${MIN_AI_CONTEXT_WINDOW} and ${MAX_AI_CONTEXT_WINDOW} or null`,
      "contextWindow",
    );
  }
  return value;
}

function normalizeDiscoveredModels(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<string>();
  for (const entry of value) {
    if (typeof entry === "string") {
      const trimmed = entry.trim();
      if (trimmed.length > 0 && trimmed.length <= MAX_AI_MODEL_LENGTH) unique.add(trimmed);
    }
    if (unique.size >= MAX_AI_DISCOVERED_MODELS) break;
  }
  return [...unique];
}

export function createAiProvider(
  input: CreateAiProviderInput,
  clock: Clock = systemClock,
): AiProvider {
  const providerType = normalizeProviderType(input.providerType);
  const now = readClock(clock);
  return {
    id: input.id ?? generateEntityId(),
    name: normalizeName(input.name),
    providerType,
    baseUrl: normalizeAiBaseUrl(input.baseUrl ?? DEFAULT_AI_BASE_URLS[providerType]),
    apiKey: normalizeApiKey(input.apiKey),
    model: normalizeModel(input.model),
    temperature: normalizeTemperature(input.temperature ?? DEFAULT_AI_TEMPERATURE),
    maxTokens: normalizeMaxTokens(input.maxTokens ?? null),
    topP: normalizeTopP(input.topP ?? null),
    contextWindow: normalizeContextWindow(input.contextWindow ?? null),
    capabilities: defaultAiProviderCapabilities(providerType),
    lastTestedAt: null,
    lastTestStatus: null,
    lastTestMessage: null,
    lastTestLatencyMs: null,
    discoveredModels: [],
    isActive: input.isActive === true,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

export function updateAiProvider(
  current: AiProvider,
  input: UpdateAiProviderInput,
  clock: Clock = systemClock,
): AiProvider {
  if (input.expectedVersion !== undefined && input.expectedVersion !== current.version) {
    throw new DomainError("CONFLICT", `AI provider ${current.id} was modified concurrently`, {
      details: {
        expectedVersion: input.expectedVersion,
        actualVersion: current.version,
      },
    });
  }
  const providerType =
    input.providerType !== undefined
      ? normalizeProviderType(input.providerType)
      : current.providerType;
  return {
    ...current,
    name: input.name !== undefined ? normalizeName(input.name) : current.name,
    providerType,
    baseUrl:
      input.baseUrl !== undefined
        ? normalizeAiBaseUrl(input.baseUrl)
        : input.providerType !== undefined
          ? DEFAULT_AI_BASE_URLS[providerType]
          : current.baseUrl,
    apiKey: input.apiKey !== undefined ? normalizeApiKey(input.apiKey) : current.apiKey,
    model: input.model !== undefined ? normalizeModel(input.model) : current.model,
    temperature:
      input.temperature !== undefined
        ? normalizeTemperature(input.temperature)
        : current.temperature,
    maxTokens:
      input.maxTokens !== undefined ? normalizeMaxTokens(input.maxTokens) : current.maxTokens,
    topP: input.topP !== undefined ? normalizeTopP(input.topP) : current.topP,
    contextWindow:
      input.contextWindow !== undefined
        ? normalizeContextWindow(input.contextWindow)
        : current.contextWindow,
    capabilities:
      input.providerType !== undefined && providerType !== current.providerType
        ? defaultAiProviderCapabilities(providerType)
        : current.capabilities,
    isActive: input.isActive !== undefined ? input.isActive : current.isActive,
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}

/** Applies a persisted connection/capability probe to a provider. */
export function recordAiProviderProbe(
  current: AiProvider,
  record: AiProviderProbeRecord,
  clock: Clock = systemClock,
): AiProvider {
  if (!isValidIsoTimestamp(record.testedAt)) {
    throw validation("testedAt must be an ISO timestamp", "testedAt");
  }
  if (record.message.length > MAX_AI_TEST_MESSAGE_LENGTH) {
    throw validation(`message must be at most ${MAX_AI_TEST_MESSAGE_LENGTH} characters`, "message");
  }
  const probedCapabilities = normalizeAiProviderCapabilities(
    record.capabilities,
    current.providerType,
  );
  const capabilities: AiProviderCapabilities =
    record.status === "ok"
      ? { ...probedCapabilities, probedAt: record.testedAt }
      : current.capabilities;
  return {
    ...current,
    capabilities,
    lastTestedAt: record.testedAt,
    lastTestStatus: record.status,
    lastTestMessage: record.message,
    lastTestLatencyMs: record.latencyMs,
    discoveredModels:
      record.status === "ok" && record.models !== undefined
        ? normalizeDiscoveredModels(record.models)
        : current.discoveredModels,
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}

/** Persists a model discovery snapshot without changing user-editable fields. */
export function recordAiProviderModels(
  current: AiProvider,
  models: readonly string[],
  clock: Clock = systemClock,
): AiProvider {
  return {
    ...current,
    discoveredModels: normalizeDiscoveredModels(models),
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}
