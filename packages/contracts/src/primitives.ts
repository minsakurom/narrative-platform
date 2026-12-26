import {
  ENTITY_ID_PATTERN,
  ENTITY_TYPES,
  MAX_CANON_VERSION,
  MAX_DESCRIPTION_LENGTH,
  MAX_LIST_ITEMS,
  MAX_LIST_ITEM_LENGTH,
  MAX_NAME_LENGTH,
  MAX_SCHEMA_VERSION,
  type JsonObject,
  type JsonValue,
} from "@narrative/domain/values";
import { z, type ZodType } from "zod";
import { isoTimestampSchema } from "./common.js";

export type { JsonObject, JsonValue };

export const entityIdSchema = z
  .string()
  .regex(ENTITY_ID_PATTERN, "Must be a valid UUID entity identifier");

export const entityTypeSchema = z.enum(ENTITY_TYPES);
export type EntityType = z.infer<typeof entityTypeSchema>;

export const versionSchema = z.number().int().min(1);
export const canonVersionSchema = z.number().int().min(1).max(MAX_CANON_VERSION);
export const schemaVersionSchema = z.number().int().min(1).max(MAX_SCHEMA_VERSION);

export const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH);
export const descriptionSchema = z.string().max(MAX_DESCRIPTION_LENGTH);
export const nonEmptyTrimmedSchema = z.string().trim().min(1);

export const jsonValueSchema: ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ]),
);

export const jsonObjectSchema = z.record(z.string(), jsonValueSchema);

function hasDuplicates(items: readonly string[]): boolean {
  return new Set(items).size !== items.length;
}

export function uniqueStringArraySchema(maxItems: number, maxItemLength: number) {
  return z
    .array(z.string().trim().min(1).max(maxItemLength))
    .max(maxItems)
    .refine((items) => !hasDuplicates(items), { message: "Items must be unique" });
}

export const entityReferenceSchema = z.strictObject({
  entityType: entityTypeSchema,
  entityId: entityIdSchema,
});

export const paginationQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(MAX_LIST_ITEMS).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const includeArchivedQuerySchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

export const timestampSchema = isoTimestampSchema;
export const nullableTimestampSchema = isoTimestampSchema.nullable();
export const nullableEntityIdSchema = entityIdSchema.nullable();
export const expectedVersionSchema = versionSchema.optional();

export function hasAtLeastOneDefinedKey(
  value: Readonly<Record<string, unknown>>,
  keys: readonly string[],
): boolean {
  return keys.some((key) => value[key] !== undefined);
}

export interface PaginatedResponse<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
  readonly hasMore: boolean;
}

export function createPaginatedResponseSchema<T>(itemSchema: ZodType<T>) {
  return z.strictObject({
    items: z.array(itemSchema),
    total: z.number().int().min(0),
    limit: z.number().int().min(1).max(MAX_LIST_ITEMS),
    offset: z.number().int().min(0),
    hasMore: z.boolean(),
  });
}

export { MAX_LIST_ITEM_LENGTH };
