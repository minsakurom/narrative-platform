import { z } from "zod";

export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
export const MIN_REQUEST_TIMEOUT_MS = 100;
export const MAX_REQUEST_TIMEOUT_MS = 120_000;

const httpUrlSchema = z.url().refine(
  (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  },
  { message: "URL must use the http or https protocol" },
);

/**
 * Client configuration contract shared by web, desktop and mobile clients.
 * `timeoutMs` defaults to DEFAULT_REQUEST_TIMEOUT_MS when omitted on input.
 */
export const clientConfigSchema = z.strictObject({
  apiBaseUrl: httpUrlSchema,
  timeoutMs: z
    .number()
    .int()
    .min(MIN_REQUEST_TIMEOUT_MS)
    .max(MAX_REQUEST_TIMEOUT_MS)
    .default(DEFAULT_REQUEST_TIMEOUT_MS),
});

export type ClientConfig = z.output<typeof clientConfigSchema>;
export type ClientConfigInput = z.input<typeof clientConfigSchema>;
