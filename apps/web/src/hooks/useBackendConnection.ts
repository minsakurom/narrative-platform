import { useCallback, useEffect, useState } from "react";
import type { HealthResponse, SystemInfoResponse } from "@narrative/contracts";
import { ApiClientError, type NarrativeApiClient } from "@narrative/shared";

export interface ConnectionFailure {
  readonly kind: string;
  readonly message: string;
  readonly status?: number | undefined;
  readonly code?: string | undefined;
  readonly requestId?: string | undefined;
}

export type ConnectionState =
  | { readonly status: "checking" }
  | {
      readonly status: "connected";
      readonly health: HealthResponse;
      readonly systemInfo: SystemInfoResponse;
      readonly checkedAt: string;
    }
  | {
      readonly status: "error";
      readonly error: ConnectionFailure;
      readonly checkedAt: string;
    };

export function toConnectionFailure(error: unknown): ConnectionFailure {
  if (error instanceof ApiClientError) {
    return {
      kind: error.kind,
      message: error.message,
      status: error.status,
      code: error.code,
      requestId: error.apiError?.requestId,
    };
  }
  return {
    kind: "unexpected",
    message:
      error instanceof Error ? error.message : "Unexpected error while contacting the backend",
  };
}

export async function fetchConnectionState(
  client: NarrativeApiClient,
  signal: AbortSignal,
): Promise<ConnectionState> {
  try {
    const [health, systemInfo] = await Promise.all([
      client.getHealth({ signal }),
      client.getSystemInfo({ signal }),
    ]);
    return { status: "connected", health, systemInfo, checkedAt: new Date().toISOString() };
  } catch (error) {
    return {
      status: "error",
      error: toConnectionFailure(error),
      checkedAt: new Date().toISOString(),
    };
  }
}

export function useBackendConnection(client: NarrativeApiClient | null): {
  readonly state: ConnectionState;
  readonly refresh: () => void;
} {
  const [state, setState] = useState<ConnectionState>({ status: "checking" });
  const [attempt, setAttempt] = useState(0);

  const refresh = useCallback(() => {
    setState({ status: "checking" });
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    if (client === null) return;
    const controller = new AbortController();
    let active = true;
    setState({ status: "checking" });

    void fetchConnectionState(client, controller.signal).then((next) => {
      if (active) setState(next);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [client, attempt]);

  return { state, refresh };
}
