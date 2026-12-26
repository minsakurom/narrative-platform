import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import type { PostgresMigrationConnection, PostgresSqlExecutor } from "./migrations.js";
import { postgresSchema } from "./schema.js";

export type PostgresDrizzleDatabase = NodePgDatabase<typeof postgresSchema>;

export interface OpenPostgresOptions {
  readonly connectionString?: string;
  readonly poolConfig?: PoolConfig;
}

export interface PostgresConnection {
  readonly pool: Pool;
  readonly db: PostgresDrizzleDatabase;
  readonly executor: PostgresSqlExecutor;
}

export function createPoolExecutor(pool: Pool): PostgresSqlExecutor {
  return {
    async exec(sqlText: string): Promise<void> {
      await pool.query(sqlText);
    },
    async query<T = Record<string, unknown>>(
      sqlText: string,
      params?: readonly unknown[],
    ): Promise<{ readonly rows: readonly T[] }> {
      const result = await pool.query(sqlText, params ? [...params] : undefined);
      return { rows: result.rows as T[] };
    },
  };
}

export function createPoolMigrationRunner(pool: Pool) {
  return {
    async connect(): Promise<PostgresMigrationConnection> {
      const client = await pool.connect();
      return {
        async exec(sqlText) {
          await client.query(sqlText);
        },
        async query<T = Record<string, unknown>>(sqlText: string, params?: readonly unknown[]) {
          const result = await client.query(sqlText, params ? [...params] : undefined);
          return { rows: result.rows as T[] };
        },
        release() {
          client.release();
        },
      };
    },
  };
}

export function openPostgresConnection(options: OpenPostgresOptions): PostgresConnection {
  const pool = new Pool(
    options.poolConfig ??
      (options.connectionString !== undefined
        ? { connectionString: options.connectionString }
        : {}),
  );
  const db = drizzle(pool, { schema: postgresSchema });
  const executor = createPoolExecutor(pool);
  return { pool, db, executor };
}
