import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import {
  MigrationError,
  POSTGRES_MIGRATIONS,
  runPostgresMigrations,
  runPostgresPoolMigrations,
  type PostgresMigrationConnection,
  type PostgresSqlExecutor,
} from "../../../src/index.js";

function createPgliteExecutor(client: PGlite): PostgresSqlExecutor {
  return {
    async exec(sqlText: string): Promise<void> {
      await client.exec(sqlText);
    },
    async query<T = Record<string, unknown>>(
      sqlText: string,
      params?: readonly unknown[],
    ): Promise<{ readonly rows: readonly T[] }> {
      const result = await client.query<T>(sqlText, params ? [...params] : undefined);
      return { rows: result.rows };
    },
  };
}

describe("PostgreSQL migrations (executed on embedded PGlite)", () => {
  it("initializes a clean schema idempotently with triggers and constraints", async () => {
    const pglite = new PGlite();
    try {
      const executor = createPgliteExecutor(pglite);
      const firstRun = await runPostgresMigrations(executor);
      expect(firstRun).toHaveLength(POSTGRES_MIGRATIONS.length);
      expect(firstRun[0]?.version).toBe(1);

      const secondRun = await runPostgresMigrations(executor);
      expect(secondRun).toEqual(firstRun);

      const tables = await executor.query<{ tablename: string }>(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC",
      );
      expect(tables.rows.map((row) => row.tablename)).toEqual(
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
    } finally {
      await pglite.close();
    }
  });

  it("rejects modified PostgreSQL migration SQL via checksum verification", async () => {
    const pglite = new PGlite();
    try {
      const executor = createPgliteExecutor(pglite);
      await runPostgresMigrations(executor);
      const tampered = POSTGRES_MIGRATIONS.map((migration) => ({
        ...migration,
        sql: `${migration.sql}\n-- tampered`,
      }));
      await expect(runPostgresMigrations(executor, tampered)).rejects.toThrow(MigrationError);
    } finally {
      await pglite.close();
    }
  });

  it("rolls back a migration that fails halfway and leaves migration history unchanged", async () => {
    const pglite = new PGlite();
    try {
      const executor = createPgliteExecutor(pglite);
      const failing = [
        {
          version: 1,
          name: "failing",
          sql: "CREATE TABLE should_rollback (id integer); SELECT * FROM missing_table;",
        },
      ];
      await expect(runPostgresMigrations(executor, failing)).rejects.toThrow();
      const table = await executor.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_name = 'should_rollback'",
      );
      const history = await executor.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM schema_migrations",
      );
      expect(table.rows[0]?.count).toBe(0);
      expect(history.rows[0]?.count).toBe(0);
    } finally {
      await pglite.close();
    }
  });

  it("reserves and releases one client for a complete pool migration run", async () => {
    const statements: string[] = [];
    let connects = 0;
    let releases = 0;
    const pool = {
      async connect(): Promise<PostgresMigrationConnection> {
        connects += 1;
        const clientId = connects;
        return {
          async exec(text) {
            statements.push(`${clientId}:exec:${text.trim().slice(0, 12)}`);
          },
          async query<T>(text: string) {
            statements.push(`${clientId}:query:${text.trim().slice(0, 12)}`);
            return { rows: [] as T[] };
          },
          release() {
            releases += 1;
          },
        };
      },
    };
    await runPostgresPoolMigrations(pool);
    expect(connects).toBe(1);
    expect(releases).toBe(1);
    expect(statements.every((statement) => statement.startsWith("1:"))).toBe(true);
    expect(statements.some((statement) => statement.includes("BEGIN"))).toBe(true);
    expect(statements.some((statement) => statement.includes("COMMIT"))).toBe(true);
  });

  it("serializes concurrent migration startup under the advisory lock", async () => {
    let lockTail: Promise<void> = Promise.resolve();
    const history = new Map<
      number,
      { version: number; name: string; checksum: string; applied_at: string }
    >();
    let migrationExecutions = 0;
    const pool = {
      async connect(): Promise<PostgresMigrationConnection> {
        let ownsLock = false;
        let releaseLock: (() => void) | undefined;
        return {
          async exec(text: string) {
            if (text.includes("CREATE TABLE IF NOT EXISTS universes")) migrationExecutions += 1;
          },
          async query<T>(text: string, params?: readonly unknown[]) {
            if (text.includes("pg_advisory_lock")) {
              const previous = lockTail;
              lockTail = new Promise<void>((resolve) => {
                releaseLock = resolve;
              });
              await previous;
              ownsLock = true;
              return { rows: [] as T[] };
            }
            if (text.includes("pg_advisory_unlock")) {
              if (ownsLock) releaseLock?.();
              return { rows: [] as T[] };
            }
            if (text.includes("SELECT version, name, checksum, applied_at")) {
              return { rows: [...history.values()] as T[] };
            }
            if (text.includes("INSERT INTO schema_migrations")) {
              const [version, name, checksum, appliedAt] = params ?? [];
              history.set(Number(version), {
                version: Number(version),
                name: String(name),
                checksum: String(checksum),
                applied_at: String(appliedAt),
              });
            }
            return { rows: [...history.values()] as T[] };
          },
          release() {},
        };
      },
    };
    const [first, second] = await Promise.all([
      runPostgresPoolMigrations(pool),
      runPostgresPoolMigrations(pool),
    ]);
    expect(first).toHaveLength(POSTGRES_MIGRATIONS.length);
    expect(second).toHaveLength(POSTGRES_MIGRATIONS.length);
    expect(migrationExecutions).toBe(1);
  });
});
