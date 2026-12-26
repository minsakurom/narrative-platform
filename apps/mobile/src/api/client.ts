import { createNarrativeApiClient, type NarrativeApiClient } from "@narrative/shared";
import { loadMobileConfig } from "../config";

export type MobileApiSetup =
  | {
      readonly ok: true;
      readonly client: NarrativeApiClient;
      readonly apiBaseUrl: string;
    }
  | {
      readonly ok: false;
      readonly message: string;
    };

/** Creates the shared API client from platform-aware mobile configuration. */
export function createMobileApiClient(): MobileApiSetup {
  const loaded = loadMobileConfig();
  if (!loaded.ok) return loaded;

  try {
    const client = createNarrativeApiClient(loaded.config);
    return { ok: true, client, apiBaseUrl: loaded.config.apiBaseUrl };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Unable to create the mobile API client",
    };
  }
}
