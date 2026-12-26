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

describe("SQLite cross-connection hierarchy concurrency", () => {
  it("serializes competing parent updates from two connections and keeps the hierarchy acyclic", async () => {
    const dir = mkdtempSync(join(tmpdir(), "narrative-sqlite-concurrency-"));
    tempDirs.push(dir);
    const filename = join(dir, "narrative.db");

    const first = createSqliteStorage({ filename });
    const second = createSqliteStorage({ filename });
    try {
      const universe = await first.repositories.universes.create({ name: "Concurrent SQLite" });
      if (!universe.ok) throw universe.error;
      const world = await first.repositories.worlds.create({
        universeId: universe.value.id,
        name: "Concurrent world",
      });
      if (!world.ok) throw world.error;
      const a = await first.repositories.locations.create({
        worldId: world.value.id,
        name: "A",
        locationType: "region",
      });
      const b = await first.repositories.locations.create({
        worldId: world.value.id,
        name: "B",
        locationType: "region",
      });
      if (!a.ok || !b.ok) throw new Error("Failed to create locations");

      const outcomes = await Promise.all([
        first.repositories.locations.update(a.value.id, {
          parentId: b.value.id,
          expectedVersion: a.value.version,
        }),
        second.repositories.locations.update(b.value.id, {
          parentId: a.value.id,
          expectedVersion: b.value.version,
        }),
      ]);

      expect(outcomes.filter((result) => result.ok)).toHaveLength(1);
      const rejected = outcomes.find((result) => !result.ok);
      expect(rejected).toBeDefined();
      if (rejected !== undefined && !rejected.ok) {
        expect(rejected.error.code).toBe("INVARIANT_VIOLATION");
      }

      const locations = await first.repositories.locations.list({
        worldId: world.value.id,
        includeArchived: true,
      });
      expect(locations.ok).toBe(true);
      if (!locations.ok) return;
      expect(locations.value.total).toBe(2);

      const byId = new Map(locations.value.items.map((location) => [location.id, location]));
      for (const location of locations.value.items) {
        const visited = new Set<string>();
        let currentId: string | null = location.id;
        while (currentId !== null) {
          expect(visited.has(currentId)).toBe(false);
          visited.add(currentId);
          currentId = byId.get(currentId)?.parentId ?? null;
        }
      }
    } finally {
      await Promise.allSettled([first.close(), second.close()]);
    }
  });
});
