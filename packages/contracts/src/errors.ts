import { z } from "zod";
import { nonEmptyStringSchema } from "./common.js";

export const API_ERROR_CODES = [
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "METHOD_NOT_ALLOWED",
  "CONFLICT",
  "UNPROCESSABLE_ENTITY",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
] as const;

export const apiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

/**
 * Standard error structure returned by every Narrative Platform HTTP API
 * error response.
 */
export const apiErrorSchema = z.strictObject({
  code: apiErrorCodeSchema,
  message: nonEmptyStringSchema,
  details: z.unknown().optional(),
  requestId: nonEmptyStringSchema,
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export const apiErrorResponseSchema = z.strictObject({
  error: apiErrorSchema,
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export const CLIENT_ERROR_KINDS = [
  "config",
  "network",
  "timeout",
  "http",
  "contract",
  "aborted",
] as const;

export const clientErrorKindSchema = z.enum(CLIENT_ERROR_KINDS);
export type ClientErrorKind = z.infer<typeof clientErrorKindSchema>;
