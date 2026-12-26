import { clientConfigSchema, type ClientConfig } from "@narrative/contracts";

export interface WebEnvironment {
  readonly VITE_API_BASE_URL?: string | undefined;
  readonly VITE_API_TIMEOUT_MS?: string | undefined;
}

/**
 * Resolves the web client configuration from Vite environment variables.
 * Falls back to the browser origin (same-origin API) when no explicit base URL
 * is configured, so localhost is never baked in as the only backend address.
 */
export function resolveWebConfig(env: WebEnvironment, browserOrigin: string): ClientConfig {
  const configuredBaseUrl = env.VITE_API_BASE_URL?.trim() ?? "";
  const apiBaseUrl = configuredBaseUrl.length > 0 ? configuredBaseUrl : browserOrigin;

  const configuredTimeout = env.VITE_API_TIMEOUT_MS?.trim() ?? "";
  const timeoutMs = configuredTimeout.length > 0 ? Number(configuredTimeout) : undefined;

  const result = clientConfigSchema.safeParse({
    apiBaseUrl,
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid web configuration: ${details}`);
  }

  return result.data;
}
