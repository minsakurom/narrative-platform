import type { AiProviderTypeDto } from "@narrative/contracts";

const MIN_AI_TEMPERATURE = 0;
const MAX_AI_TEMPERATURE = 2;
const MIN_AI_TOP_P = 0;
const MAX_AI_TOP_P = 1;
const MIN_AI_MAX_TOKENS = 64;
const MAX_AI_MAX_TOKENS = 32_768;
const MIN_AI_CONTEXT_WINDOW = 256;
const MAX_AI_CONTEXT_WINDOW = 10_000_000;

export const AI_PROVIDER_DEFAULTS: Readonly<Record<AiProviderTypeDto, string>> = {
  openai: "https://api.openai.com/v1",
  "openai-compatible": "https://api.openai.com/v1",
  ollama: "http://127.0.0.1:11434/v1",
};

export interface ProviderFormValues {
  readonly name: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly temperature: string;
  readonly topP?: string;
  readonly maxTokens: string;
  readonly contextWindow?: string;
}

export interface ParsedProviderForm {
  readonly name: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly temperature: number;
  readonly topP: number | null;
  readonly maxTokens: number | null;
  readonly contextWindow: number | null;
}

export type ProviderFormValidation =
  | { readonly ok: true; readonly value: ParsedProviderForm }
  | { readonly ok: false; readonly errorKey: string };

export function isHttpBaseUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.hostname.length > 0 &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    url.hash === ""
  );
}

/**
 * Validates the provider dialog values using the same constraints enforced by
 * the API contracts: http(s) base URL without credentials/query/fragment,
 * model required, temperature 0-2, topP 0-1 or blank, maxTokens 64-32768 or
 * blank, and contextWindow 256-10000000 or blank.
 */
export function validateProviderForm(values: ProviderFormValues): ProviderFormValidation {
  const name = values.name.trim();
  if (name.length === 0) {
    return { ok: false, errorKey: "A provider name is required." };
  }
  const baseUrl = values.baseUrl.trim().replace(/\/+$/, "");
  if (!isHttpBaseUrl(baseUrl)) {
    return {
      ok: false,
      errorKey:
        "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.",
    };
  }
  const model = values.model.trim();
  if (model.length === 0) {
    return { ok: false, errorKey: "A model is required." };
  }
  const parsedTemperature = Number(values.temperature);
  if (
    values.temperature.trim().length === 0 ||
    !Number.isFinite(parsedTemperature) ||
    parsedTemperature < MIN_AI_TEMPERATURE ||
    parsedTemperature > MAX_AI_TEMPERATURE
  ) {
    return { ok: false, errorKey: "Temperature must be a number between 0 and 2." };
  }
  let topP: number | null = null;
  const rawTopP = values.topP ?? "";
  if (rawTopP.trim().length > 0) {
    const parsed = Number(rawTopP);
    if (!Number.isFinite(parsed) || parsed < MIN_AI_TOP_P || parsed > MAX_AI_TOP_P) {
      return { ok: false, errorKey: "Top P must be a number between 0 and 1, or blank." };
    }
    topP = parsed;
  }
  let maxTokens: number | null = null;
  if (values.maxTokens.trim().length > 0) {
    const parsed = Number(values.maxTokens);
    if (!Number.isInteger(parsed) || parsed < MIN_AI_MAX_TOKENS || parsed > MAX_AI_MAX_TOKENS) {
      return {
        ok: false,
        errorKey: "Max tokens must be an integer between 64 and 32768, or blank for no limit.",
      };
    }
    maxTokens = parsed;
  }
  let contextWindow: number | null = null;
  const rawWindow = values.contextWindow ?? "";
  if (rawWindow.trim().length > 0) {
    const parsed = Number(rawWindow);
    if (
      !Number.isInteger(parsed) ||
      parsed < MIN_AI_CONTEXT_WINDOW ||
      parsed > MAX_AI_CONTEXT_WINDOW
    ) {
      return {
        ok: false,
        errorKey:
          "Context window must be an integer between 256 and 10000000, or blank for the default budget.",
      };
    }
    contextWindow = parsed;
  }
  return {
    ok: true,
    value: {
      name,
      baseUrl,
      model,
      temperature: parsedTemperature,
      topP,
      maxTokens,
      contextWindow,
    },
  };
}
