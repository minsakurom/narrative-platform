import { describe, expect, it } from "vitest";
import {
  API_ERROR_CODES,
  API_ROUTES,
  characterSchema,
  createCharacterRequestSchema,
  createEventRequestSchema,
  createLocationRequestSchema,
  createRelationshipRequestSchema,
  createSessionRequestSchema,
  createStoryRequestSchema,
  createUniverseRequestSchema,
  createWorldRequestSchema,
  eventSchema,
  locationSchema,
  paginationQuerySchema,
  relationshipSchema,
  sessionSchema,
  storySchema,
  transitionSessionRequestSchema,
  universeSchema,
  updateCharacterRequestSchema,
  updateLocationRequestSchema,
  updateRelationshipRequestSchema,
  updateSessionRequestSchema,
  updateStoryRequestSchema,
  updateUniverseRequestSchema,
  updateWorldRequestSchema,
  worldSchema,
} from "../src/index.js";

const ID_1 = "01945000-0000-7000-8000-000000000001";
const ID_2 = "01945000-0000-7000-8000-000000000002";
const ID_3 = "01945000-0000-7000-8000-000000000003";
const TS = "2026-01-01T12:00:00.000Z";

describe("domain API contracts", () => {
  it("exposes versioned resource routes and domain-capable error codes", () => {
    expect(API_ROUTES.universes).toBe("/api/v1/universes");
    expect(API_ROUTES.worlds).toBe("/api/v1/worlds");
    expect(API_ROUTES.characters).toBe("/api/v1/characters");
    expect(API_ROUTES.locations).toBe("/api/v1/locations");
    expect(API_ROUTES.relationships).toBe("/api/v1/relationships");
    expect(API_ROUTES.stories).toBe("/api/v1/stories");
    expect(API_ROUTES.sessions).toBe("/api/v1/sessions");
    expect(API_ROUTES.events).toBe("/api/v1/events");
    expect(API_ERROR_CODES).toContain("CONFLICT");
    expect(API_ERROR_CODES).toContain("UNPROCESSABLE_ENTITY");
  });

  it("validates Universe and World create/update/entity schemas", () => {
    expect(createUniverseRequestSchema.parse({ name: "My Universe" })).toEqual({
      name: "My Universe",
    });
    expect(createUniverseRequestSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(updateUniverseRequestSchema.safeParse({}).success).toBe(false);
    expect(updateUniverseRequestSchema.safeParse({ expectedVersion: 1 }).success).toBe(false);
    expect(
      universeSchema.safeParse({
        id: ID_1,
        name: "My Universe",
        description: "",
        metadata: {},
        createdAt: TS,
        modifiedAt: TS,
        archivedAt: null,
        version: 1,
      }).success,
    ).toBe(true);

    expect(
      createWorldRequestSchema.safeParse({
        universeId: ID_1,
        name: "World One",
        canonVersion: 1,
        worldConfiguration: { gravity: 1 },
      }).success,
    ).toBe(true);
    expect(updateWorldRequestSchema.safeParse({ canonVersion: 0 }).success).toBe(false);
    expect(
      worldSchema.safeParse({
        id: ID_2,
        universeId: ID_1,
        name: "World One",
        description: "",
        canonVersion: 1,
        worldConfiguration: {},
        metadata: {},
        createdAt: TS,
        modifiedAt: TS,
        archivedAt: null,
        version: 1,
      }).success,
    ).toBe(true);
  });

  it("validates Character, Location, and Relationship contracts", () => {
    expect(
      createCharacterRequestSchema.safeParse({
        worldId: ID_1,
        name: "Ari",
        personality: { traits: ["calm"], temperament: "phlegmatic" },
        currentState: { status: "idle", locationId: null, conditions: [] },
      }).success,
    ).toBe(true);
    expect(updateCharacterRequestSchema.safeParse({}).success).toBe(false);
    expect(
      characterSchema.safeParse({
        id: ID_2,
        worldId: ID_1,
        name: "Ari",
        description: "",
        personality: {
          traits: ["calm"],
          values: [],
          motivations: [],
          fears: [],
          temperament: "phlegmatic",
          custom: {},
        },
        attributes: {},
        currentState: { status: "idle", locationId: null, conditions: [], custom: {} },
        metadata: {},
        createdAt: TS,
        modifiedAt: TS,
        archivedAt: null,
        version: 1,
      }).success,
    ).toBe(true);

    expect(
      createLocationRequestSchema.safeParse({
        worldId: ID_1,
        name: "Harbor",
        locationType: "settlement",
      }).success,
    ).toBe(true);
    expect(
      createLocationRequestSchema.safeParse({
        worldId: ID_1,
        name: "Harbor",
        locationType: "planet",
      }).success,
    ).toBe(false);
    expect(
      updateLocationRequestSchema.safeParse({ name: "Port", expectedVersion: 1 }).success,
    ).toBe(true);
    expect(
      locationSchema.safeParse({
        id: ID_2,
        worldId: ID_1,
        name: "Harbor",
        description: "",
        locationType: "settlement",
        parentId: null,
        metadata: {},
        createdAt: TS,
        modifiedAt: TS,
        archivedAt: null,
        version: 1,
      }).success,
    ).toBe(true);

    expect(
      createRelationshipRequestSchema.safeParse({
        worldId: ID_1,
        relationshipType: "ally",
        sourceEntityId: ID_2,
        targetEntityId: ID_3,
      }).success,
    ).toBe(true);
    expect(updateRelationshipRequestSchema.safeParse({}).success).toBe(false);
    expect(
      updateRelationshipRequestSchema.safeParse({ attributes: {}, expectedVersion: 1 }).success,
    ).toBe(true);
    expect(
      relationshipSchema.safeParse({
        id: ID_3,
        worldId: ID_1,
        sourceEntityType: "character",
        sourceEntityId: ID_2,
        targetEntityType: "character",
        targetEntityId: ID_3,
        relationshipType: "ally",
        directed: false,
        attributes: {},
        metadata: {},
        createdAt: TS,
        modifiedAt: TS,
        archivedAt: null,
        version: 1,
      }).success,
    ).toBe(true);
  });

  it("validates Story, Session, and Event contracts including strict unknown-key rejection", () => {
    expect(
      createStoryRequestSchema.safeParse({
        worldId: ID_1,
        name: "Arc 1",
        status: "archived",
      }).success,
    ).toBe(false);
    expect(updateStoryRequestSchema.safeParse({ status: "in_progress" }).success).toBe(true);
    expect(
      storySchema.safeParse({
        id: ID_2,
        worldId: ID_1,
        name: "Arc 1",
        description: "",
        status: "draft",
        metadata: {},
        createdAt: TS,
        modifiedAt: TS,
        version: 1,
      }).success,
    ).toBe(true);

    expect(createSessionRequestSchema.safeParse({ storyId: ID_2, worldId: ID_1 }).success).toBe(
      true,
    );
    expect(updateSessionRequestSchema.safeParse({ currentState: { turn: 2 } }).success).toBe(true);
    expect(
      transitionSessionRequestSchema.safeParse({ status: "Active", expectedVersion: 1 }).success,
    ).toBe(true);
    expect(
      sessionSchema.safeParse({
        id: ID_3,
        storyId: ID_2,
        worldId: ID_1,
        status: "Created",
        config: {},
        currentState: {},
        createdAt: TS,
        startedAt: null,
        modifiedAt: TS,
        version: 1,
      }).success,
    ).toBe(true);

    expect(
      createEventRequestSchema.safeParse({
        worldId: ID_1,
        eventType: "session.started",
        occurredAt: TS,
        sessionId: ID_3,
      }).success,
    ).toBe(true);
    expect(
      createEventRequestSchema.safeParse({
        worldId: ID_1,
        eventType: "bad",
        occurredAt: TS,
      }).success,
    ).toBe(false);
    expect(
      eventSchema.safeParse({
        id: ID_3,
        worldId: ID_1,
        eventType: "session.started",
        payload: {},
        occurredAt: TS,
        recordedAt: TS,
        relatedEntities: [],
        sessionId: null,
        schemaVersion: 1,
        sequence: 1,
        causedByEventId: null,
      }).success,
    ).toBe(true);
  });

  it("applies pagination query defaults and bounds", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ limit: 20, offset: 0 });
    expect(paginationQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ offset: -1 }).success).toBe(false);
  });
});
