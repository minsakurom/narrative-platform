import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import { LOCATION_TYPES, type LocationType } from "./values.js";
import {
  assertNotArchived,
  assertExpectedVersion,
  assertUpdateFields,
  assertVersionMatches,
  invalidReference,
  invariantViolation,
  normalizeDescription,
  normalizeName,
  normalizeNullableId,
  validationError,
} from "./validation.js";

export { LOCATION_TYPES, type LocationType } from "./values.js";

export interface Location {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly locationType: LocationType;
  readonly parentId: string | null;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateLocationInput {
  readonly id?: string;
  readonly worldId: string;
  readonly name: string;
  readonly description?: string;
  readonly locationType: LocationType;
  readonly parentId?: string | null;
  readonly metadata?: JsonObject;
}

export interface UpdateLocationInput {
  readonly name?: string;
  readonly description?: string;
  readonly locationType?: LocationType;
  readonly parentId?: string | null;
  readonly metadata?: JsonObject;
  readonly expectedVersion: number;
}

export interface LocationHierarchyNode {
  readonly id: string;
  readonly worldId: string;
  readonly parentId: string | null;
}

const LOCATION_UPDATE_FIELDS = [
  "name",
  "description",
  "locationType",
  "parentId",
  "metadata",
  "expectedVersion",
] as const;

export function normalizeLocationType(value: unknown): LocationType {
  if (typeof value === "string" && (LOCATION_TYPES as readonly string[]).includes(value)) {
    return value as LocationType;
  }
  throw validationError(`locationType must be one of: ${LOCATION_TYPES.join(", ")}`, {
    field: "locationType",
  });
}

/**
 * Validates that a location's proposed parent exists in the same world and
 * that the resulting hierarchy contains no cycle. `locations` must contain
 * every location currently stored in the world (including the edited one).
 */
export function validateLocationHierarchy(params: {
  readonly worldId: string;
  readonly locationId: string;
  readonly parentId: string | null;
  readonly locations: readonly LocationHierarchyNode[];
}): void {
  const { worldId, locationId, parentId, locations } = params;
  if (parentId === null) {
    return;
  }
  if (parentId === locationId) {
    throw new DomainError("INVARIANT_VIOLATION", "A location cannot be its own parent", {
      details: { locationId },
    });
  }

  const byId = new Map(locations.map((location) => [location.id, location]));
  const parent = byId.get(parentId);
  if (parent === undefined) {
    throw invalidReference("Parent location does not exist", { parentId });
  }
  if (parent.worldId !== worldId) {
    throw invalidReference("Parent location must belong to the same world", {
      parentId,
      worldId,
      parentWorldId: parent.worldId,
    });
  }

  const visited = new Set<string>();
  let currentId: string | null = parentId;
  while (currentId !== null) {
    if (currentId === locationId) {
      throw invariantViolation("Location hierarchy must not contain cycles", {
        locationId,
        parentId,
      });
    }
    if (visited.has(currentId)) {
      throw invariantViolation("Location hierarchy contains an existing cycle", {
        locationId,
        cycleAt: currentId,
      });
    }
    visited.add(currentId);
    const current = byId.get(currentId);
    if (current === undefined) {
      throw invalidReference("Location hierarchy references a missing ancestor", {
        ancestorId: currentId,
      });
    }
    if (current.worldId !== worldId) {
      throw invalidReference("Location ancestors must belong to the same world", {
        ancestorId: currentId,
        worldId,
        ancestorWorldId: current.worldId,
      });
    }
    currentId = current.parentId;
  }
}

export function createLocation(input: CreateLocationInput, clock: Clock = systemClock): Location {
  const now = readClock(clock);
  // Self-reference is rejected before hierarchy validation in storage.
  const parentId = normalizeNullableId(input.parentId, "parentId");
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    name: normalizeName(input.name, "name"),
    description: normalizeDescription(input.description, "description"),
    locationType: normalizeLocationType(input.locationType),
    parentId,
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function updateLocation(
  location: Location,
  update: UpdateLocationInput,
  clock: Clock = systemClock,
): Location {
  assertNotArchived(location.archivedAt, "Location");
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Location", location.version, expectedVersion);
  assertUpdateFields(update, "Location", LOCATION_UPDATE_FIELDS);

  return {
    ...location,
    name: update.name !== undefined ? normalizeName(update.name, "name") : location.name,
    description:
      update.description !== undefined
        ? normalizeDescription(update.description, "description")
        : location.description,
    locationType:
      update.locationType !== undefined
        ? normalizeLocationType(update.locationType)
        : location.locationType,
    parentId:
      update.parentId !== undefined
        ? normalizeNullableId(update.parentId, "parentId")
        : location.parentId,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : location.metadata,
    modifiedAt: readClock(clock),
    version: location.version + 1,
  };
}

export function archiveLocation(location: Location, clock: Clock = systemClock): Location {
  if (location.archivedAt !== null) {
    return location;
  }
  const now = readClock(clock);
  return {
    ...location,
    archivedAt: now,
    modifiedAt: now,
    version: location.version + 1,
  };
}
