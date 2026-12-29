import type { AiProviderTypeDto } from "@narrative/contracts";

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
  readonly maxTokens: string;
}

export interface ParsedProviderForm {
  readonly name: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly temperature: number;
  readonly maxTokens: number | null;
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
 * model required, temperature 0-2 and maxTokens an integer 64-32768 or blank.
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
    parsedTemperature < 0 ||
    parsedTemperature > 2
  ) {
    return { ok: false, errorKey: "Temperature must be a number between 0 and 2." };
  }
  let maxTokens: number | null = null;
  if (values.maxTokens.trim().length > 0) {
    const parsed = Number(values.maxTokens);
    if (!Number.isInteger(parsed) || parsed < 64 || parsed > 32768) {
      return {
        ok: false,
        errorKey: "Max tokens must be an integer between 64 and 32768, or blank for no limit.",
      };
    }
    maxTokens = parsed;
  }
  return {
    ok: true,
    value: { name, baseUrl, model, temperature: parsedTemperature, maxTokens },
  };
}
