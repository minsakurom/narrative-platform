import { z } from "zod";

export const nonEmptyStringSchema = z.string().min(1);

/** ISO-8601 timestamp with timezone information (UTC "Z" or explicit offset). */
export const isoTimestampSchema = z.iso.datetime({ offset: true });

export const runtimeEnvironmentSchema = z.enum(["development", "test", "production"]);

export type RuntimeEnvironment = z.infer<typeof runtimeEnvironmentSchema>;
