import { createFixedClock, generateEntityId } from "@narrative/domain";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NarrativeStorage } from "../../src/index.js";

const T1 = "2026-01-01T10:00:00.000Z";

export function defineRepositoryConformanceSuite(
  suiteName: string,
  createStorage: () => Promise<NarrativeStorage>,
): void {
  describe(suiteName, () => {
    let storage: NarrativeStorage;

    beforeEach(async () => {
      storage = await createStorage();
    });

    afterEach(async () => {
      await storage.close();
    });

    it("commits and rolls back repository writes through the storage transaction runner", async () => {
      let committedId = "";
      await storage.transaction(async (repos) => {
        const u = await repos.universes.create({ name: "Unit of work" });
        if (!u.ok) throw u.error;
        committedId = u.value.id;
        const reread = await repos.universes.getById(committedId);
        if (!reread.ok) throw reread.error;
        expect(reread.value.name).toBe("Unit of work");
        await expect(storage.transaction(async () => undefined)).rejects.toThrow(
          /Nested or overlapping/,
        );
      });
      expect((await storage.repositories.universes.getById(committedId)).ok).toBe(true);

      let rolledBackUniverseId = "";
      let rolledBackWorldId = "";
      await expect(
        storage.transaction(async (repos) => {
          const u = await repos.universes.create({ name: "Rolled back" });
          if (!u.ok) throw u.error;
          rolledBackUniverseId = u.value.id;
          const w = await repos.worlds.create({
            universeId: u.value.id,
            name: "Rolled back world",
          });
          if (!w.ok) throw w.error;
          rolledBackWorldId = w.value.id;
          throw new Error("abort transaction");
        }),
      ).rejects.toThrow("abort transaction");
      const missingUniverse = await storage.repositories.universes.getById(rolledBackUniverseId);
      expect(missingUniverse.ok).toBe(false);
      const missingWorld = await storage.repositories.worlds.getById(rolledBackWorldId);
      expect(missingWorld.ok).toBe(false);
    });

    it("rejects unregistered event types/versions and appends typed compensating events", async () => {
      const repos = storage.repositories;
      const universe = await repos.universes.create({ name: "Event contracts" });
      if (!universe.ok) throw universe.error;
      const world = await repos.worlds.create({
        universeId: universe.value.id,
        name: "Contract world",
      });
      if (!world.ok) throw world.error;

      const unknownType = await repos.events.append({
        worldId: world.value.id,
        eventType: "missing.type",
        occurredAt: T1,
      });
      expect(unknownType.ok).toBe(false);
      if (!unknownType.ok) {
        expect(unknownType.error.code).toBe("VALIDATION_ERROR");
      }

      const unsupportedVersion = await repos.events.append({
        worldId: world.value.id,
        eventType: "world.created",
        schemaVersion: 2,
        occurredAt: T1,
      });
      expect(unsupportedVersion.ok).toBe(false);
      if (!unsupportedVersion.ok) {
        expect(unsupportedVersion.error.code).toBe("VALIDATION_ERROR");
      }

      const invalidCompensation = await repos.events.append({
        worldId: world.value.id,
        eventType: "event.compensated",
        payload: {},
        occurredAt: T1,
      });
      expect(invalidCompensation.ok).toBe(false);
      if (!invalidCompensation.ok) {
        expect(invalidCompensation.error.code).toBe("VALIDATION_ERROR");
      }

      const original = await repos.events.append({
        worldId: world.value.id,
        eventType: "world.created",
        occurredAt: T1,
      });
      expect(original.ok).toBe(true);
      if (!original.ok) return;

      const compensating = await repos.events.append({
        worldId: world.value.id,
        eventType: "event.compensated",
        payload: { compensatesEventId: original.value.id, reason: "corrected" },
        occurredAt: T1,
      });
      expect(compensating.ok).toBe(true);
      if (!compensating.ok) return;
      expect(compensating.value.eventType).toBe("event.compensated");
      expect(compensating.value.schemaVersion).toBe(1);
      expect(compensating.value.payload).toEqual({
        compensatesEventId: original.value.id,
        reason: "corrected",
      });

      const reloadedOriginal = await repos.events.getById(original.value.id);
      expect(reloadedOriginal.ok).toBe(true);
      if (reloadedOriginal.ok) {
        expect(reloadedOriginal.value).toEqual(original.value);
      }
    });

    it("supports Universe, World, and Character CRUD, pagination, optimistic locking, and archiving", async () => {
      const repos = storage.repositories;

      const u1 = await repos.universes.create({
        name: "Alpha Universe",
        description: "Primary setting",
        metadata: { tier: 1 },
      });
      expect(u1.ok).toBe(true);
      if (!u1.ok) return;

      const u2 = await repos.universes.create({ name: "Beta Universe" });
      expect(u2.ok).toBe(true);
      if (!u2.ok) return;

      // Duplicate ID conflict
      const dup = await repos.universes.create({ id: u1.value.id, name: "Duplicate" });
      expect(dup.ok).toBe(false);
      if (!dup.ok) {
        expect(dup.error.code).toBe("CONFLICT");
      }

      // Update + version conflict
      const updatedU1 = await repos.universes.update(u1.value.id, {
        description: "Revised setting",
        expectedVersion: 1,
      });
      expect(updatedU1.ok).toBe(true);
      if (!updatedU1.ok) return;
      expect(updatedU1.value.version).toBe(2);

      const staleU1 = await repos.universes.update(u1.value.id, {
        name: "Stale",
        expectedVersion: 1,
      });
      expect(staleU1.ok).toBe(false);
      if (!staleU1.ok) {
        expect(staleU1.error.code).toBe("CONFLICT");
      }

      // Archive u2 and verify includeArchived pagination
      const archivedU2 = await repos.universes.archive(u2.value.id);
      expect(archivedU2.ok).toBe(true);
      const activeOnly = await repos.universes.list({ limit: 10, offset: 0 });
      expect(activeOnly.ok).toBe(true);
      if (activeOnly.ok) {
        expect(activeOnly.value.total).toBe(1);
        expect(activeOnly.value.items.map((u) => u.id)).toEqual([u1.value.id]);
      }

      const withArchived = await repos.universes.list({
        limit: 1,
        offset: 1,
        includeArchived: true,
      });
      expect(withArchived.ok).toBe(true);
      if (withArchived.ok) {
        expect(withArchived.value.total).toBe(2);
        expect(withArchived.value.items).toHaveLength(1);
        expect(withArchived.value.hasMore).toBe(false);
      }

      // World referencing archived universe must fail
      const worldInArchived = await repos.worlds.create({
        universeId: u2.value.id,
        name: "Forbidden World",
      });
      expect(worldInArchived.ok).toBe(false);
      if (!worldInArchived.ok) {
        expect(worldInArchived.error.code).toBe("INVARIANT_VIOLATION");
      }

      // World referencing missing universe must fail
      const worldMissingUniverse = await repos.worlds.create({
        universeId: generateEntityId(),
        name: "Orphan World",
      });
      expect(worldMissingUniverse.ok).toBe(false);
      if (!worldMissingUniverse.ok) {
        expect(worldMissingUniverse.error.code).toBe("INVALID_REFERENCE");
      }

      // Create World + Location + Character
      const world = await repos.worlds.create({
        universeId: u1.value.id,
        name: "Aethel",
        canonVersion: 2,
        worldConfiguration: { magic: "low" },
      });
      expect(world.ok).toBe(true);
      if (!world.ok) return;

      const loc = await repos.locations.create({
        worldId: world.value.id,
        name: "Harbor",
        locationType: "settlement",
      });
      expect(loc.ok).toBe(true);
      if (!loc.ok) return;

      const char = await repos.characters.create({
        worldId: world.value.id,
        name: "Kael",
        personality: { traits: ["observant"], temperament: "melancholic" },
        attributes: { perception: 14 },
        currentState: { status: "active", locationId: loc.value.id, conditions: ["alert"] },
      });
      expect(char.ok).toBe(true);
      if (!char.ok) return;
      expect(char.value.currentState.locationId).toBe(loc.value.id);

      const loadedChar = await repos.characters.getById(char.value.id);
      expect(loadedChar.ok).toBe(true);
      if (loadedChar.ok) {
        expect(loadedChar.value).toEqual(char.value);
      }
    });

    it("enforces location hierarchy, cross-world parents, and cycle prevention", async () => {
      const repos = storage.repositories;
      const universe = await repos.universes.create({ name: "U" });
      if (!universe.ok) throw universe.error;

      const worldA = await repos.worlds.create({ universeId: universe.value.id, name: "World A" });
      const worldB = await repos.worlds.create({ universeId: universe.value.id, name: "World B" });
      if (!worldA.ok || !worldB.ok) throw new Error("Failed to create worlds");

      const region = await repos.locations.create({
        worldId: worldA.value.id,
        name: "North",
        locationType: "region",
      });
      if (!region.ok) throw region.error;

      const city = await repos.locations.create({
        worldId: worldA.value.id,
        name: "Frosthold",
        locationType: "settlement",
        parentId: region.value.id,
      });
      if (!city.ok) throw city.error;

      const tavern = await repos.locations.create({
        worldId: worldA.value.id,
        name: "Amber Mug",
        locationType: "building",
        parentId: city.value.id,
      });
      if (!tavern.ok) throw tavern.error;

      // Cross-world parent rejected
      const crossWorld = await repos.locations.create({
        worldId: worldB.value.id,
        name: "Foreign",
        locationType: "building",
        parentId: city.value.id,
      });
      expect(crossWorld.ok).toBe(false);
      if (!crossWorld.ok) {
        expect(crossWorld.error.code).toBe("INVALID_REFERENCE");
      }

      // Cycle rejected on update: setting region.parentId = tavern.id
      const cycle = await repos.locations.update(region.value.id, {
        parentId: tavern.value.id,
        expectedVersion: region.value.version,
      });
      expect(cycle.ok).toBe(false);
      if (!cycle.ok) {
        expect(cycle.error.code).toBe("INVARIANT_VIOLATION");
      }

      // Persisted parentId remains null
      const reloadedRegion = await repos.locations.getById(region.value.id);
      expect(reloadedRegion.ok).toBe(true);
      if (reloadedRegion.ok) {
        expect(reloadedRegion.value.parentId).toBeNull();
      }
    });

    it("enforces relationship endpoint validation, directed vs undirected uniqueness, and self-references", async () => {
      const repos = storage.repositories;
      const universe = await repos.universes.create({ name: "U" });
      if (!universe.ok) throw universe.error;
      const worldA = await repos.worlds.create({ universeId: universe.value.id, name: "World A" });
      const worldB = await repos.worlds.create({ universeId: universe.value.id, name: "World B" });
      if (!worldA.ok || !worldB.ok) throw new Error("Failed to create worlds");

      const c1 = await repos.characters.create({ worldId: worldA.value.id, name: "C1" });
      const c2 = await repos.characters.create({ worldId: worldA.value.id, name: "C2" });
      const cForeign = await repos.characters.create({ worldId: worldB.value.id, name: "Foreign" });
      if (!c1.ok || !c2.ok || !cForeign.ok) throw new Error("Failed to create characters");

      // Cross-world endpoint rejected
      const crossWorldRel = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "ally",
        sourceEntityId: c1.value.id,
        targetEntityId: cForeign.value.id,
      });
      expect(crossWorldRel.ok).toBe(false);
      if (!crossWorldRel.ok) {
        expect(crossWorldRel.error.code).toBe("INVALID_REFERENCE");
      }

      // Undirected ally (c1, c2) blocks reverse (c2, c1) while active
      const ally = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "ally",
        sourceEntityId: c1.value.id,
        targetEntityId: c2.value.id,
        attributes: { bond: "sworn" },
      });
      expect(ally.ok).toBe(true);
      if (!ally.ok) return;

      const reverseAlly = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "ally",
        sourceEntityId: c2.value.id,
        targetEntityId: c1.value.id,
      });
      expect(reverseAlly.ok).toBe(false);
      if (!reverseAlly.ok) {
        expect(reverseAlly.error.code).toBe("CONFLICT");
      }

      // Directed mentor (c1 -> c2) and (c2 -> c1) are distinct
      const m1 = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "mentor",
        sourceEntityId: c1.value.id,
        targetEntityId: c2.value.id,
      });
      const m2 = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "mentor",
        sourceEntityId: c2.value.id,
        targetEntityId: c1.value.id,
      });
      expect(m1.ok).toBe(true);
      expect(m2.ok).toBe(true);

      // Self-relationship permitted only for `self`
      const selfRel = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "self",
        sourceEntityId: c1.value.id,
        targetEntityId: c1.value.id,
      });
      expect(selfRel.ok).toBe(true);

      // Archiving an undirected relationship allows creating a fresh one later
      const archived = await repos.relationships.archive(ally.value.id);
      expect(archived.ok).toBe(true);
      const recreated = await repos.relationships.create({
        worldId: worldA.value.id,
        relationshipType: "ally",
        sourceEntityId: c2.value.id,
        targetEntityId: c1.value.id,
      });
      expect(recreated.ok).toBe(true);
    });

    it("rejects a competing stale location and relationship writer", async () => {
      const repos = storage.repositories;
      const u = await repos.universes.create({ name: "Concurrency" });
      if (!u.ok) throw u.error;
      const w = await repos.worlds.create({ universeId: u.value.id, name: "Concurrency" });
      if (!w.ok) throw w.error;
      const a = await repos.characters.create({ worldId: w.value.id, name: "A" });
      const b = await repos.characters.create({ worldId: w.value.id, name: "B" });
      const l = await repos.locations.create({
        worldId: w.value.id,
        name: "L",
        locationType: "room",
      });
      if (!a.ok || !b.ok || !l.ok) throw new Error("setup failed");
      const rel = await repos.relationships.create({
        worldId: w.value.id,
        relationshipType: "ally",
        sourceEntityId: a.value.id,
        targetEntityId: b.value.id,
      });
      if (!rel.ok) throw rel.error;

      const locationWrites = await Promise.all([
        repos.locations.update(l.value.id, { name: "L1", expectedVersion: 1 }),
        repos.locations.update(l.value.id, { name: "L2", expectedVersion: 1 }),
      ]);
      expect(locationWrites.filter((result) => result.ok)).toHaveLength(1);
      expect(
        locationWrites.filter((result) => !result.ok && result.error.code === "CONFLICT"),
      ).toHaveLength(1);

      const relationshipWrites = await Promise.all([
        repos.relationships.update(rel.value.id, { attributes: { n: 1 }, expectedVersion: 1 }),
        repos.relationships.update(rel.value.id, { attributes: { n: 2 }, expectedVersion: 1 }),
      ]);
      expect(relationshipWrites.filter((result) => result.ok)).toHaveLength(1);
      expect(
        relationshipWrites.filter((result) => !result.ok && result.error.code === "CONFLICT"),
      ).toHaveLength(1);
    });

    it("serializes competing hierarchy changes so a cycle cannot be committed", async () => {
      const repos = storage.repositories;
      const u = await repos.universes.create({ name: "Tree" });
      if (!u.ok) throw u.error;
      const w = await repos.worlds.create({ universeId: u.value.id, name: "Tree" });
      if (!w.ok) throw w.error;
      const a = await repos.locations.create({
        worldId: w.value.id,
        name: "A",
        locationType: "region",
      });
      const b = await repos.locations.create({
        worldId: w.value.id,
        name: "B",
        locationType: "region",
      });
      if (!a.ok || !b.ok) throw new Error("setup failed");
      const outcomes = await Promise.all([
        repos.locations.update(a.value.id, { parentId: b.value.id, expectedVersion: 1 }),
        repos.locations.update(b.value.id, { parentId: a.value.id, expectedVersion: 1 }),
      ]);
      expect(outcomes.filter((result) => result.ok)).toHaveLength(1);
      const parentA = await repos.locations.getById(a.value.id);
      const parentB = await repos.locations.getById(b.value.id);
      if (!parentA.ok || !parentB.ok) throw new Error("hierarchy read failed");
      expect(parentA.value.parentId === b.value.id && parentB.value.parentId === a.value.id).toBe(
        false,
      );
    });

    it("enforces Story/Session world matching, Session lifecycle, and immutable Events", async () => {
      const repos = storage.repositories;
      const universe = await repos.universes.create({ name: "U" });
      if (!universe.ok) throw universe.error;
      const worldA = await repos.worlds.create({ universeId: universe.value.id, name: "World A" });
      const worldB = await repos.worlds.create({ universeId: universe.value.id, name: "World B" });
      if (!worldA.ok || !worldB.ok) throw new Error("Failed to create worlds");

      const story = await repos.stories.create({
        worldId: worldA.value.id,
        name: "Northern Arc",
        status: "in_progress",
      });
      if (!story.ok) throw story.error;

      // Session world mismatch rejected
      const mismatchedSession = await repos.sessions.create({
        storyId: story.value.id,
        worldId: worldB.value.id,
      });
      expect(mismatchedSession.ok).toBe(false);
      if (!mismatchedSession.ok) {
        expect(mismatchedSession.error.code).toBe("INVALID_REFERENCE");
      }

      const session = await repos.sessions.create({
        storyId: story.value.id,
        worldId: worldA.value.id,
        config: { mode: "shared_control" },
      });
      expect(session.ok).toBe(true);
      if (!session.ok) return;
      expect(session.value.status).toBe("Created");

      // Invalid transition Created -> Completed rejected
      const badTransition = await repos.sessions.transition(session.value.id, {
        status: "Completed",
        expectedVersion: 1,
      });
      expect(badTransition.ok).toBe(false);
      if (!badTransition.ok) {
        expect(badTransition.error.code).toBe("INVALID_TRANSITION");
      }

      // Created -> Active -> Paused -> Completed -> Archived
      const active = await repos.sessions.transition(session.value.id, {
        status: "Active",
        expectedVersion: 1,
      });
      expect(active.ok).toBe(true);
      if (!active.ok) return;
      expect(active.value.startedAt).not.toBeNull();

      const paused = await repos.sessions.transition(session.value.id, {
        status: "Paused",
        expectedVersion: 2,
      });
      expect(paused.ok).toBe(true);

      const char = await repos.characters.create({ worldId: worldA.value.id, name: "Aria" });
      if (!char.ok) throw char.error;

      // Event referencing valid world, session, and related character
      const event = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: session.value.id,
        eventType: "session.paused",
        payload: { reason: "intermission" },
        occurredAt: T1,
        relatedEntities: [{ entityType: "character", entityId: char.value.id }],
      });
      expect(event.ok).toBe(true);
      if (!event.ok) return;

      // Event referencing session from wrong world rejected
      const storyB = await repos.stories.create({ worldId: worldB.value.id, name: "Other" });
      if (!storyB.ok) throw storyB.error;
      const sessionB = await repos.sessions.create({
        storyId: storyB.value.id,
        worldId: worldB.value.id,
      });
      if (!sessionB.ok) throw sessionB.error;

      const crossEvent = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: sessionB.value.id,
        eventType: "session.cross",
        occurredAt: T1,
      });
      expect(crossEvent.ok).toBe(false);
      if (!crossEvent.ok) {
        expect(crossEvent.error.code).toBe("INVALID_REFERENCE");
      }

      // Query events with filters
      const list = await repos.events.list({
        worldId: worldA.value.id,
        sessionId: session.value.id,
        eventType: "session.paused",
      });
      expect(list.ok).toBe(true);
      if (list.ok) {
        expect(list.value.total).toBe(1);
        expect(list.value.items[0]).toEqual(event.value);
      }

      const completed = await repos.sessions.transition(session.value.id, {
        status: "Completed",
        expectedVersion: 3,
      });
      expect(completed.ok).toBe(true);
      const lockedUpdate = await repos.sessions.update(session.value.id, {
        currentState: { turn: 99 },
      });
      expect(lockedUpdate.ok).toBe(false);
      if (!lockedUpdate.ok) {
        expect(lockedUpdate.error.code).toBe("INVALID_TRANSITION");
      }
    });

    it("allocates per-aggregate event sequences and validates causal references", async () => {
      const repos = storage.repositories;
      const universe = await repos.universes.create({ name: "Sequenced U" });
      if (!universe.ok) throw universe.error;
      const worldA = await repos.worlds.create({ universeId: universe.value.id, name: "Seq A" });
      const worldB = await repos.worlds.create({ universeId: universe.value.id, name: "Seq B" });
      if (!worldA.ok || !worldB.ok) throw new Error("seq world setup failed");

      const storyA = await repos.stories.create({ worldId: worldA.value.id, name: "Seq Story A" });
      const storyA2 = await repos.stories.create({
        worldId: worldA.value.id,
        name: "Seq Story A2",
      });
      const storyB = await repos.stories.create({ worldId: worldB.value.id, name: "Seq Story B" });
      if (!storyA.ok || !storyA2.ok || !storyB.ok) throw new Error("seq story setup failed");

      const sessionA = await repos.sessions.create({
        storyId: storyA.value.id,
        worldId: worldA.value.id,
      });
      const sessionA2 = await repos.sessions.create({
        storyId: storyA2.value.id,
        worldId: worldA.value.id,
      });
      const sessionB = await repos.sessions.create({
        storyId: storyB.value.id,
        worldId: worldB.value.id,
      });
      if (!sessionA.ok || !sessionA2.ok || !sessionB.ok)
        throw new Error("seq session setup failed");

      const worldStarted = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "world.created",
        occurredAt: T1,
      });
      if (!worldStarted.ok) throw worldStarted.error;
      expect(worldStarted.value.sequence).toBe(1);
      expect(worldStarted.value.causedByEventId).toBeNull();

      const sceneStarted = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "scene.started",
        occurredAt: T1,
        causedByEventId: worldStarted.value.id,
      });
      if (!sceneStarted.ok) throw sceneStarted.error;
      expect(sceneStarted.value.sequence).toBe(2);
      expect(sceneStarted.value.causedByEventId).toBe(worldStarted.value.id);

      const otherWorldStarted = await repos.events.append({
        worldId: worldB.value.id,
        eventType: "world.created",
        occurredAt: T1,
      });
      if (!otherWorldStarted.ok) throw otherWorldStarted.error;
      expect(otherWorldStarted.value.sequence).toBe(1);

      const sessionStarted = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: sessionA.value.id,
        eventType: "session.started",
        occurredAt: T1,
        relatedEntities: [{ entityType: "session", entityId: sessionA.value.id }],
      });
      if (!sessionStarted.ok) throw sessionStarted.error;
      expect(sessionStarted.value.sequence).toBe(1);

      const continued = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: sessionA.value.id,
        eventType: "session.continued",
        payload: { note: "advance" },
        occurredAt: T1,
        causedByEventId: sessionStarted.value.id,
      });
      if (!continued.ok) throw continued.error;
      expect(continued.value.sequence).toBe(2);
      expect(continued.value.causedByEventId).toBe(sessionStarted.value.id);

      const secondSessionStarted = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: sessionA2.value.id,
        eventType: "session.started",
        occurredAt: T1,
      });
      if (!secondSessionStarted.ok) throw secondSessionStarted.error;
      expect(secondSessionStarted.value.sequence).toBe(1);

      const otherSessionStarted = await repos.events.append({
        worldId: worldB.value.id,
        sessionId: sessionB.value.id,
        eventType: "session.started",
        occurredAt: T1,
      });
      if (!otherSessionStarted.ok) throw otherSessionStarted.error;
      expect(otherSessionStarted.value.sequence).toBe(1);

      const missingCause = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "scene.started",
        occurredAt: T1,
        causedByEventId: generateEntityId(),
      });
      expect(missingCause.ok).toBe(false);
      if (!missingCause.ok) {
        expect(missingCause.error.code).toBe("INVALID_REFERENCE");
      }

      const crossWorldCause = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "scene.started",
        occurredAt: T1,
        causedByEventId: otherWorldStarted.value.id,
      });
      expect(crossWorldCause.ok).toBe(false);
      if (!crossWorldCause.ok) {
        expect(crossWorldCause.error.code).toBe("INVALID_REFERENCE");
      }

      const crossSessionCause = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: sessionA2.value.id,
        eventType: "session.continued",
        payload: {},
        occurredAt: T1,
        causedByEventId: continued.value.id,
      });
      expect(crossSessionCause.ok).toBe(false);
      if (!crossSessionCause.ok) {
        expect(crossSessionCause.error.code).toBe("INVALID_REFERENCE");
      }

      const worldToSessionCause = await repos.events.append({
        worldId: worldA.value.id,
        sessionId: sessionA.value.id,
        eventType: "session.continued",
        payload: {},
        occurredAt: T1,
        causedByEventId: worldStarted.value.id,
      });
      expect(worldToSessionCause.ok).toBe(false);
      if (!worldToSessionCause.ok) {
        expect(worldToSessionCause.error.code).toBe("INVALID_REFERENCE");
      }

      const sessionToWorldCause = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "scene.started",
        occurredAt: T1,
        causedByEventId: sessionStarted.value.id,
      });
      expect(sessionToWorldCause.ok).toBe(false);
      if (!sessionToWorldCause.ok) {
        expect(sessionToWorldCause.error.code).toBe("INVALID_REFERENCE");
      }

      // Failed appends must not consume sequence numbers.
      const nextWorldScoped = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "scene.started",
        occurredAt: T1,
      });
      if (!nextWorldScoped.ok) throw nextWorldScoped.error;
      expect(nextWorldScoped.value.sequence).toBe(3);

      await expect(
        storage.transaction(async (tx) => {
          const tentative = await tx.events.append({
            worldId: worldA.value.id,
            eventType: "scene.started",
            occurredAt: T1,
          });
          if (!tentative.ok) throw tentative.error;
          expect(tentative.value.sequence).toBe(4);
          throw new Error("rollback sequenced append");
        }),
      ).rejects.toThrow("rollback sequenced append");

      const afterRollback = await repos.events.append({
        worldId: worldA.value.id,
        eventType: "scene.started",
        occurredAt: T1,
      });
      if (!afterRollback.ok) throw afterRollback.error;
      expect(afterRollback.value.sequence).toBe(4);
    });

    it("persists AI providers with defaults, exclusive activation and key clearing", async () => {
      const repo = storage.repositories.aiProviders;

      const initialActive = await repo.getActive();
      if (!initialActive.ok) throw initialActive.error;
      expect(initialActive.value).toBeNull();

      const createdFirst = await repo.create({
        name: "  First provider  ",
        providerType: "openai-compatible",
        apiKey: "sk-storage-secret",
        model: "model-one",
      });
      if (!createdFirst.ok) throw createdFirst.error;
      const first = createdFirst.value;
      expect(first.name).toBe("First provider");
      expect(first.baseUrl).toBe("https://api.openai.com/v1");
      expect(first.apiKey).toBe("sk-storage-secret");
      expect(first.temperature).toBe(0.7);
      expect(first.maxTokens).toBeNull();
      expect(first.isActive).toBe(false);
      expect(first.version).toBe(1);

      const activatedFirst = await repo.setActive(first.id);
      if (!activatedFirst.ok) throw activatedFirst.error;
      expect(activatedFirst.value.isActive).toBe(true);
      expect(activatedFirst.value.version).toBe(2);

      const createdSecond = await repo.create({
        name: "Local Ollama",
        providerType: "ollama",
        model: "llama3.2",
      });
      if (!createdSecond.ok) throw createdSecond.error;
      const second = createdSecond.value;
      expect(second.baseUrl).toBe("http://127.0.0.1:11434/v1");
      expect(second.apiKey).toBeNull();
      expect(second.isActive).toBe(false);

      const activatedSecond = await repo.setActive(second.id);
      if (!activatedSecond.ok) throw activatedSecond.error;
      expect(activatedSecond.value.isActive).toBe(true);

      const firstAfterSwitch = await repo.getById(first.id);
      if (!firstAfterSwitch.ok) throw firstAfterSwitch.error;
      expect(firstAfterSwitch.value.isActive).toBe(false);

      const activeAfterSwitch = await repo.getActive();
      if (!activeAfterSwitch.ok) throw activeAfterSwitch.error;
      expect(activeAfterSwitch.value?.id).toBe(second.id);

      const listed = await repo.list();
      if (!listed.ok) throw listed.error;
      expect(listed.value.map((provider) => provider.id)).toEqual([first.id, second.id]);
      expect(listed.value.filter((provider) => provider.isActive)).toHaveLength(1);

      const clearedKey = await repo.update(first.id, { apiKey: null, expectedVersion: 2 });
      if (!clearedKey.ok) throw clearedKey.error;
      expect(clearedKey.value.apiKey).toBeNull();
      expect(clearedKey.value.version).toBe(3);

      const staleUpdate = await repo.update(first.id, {
        name: "Stale write",
        expectedVersion: 2,
      });
      expect(staleUpdate.ok).toBe(false);
      if (!staleUpdate.ok) expect(staleUpdate.error.code).toBe("CONFLICT");

      const invalidUpdate = await repo.update(first.id, {
        baseUrl: "https://user:pass@example.test/v1",
        expectedVersion: 3,
      });
      expect(invalidUpdate.ok).toBe(false);
      if (!invalidUpdate.ok) expect(invalidUpdate.error.code).toBe("VALIDATION_ERROR");

      const deletedActive = await repo.delete(second.id);
      if (!deletedActive.ok) throw deletedActive.error;
      expect(deletedActive.value.id).toBe(second.id);

      const activeAfterDelete = await repo.getActive();
      if (!activeAfterDelete.ok) throw activeAfterDelete.error;
      expect(activeAfterDelete.value).toBeNull();

      const deletedMissing = await repo.delete(second.id);
      expect(deletedMissing.ok).toBe(false);
      if (!deletedMissing.ok) expect(deletedMissing.error.code).toBe("NOT_FOUND");
    });

    it("supports deterministic clock injection", async () => {
      const storageClock = createFixedClock(T1);
      expect(storageClock.now()).toBe(T1);
    });

    it("updates and removes messages while bumping the conversation version", async () => {
      const repos = storage.repositories;
      const universe = await repos.universes.create({ name: "Messages universe" });
      if (!universe.ok) throw universe.error;
      const world = await repos.worlds.create({
        universeId: universe.value.id,
        name: "Messages world",
      });
      if (!world.ok) throw world.error;
      const character = await repos.characters.create({
        worldId: world.value.id,
        name: "Mara",
      });
      if (!character.ok) throw character.error;
      const conversation = await repos.conversations.create({
        worldId: world.value.id,
        characterId: character.value.id,
        title: "Variant thread",
      });
      if (!conversation.ok) throw conversation.error;

      const first = await repos.messages.append({
        conversationId: conversation.value.id,
        role: "user",
        content: "First line",
      });
      if (!first.ok) throw first.error;
      const second = await repos.messages.append({
        conversationId: conversation.value.id,
        role: "assistant",
        authorName: "Mara",
        content: "Second line",
      });
      if (!second.ok) throw second.error;

      const beforeEdit = await repos.conversations.getById(conversation.value.id);
      if (!beforeEdit.ok) throw beforeEdit.error;
      const edited = await repos.messages.update(first.value.id, {
        content: "First revised line",
        metadata: { swipes: ["First line", "First revised line"], swipeIndex: 1 },
      });
      if (!edited.ok) throw edited.error;
      expect(edited.value.content).toBe("First revised line");
      expect(edited.value.sequence).toBe(first.value.sequence);
      expect(edited.value.metadata).toEqual({
        swipes: ["First line", "First revised line"],
        swipeIndex: 1,
      });
      const afterEdit = await repos.conversations.getById(conversation.value.id);
      if (!afterEdit.ok) throw afterEdit.error;
      expect(afterEdit.value.version).toBe(beforeEdit.value.version + 1);

      const removed = await repos.messages.remove(second.value.id);
      if (!removed.ok) throw removed.error;
      expect(removed.value.id).toBe(second.value.id);
      expect((await repos.messages.getById(second.value.id)).ok).toBe(false);
      const afterRemove = await repos.conversations.getById(conversation.value.id);
      if (!afterRemove.ok) throw afterRemove.error;
      expect(afterRemove.value.version).toBe(afterEdit.value.version + 1);

      const listed = await repos.messages.list({
        conversationId: conversation.value.id,
        order: "asc",
      });
      if (!listed.ok) throw listed.error;
      expect(listed.value.items.map((message) => message.id)).toEqual([first.value.id]);
      expect((await repos.messages.remove(second.value.id)).ok).toBe(false);
    });
  });
}
