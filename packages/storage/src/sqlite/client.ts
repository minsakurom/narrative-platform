import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { sqliteSchema } from "./schema.js";

export type SqliteDrizzleDatabase = BetterSQLite3Database<typeof sqliteSchema>;

export interface OpenSqliteOptions {
  /** File path or `:memory:` for an ephemeral SQLite database. */
  readonly filename: string;
}

export interface SqliteConnection {
  readonly sqlite: Database.Database;
  readonly db: SqliteDrizzleDatabase;
}

export function openSqliteConnection(options: OpenSqliteOptions): SqliteConnection {
  if (options.filename !== ":memory:" && !options.filename.startsWith("file:")) {
    mkdirSync(dirname(options.filename), { recursive: true });
  }

  const sqlite = new Database(options.filename);
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  if (options.filename !== ":memory:") {
    sqlite.pragma("journal_mode = WAL");
  }

  const db = drizzle(sqlite, { schema: sqliteSchema });
  return { sqlite, db };
}
