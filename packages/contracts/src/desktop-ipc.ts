import { z } from "zod";
import { CLIENT_ERROR_KINDS } from "./errors.js";
import { healthResponseSchema, type HealthResponse } from "./health.js";
import { systemInfoResponseSchema, type SystemInfoResponse } from "./runtime.js";
import { APPLICATION_NAME } from "./constants.js";
import { nonEmptyStringSchema } from "./common.js";

export const DESKTOP_IPC_CHANNELS = {
  appInfo: "narrative:app:info",
  backendHealth: "narrative:backend:health",
  backendSystemInfo: "narrative:backend:system-info",
} as const;

export const DESKTOP_IPC_CHANNEL_VALUES = [
  DESKTOP_IPC_CHANNELS.appInfo,
  DESKTOP_IPC_CHANNELS.backendHealth,
  DESKTOP_IPC_CHANNELS.backendSystemInfo,
] as const;

export type DesktopIpcChannel = (typeof DESKTOP_IPC_CHANNEL_VALUES)[number];

export const desktopIpcChannelSchema = z.enum(DESKTOP_IPC_CHANNEL_VALUES);

export const DESKTOP_IPC_ERROR_KINDS = [...CLIENT_ERROR_KINDS, "unexpected"] as const;
export const desktopIpcErrorKindSchema = z.enum(DESKTOP_IPC_ERROR_KINDS);

export type DesktopIpcErrorKind = z.infer<typeof desktopIpcErrorKindSchema>;

export const desktopIpcErrorSchema = z.strictObject({
  kind: desktopIpcErrorKindSchema,
  message: nonEmptyStringSchema,
  status: z.number().int().min(100).max(599).optional(),
  code: nonEmptyStringSchema.optional(),
});

export type DesktopIpcError = z.infer<typeof desktopIpcErrorSchema>;

export function createIpcResultSchema<T>(dataSchema: z.ZodType<T>) {
  return z.discriminatedUnion("ok", [
    z.strictObject({ ok: z.literal(true), data: dataSchema }),
    z.strictObject({ ok: z.literal(false), error: desktopIpcErrorSchema }),
  ]);
}

export type DesktopIpcResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: DesktopIpcError };

export const desktopAppInfoSchema = z.strictObject({
  application: z.literal(APPLICATION_NAME),
  version: nonEmptyStringSchema,
  platform: nonEmptyStringSchema,
  arch: nonEmptyStringSchema,
  electronVersion: nonEmptyStringSchema,
  chromeVersion: nonEmptyStringSchema,
  nodeVersion: nonEmptyStringSchema,
  backendBaseUrl: nonEmptyStringSchema,
});

export type DesktopAppInfo = z.infer<typeof desktopAppInfoSchema>;

export const desktopAppInfoResultSchema = createIpcResultSchema(desktopAppInfoSchema);
export const desktopHealthResultSchema = createIpcResultSchema(healthResponseSchema);
export const desktopSystemInfoResultSchema = createIpcResultSchema(systemInfoResponseSchema);

/** Typed surface exposed by the Electron preload script as `window.narrativeDesktop`. */
export interface DesktopBridge {
  getAppInfo(): Promise<DesktopIpcResult<DesktopAppInfo>>;
  getBackendHealth(): Promise<DesktopIpcResult<HealthResponse>>;
  getBackendSystemInfo(): Promise<DesktopIpcResult<SystemInfoResponse>>;
}
