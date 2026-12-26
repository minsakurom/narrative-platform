import { describe, expect, it } from "vitest";
import { createSqliteStorage } from "../../src/index.js";

describe("SQLite storage transaction runner", () => {
  it("commits multiple writes and reads them inside the transaction", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
    try {
      const ids = await storage.transaction(async (repos) => {
        const universe = await repos.universes.create({ name: "Atomic universe" });
        if (!universe.ok) throw universe.error;
        const world = await repos.worlds.create({
          universeId: universe.value.id,
          name: "Atomic world",
        });
        if (!world.ok) throw world.error;
        const read = await repos.worlds.getById(world.value.id);
        if (!read.ok) throw read.error;
        expect(read.value.name).toBe("Atomic world");
        return [universe.value.id, world.value.id] as const;
      });
      expect((await storage.repositories.universes.getById(ids[0])).ok).toBe(true);
      expect((await storage.repositories.worlds.getById(ids[1])).ok).toBe(true);
    } finally {
      await storage.close();
    }
  });

  it("rolls back all writes on callback failure and rejects nested transactions", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
    try {
      let id = "";
      await expect(
        storage.transaction(async (repos) => {
          const created = await repos.universes.create({ name: "Rollback universe" });
          if (!created.ok) throw created.error;
          id = created.value.id;
          await expect(storage.transaction(async () => undefined)).rejects.toThrow(
            /Nested or overlapping/,
          );
          throw new Error("rollback sentinel");
        }),
      ).rejects.toThrow("rollback sentinel");
      const missing = await storage.repositories.universes.getById(id);
      expect(missing.ok).toBe(false);
    } finally {
      await storage.close();
    }
  });

  it("keeps writes outside an active transaction independent and ordered after it", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
    let transactionStarted!: () => void;
    let releaseTransaction!: () => void;
    const started = new Promise<void>((resolve) => {
      transactionStarted = resolve;
    });
    const release = new Promise<void>((resolve) => {
      releaseTransaction = resolve;
    });

    try {
      const transaction = storage.transaction(async (repos) => {
        const created = await repos.universes.create({ name: "Rolled back" });
        if (!created.ok) throw created.error;
        transactionStarted();
        await release;
        throw new Error("rollback transaction");
      });
      await started;

      let outsideWriteFinished = false;
      const outsideWrite = storage.repositories.universes
        .create({ name: "Independent" })
        .then((result) => {
          outsideWriteFinished = true;
          return result;
        });
      await Promise.resolve();
      expect(outsideWriteFinished).toBe(false);

      releaseTransaction();
      await expect(transaction).rejects.toThrow("rollback transaction");
      const createdOutside = await outsideWrite;
      expect(createdOutside.ok).toBe(true);
      const listing = await storage.repositories.universes.list({ includeArchived: true });
      expect(listing.ok).toBe(true);
      if (listing.ok) expect(listing.value.items.map((item) => item.name)).toEqual(["Independent"]);
    } finally {
      releaseTransaction();
      await storage.close();
    }
  });
});
