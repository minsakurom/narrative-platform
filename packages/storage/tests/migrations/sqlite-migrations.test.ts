import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MigrationError, SQLITE_MIGRATIONS, runSqliteMigrations } from "../../src/index.js";

describe("SQLite migrations", () => {
  it("initializes a clean database and records checksums idempotently", () => {
    const sqlite = new Database(":memory:");
    try {
      const firstRun = runSqliteMigrations(sqlite);
      expect(firstRun).toHaveLength(SQLITE_MIGRATIONS.length);
      expect(firstRun[0]?.version).toBe(1);
      expect(firstRun[0]?.name).toBe("0001_initial_domain_schema");

      const secondRun = runSqliteMigrations(sqlite);
      expect(secondRun).toEqual(firstRun);

      const tables = sqlite
        .prepare<[], { name: string }>(
          "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC",
        )
        .all()
        .map((row) => row.name);
      expect(tables).toEqual(
        expect.arrayContaining([
          "schema_migrations",
          "universes",
          "worlds",
          "characters",
          "locations",
          "relationships",
          "stories",
          "sessions",
          "events",
          "ai_providers",
        ]),
      );

      const triggers = sqlite
        .prepare<[], { name: string }>(
          "SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name ASC",
        )
        .all()
        .map((row) => row.name);
      expect(triggers).toEqual(["trg_events_prevent_delete", "trg_events_prevent_update"]);
    } finally {
      sqlite.close();
    }
  });

  it("rejects modified migration SQL via checksum verification", () => {
    const sqlite = new Database(":memory:");
    try {
      runSqliteMigrations(sqlite);
      const tampered = SQLITE_MIGRATIONS.map((migration) => ({
        ...migration,
        sql: `${migration.sql}\n-- tampered`,
      }));
      expect(() => runSqliteMigrations(sqlite, tampered)).toThrow(MigrationError);
    } finally {
      sqlite.close();
    }
  });
});
