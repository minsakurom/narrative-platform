import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createSqliteStorage } from "../../src/index.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("SQLite file persistence across reconnection and transactions", () => {
  it("persists entities and immutable events across close and reopen", async () => {
    const dir = mkdtempSync(join(tmpdir(), "narrative-sqlite-"));
    tempDirs.push(dir);
    const dbFile = join(dir, "narrative.db");

    const first = createSqliteStorage({ filename: dbFile });
    expect(first.appliedMigrations.length).toBeGreaterThanOrEqual(1);

    const universe = await first.repositories.universes.create({
      name: "Persistent Universe",
      metadata: { source: "disk" },
    });
    if (!universe.ok) throw universe.error;

    const world = await first.repositories.worlds.create({
      universeId: universe.value.id,
      name: "Persistent World",
      canonVersion: 5,
    });
    if (!world.ok) throw world.error;

    const location = await first.repositories.locations.create({
      worldId: world.value.id,
      name: "Citadel",
      locationType: "building",
    });
    if (!location.ok) throw location.error;

    const character = await first.repositories.characters.create({
      worldId: world.value.id,
      name: "Mira",
      currentState: { status: "active", locationId: location.value.id },
    });
    if (!character.ok) throw character.error;

    const story = await first.repositories.stories.create({
      worldId: world.value.id,
      name: "Chronicle",
    });
    if (!story.ok) throw story.error;

    const session = await first.repositories.sessions.create({
      storyId: story.value.id,
      worldId: world.value.id,
    });
    if (!session.ok) throw session.error;

    const active = await first.repositories.sessions.transition(session.value.id, {
      status: "Active",
      expectedVersion: 1,
    });
    if (!active.ok) throw active.error;

    const event = await first.repositories.events.append({
      worldId: world.value.id,
      sessionId: session.value.id,
      eventType: "character.arrived",
      payload: { location: "Citadel" },
      occurredAt: "2026-01-01T12:00:00.000Z",
      relatedEntities: [
        { entityType: "character", entityId: character.value.id },
        { entityType: "location", entityId: location.value.id },
      ],
    });
    if (!event.ok) throw event.error;

    await first.close();

    // Reopen from disk without recreating schema
    const second = createSqliteStorage({ filename: dbFile });
    try {
      const loadedUniverse = await second.repositories.universes.getById(universe.value.id);
      const loadedWorld = await second.repositories.worlds.getById(world.value.id);
      const loadedChar = await second.repositories.characters.getById(character.value.id);
      const loadedSession = await second.repositories.sessions.getById(session.value.id);
      const loadedEvent = await second.repositories.events.getById(event.value.id);

      expect(loadedUniverse.ok && loadedUniverse.value).toEqual(universe.value);
      expect(loadedWorld.ok && loadedWorld.value).toEqual(world.value);
      expect(loadedChar.ok && loadedChar.value).toEqual(character.value);
      expect(loadedSession.ok && loadedSession.value).toEqual(active.value);
      expect(loadedEvent.ok && loadedEvent.value).toEqual(event.value);
    } finally {
      await second.close();
    }
  });

  it("rolls back failed SQLite transactions atomically", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
    try {
      const u = await storage.repositories.universes.create({ name: "U" });
      if (!u.ok) throw u.error;

      expect(() =>
        storage.sqlite.transaction(() => {
          storage.sqlite
            .prepare(
              "INSERT INTO worlds (id, universe_id, name, description, canon_version, world_configuration_json, metadata_json, created_at, modified_at, archived_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .run(
              "01945000-0000-7000-8000-000000000101",
              u.value.id,
              "Rolled Back World",
              "",
              1,
              "{}",
              "{}",
              "2026-01-01T00:00:00.000Z",
              "2026-01-01T00:00:00.000Z",
              null,
              1,
            );
          throw new Error("Abort transaction");
        })(),
      ).toThrow("Abort transaction");

      const list = await storage.repositories.worlds.list({});
      expect(list.ok).toBe(true);
      if (list.ok) {
        expect(list.value.total).toBe(0);
      }
    } finally {
      await storage.close();
    }
  });
});
