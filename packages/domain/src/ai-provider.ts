import { readClock, type Clock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { generateEntityId } from "./ids.js";
import {
  AI_PROVIDER_TYPES,
  MAX_AI_MAX_TOKENS,
  MAX_AI_TEMPERATURE,
  MIN_AI_MAX_TOKENS,
  MIN_AI_TEMPERATURE,
  type AiProviderTypeValue,
} from "./values.js";

export type AiProviderType = AiProviderTypeValue;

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
  readonly isActive?: boolean;
  readonly expectedVersion?: number;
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
    input.providerType !== undefined ? normalizeProviderType(input.providerType) : current.providerType;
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
    isActive: input.isActive !== undefined ? input.isActive : current.isActive,
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}
