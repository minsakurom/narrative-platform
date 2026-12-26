import { type Clock, readClock, systemClock } from "./clock.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  assertExpectedVersion,
  assertNotArchived,
  assertUpdateFields,
  assertVersionMatches,
  normalizeDescription,
  normalizeName,
} from "./validation.js";

export interface Universe {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateUniverseInput {
  readonly id?: string;
  readonly name: string;
  readonly description?: string;
  readonly metadata?: JsonObject;
}

export interface UpdateUniverseInput {
  readonly name?: string;
  readonly description?: string;
  readonly metadata?: JsonObject;
  readonly expectedVersion?: number;
}

const UNIVERSE_UPDATE_FIELDS = ["name", "description", "metadata"] as const;

export function createUniverse(input: CreateUniverseInput, clock: Clock = systemClock): Universe {
  const now = readClock(clock);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    name: normalizeName(input.name, "name"),
    description: normalizeDescription(input.description, "description"),
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function updateUniverse(
  universe: Universe,
  update: UpdateUniverseInput,
  clock: Clock = systemClock,
): Universe {
  assertNotArchived(universe.archivedAt, "Universe");
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Universe", universe.version, expectedVersion);
  assertUpdateFields(update, "Universe", UNIVERSE_UPDATE_FIELDS);

  return {
    ...universe,
    name: update.name !== undefined ? normalizeName(update.name, "name") : universe.name,
    description:
      update.description !== undefined
        ? normalizeDescription(update.description, "description")
        : universe.description,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : universe.metadata,
    modifiedAt: readClock(clock),
    version: universe.version + 1,
  };
}

export function archiveUniverse(universe: Universe, clock: Clock = systemClock): Universe {
  if (universe.archivedAt !== null) {
    return universe;
  }
  const now = readClock(clock);
  return {
    ...universe,
    archivedAt: now,
    modifiedAt: now,
    version: universe.version + 1,
  };
}
