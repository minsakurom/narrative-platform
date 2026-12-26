import {
  MAX_CONDITIONS,
  MAX_LIST_ITEM_LENGTH,
  MAX_PERSONALITY_LIST_ITEMS,
} from "@narrative/domain/values";
import { z } from "zod";
import {
  createPaginatedResponseSchema,
  descriptionSchema,
  entityIdSchema,
  expectedVersionSchema,
  hasAtLeastOneDefinedKey,
  includeArchivedQuerySchema,
  jsonObjectSchema,
  nameSchema,
  nullableEntityIdSchema,
  nullableTimestampSchema,
  paginationQuerySchema,
  timestampSchema,
  uniqueStringArraySchema,
  versionSchema,
} from "./primitives.js";

const personalityListSchema = uniqueStringArraySchema(
  MAX_PERSONALITY_LIST_ITEMS,
  MAX_LIST_ITEM_LENGTH,
);
const conditionListSchema = uniqueStringArraySchema(MAX_CONDITIONS, 120);

export const personalityProfileSchema = z.strictObject({
  traits: personalityListSchema,
  values: personalityListSchema,
  motivations: personalityListSchema,
  fears: personalityListSchema,
  temperament: z.string().trim().min(1).max(200).nullable(),
  custom: jsonObjectSchema,
});

export type PersonalityProfileDto = z.infer<typeof personalityProfileSchema>;

export const personalityProfileInputSchema = z.strictObject({
  traits: personalityListSchema.optional(),
  values: personalityListSchema.optional(),
  motivations: personalityListSchema.optional(),
  fears: personalityListSchema.optional(),
  temperament: z.string().trim().min(1).max(200).nullable().optional(),
  custom: jsonObjectSchema.optional(),
});

export type PersonalityProfileInput = z.infer<typeof personalityProfileInputSchema>;

export const characterStateSchema = z.strictObject({
  status: z.string().trim().min(1).max(64),
  locationId: nullableEntityIdSchema,
  conditions: conditionListSchema,
  custom: jsonObjectSchema,
});

export type CharacterStateDto = z.infer<typeof characterStateSchema>;

export const characterStateInputSchema = z.strictObject({
  status: z.string().trim().min(1).max(64).optional(),
  locationId: nullableEntityIdSchema.optional(),
  conditions: conditionListSchema.optional(),
  custom: jsonObjectSchema.optional(),
});

export type CharacterStateInput = z.infer<typeof characterStateInputSchema>;

export const characterSchema = z.strictObject({
  id: entityIdSchema,
  worldId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema,
  personality: personalityProfileSchema,
  attributes: jsonObjectSchema,
  currentState: characterStateSchema,
  metadata: jsonObjectSchema,
  createdAt: timestampSchema,
  modifiedAt: timestampSchema,
  archivedAt: nullableTimestampSchema,
  version: versionSchema,
});

export type CharacterDto = z.infer<typeof characterSchema>;

export const createCharacterRequestSchema = z.strictObject({
  id: entityIdSchema.optional(),
  worldId: entityIdSchema,
  name: nameSchema,
  description: descriptionSchema.optional(),
  personality: personalityProfileInputSchema.optional(),
  attributes: jsonObjectSchema.optional(),
  currentState: characterStateInputSchema.optional(),
  metadata: jsonObjectSchema.optional(),
});

export type CreateCharacterRequest = z.infer<typeof createCharacterRequestSchema>;

const CHARACTER_UPDATE_FIELDS = [
  "name",
  "description",
  "personality",
  "attributes",
  "currentState",
  "metadata",
] as const;

export const updateCharacterRequestSchema = z
  .strictObject({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    personality: personalityProfileInputSchema.optional(),
    attributes: jsonObjectSchema.optional(),
    currentState: characterStateInputSchema.optional(),
    metadata: jsonObjectSchema.optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine((value) => hasAtLeastOneDefinedKey(value, CHARACTER_UPDATE_FIELDS), {
    message: `At least one of ${CHARACTER_UPDATE_FIELDS.join(", ")} must be provided`,
  });

export type UpdateCharacterRequest = z.infer<typeof updateCharacterRequestSchema>;

export const characterListQuerySchema = paginationQuerySchema.extend({
  worldId: entityIdSchema.optional(),
  includeArchived: includeArchivedQuerySchema.optional(),
});

export type CharacterListQuery = z.infer<typeof characterListQuerySchema>;

export const characterListResponseSchema = createPaginatedResponseSchema(characterSchema);

export type CharacterListResponse = z.infer<typeof characterListResponseSchema>;
