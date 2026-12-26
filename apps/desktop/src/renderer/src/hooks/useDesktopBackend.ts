import { useCallback, useEffect, useState } from "react";
import type {
  DesktopAppInfo,
  DesktopIpcError,
  HealthResponse,
  SystemInfoResponse,
} from "@narrative/contracts";

export interface DesktopBackendFailure {
  readonly kind: string;
  readonly message: string;
  readonly status?: number | undefined;
  readonly code?: string | undefined;
}

export type DesktopBackendState =
  | { readonly status: "checking" }
  | {
      readonly status: "connected";
      readonly appInfo: DesktopAppInfo;
      readonly health: HealthResponse;
      readonly systemInfo: SystemInfoResponse;
      readonly checkedAt: string;
    }
  | {
      readonly status: "error";
      readonly appInfo: DesktopAppInfo | null;
      readonly error: DesktopBackendFailure;
      readonly checkedAt: string;
    };

function failureFromIpc(error: DesktopIpcError): DesktopBackendFailure {
  return { kind: error.kind, message: error.message, status: error.status, code: error.code };
}

function unexpectedFailure(error: unknown): DesktopBackendFailure {
  return {
    kind: "unexpected",
    message:
      error instanceof Error
        ? error.message
        : "Unexpected error while contacting the desktop bridge",
  };
}

async function loadDesktopBackend(): Promise<DesktopBackendState> {
  const bridge = window.narrativeDesktop;
  if (bridge === undefined) {
    return {
      status: "error",
      appInfo: null,
      error: { kind: "unexpected", message: "Desktop bridge is not available" },
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    const [appInfoResult, healthResult, systemInfoResult] = await Promise.all([
      bridge.getAppInfo(),
      bridge.getBackendHealth(),
      bridge.getBackendSystemInfo(),
    ]);
    const checkedAt = new Date().toISOString();

    if (!appInfoResult.ok) {
      return {
        status: "error",
        appInfo: null,
        error: failureFromIpc(appInfoResult.error),
        checkedAt,
      };
    }
    if (!healthResult.ok) {
      return {
        status: "error",
        appInfo: appInfoResult.data,
        error: failureFromIpc(healthResult.error),
        checkedAt,
      };
    }
    if (!systemInfoResult.ok) {
      return {
        status: "error",
        appInfo: appInfoResult.data,
        error: failureFromIpc(systemInfoResult.error),
        checkedAt,
      };
    }
    return {
      status: "connected",
      appInfo: appInfoResult.data,
      health: healthResult.data,
      systemInfo: systemInfoResult.data,
      checkedAt,
    };
  } catch (error) {
    return {
      status: "error",
      appInfo: null,
      error: unexpectedFailure(error),
      checkedAt: new Date().toISOString(),
    };
  }
}

export function useDesktopBackend(): {
  readonly state: DesktopBackendState;
  readonly refresh: () => void;
} {
  const [state, setState] = useState<DesktopBackendState>({ status: "checking" });
  const [attempt, setAttempt] = useState(0);

  const refresh = useCallback(() => {
    setState({ status: "checking" });
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setState({ status: "checking" });
    void loadDesktopBackend().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  return { state, refresh };
}
