import { createHash } from "node:crypto";
import type { AppliedMigration } from "./repositories.js";

export interface MigrationDefinition {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

export function computeMigrationChecksum(sql: string): string {
  return createHash("sha256").update(sql, "utf8").digest("hex");
}

export class MigrationError extends Error {
  readonly version: number;
  readonly migrationName: string;

  constructor(version: number, migrationName: string, message: string) {
    super(`Migration ${version} (${migrationName}) failed: ${message}`);
    this.name = "MigrationError";
    this.version = version;
    this.migrationName = migrationName;
  }
}

export function assertMigrationMatchesApplied(
  migration: MigrationDefinition,
  applied: AppliedMigration,
): void {
  if (applied.name !== migration.name) {
    throw new MigrationError(
      migration.version,
      migration.name,
      `recorded name "${applied.name}" does not match "${migration.name}"`,
    );
  }
  const expectedChecksum = computeMigrationChecksum(migration.sql);
  if (applied.checksum !== expectedChecksum) {
    throw new MigrationError(
      migration.version,
      migration.name,
      `checksum mismatch (recorded ${applied.checksum}, expected ${expectedChecksum})`,
    );
  }
}
