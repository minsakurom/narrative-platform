import { readFileSync } from "node:fs";
import { z } from "zod";

const packageJsonSchema = z.object({
  version: z.string().min(1),
});

/**
 * Reads the version from this package's package.json. The URL resolves the
 * same way from src/version.ts (tsx/vitest) and dist/version.js (built output).
 */
export function readPackageVersion(): string {
  const raw = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  return packageJsonSchema.parse(JSON.parse(raw)).version;
}
