import type { ClientConfig } from "@narrative/contracts";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { resolveMobileConfig } from "./resolve-config";

export type MobileConfigResult =
  | { readonly ok: true; readonly config: ClientConfig }
  | { readonly ok: false; readonly message: string };

/** Reads Expo Constants and platform information, then validates the resolved config. */
export function loadMobileConfig(): MobileConfigResult {
  try {
    const hostUri = Constants.expoConfig?.hostUri ?? null;
    const config = resolveMobileConfig({
      env: {
        apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
        timeoutMs: process.env.EXPO_PUBLIC_API_TIMEOUT_MS,
      },
      platform: Platform.OS,
      hostUri,
      webOrigin: null,
    });
    return { ok: true, config };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Invalid mobile configuration",
    };
  }
}

export { DEFAULT_MOBILE_API_PORT, extractExpoHost, resolveMobileConfig } from "./resolve-config";
export type { MobileConfigInput } from "./resolve-config";
