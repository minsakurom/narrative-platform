import { join } from "node:path";
import {
  APPLICATION_NAME,
  DESKTOP_IPC_CHANNELS,
  desktopAppInfoResultSchema,
  desktopHealthResultSchema,
  desktopSystemInfoResultSchema,
  type DesktopIpcError,
} from "@narrative/contracts";
import {
  ApiClientError,
  createNarrativeApiClient,
  type NarrativeApiClient,
} from "@narrative/shared";
import { app, BrowserWindow, ipcMain } from "electron";

const APP_TITLE = "Narrative Platform";
const DEFAULT_BACKEND_BASE_URL = "http://127.0.0.1:3000";

const configuredBackendBaseUrl =
  process.env.NARRATIVE_API_BASE_URL?.trim() || DEFAULT_BACKEND_BASE_URL;

let apiClient: NarrativeApiClient | null = null;
let apiClientConfigError: ApiClientError | null = null;

function errorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      ...(error.stack !== undefined ? { stack: error.stack } : {}),
    };
  }
  return { name: "UnknownError", message: String(error) };
}

function logError(event: string, details: Record<string, unknown>): void {
  console.error(
    JSON.stringify({
      level: "error",
      scope: "desktop-main",
      event,
      timestamp: new Date().toISOString(),
      ...details,
    }),
  );
}

function getApiClient(): NarrativeApiClient {
  if (apiClient !== null) return apiClient;
  if (apiClientConfigError !== null) throw apiClientConfigError;

  try {
    apiClient = createNarrativeApiClient({ apiBaseUrl: configuredBackendBaseUrl });
    return apiClient;
  } catch (error) {
    apiClientConfigError =
      error instanceof ApiClientError
        ? error
        : new ApiClientError("Invalid desktop backend configuration", {
            kind: "config",
            cause: error,
          });
    logError("backend-client-configuration-failed", {
      backendBaseUrl: configuredBackendBaseUrl,
      error: errorDetails(error),
    });
    throw apiClientConfigError;
  }
}

function toIpcError(error: unknown, channel: string): DesktopIpcError {
  logError("ipc-handler-failed", { channel, error: errorDetails(error) });
  if (error instanceof ApiClientError) {
    return {
      kind: error.kind,
      message: error.message,
      ...(error.status !== undefined ? { status: error.status } : {}),
      ...(error.code !== undefined ? { code: error.code } : {}),
    };
  }
  return {
    kind: "unexpected",
    message: "An unexpected error occurred in the desktop main process.",
  };
}

function registerIpcHandlers(): void {
  ipcMain.handle(DESKTOP_IPC_CHANNELS.appInfo, () =>
    desktopAppInfoResultSchema.parse({
      ok: true,
      data: {
        application: APPLICATION_NAME,
        version: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
        electronVersion: process.versions.electron ?? "unknown",
        chromeVersion: process.versions.chrome ?? "unknown",
        nodeVersion: process.versions.node ?? "unknown",
        backendBaseUrl: configuredBackendBaseUrl,
      },
    }),
  );

  ipcMain.handle(DESKTOP_IPC_CHANNELS.backendHealth, async () => {
    try {
      const health = await getApiClient().getHealth();
      return desktopHealthResultSchema.parse({ ok: true, data: health });
    } catch (error) {
      return desktopHealthResultSchema.parse({
        ok: false,
        error: toIpcError(error, DESKTOP_IPC_CHANNELS.backendHealth),
      });
    }
  });

  ipcMain.handle(DESKTOP_IPC_CHANNELS.backendSystemInfo, async () => {
    try {
      const systemInfo = await getApiClient().getSystemInfo();
      return desktopSystemInfoResultSchema.parse({ ok: true, data: systemInfo });
    } catch (error) {
      return desktopSystemInfoResultSchema.parse({
        ok: false,
        error: toIpcError(error, DESKTOP_IPC_CHANNELS.backendSystemInfo),
      });
    }
  });
}

function createMainWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 860,
    minHeight: 600,
    show: false,
    backgroundColor: "#0b0914",
    title: APP_TITLE,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  // Deny all attempts to open new windows or navigate away from the bundled UI.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== mainWindow.webContents.getURL()) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });

  const rendererUrl = process.env.ELECTRON_RENDERER_URL;
  const loadPromise =
    rendererUrl !== undefined && rendererUrl.length > 0
      ? mainWindow.loadURL(rendererUrl)
      : mainWindow.loadFile(join(__dirname, "../renderer/index.html"));

  loadPromise.catch((error: unknown) => {
    logError("renderer-load-failed", { error: errorDetails(error) });
  });

  return mainWindow;
}

app.setName(APP_TITLE);

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [existingWindow] = BrowserWindow.getAllWindows();
    if (existingWindow !== undefined) {
      if (existingWindow.isMinimized()) existingWindow.restore();
      existingWindow.focus();
    }
  });

  app
    .whenReady()
    .then(() => {
      if (process.platform === "win32") {
        app.setAppUserModelId("com.narrativeplatform.desktop");
      }
      registerIpcHandlers();
      createMainWindow();

      app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          createMainWindow();
        }
      });
    })
    .catch((error: unknown) => {
      logError("app-startup-failed", { error: errorDetails(error) });
      app.exit(1);
    });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("web-contents-created", (_event, contents) => {
    contents.on("will-attach-webview", (event) => {
      event.preventDefault();
    });
  });
}
