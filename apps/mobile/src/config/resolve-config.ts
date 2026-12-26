import { clientConfigSchema, type ClientConfig } from "@narrative/contracts";

export const DEFAULT_MOBILE_API_PORT = 3000;

export interface MobileConfigInput {
  readonly env: {
    readonly apiBaseUrl?: string | undefined;
    readonly timeoutMs?: string | undefined;
  };
  readonly platform: string;
  readonly hostUri?: string | null | undefined;
  readonly webOrigin?: string | null | undefined;
}

/** Extracts a hostname from an Expo hostUri such as "192.168.1.20:8081". */
export function extractExpoHost(hostUri: string | null | undefined): string | null {
  if (hostUri === null || hostUri === undefined) return null;
  const trimmed = hostUri.trim();
  if (trimmed.length === 0) return null;

  const withoutScheme = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  const firstSegment = withoutScheme.split("/")[0] ?? "";

  if (firstSegment.startsWith("[")) {
    const closingBracket = firstSegment.indexOf("]");
    const host = closingBracket > 1 ? firstSegment.slice(1, closingBracket) : "";
    return host.length > 0 ? host : null;
  }

  const colonIndex = firstSegment.indexOf(":");
  const host = colonIndex >= 0 ? firstSegment.slice(0, colonIndex) : firstSegment;
  return host.length > 0 ? host : null;
}

function formatHost(host: string): string {
  return host.includes(":") ? `[${host}]` : host;
}

/**
 * Resolves the mobile client configuration. Explicit EXPO_PUBLIC_API_BASE_URL wins;
 * otherwise the backend address is derived from the web origin, the Expo dev-server
 * host (physical devices on a LAN) or platform-specific emulator loopback addresses.
 */
export function resolveMobileConfig(input: MobileConfigInput): ClientConfig {
  const explicitBaseUrl = input.env.apiBaseUrl?.trim() ?? "";
  let apiBaseUrl: string;

  if (explicitBaseUrl.length > 0) {
    apiBaseUrl = explicitBaseUrl;
  } else if (
    input.platform === "web" &&
    input.webOrigin !== null &&
    input.webOrigin !== undefined &&
    input.webOrigin.trim().length > 0
  ) {
    apiBaseUrl = input.webOrigin.trim();
  } else {
    const host = extractExpoHost(input.hostUri);
    if (host !== null && host !== "localhost" && host !== "127.0.0.1") {
      apiBaseUrl = `http://${formatHost(host)}:${DEFAULT_MOBILE_API_PORT}`;
    } else if (input.platform === "android") {
      apiBaseUrl = `http://10.0.2.2:${DEFAULT_MOBILE_API_PORT}`;
    } else {
      apiBaseUrl = `http://127.0.0.1:${DEFAULT_MOBILE_API_PORT}`;
    }
  }

  const timeoutRaw = input.env.timeoutMs?.trim() ?? "";
  const timeoutMs = timeoutRaw.length > 0 ? Number(timeoutRaw) : undefined;

  const result = clientConfigSchema.safeParse({
    apiBaseUrl,
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid mobile configuration: ${details}`);
  }

  return result.data;
}
