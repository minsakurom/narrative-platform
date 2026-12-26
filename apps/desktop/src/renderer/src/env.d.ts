import type { DesktopBridge } from "@narrative/contracts";

declare global {
  interface Window {
    readonly narrativeDesktop?: DesktopBridge;
  }
}

export {};
