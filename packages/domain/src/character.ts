import { type Clock, readClock, systemClock } from "./clock.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  validationError,
  assertExpectedVersion,
  assertNotArchived,
  assertString,
  assertStringArray,
  assertUpdateFields,
  assertVersionMatches,
  normalizeDescription,
  normalizeName,
  normalizeNullableId,
} from "./validation.js";
import { MAX_CONDITIONS, MAX_PERSONALITY_LIST_ITEMS } from "./values.js";

export interface PersonalityProfile {
  readonly traits: readonly string[];
  readonly values: readonly string[];
  readonly motivations: readonly string[];
  readonly fears: readonly string[];
  readonly temperament: string | null;
  readonly custom: JsonObject;
}

export interface PersonalityProfileInput {
  readonly traits?: readonly string[];
  readonly values?: readonly string[];
  readonly motivations?: readonly string[];
  readonly fears?: readonly string[];
  readonly temperament?: string | null;
  readonly custom?: JsonObject;
}

export interface CharacterState {
  readonly status: string;
  readonly locationId: string | null;
  readonly conditions: readonly string[];
  readonly custom: JsonObject;
}

export interface CharacterStateInput {
  readonly status?: string;
  readonly locationId?: string | null;
  readonly conditions?: readonly string[];
  readonly custom?: JsonObject;
}

export interface Character {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly personality: PersonalityProfile;
  readonly attributes: JsonObject;
  readonly currentState: CharacterState;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateCharacterInput {
  readonly id?: string;
  readonly worldId: string;
  readonly name: string;
  readonly description?: string;
  readonly personality?: PersonalityProfileInput;
  readonly attributes?: JsonObject;
  readonly currentState?: CharacterStateInput;
  readonly metadata?: JsonObject;
}

export interface UpdateCharacterInput {
  readonly name?: string;
  readonly description?: string;
  readonly personality?: PersonalityProfileInput;
  readonly attributes?: JsonObject;
  readonly currentState?: CharacterStateInput;
  readonly metadata?: JsonObject;
  readonly expectedVersion?: number;
}

const CHARACTER_UPDATE_FIELDS = [
  "name",
  "description",
  "personality",
  "attributes",
  "currentState",
  "metadata",
] as const;

function assertPlainObjectInput(value: unknown, field: string): void {
  if (
    value !== undefined &&
    (value === null || typeof value !== "object" || Array.isArray(value))
  ) {
    throw validationError(`${field} must be an object`, { field });
  }
}

function defaultPersonality(): PersonalityProfile {
  return { traits: [], values: [], motivations: [], fears: [], temperament: null, custom: {} };
}

function defaultCharacterState(): CharacterState {
  return { status: "active", locationId: null, conditions: [], custom: {} };
}

function normalizePersonality(
  input: PersonalityProfileInput | undefined,
  base: PersonalityProfile,
): PersonalityProfile {
  assertPlainObjectInput(input, "personality");
  const patch = input ?? {};
  return {
    traits:
      patch.traits !== undefined
        ? assertStringArray(patch.traits, "personality.traits", {
            maxItems: MAX_PERSONALITY_LIST_ITEMS,
          })
        : base.traits,
    values:
      patch.values !== undefined
        ? assertStringArray(patch.values, "personality.values", {
            maxItems: MAX_PERSONALITY_LIST_ITEMS,
          })
        : base.values,
    motivations:
      patch.motivations !== undefined
        ? assertStringArray(patch.motivations, "personality.motivations", {
            maxItems: MAX_PERSONALITY_LIST_ITEMS,
          })
        : base.motivations,
    fears:
      patch.fears !== undefined
        ? assertStringArray(patch.fears, "personality.fears", {
            maxItems: MAX_PERSONALITY_LIST_ITEMS,
          })
        : base.fears,
    temperament:
      patch.temperament !== undefined
        ? patch.temperament === null
          ? null
          : assertString(patch.temperament, "personality.temperament", {
              minLength: 1,
              maxLength: 200,
              trim: true,
            })
        : base.temperament,
    custom:
      patch.custom !== undefined
        ? normalizeJsonObject(patch.custom, "personality.custom")
        : base.custom,
  };
}

function normalizeCharacterState(
  input: CharacterStateInput | undefined,
  base: CharacterState,
): CharacterState {
  assertPlainObjectInput(input, "currentState");
  const patch = input ?? {};
  let locationId = base.locationId;
  if (patch.locationId !== undefined) {
    locationId =
      patch.locationId === null
        ? null
        : normalizeNullableId(patch.locationId, "currentState.locationId");
  }
  return {
    status:
      patch.status !== undefined
        ? assertString(patch.status, "currentState.status", {
            minLength: 1,
            maxLength: 64,
            trim: true,
          })
        : base.status,
    locationId,
    conditions:
      patch.conditions !== undefined
        ? assertStringArray(patch.conditions, "currentState.conditions", {
            maxItems: MAX_CONDITIONS,
            maxItemLength: 120,
          })
        : base.conditions,
    custom:
      patch.custom !== undefined
        ? normalizeJsonObject(patch.custom, "currentState.custom")
        : base.custom,
  };
}

export function createCharacter(
  input: CreateCharacterInput,
  clock: Clock = systemClock,
): Character {
  const now = readClock(clock);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    name: normalizeName(input.name, "name"),
    description: normalizeDescription(input.description, "description"),
    personality: normalizePersonality(input.personality, defaultPersonality()),
    attributes: normalizeJsonObject(input.attributes, "attributes"),
    currentState: normalizeCharacterState(input.currentState, defaultCharacterState()),
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function updateCharacter(
  character: Character,
  update: UpdateCharacterInput,
  clock: Clock = systemClock,
): Character {
  assertNotArchived(character.archivedAt, "Character");
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Character", character.version, expectedVersion);
  assertUpdateFields(update, "Character", CHARACTER_UPDATE_FIELDS);

  return {
    ...character,
    name: update.name !== undefined ? normalizeName(update.name, "name") : character.name,
    description:
      update.description !== undefined
        ? normalizeDescription(update.description, "description")
        : character.description,
    personality:
      update.personality !== undefined
        ? normalizePersonality(update.personality, character.personality)
        : character.personality,
    attributes:
      update.attributes !== undefined
        ? normalizeJsonObject(update.attributes, "attributes")
        : character.attributes,
    currentState:
      update.currentState !== undefined
        ? normalizeCharacterState(update.currentState, character.currentState)
        : character.currentState,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : character.metadata,
    modifiedAt: readClock(clock),
    version: character.version + 1,
  };
}

export function archiveCharacter(character: Character, clock: Clock = systemClock): Character {
  if (character.archivedAt !== null) {
    return character;
  }
  const now = readClock(clock);
  return {
    ...character,
    archivedAt: now,
    modifiedAt: now,
    version: character.version + 1,
  };
}
