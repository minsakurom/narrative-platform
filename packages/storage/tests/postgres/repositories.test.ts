import { generateEntityId } from "@narrative/domain";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it } from "vitest";
import {
  createPostgresStorageFromClient,
  postgresSchema,
  toDomainError,
  type PostgresDrizzleLike,
  type PostgresSqlExecutor,
} from "../../src/index.js";
import { defineRepositoryConformanceSuite } from "../shared/repository-conformance.js";

async function createEmbeddedPostgresStorageWithClient() {
  const client = new PGlite();
  const db = drizzle(client, { schema: postgresSchema }) as unknown as PostgresDrizzleLike;
  const executor: PostgresSqlExecutor = {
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
  const storage = await createPostgresStorageFromClient({
    db,
    executor,
    close: async () => {
      await client.close();
    },
  });
  return { storage, client };
}

async function createEmbeddedPostgresStorage() {
  return (await createEmbeddedPostgresStorageWithClient()).storage;
}

defineRepositoryConformanceSuite(
  "PostgreSQL repositories (executed on embedded PGlite)",
  createEmbeddedPostgresStorage,
);

describe("PostgreSQL immutability triggers (executed on embedded PGlite)", () => {
  it("blocks direct SQL UPDATE and DELETE on committed events", async () => {
    const client = new PGlite();
    const db = drizzle(client, { schema: postgresSchema }) as unknown as PostgresDrizzleLike;
    const executor: PostgresSqlExecutor = {
      exec: async (sqlText) => {
        await client.exec(sqlText);
      },
      query: async <T = Record<string, unknown>>(sqlText: string, params?: readonly unknown[]) => {
        const result = await client.query<T>(sqlText, params ? [...params] : undefined);
        return { rows: result.rows };
      },
    };
    const storage = await createPostgresStorageFromClient({
      db,
      executor,
      close: () => client.close(),
    });

    try {
      const u = await storage.repositories.universes.create({ name: "U" });
      if (!u.ok) throw u.error;
      const w = await storage.repositories.worlds.create({ universeId: u.value.id, name: "W" });
      if (!w.ok) throw w.error;
      const ev = await storage.repositories.events.append({
        worldId: w.value.id,
        eventType: "world.created",
        occurredAt: "2026-01-01T00:00:00.000Z",
      });
      if (!ev.ok) throw ev.error;

      await expect(
        client
          .query("UPDATE events SET event_type = $1 WHERE id = $2", ["world.tampered", ev.value.id])
          .catch((error: unknown) => {
            throw toDomainError(error, "Event");
          }),
      ).rejects.toThrow(/immutable/i);

      await expect(
        client.query("DELETE FROM events WHERE id = $1", [ev.value.id]).catch((error: unknown) => {
          throw toDomainError(error, "Event");
        }),
      ).rejects.toThrow(/immutable/i);
    } finally {
      await storage.close();
    }
  });

  it("reads legacy event rows with unregistered type/version without rewriting the payload", async () => {
    const { storage, client } = await createEmbeddedPostgresStorageWithClient();
    try {
      const u = await storage.repositories.universes.create({ name: "Legacy" });
      if (!u.ok) throw u.error;
      const w = await storage.repositories.worlds.create({
        universeId: u.value.id,
        name: "Legacy",
      });
      if (!w.ok) throw w.error;

      const legacyId = generateEntityId();
      const payloadText = '{"legacy":true,"nested":{"value":7}}';
      await client.query(
        "INSERT INTO events (id, world_id, event_type, payload_json, occurred_at, recorded_at, related_entities_json, session_id, schema_version) VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::jsonb, $8, $9)",
        [
          legacyId,
          w.value.id,
          "legacy.unregistered",
          payloadText,
          "2025-01-01T00:00:00.000Z",
          "2025-01-01T00:00:01.000Z",
          "[]",
          null,
          99,
        ],
      );

      const loaded = await storage.repositories.events.getById(legacyId);
      expect(loaded.ok).toBe(true);
      if (loaded.ok) {
        expect(loaded.value.eventType).toBe("legacy.unregistered");
        expect(loaded.value.schemaVersion).toBe(99);
        expect(loaded.value.payload).toEqual({ legacy: true, nested: { value: 7 } });
      }

      const raw = await client.query<{
        payload_json: unknown;
        schema_version: number;
      }>("SELECT payload_json, schema_version FROM events WHERE id = $1", [legacyId]);
      expect(raw.rows[0]).toEqual({
        payload_json: { legacy: true, nested: { value: 7 } },
        schema_version: 99,
      });
    } finally {
      await storage.close();
    }
  });
});
