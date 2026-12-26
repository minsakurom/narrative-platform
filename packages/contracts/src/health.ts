import { z } from "zod";
import { APPLICATION_NAME } from "./constants.js";
import { nonEmptyStringSchema, isoTimestampSchema } from "./common.js";

export const healthResponseSchema = z.strictObject({
  status: z.literal("ok"),
  application: z.literal(APPLICATION_NAME),
  version: nonEmptyStringSchema,
  timestamp: isoTimestampSchema,
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
