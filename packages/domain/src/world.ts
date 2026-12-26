import { type Clock, readClock, systemClock } from "./clock.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  MAX_CANON_VERSION,
  assertExpectedVersion,
  assertInteger,
  assertNotArchived,
  assertUpdateFields,
  assertVersionMatches,
  normalizeDescription,
  normalizeName,
} from "./validation.js";

export interface World {
  readonly id: string;
  readonly universeId: string;
  readonly name: string;
  readonly description: string;
  readonly canonVersion: number;
  readonly worldConfiguration: JsonObject;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateWorldInput {
  readonly id?: string;
  readonly universeId: string;
  readonly name: string;
  readonly description?: string;
  readonly canonVersion?: number;
  readonly worldConfiguration?: JsonObject;
  readonly metadata?: JsonObject;
}

export interface UpdateWorldInput {
  readonly name?: string;
  readonly description?: string;
  readonly canonVersion?: number;
  readonly worldConfiguration?: JsonObject;
  readonly metadata?: JsonObject;
  readonly expectedVersion?: number;
}

const WORLD_UPDATE_FIELDS = [
  "name",
  "description",
  "canonVersion",
  "worldConfiguration",
  "metadata",
] as const;

export function createWorld(input: CreateWorldInput, clock: Clock = systemClock): World {
  const now = readClock(clock);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    universeId: assertEntityId(input.universeId, "universeId"),
    name: normalizeName(input.name, "name"),
    description: normalizeDescription(input.description, "description"),
    canonVersion:
      input.canonVersion === undefined
        ? 1
        : assertInteger(input.canonVersion, "canonVersion", { min: 1, max: MAX_CANON_VERSION }),
    worldConfiguration: normalizeJsonObject(input.worldConfiguration, "worldConfiguration"),
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function updateWorld(
  world: World,
  update: UpdateWorldInput,
  clock: Clock = systemClock,
): World {
  assertNotArchived(world.archivedAt, "World");
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("World", world.version, expectedVersion);
  assertUpdateFields(update, "World", WORLD_UPDATE_FIELDS);

  return {
    ...world,
    name: update.name !== undefined ? normalizeName(update.name, "name") : world.name,
    description:
      update.description !== undefined
        ? normalizeDescription(update.description, "description")
        : world.description,
    canonVersion:
      update.canonVersion !== undefined
        ? assertInteger(update.canonVersion, "canonVersion", { min: 1, max: MAX_CANON_VERSION })
        : world.canonVersion,
    worldConfiguration:
      update.worldConfiguration !== undefined
        ? normalizeJsonObject(update.worldConfiguration, "worldConfiguration")
        : world.worldConfiguration,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : world.metadata,
    modifiedAt: readClock(clock),
    version: world.version + 1,
  };
}

export function archiveWorld(world: World, clock: Clock = systemClock): World {
  if (world.archivedAt !== null) {
    return world;
  }
  const now = readClock(clock);
  return {
    ...world,
    archivedAt: now,
    modifiedAt: now,
    version: world.version + 1,
  };
}
