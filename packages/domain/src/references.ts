import type { Character } from "./character.js";
import { DomainError } from "./errors.js";
import type { Event, RelatedEntityRef } from "./event.js";
import type { Location } from "./location.js";
import type { EntityType, Relationship } from "./relationship.js";
import type { Session } from "./session.js";
import type { Story } from "./story.js";
import type { Universe } from "./universe.js";
import type { World } from "./world.js";

/** Validates that a new world references the intended, non-archived universe. */
export function assertWorldUniverseReference(
  world: Pick<World, "universeId">,
  universe: Pick<Universe, "id" | "archivedAt">,
): void {
  if (world.universeId !== universe.id) {
    throw new DomainError("INVALID_REFERENCE", "World must reference the given universe", {
      details: { universeId: world.universeId, resolvedUniverseId: universe.id },
    });
  }
  if (universe.archivedAt !== null) {
    throw new DomainError("INVARIANT_VIOLATION", "Cannot create a world in an archived universe", {
      details: { universeId: universe.id, archivedAt: universe.archivedAt },
    });
  }
}

/** Archived worlds remain readable but reject new child records and events. */
export function assertWorldIsActive(world: Pick<World, "id" | "archivedAt">): void {
  if (world.archivedAt !== null) {
    throw new DomainError(
      "INVARIANT_VIOLATION",
      "World is archived and cannot accept new records",
      {
        details: { worldId: world.id, archivedAt: world.archivedAt },
      },
    );
  }
}

export function assertSessionMatchesStory(
  session: Pick<Session, "storyId" | "worldId">,
  story: Pick<Story, "id" | "worldId" | "status">,
): void {
  if (session.storyId !== story.id) {
    throw new DomainError("INVALID_REFERENCE", "Session must reference the given story", {
      details: { storyId: session.storyId, resolvedStoryId: story.id },
    });
  }
  if (session.worldId !== story.worldId) {
    throw new DomainError("INVALID_REFERENCE", "Session world must match the story world", {
      details: { sessionWorldId: session.worldId, storyWorldId: story.worldId },
    });
  }
  if (story.status === "archived") {
    throw new DomainError("INVARIANT_VIOLATION", "Cannot create a session for an archived story", {
      details: { storyId: story.id },
    });
  }
}

export function assertCharacterLocationInWorld(
  character: Pick<Character, "worldId" | "currentState">,
  location: Pick<Location, "id" | "worldId">,
): void {
  if (character.currentState.locationId !== location.id) {
    throw new DomainError(
      "INVALID_REFERENCE",
      "Character state location does not match the resolved location",
      {
        details: {
          locationId: character.currentState.locationId,
          resolvedLocationId: location.id,
        },
      },
    );
  }
  if (character.worldId !== location.worldId) {
    throw new DomainError("INVALID_REFERENCE", "Character location must belong to the same world", {
      details: {
        characterWorldId: character.worldId,
        locationWorldId: location.worldId,
      },
    });
  }
}

export interface ResolvedRelationshipEndpoint {
  readonly entityType: EntityType;
  readonly id: string;
  readonly worldId: string;
}

export function assertRelationshipEndpointsInWorld(
  relationship: Pick<
    Relationship,
    "worldId" | "sourceEntityType" | "sourceEntityId" | "targetEntityType" | "targetEntityId"
  >,
  source: ResolvedRelationshipEndpoint,
  target: ResolvedRelationshipEndpoint,
): void {
  if (
    source.entityType !== relationship.sourceEntityType ||
    source.id !== relationship.sourceEntityId
  ) {
    throw new DomainError(
      "INVALID_REFERENCE",
      "Relationship source does not match the resolved source entity",
      {
        details: {
          expected: { entityType: relationship.sourceEntityType, id: relationship.sourceEntityId },
          resolved: source,
        },
      },
    );
  }
  if (
    target.entityType !== relationship.targetEntityType ||
    target.id !== relationship.targetEntityId
  ) {
    throw new DomainError(
      "INVALID_REFERENCE",
      "Relationship target does not match the resolved target entity",
      {
        details: {
          expected: { entityType: relationship.targetEntityType, id: relationship.targetEntityId },
          resolved: target,
        },
      },
    );
  }
  if (source.worldId !== relationship.worldId || target.worldId !== relationship.worldId) {
    throw new DomainError(
      "INVALID_REFERENCE",
      "Relationship endpoints must belong to the relationship world",
      {
        details: {
          relationshipWorldId: relationship.worldId,
          sourceWorldId: source.worldId,
          targetWorldId: target.worldId,
        },
      },
    );
  }
}

export function assertEventSessionMatchesWorld(
  event: Pick<Event, "sessionId" | "worldId">,
  session: Pick<Session, "id" | "worldId">,
): void {
  if (event.sessionId !== session.id) {
    throw new DomainError(
      "INVALID_REFERENCE",
      "Event session does not match the resolved session",
      {
        details: { sessionId: event.sessionId, resolvedSessionId: session.id },
      },
    );
  }
  if (session.worldId !== event.worldId) {
    throw new DomainError("INVALID_REFERENCE", "Event session must belong to the event world", {
      details: { eventWorldId: event.worldId, sessionWorldId: session.worldId },
    });
  }
}

export function assertEventRelatedEntityInWorld(
  event: Pick<Event, "worldId">,
  ref: RelatedEntityRef,
  entity: { readonly id: string; readonly worldId: string },
): void {
  if (entity.id !== ref.entityId) {
    throw new DomainError(
      "INVALID_REFERENCE",
      "Related entity does not match the resolved record",
      { details: { ref, resolvedId: entity.id } },
    );
  }
  if (entity.worldId !== event.worldId) {
    throw new DomainError("INVALID_REFERENCE", "Related entity must belong to the event world", {
      details: {
        ref,
        eventWorldId: event.worldId,
        entityWorldId: entity.worldId,
      },
    });
  }
}
