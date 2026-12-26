import { assertEntityId, runtimeError } from "@narrative/core-runtime";
import {
  DomainError,
  type Character,
  type JsonObject,
  type Location,
  type RelatedEntityRef,
} from "@narrative/domain";
import type { StorageRepositories } from "@narrative/storage";
import type {
  InteractionExecutionOutcome,
  InteractionHandler,
  InteractionRuleDecision,
} from "../interaction-handler.js";
import type { SessionContext } from "../types.js";

export const CHARACTER_MOVE_INTERACTION = "character.move";

const ALLOWED_FIELDS = ["characterId", "locationId", "expectedVersion"] as const;

interface MovePayload {
  readonly characterId: string;
  readonly locationId: string;
  readonly expectedVersion: number | null;
}

interface MoveEntities {
  readonly character: Character;
  readonly destination: Location;
  readonly origin: Location | null;
}

interface MovePrepared {
  readonly expectedVersion: number;
}

function parseMovePayload(payload: JsonObject): MovePayload {
  const unknown = Object.keys(payload).filter(
    (key) => !(ALLOWED_FIELDS as readonly string[]).includes(key),
  );
  if (unknown.length > 0) {
    throw runtimeError("INVALID_COMMAND", "character.move payload contains unsupported fields", {
      unknown,
    });
  }
  const characterId = assertEntityId(payload.characterId, "payload.characterId");
  const locationId = assertEntityId(payload.locationId, "payload.locationId");
  let expectedVersion: number | null = null;
  if (payload.expectedVersion !== undefined) {
    const value = payload.expectedVersion;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
      throw runtimeError("INVALID_COMMAND", "payload.expectedVersion must be a positive integer", {
        field: "payload.expectedVersion",
      });
    }
    expectedVersion = value;
  }
  return { characterId, locationId, expectedVersion };
}

function asMovePayload(payload: unknown): MovePayload {
  return payload as MovePayload;
}

function asMoveEntities(entities: unknown): MoveEntities {
  return entities as MoveEntities;
}

function asPrepared(prepared: unknown): MovePrepared {
  return prepared as MovePrepared;
}

export class CharacterMoveHandler implements InteractionHandler {
  readonly type = CHARACTER_MOVE_INTERACTION;
  readonly description =
    "Moves a character to another location in the session world, updating character state and recording a moved/arrived event atomically.";

  validatePayload(payload: JsonObject): unknown {
    return parseMovePayload(payload);
  }

  async validateEntities(
    repos: StorageRepositories,
    state: SessionContext,
    payload: unknown,
  ): Promise<unknown> {
    const move = asMovePayload(payload);

    const characterResult = await repos.characters.getById(move.characterId);
    if (!characterResult.ok) {
      throw characterResult.error;
    }
    const character = characterResult.value;
    if (character.worldId !== state.world.id) {
      throw new DomainError(
        "INVALID_REFERENCE",
        `Character ${character.id} does not belong to world ${state.world.id}`,
        {
          details: {
            characterId: character.id,
            characterWorldId: character.worldId,
            worldId: state.world.id,
          },
        },
      );
    }

    const destinationResult = await repos.locations.getById(move.locationId);
    if (!destinationResult.ok) {
      throw destinationResult.error;
    }
    const destination = destinationResult.value;
    if (destination.worldId !== state.world.id) {
      throw new DomainError(
        "INVALID_REFERENCE",
        `Location ${destination.id} does not belong to world ${state.world.id}`,
        {
          details: {
            locationId: destination.id,
            locationWorldId: destination.worldId,
            worldId: state.world.id,
          },
        },
      );
    }

    let origin: Location | null = null;
    if (character.currentState.locationId !== null) {
      const originResult = await repos.locations.getById(character.currentState.locationId);
      if (!originResult.ok) {
        throw new DomainError(
          "INVALID_REFERENCE",
          `Current location ${character.currentState.locationId} of character ${character.id} does not exist`,
          {
            details: {
              characterId: character.id,
              locationId: character.currentState.locationId,
            },
          },
        );
      }
      origin = originResult.value;
    }

    return { character, destination, origin };
  }

  evaluateRules(
    state: SessionContext,
    _payload: unknown,
    entities: unknown,
  ): InteractionRuleDecision {
    const { character, destination } = asMoveEntities(entities);

    if (state.session.status !== "Active") {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        message: `Session ${state.session.id} is ${state.session.status}; interactions require an Active session`,
        details: {
          sessionId: state.session.id,
          status: state.session.status,
          requiredStatus: "Active",
        },
      };
    }

    if (character.archivedAt !== null) {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        message: `Character ${character.id} is archived and cannot move`,
        details: { characterId: character.id, archivedAt: character.archivedAt },
      };
    }

    if (destination.archivedAt !== null) {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        message: `Location ${destination.id} is archived and cannot be entered`,
        details: { locationId: destination.id, archivedAt: destination.archivedAt },
      };
    }

    if (character.currentState.locationId === destination.id) {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        message: `Character ${character.id} is already at location ${destination.id}`,
        details: { characterId: character.id, locationId: destination.id },
      };
    }

    return { allowed: true };
  }

  prepareChanges(
    _state: SessionContext,
    payload: unknown,
    entities: unknown,
    _decision: InteractionRuleDecision,
  ): unknown {
    const move = asMovePayload(payload);
    const { character } = asMoveEntities(entities);
    return {
      expectedVersion: move.expectedVersion ?? character.version,
    } satisfies MovePrepared;
  }

  async executeOperations(
    repos: StorageRepositories,
    _state: SessionContext,
    payload: unknown,
    entities: unknown,
    prepared: unknown,
  ): Promise<InteractionExecutionOutcome> {
    const move = asMovePayload(payload);
    const moved = asMoveEntities(entities);
    const plan = asPrepared(prepared);

    const updateResult = await repos.characters.update(move.characterId, {
      currentState: { locationId: move.locationId },
      expectedVersion: plan.expectedVersion,
    });
    if (!updateResult.ok) {
      throw updateResult.error;
    }
    const updated = updateResult.value;

    const relatedEntities: RelatedEntityRef[] = [
      { entityType: "character", entityId: moved.character.id },
    ];
    if (moved.origin !== null) {
      relatedEntities.push({ entityType: "location", entityId: moved.origin.id });
    }
    relatedEntities.push({ entityType: "location", entityId: moved.destination.id });

    const summary: JsonObject = {
      characterId: moved.character.id,
      fromLocationId: moved.origin?.id ?? null,
      toLocationId: moved.destination.id,
      characterVersion: updated.version,
    };

    if (moved.origin === null) {
      return {
        summary,
        events: [
          {
            eventType: "character.arrived",
            payload: { location: moved.destination.id },
            relatedEntities,
          },
        ],
      };
    }

    return {
      summary,
      events: [
        {
          eventType: "character.moved",
          payload: { from: moved.origin.id, to: moved.destination.id },
          relatedEntities,
        },
      ],
    };
  }
}

export function createCharacterMoveHandler(): InteractionHandler {
  return new CharacterMoveHandler();
}
