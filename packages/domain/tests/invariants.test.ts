import { describe, expect, it } from "vitest";
import {
  DomainError,
  SESSION_STATUSES,
  areRelationshipsEquivalent,
  assertCharacterLocationInWorld,
  assertEventImmutable,
  assertEventRelatedEntityInWorld,
  assertEventSessionMatchesWorld,
  assertRelationshipEndpointsInWorld,
  assertSessionMatchesStory,
  assertWorldIsActive,
  assertWorldUniverseReference,
  canTransitionSession,
  createCharacter,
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
  updateSession,
  validateLocationHierarchy,
  archiveStory,
  archiveUniverse,
  archiveWorld,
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

describe("domain invariants", () => {
  it("validates universe-world and active-world references", () => {
    const u1 = createUniverse({ name: "U1" }, createFixedClock(T1));
    const u2 = archiveUniverse(
      createUniverse({ name: "U2" }, createFixedClock(T1)),
      createFixedClock(T2),
    );
    const w1 = createWorld({ universeId: u1.id, name: "W1" }, createFixedClock(T1));

    expect(() => assertWorldUniverseReference(w1, u1)).not.toThrow();
    expectDomainError(() => assertWorldUniverseReference(w1, u2), "INVALID_REFERENCE");

    const w2 = createWorld({ universeId: u2.id, name: "W2" }, createFixedClock(T1));
    expectDomainError(() => assertWorldUniverseReference(w2, u2), "INVARIANT_VIOLATION");

    expect(() => assertWorldIsActive(w1)).not.toThrow();
    const archivedW1 = archiveWorld(w1, createFixedClock(T2));
    expectDomainError(() => assertWorldIsActive(archivedW1), "INVARIANT_VIOLATION");
  });

  it("validates location hierarchy, rejects cross-world parents, and detects cycles", () => {
    const worldA = generateEntityId();
    const worldB = generateEntityId();

    const region = createLocation({ worldId: worldA, name: "North", locationType: "region" });
    const city = createLocation({
      worldId: worldA,
      name: "Frosthold",
      locationType: "settlement",
      parentId: region.id,
    });
    const inn = createLocation({
      worldId: worldA,
      name: "Hearth",
      locationType: "building",
      parentId: city.id,
    });
    const foreign = createLocation({ worldId: worldB, name: "Elsewhere", locationType: "region" });

    // Valid tree
    expect(() =>
      validateLocationHierarchy({
        worldId: worldA,
        locationId: inn.id,
        parentId: city.id,
        locations: [region, city, inn],
      }),
    ).not.toThrow();

    // Self parent
    expectDomainError(
      () =>
        validateLocationHierarchy({
          worldId: worldA,
          locationId: region.id,
          parentId: region.id,
          locations: [region, city, inn],
        }),
      "INVARIANT_VIOLATION",
    );

    // 3-node cycle: making region's parent be inn
    expectDomainError(
      () =>
        validateLocationHierarchy({
          worldId: worldA,
          locationId: region.id,
          parentId: inn.id,
          locations: [
            { id: region.id, worldId: worldA, parentId: inn.id },
            { id: city.id, worldId: worldA, parentId: region.id },
            { id: inn.id, worldId: worldA, parentId: city.id },
          ],
        }),
      "INVARIANT_VIOLATION",
    );

    // Cross-world parent
    expectDomainError(
      () =>
        validateLocationHierarchy({
          worldId: worldA,
          locationId: city.id,
          parentId: foreign.id,
          locations: [region, city, foreign],
        }),
      "INVALID_REFERENCE",
    );

    // Missing parent
    expectDomainError(
      () =>
        validateLocationHierarchy({
          worldId: worldA,
          locationId: city.id,
          parentId: generateEntityId(),
          locations: [region, city],
        }),
      "INVALID_REFERENCE",
    );
  });

  it("enforces relationship self-reference rules, endpoint types, and directed vs undirected equivalence", () => {
    const worldId = generateEntityId();
    const charA = generateEntityId();
    const charB = generateEntityId();

    expectDomainError(
      () =>
        createRelationship({
          worldId,
          relationshipType: "ally",
          sourceEntityId: charA,
          targetEntityId: charA,
        }),
      "INVARIANT_VIOLATION",
    );

    const selfRel = createRelationship({
      worldId,
      relationshipType: "self",
      sourceEntityId: charA,
      targetEntityId: charA,
    });
    expect(selfRel.sourceEntityId).toBe(charA);
    expect(selfRel.targetEntityId).toBe(charA);

    expectDomainError(
      () =>
        createRelationship({
          worldId,
          relationshipType: "mentor",
          sourceEntityType: "location",
          sourceEntityId: charA,
          targetEntityId: charB,
        }),
      "INVARIANT_VIOLATION",
    );

    // Undirected equivalence is symmetric
    expect(
      areRelationshipsEquivalent(
        {
          worldId,
          relationshipType: "ally",
          sourceEntityType: "character",
          sourceEntityId: charA,
          targetEntityType: "character",
          targetEntityId: charB,
        },
        {
          worldId,
          relationshipType: "ally",
          sourceEntityType: "character",
          sourceEntityId: charB,
          targetEntityType: "character",
          targetEntityId: charA,
        },
      ),
    ).toBe(true);

    // Directed equivalence preserves orientation
    expect(
      areRelationshipsEquivalent(
        {
          worldId,
          relationshipType: "mentor",
          sourceEntityType: "character",
          sourceEntityId: charA,
          targetEntityType: "character",
          targetEntityId: charB,
        },
        {
          worldId,
          relationshipType: "mentor",
          sourceEntityType: "character",
          sourceEntityId: charB,
          targetEntityType: "character",
          targetEntityId: charA,
        },
      ),
    ).toBe(false);

    const rel = createRelationship({
      worldId,
      relationshipType: "knows",
      sourceEntityId: charA,
      targetEntityId: charB,
    });
    expectDomainError(
      () =>
        assertRelationshipEndpointsInWorld(
          rel,
          { entityType: "character", id: charA, worldId },
          { entityType: "character", id: charB, worldId: generateEntityId() },
        ),
      "INVALID_REFERENCE",
    );
  });

  it("enforces session story/world match and character location world match", () => {
    const worldA = generateEntityId();
    const worldB = generateEntityId();
    const story = createStory({ worldId: worldA, name: "Chronicle" });
    const matchingSession = createSession({ storyId: story.id, worldId: worldA });
    const mismatchedSession = createSession({ storyId: story.id, worldId: worldB });

    expect(() => assertSessionMatchesStory(matchingSession, story)).not.toThrow();
    expectDomainError(
      () => assertSessionMatchesStory(mismatchedSession, story),
      "INVALID_REFERENCE",
    );
    expectDomainError(
      () => assertSessionMatchesStory(matchingSession, archiveStory(story)),
      "INVARIANT_VIOLATION",
    );

    const foreignLoc = createLocation({ worldId: worldB, name: "B", locationType: "room" });
    const char = createCharacter({
      worldId: worldA,
      name: "Wanderer",
      currentState: { locationId: foreignLoc.id },
    });
    expectDomainError(() => assertCharacterLocationInWorld(char, foreignLoc), "INVALID_REFERENCE");
  });

  it("enforces valid session lifecycle transitions and preserves startedAt", () => {
    const worldId = generateEntityId();
    const storyId = generateEntityId();
    const s0 = createSession({ storyId, worldId }, createFixedClock(T1));
    expect(s0.status).toBe("Created");
    expect(s0.startedAt).toBeNull();

    // Cannot pause or complete directly from Created
    expect(canTransitionSession("Created", "Paused")).toBe(false);
    expect(canTransitionSession("Created", "Completed")).toBe(false);
    expectDomainError(() => transitionSession(s0, { status: "Completed" }), "INVALID_TRANSITION");

    // Created -> Active sets startedAt
    const s1 = transitionSession(s0, { status: "Active" }, createFixedClock(T2));
    expect(s1.startedAt).toBe(T2);

    // Active -> Paused -> Active preserves initial startedAt
    const s2 = transitionSession(s1, { status: "Paused" }, createFixedClock(T3));
    const s3 = transitionSession(
      s2,
      { status: "Active" },
      createFixedClock("2026-01-01T13:00:00.000Z"),
    );
    expect(s3.startedAt).toBe(T2);

    // Active -> Completed locks updates and allows only Archived
    const s4 = transitionSession(s3, { status: "Completed" }, createFixedClock(T3));
    expectDomainError(() => updateSession(s4, { currentState: { step: 2 } }), "INVALID_TRANSITION");
    expectDomainError(() => transitionSession(s4, { status: "Active" }), "INVALID_TRANSITION");

    const s5 = transitionSession(s4, { status: "Archived" }, createFixedClock(T3));
    for (const target of SESSION_STATUSES) {
      expect(canTransitionSession("Archived", target)).toBe(false);
      expectDomainError(() => transitionSession(s5, { status: target }), "INVALID_TRANSITION");
    }
  });

  it("enforces event world/session/entity checks and event immutability", () => {
    const worldA = generateEntityId();
    const worldB = generateEntityId();
    const sessionB = createSession({ storyId: generateEntityId(), worldId: worldB });
    const charB = createCharacter({ worldId: worldB, name: "Foreign" });

    const event = createEvent({
      worldId: worldA,
      sessionId: sessionB.id,
      eventType: "scene.started",
      occurredAt: T1,
      relatedEntities: [{ entityType: "character", entityId: charB.id }],
    });

    expectDomainError(() => assertEventSessionMatchesWorld(event, sessionB), "INVALID_REFERENCE");
    expectDomainError(
      () =>
        assertEventRelatedEntityInWorld(
          event,
          { entityType: "character", entityId: charB.id },
          charB,
        ),
      "INVALID_REFERENCE",
    );

    expectDomainError(
      () =>
        createEvent({
          worldId: worldA,
          eventType: "scene.started",
          occurredAt: T1,
          relatedEntities: [
            { entityType: "character", entityId: charB.id },
            { entityType: "character", entityId: charB.id },
          ],
        }),
      "VALIDATION_ERROR",
    );

    expectDomainError(() => assertEventImmutable("update"), "IMMUTABLE_RECORD");
    expectDomainError(() => assertEventImmutable("delete"), "IMMUTABLE_RECORD");
  });
});
