import { describe, expect, it } from "vitest";
import {
  DomainError,
  archiveCharacter,
  archiveLocation,
  archiveRelationship,
  archiveStory,
  archiveUniverse,
  archiveWorld,
  createCharacter,
  createCompensatingEvent,
  createEvent,
  createFixedClock,
  createLocation,
  createRelationship,
  createSession,
  createStory,
  createUniverse,
  createWorld,
  generateEntityId,
  transitionSession,
  updateCharacter,
  updateLocation,
  updateRelationship,
  updateSession,
  updateStory,
  updateUniverse,
  updateWorld,
} from "../src/index.js";

const T1 = "2026-01-01T10:00:00.000Z";
const T2 = "2026-01-01T11:00:00.000Z";
const T3 = "2026-01-01T12:00:00.000Z";

function expectDomainError(fn: () => unknown, code: DomainError["code"]): DomainError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    const domainErr = error as DomainError;
    expect(domainErr.code).toBe(code);
    return domainErr;
  }
  throw new Error(`Expected DomainError(${code}) to be thrown`);
}

describe("domain entities", () => {
  it("creates, updates with optimistic concurrency, and archives a Universe", () => {
    const clock1 = createFixedClock(T1);
    const universe = createUniverse(
      { name: "  Cosmere  ", description: "Shared universe", metadata: { genre: "fantasy" } },
      clock1,
    );

    expect(universe.name).toBe("Cosmere");
    expect(universe.version).toBe(1);
    expect(universe.archivedAt).toBeNull();
    expect(universe.createdAt).toBe(T1);

    const updated = updateUniverse(
      universe,
      { description: "Updated universe", expectedVersion: 1 },
      createFixedClock(T2),
    );
    expect(updated.version).toBe(2);
    expect(updated.modifiedAt).toBe(T2);

    expectDomainError(
      () => updateUniverse(updated, { name: "Stale", expectedVersion: 1 }),
      "CONFLICT",
    );

    const archived = archiveUniverse(updated, createFixedClock(T3));
    expect(archived.archivedAt).toBe(T3);
    expect(archived.version).toBe(3);
    expect(archiveUniverse(archived)).toBe(archived);
    expectDomainError(
      () => updateUniverse(archived, { name: "After archive" }),
      "INVALID_TRANSITION",
    );
  });

  it("creates, updates, and archives a World with canonVersion and configuration", () => {
    const universe = createUniverse({ name: "Prime" }, createFixedClock(T1));
    const world = createWorld(
      {
        universeId: universe.id,
        name: "Aethelgard",
        canonVersion: 3,
        worldConfiguration: { magicSystem: "runes", calendar: { months: 12 } },
      },
      createFixedClock(T1),
    );

    expect(world.universeId).toBe(universe.id);
    expect(world.canonVersion).toBe(3);
    expect(world.worldConfiguration).toEqual({ magicSystem: "runes", calendar: { months: 12 } });

    const updated = updateWorld(world, { canonVersion: 4 }, createFixedClock(T2));
    expect(updated.canonVersion).toBe(4);
    expect(updated.version).toBe(2);

    const archived = archiveWorld(updated, createFixedClock(T3));
    expect(archived.archivedAt).toBe(T3);
    expectDomainError(() => updateWorld(archived, { name: "No" }), "INVALID_TRANSITION");
  });

  it("creates and updates structured Character personality, attributes, and state", () => {
    const worldId = generateEntityId();
    const locId = generateEntityId();
    const character = createCharacter(
      {
        worldId,
        name: "Lyra Vance",
        personality: {
          traits: ["curious", "stubborn"],
          values: ["truth"],
          motivations: ["find the archive"],
          fears: ["forgetting"],
          temperament: "choleric",
          custom: { alignment: "neutral-good" },
        },
        attributes: { strength: 9, intelligence: 16 },
        currentState: {
          status: "traveling",
          locationId: locId,
          conditions: ["fatigued"],
          custom: { energy: 40 },
        },
      },
      createFixedClock(T1),
    );

    expect(character.personality.traits).toEqual(["curious", "stubborn"]);
    expect(character.currentState.locationId).toBe(locId);

    // Partial patch preserves untouched sub-fields
    const updated = updateCharacter(
      character,
      {
        personality: { temperament: "calm" },
        currentState: { conditions: ["rested"] },
        expectedVersion: 1,
      },
      createFixedClock(T2),
    );
    expect(updated.personality.traits).toEqual(["curious", "stubborn"]);
    expect(updated.personality.temperament).toBe("calm");
    expect(updated.currentState.locationId).toBe(locId);
    expect(updated.currentState.conditions).toEqual(["rested"]);
    expect(updated.version).toBe(2);

    const archived = archiveCharacter(updated, createFixedClock(T3));
    expect(archived.archivedAt).toBe(T3);
  });

  it("rejects duplicate personality traits and empty update patches", () => {
    const worldId = generateEntityId();
    expectDomainError(
      () =>
        createCharacter({
          worldId,
          name: "Dup",
          personality: { traits: ["brave", "brave"] },
        }),
      "VALIDATION_ERROR",
    );

    const char = createCharacter({ worldId, name: "Valid" });
    expectDomainError(() => updateCharacter(char, {}), "VALIDATION_ERROR");
  });

  it("creates, updates, and archives Locations and Relationships", () => {
    const worldId = generateEntityId();
    const loc = createLocation(
      { worldId, name: "Citadel", locationType: "building" },
      createFixedClock(T1),
    );
    const updatedLoc = updateLocation(
      loc,
      { locationType: "landmark", expectedVersion: loc.version },
      createFixedClock(T2),
    );
    expect(updatedLoc.locationType).toBe("landmark");
    const archivedLoc = archiveLocation(updatedLoc, createFixedClock(T3));
    expect(archivedLoc.archivedAt).toBe(T3);

    const charA = generateEntityId();
    const charB = generateEntityId();
    const rel = createRelationship(
      {
        worldId,
        relationshipType: "mentor",
        sourceEntityId: charA,
        targetEntityId: charB,
        attributes: { trust: 85 },
      },
      createFixedClock(T1),
    );
    expect(rel.directed).toBe(true);
    expect(rel.sourceEntityType).toBe("character");
    expect(rel.targetEntityType).toBe("character");

    const updatedRel = updateRelationship(
      rel,
      { attributes: { trust: 90 }, expectedVersion: rel.version },
      createFixedClock(T2),
    );
    expect(updatedRel.attributes).toEqual({ trust: 90 });
    const archivedRel = archiveRelationship(updatedRel, createFixedClock(T3));
    expect(archivedRel.archivedAt).toBe(T3);
  });

  it("keeps Story distinct from Session and supports Story updates/archiving", () => {
    const worldId = generateEntityId();
    const story = createStory(
      { worldId, name: "The Ash Crown", status: "in_progress" },
      createFixedClock(T1),
    );
    expect(story.status).toBe("in_progress");

    const session = createSession(
      { storyId: story.id, worldId, config: { mode: "player_controlled" } },
      createFixedClock(T1),
    );
    expect(session.storyId).toBe(story.id);
    expect(session.status).toBe("Created");
    expect(session.startedAt).toBeNull();

    const active = transitionSession(
      session,
      { status: "Active", expectedVersion: 1 },
      createFixedClock(T2),
    );
    expect(active.status).toBe("Active");
    expect(active.startedAt).toBe(T2);
    expect(active.version).toBe(2);

    const updatedSession = updateSession(
      active,
      { currentState: { scene: "gatehouse" }, expectedVersion: 2 },
      createFixedClock(T3),
    );
    expect(updatedSession.currentState).toEqual({ scene: "gatehouse" });
    expect(updatedSession.version).toBe(3);

    const updatedStory = updateStory(story, { status: "completed" }, createFixedClock(T2));
    expect(updatedStory.status).toBe("completed");
    const archivedStory = archiveStory(updatedStory, createFixedClock(T3));
    expect(archivedStory.status).toBe("archived");
    expectDomainError(() => updateStory(archivedStory, { name: "Nope" }), "INVALID_TRANSITION");
  });

  it("creates immutable Event records with validated namespaced eventType", () => {
    const worldId = generateEntityId();
    const charId = generateEntityId();
    const event = createEvent(
      {
        worldId,
        eventType: "character.moved",
        payload: { from: "gate", to: "keep" },
        occurredAt: T1,
        relatedEntities: [{ entityType: "character", entityId: charId }],
      },
      createFixedClock(T2),
    );

    expect(event.recordedAt).toBe(T2);
    expect(event.occurredAt).toBe(T1);
    expect(event.schemaVersion).toBe(1);
    expect(event.relatedEntities).toEqual([{ entityType: "character", entityId: charId }]);

    expectDomainError(
      () => createEvent({ worldId, eventType: "Invalid Event", occurredAt: T1 }),
      "VALIDATION_ERROR",
    );
  });

  it("validates event types and schema versions and supports compensation payloads", () => {
    const worldId = generateEntityId();
    expect(() => createEvent({ worldId, eventType: "missing.type", occurredAt: T1 })).toThrow(
      /Unsupported event type/,
    );
    expect(() =>
      createEvent({ worldId, eventType: "world.created", schemaVersion: 2, occurredAt: T1 }),
    ).toThrow(/Unsupported event type/);
    const compensated = createCompensatingEvent({
      worldId,
      payload: { compensatesEventId: generateEntityId() },
      occurredAt: T1,
    });
    expect(compensated.eventType).toBe("event.compensated");
    expect(compensated.schemaVersion).toBe(1);
  });
});
