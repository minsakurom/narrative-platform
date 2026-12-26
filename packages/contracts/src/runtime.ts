import { z } from "zod";
import { nonEmptyStringSchema } from "./common.js";
import { APPLICATION_NAME } from "./constants.js";

/** Runtime metadata shared by clients that need to describe the host process. */
export const runtimeInfoSchema = z.strictObject({
  name: z.literal("node"),
  version: nonEmptyStringSchema,
  platform: nonEmptyStringSchema,
  arch: nonEmptyStringSchema,
});

export type RuntimeInfo = z.infer<typeof runtimeInfoSchema>;

export const CAPABILITY_STATUSES = ["available", "planned"] as const;
export const capabilityStatusSchema = z.enum(CAPABILITY_STATUSES);
export type CapabilityStatus = z.infer<typeof capabilityStatusSchema>;

export const capabilitySchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9.-]*$/, "Capability id must be lowercase kebab/dot notation"),
  name: nonEmptyStringSchema,
  status: capabilityStatusSchema,
  description: nonEmptyStringSchema,
});

export type Capability = z.infer<typeof capabilitySchema>;

export const systemInfoResponseSchema = z.strictObject({
  application: z.literal(APPLICATION_NAME),
  version: nonEmptyStringSchema,
  runtimeVersion: nonEmptyStringSchema,
  environment: z.enum(["development", "test", "production"]),
  capabilities: z.array(capabilitySchema),
});

export type SystemInfoResponse = z.infer<typeof systemInfoResponseSchema>;
