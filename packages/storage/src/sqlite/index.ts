import type { Clock } from "@narrative/domain";
import type Database from "better-sqlite3";
import type { AppliedMigration, NarrativeStorage, StorageRepositories } from "../repositories.js";
import { openSqliteConnection, type SqliteDrizzleDatabase } from "./client.js";
import { runSqliteMigrations } from "./migrations.js";
import { createSqliteRepositories } from "./repositories.js";

export interface CreateSqliteStorageOptions {
  /** File path or `:memory:` for an ephemeral database. */
  readonly filename: string;
  /** Optional clock override for deterministic timestamps in tests. */
  readonly clock?: Clock;
  /** Automatically apply pending migrations on open (default: true). */
  readonly migrate?: boolean;
}

export interface SqliteNarrativeStorage extends NarrativeStorage {
  readonly driver: "sqlite";
  readonly sqlite: Database.Database;
  readonly db: SqliteDrizzleDatabase;
  readonly appliedMigrations: readonly AppliedMigration[];
}

function serializeRepositoryOperations(
  repositories: StorageRepositories,
  serialize: <T>(operation: () => Promise<T>) => Promise<T>,
): StorageRepositories {
  function guardRepository<T extends object>(repository: T): T {
    return new Proxy(repository, {
      get(target, property, receiver) {
        const value: unknown = Reflect.get(target, property, receiver);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) =>
          serialize(() => Reflect.apply(value, target, args) as Promise<unknown>);
      },
    });
  }

  return Object.fromEntries(
    Object.entries(repositories).map(([name, repository]) => [name, guardRepository(repository)]),
  ) as unknown as StorageRepositories;
}

export function createSqliteStorage(options: CreateSqliteStorageOptions): SqliteNarrativeStorage {
  const { sqlite, db } = openSqliteConnection({ filename: options.filename });
  let transactionActive = false;
  let operationTail: Promise<void> = Promise.resolve();

  function serialize<T>(operation: () => Promise<T>): Promise<T> {
    const previous = operationTail;
    let release!: () => void;
    operationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    return previous.then(operation).finally(release);
  }

  try {
    const appliedMigrations = options.migrate === false ? [] : runSqliteMigrations(sqlite);
    const repositories = serializeRepositoryOperations(
      createSqliteRepositories(sqlite, db, options.clock),
      serialize,
    );

    return {
      driver: "sqlite",
      sqlite,
      db,
      appliedMigrations,
      repositories,
      async transaction<T>(
        callback: (repositories: StorageRepositories) => Promise<T>,
      ): Promise<T> {
        if (transactionActive)
          throw new Error("Nested or overlapping storage transactions are not supported");
        transactionActive = true;
        try {
          return await serialize(async () => {
            sqlite.exec("BEGIN IMMEDIATE");
            try {
              const transactionRepositories = createSqliteRepositories(sqlite, db, options.clock, {
                transactionScoped: true,
              });
              const result = await callback(transactionRepositories);
              sqlite.exec("COMMIT");
              return result;
            } catch (error) {
              sqlite.exec("ROLLBACK");
              throw error;
            }
          });
        } finally {
          transactionActive = false;
        }
      },
      async close(): Promise<void> {
        if (sqlite.open) {
          sqlite.close();
        }
      },
    };
  } catch (error) {
    if (sqlite.open) {
      sqlite.close();
    }
    throw error;
  }
}

export {
  openSqliteConnection,
  type SqliteConnection,
  type SqliteDrizzleDatabase,
} from "./client.js";
export { SQLITE_MIGRATIONS, runSqliteMigrations } from "./migrations.js";
export { sqliteSchema } from "./schema.js";
