import { DESKTOP_IPC_CHANNELS, type DesktopBridge } from "@narrative/contracts";
import { contextBridge, ipcRenderer } from "electron";

/**
 * Narrow privileged bridge: the renderer can only invoke the three allow-listed
 * channels below. It has no Node integration, filesystem access or arbitrary
 * IPC channel access.
 */
const bridge: DesktopBridge = {
  getAppInfo: () => ipcRenderer.invoke(DESKTOP_IPC_CHANNELS.appInfo),
  getBackendHealth: () => ipcRenderer.invoke(DESKTOP_IPC_CHANNELS.backendHealth),
  getBackendSystemInfo: () => ipcRenderer.invoke(DESKTOP_IPC_CHANNELS.backendSystemInfo),
};

contextBridge.exposeInMainWorld("narrativeDesktop", bridge);
