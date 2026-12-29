import {
  AI_PROVIDER_TYPES,
  MAX_AI_CONTEXT_WINDOW,
  MAX_AI_TEMPERATURE,
  MAX_AI_TOP_P,
  MIN_AI_CONTEXT_WINDOW,
  MIN_AI_MAX_TOKENS,
  MIN_AI_TEMPERATURE,
  MIN_AI_TOP_P,
} from "@narrative/domain/values";
import { z } from "zod";
import {
  entityIdSchema,
  expectedVersionSchema,
  timestampSchema,
  versionSchema,
} from "./primitives.js";
import { API_PREFIX } from "./constants.js";

export const aiProviderTypeSchema = z.enum(AI_PROVIDER_TYPES);
export type AiProviderTypeDto = z.infer<typeof aiProviderTypeSchema>;

const providerNameSchema = z.string().trim().min(1).max(120);
const baseUrlSchema = z.string().trim().min(1).max(2000);
const modelNameSchema = z.string().trim().min(1).max(200);
const apiKeySchema = z.string().max(4096).nullable();
const temperatureSchema = z.number().min(MIN_AI_TEMPERATURE).max(MAX_AI_TEMPERATURE);
const maxTokensSchema = z.number().int().min(MIN_AI_MAX_TOKENS).max(32768).nullable();
const topPSchema = z.number().min(MIN_AI_TOP_P).max(MAX_AI_TOP_P).nullable();
const contextWindowSchema = z
  .number()
  .int()
  .min(MIN_AI_CONTEXT_WINDOW)
  .max(MAX_AI_CONTEXT_WINDOW)
  .nullable();

export const aiProviderCapabilitiesSchema = z.strictObject({
  streaming: z.boolean(),
  temperature: z.boolean(),
  topP: z.boolean(),
  maxTokens: z.boolean(),
  modelDiscovery: z.boolean(),
  probedAt: timestampSchema.nullable(),
});

export type AiProviderCapabilitiesDto = z.infer<typeof aiProviderCapabilitiesSchema>;

/**
 * Public provider DTO. New 2.1 fields are optional and omitted when they carry
 * their legacy default so 2.0 payload shapes stay valid.
 */
export const aiProviderSchema = z.strictObject({
  id: entityIdSchema,
  name: providerNameSchema,
  providerType: aiProviderTypeSchema,
  baseUrl: baseUrlSchema,
  hasApiKey: z.boolean(),
  model: modelNameSchema,
  temperature: temperatureSchema,
  maxTokens: maxTokensSchema,
  topP: topPSchema.optional(),
  contextWindow: contextWindowSchema.optional(),
  capabilities: aiProviderCapabilitiesSchema.optional(),
  lastTestedAt: timestampSchema.nullable().optional(),
  lastTestStatus: z.enum(["ok", "failed"]).nullable().optional(),
  lastTestMessage: z.string().nullable().optional(),
  lastTestLatencyMs: z.number().int().min(0).nullable().optional(),
  discoveredModels: z.array(z.string()).optional(),
  isActive: z.boolean(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  version: versionSchema,
});

export type AiProviderDto = z.infer<typeof aiProviderSchema>;

export const createAiProviderRequestSchema = z.strictObject({
  name: providerNameSchema,
  providerType: aiProviderTypeSchema,
  baseUrl: baseUrlSchema.optional(),
  apiKey: apiKeySchema.optional(),
  model: modelNameSchema,
  temperature: temperatureSchema.optional(),
  maxTokens: maxTokensSchema.optional(),
  topP: topPSchema.optional(),
  contextWindow: contextWindowSchema.optional(),
});

export type CreateAiProviderRequest = z.infer<typeof createAiProviderRequestSchema>;

export const updateAiProviderRequestSchema = z
  .strictObject({
    name: providerNameSchema.optional(),
    providerType: aiProviderTypeSchema.optional(),
    baseUrl: baseUrlSchema.optional(),
    apiKey: apiKeySchema.optional(),
    model: modelNameSchema.optional(),
    temperature: temperatureSchema.optional(),
    maxTokens: maxTokensSchema.optional(),
    topP: topPSchema.optional(),
    contextWindow: contextWindowSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.providerType !== undefined ||
      value.baseUrl !== undefined ||
      value.apiKey !== undefined ||
      value.model !== undefined ||
      value.temperature !== undefined ||
      value.maxTokens !== undefined ||
      value.topP !== undefined ||
      value.contextWindow !== undefined,
    { message: "At least one provider field must be provided" },
  );

export type UpdateAiProviderRequest = z.infer<typeof updateAiProviderRequestSchema>;

export const aiProviderListResponseSchema = z.strictObject({
  items: z.array(aiProviderSchema),
  activeProviderId: entityIdSchema.nullable(),
});

export type AiProviderListResponse = z.infer<typeof aiProviderListResponseSchema>;

export const aiProviderTestResponseSchema = z.strictObject({
  ok: z.boolean(),
  models: z.array(z.string()),
  message: z.string(),
  latencyMs: z.number().int().min(0).nullable(),
  capabilities: aiProviderCapabilitiesSchema.optional(),
});

export type AiProviderTestResponse = z.infer<typeof aiProviderTestResponseSchema>;

export const aiProviderTestRequestSchema = z.strictObject({
  probeCapabilities: z.boolean().optional(),
});

export type AiProviderTestRequest = z.infer<typeof aiProviderTestRequestSchema>;

export const aiProviderModelsResponseSchema = z.strictObject({
  models: z.array(z.string()),
});

export type AiProviderModelsResponse = z.infer<typeof aiProviderModelsResponseSchema>;

export function aiProviderRoute(id: string, action?: "activate" | "test" | "models"): string {
  const base = `${API_PREFIX}/ai/providers/${encodeURIComponent(id)}`;
  return action === undefined ? base : `${base}/${action}`;
}
