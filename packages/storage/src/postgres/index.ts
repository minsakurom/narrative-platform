import type { Clock } from "@narrative/domain";
import type { Pool, PoolConfig } from "pg";
import type { AppliedMigration, NarrativeStorage, StorageRepositories } from "../repositories.js";
import { createPoolMigrationRunner, openPostgresConnection } from "./client.js";
import {
  runPostgresMigrations,
  runPostgresPoolMigrations,
  type PostgresSqlExecutor,
} from "./migrations.js";
import { createPostgresRepositories, type PostgresDrizzleLike } from "./repositories.js";

export interface CreatePostgresStorageOptions {
  readonly connectionString?: string;
  readonly poolConfig?: PoolConfig;
  readonly clock?: Clock;
  readonly migrate?: boolean;
}

export interface CreatePostgresStorageFromClientOptions {
  readonly db: PostgresDrizzleLike;
  readonly executor: PostgresSqlExecutor;
  readonly close: () => Promise<void>;
  readonly clock?: Clock;
  readonly migrate?: boolean;
}

export interface PostgresNarrativeStorage extends NarrativeStorage {
  readonly driver: "postgresql";
  readonly db: PostgresDrizzleLike;
  readonly pool?: Pool;
  readonly appliedMigrations: readonly AppliedMigration[];
}

export async function createPostgresStorageFromClient(
  options: CreatePostgresStorageFromClientOptions,
): Promise<PostgresNarrativeStorage> {
  const appliedMigrations =
    options.migrate === false ? [] : await runPostgresMigrations(options.executor);
  const repositories = createPostgresRepositories(options.db, options.clock);
  let transactionActive = false;
  return {
    driver: "postgresql",
    db: options.db,
    appliedMigrations,
    repositories,
    async transaction<T>(callback: (repositories: StorageRepositories) => Promise<T>): Promise<T> {
      if (transactionActive)
        throw new Error("Nested or overlapping storage transactions are not supported");
      transactionActive = true;
      try {
        return await options.db.transaction(async (tx) =>
          callback(
            createPostgresRepositories(tx as PostgresDrizzleLike, options.clock, {
              transactionScoped: true,
            }),
          ),
        );
      } finally {
        transactionActive = false;
      }
    },
    close: options.close,
  };
}

export async function createPostgresStorage(
  options: CreatePostgresStorageOptions,
): Promise<PostgresNarrativeStorage> {
  const { pool, db } = openPostgresConnection({
    connectionString: options.connectionString,
    poolConfig: options.poolConfig,
  });

  try {
    const appliedMigrations =
      options.migrate === false
        ? []
        : await runPostgresPoolMigrations(createPoolMigrationRunner(pool));
    const repositories = createPostgresRepositories(db, options.clock);
    let transactionActive = false;
    return {
      driver: "postgresql",
      db,
      pool,
      appliedMigrations,
      repositories,
      async transaction<T>(
        callback: (repositories: StorageRepositories) => Promise<T>,
      ): Promise<T> {
        if (transactionActive)
          throw new Error("Nested or overlapping storage transactions are not supported");
        transactionActive = true;
        try {
          return await db.transaction(async (tx) =>
            callback(
              createPostgresRepositories(tx as PostgresDrizzleLike, options.clock, {
                transactionScoped: true,
              }),
            ),
          );
        } finally {
          transactionActive = false;
        }
      },
      async close(): Promise<void> {
        await pool.end();
      },
    };
  } catch (error) {
    await pool.end().catch(() => undefined);
    throw error;
  }
}

export {
  createPoolMigrationRunner,
  createPoolExecutor,
  openPostgresConnection,
  type PostgresConnection,
  type PostgresDrizzleDatabase,
} from "./client.js";
export {
  POSTGRES_MIGRATIONS,
  runPostgresMigrations,
  runPostgresPoolMigrations,
  type PostgresSqlExecutor,
  type PostgresMigrationConnection,
  type PostgresMigrationPool,
} from "./migrations.js";
export { createPostgresRepositories, type PostgresDrizzleLike } from "./repositories.js";
export { postgresSchema } from "./schema.js";
