import { generateEntityId } from "@narrative/domain";
import { describe, expect, it } from "vitest";
import { createSqliteStorage, toDomainError } from "../../src/index.js";
import { defineRepositoryConformanceSuite } from "../shared/repository-conformance.js";

defineRepositoryConformanceSuite("SQLite repositories", async () =>
  createSqliteStorage({ filename: ":memory:" }),
);

describe("SQLite constraints and immutability triggers", () => {
  it("enforces foreign keys via PRAGMA foreign_keys = ON", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
    try {
      const fkStatus = storage.sqlite.pragma("foreign_keys", { simple: true });
      expect(fkStatus).toBe(1);

      expect(() =>
        storage.sqlite
          .prepare(
            "INSERT INTO worlds (id, universe_id, name, description, canon_version, world_configuration_json, metadata_json, created_at, modified_at, archived_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            "01945000-0000-7000-8000-000000000099",
            "01945000-0000-7000-8000-000000000098",
            "Broken",
            "",
            1,
            "{}",
            "{}",
            "2026-01-01T00:00:00.000Z",
            "2026-01-01T00:00:00.000Z",
            null,
            1,
          ),
      ).toThrow(/FOREIGN KEY/);
    } finally {
      await storage.close();
    }
  });

  it("blocks direct SQL UPDATE and DELETE on committed events via triggers", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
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

      expect(() => {
        try {
          storage.sqlite
            .prepare("UPDATE events SET event_type = ? WHERE id = ?")
            .run("world.tampered", ev.value.id);
        } catch (error) {
          throw toDomainError(error, "Event");
        }
      }).toThrow(/immutable/i);

      expect(() => {
        try {
          storage.sqlite.prepare("DELETE FROM events WHERE id = ?").run(ev.value.id);
        } catch (error) {
          throw toDomainError(error, "Event");
        }
      }).toThrow(/immutable/i);
    } finally {
      await storage.close();
    }
  });

  it("reads legacy event rows with unregistered type/version without rewriting the payload", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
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
      storage.sqlite
        .prepare(
          "INSERT INTO events (id, world_id, event_type, payload_json, occurred_at, recorded_at, related_entities_json, session_id, schema_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          legacyId,
          w.value.id,
          "legacy.unregistered",
          payloadText,
          "2025-01-01T00:00:00.000Z",
          "2025-01-01T00:00:01.000Z",
          "[]",
          null,
          99,
        );

      const loaded = await storage.repositories.events.getById(legacyId);
      expect(loaded.ok).toBe(true);
      if (loaded.ok) {
        expect(loaded.value.eventType).toBe("legacy.unregistered");
        expect(loaded.value.schemaVersion).toBe(99);
        expect(loaded.value.payload).toEqual({ legacy: true, nested: { value: 7 } });
      }

      const raw = storage.sqlite
        .prepare<[string], { payload_json: string; schema_version: number }>(
          "SELECT payload_json, schema_version FROM events WHERE id = ?",
        )
        .get(legacyId);
      expect(raw).toEqual({ payload_json: payloadText, schema_version: 99 });
    } finally {
      await storage.close();
    }
  });
});
