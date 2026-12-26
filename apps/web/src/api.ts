import { createNarrativeApiClient, type NarrativeApiClient } from "@narrative/shared";
import { resolveWebConfig } from "./config";

export type WebApiBootstrap =
  | {
      readonly ok: true;
      readonly client: NarrativeApiClient;
      readonly apiBaseUrl: string;
    }
  | {
      readonly ok: false;
      readonly message: string;
    };

/**
 * Creates the API client once at application startup. Configuration failures
 * become an explicit error state instead of crashing the whole renderer.
 */
export function bootstrapWebApi(): WebApiBootstrap {
  try {
    const config = resolveWebConfig(
      {
        VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
        VITE_API_TIMEOUT_MS: import.meta.env.VITE_API_TIMEOUT_MS,
      },
      window.location.origin,
    );
    const client = createNarrativeApiClient(config);
    return { ok: true, client, apiBaseUrl: config.apiBaseUrl };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Unable to initialize web configuration",
    };
  }
}
