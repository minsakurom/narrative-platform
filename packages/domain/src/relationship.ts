import { type Clock, readClock, systemClock } from "./clock.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  ENTITY_TYPES,
  RELATIONSHIP_TYPE_DEFINITIONS,
  RELATIONSHIP_TYPES,
  type EntityType,
  type RelationshipType,
  type RelationshipTypeDefinition,
} from "./values.js";
import {
  assertNotArchived,
  assertExpectedVersion,
  assertUpdateFields,
  assertVersionMatches,
  invariantViolation,
  validationError,
} from "./validation.js";

export { ENTITY_TYPES, RELATIONSHIP_TYPES, RELATIONSHIP_TYPE_DEFINITIONS };
export type { EntityType, RelationshipType, RelationshipTypeDefinition };

export interface Relationship {
  readonly id: string;
  readonly worldId: string;
  readonly sourceEntityType: EntityType;
  readonly sourceEntityId: string;
  readonly targetEntityType: EntityType;
  readonly targetEntityId: string;
  readonly relationshipType: RelationshipType;
  readonly directed: boolean;
  readonly attributes: JsonObject;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateRelationshipInput {
  readonly id?: string;
  readonly worldId: string;
  readonly relationshipType: RelationshipType;
  readonly sourceEntityId: string;
  readonly targetEntityId: string;
  readonly sourceEntityType?: EntityType;
  readonly targetEntityType?: EntityType;
  readonly attributes?: JsonObject;
  readonly metadata?: JsonObject;
}

export interface UpdateRelationshipInput {
  readonly attributes?: JsonObject;
  readonly metadata?: JsonObject;
  readonly expectedVersion: number;
}

export interface RelationshipIdentity {
  readonly worldId: string;
  readonly relationshipType: RelationshipType;
  readonly sourceEntityType: EntityType;
  readonly sourceEntityId: string;
  readonly targetEntityType: EntityType;
  readonly targetEntityId: string;
}

const RELATIONSHIP_UPDATE_FIELDS = ["attributes", "metadata", "expectedVersion"] as const;

export function normalizeEntityType(value: unknown, field = "entityType"): EntityType {
  if (typeof value === "string" && (ENTITY_TYPES as readonly string[]).includes(value)) {
    return value as EntityType;
  }
  throw validationError(`${field} must be one of: ${ENTITY_TYPES.join(", ")}`, { field });
}

export function normalizeRelationshipType(value: unknown): RelationshipType {
  if (typeof value === "string" && (RELATIONSHIP_TYPES as readonly string[]).includes(value)) {
    return value as RelationshipType;
  }
  throw validationError(`relationshipType must be one of: ${RELATIONSHIP_TYPES.join(", ")}`, {
    field: "relationshipType",
  });
}

export function getRelationshipTypeDefinition(
  relationshipType: RelationshipType,
): RelationshipTypeDefinition {
  return RELATIONSHIP_TYPE_DEFINITIONS[relationshipType];
}

function validateRelationshipRules(params: {
  readonly relationshipType: RelationshipType;
  readonly sourceEntityType: EntityType;
  readonly sourceEntityId: string;
  readonly targetEntityType: EntityType;
  readonly targetEntityId: string;
}): RelationshipTypeDefinition {
  const { relationshipType, sourceEntityType, sourceEntityId, targetEntityType, targetEntityId } =
    params;
  const definition = RELATIONSHIP_TYPE_DEFINITIONS[relationshipType];
  if (!definition.allowedSourceTypes.includes(sourceEntityType)) {
    throw invariantViolation(
      `Relationship type "${relationshipType}" does not allow source entity type "${sourceEntityType}"`,
      {
        relationshipType,
        sourceEntityType,
        allowedSourceTypes: definition.allowedSourceTypes,
      },
    );
  }
  if (!definition.allowedTargetTypes.includes(targetEntityType)) {
    throw invariantViolation(
      `Relationship type "${relationshipType}" does not allow target entity type "${targetEntityType}"`,
      {
        relationshipType,
        targetEntityType,
        allowedTargetTypes: definition.allowedTargetTypes,
      },
    );
  }
  const isSelfReference =
    sourceEntityType === targetEntityType && sourceEntityId === targetEntityId;
  if (isSelfReference && !definition.allowsSelfReference) {
    throw invariantViolation(
      `Relationship type "${relationshipType}" does not permit self-references`,
      { relationshipType, entityId: sourceEntityId },
    );
  }
  return definition;
}

export function createRelationship(
  input: CreateRelationshipInput,
  clock: Clock = systemClock,
): Relationship {
  const now = readClock(clock);
  const relationshipType = normalizeRelationshipType(input.relationshipType);
  const sourceEntityType =
    input.sourceEntityType === undefined
      ? "character"
      : normalizeEntityType(input.sourceEntityType, "sourceEntityType");
  const targetEntityType =
    input.targetEntityType === undefined
      ? "character"
      : normalizeEntityType(input.targetEntityType, "targetEntityType");
  const sourceEntityId = assertEntityId(input.sourceEntityId, "sourceEntityId");
  const targetEntityId = assertEntityId(input.targetEntityId, "targetEntityId");
  const definition = validateRelationshipRules({
    relationshipType,
    sourceEntityType,
    sourceEntityId,
    targetEntityType,
    targetEntityId,
  });

  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    sourceEntityType,
    sourceEntityId,
    targetEntityType,
    targetEntityId,
    relationshipType,
    directed: definition.directed,
    attributes: normalizeJsonObject(input.attributes, "attributes"),
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function updateRelationship(
  relationship: Relationship,
  update: UpdateRelationshipInput,
  clock: Clock = systemClock,
): Relationship {
  assertNotArchived(relationship.archivedAt, "Relationship");
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Relationship", relationship.version, expectedVersion);
  assertUpdateFields(update, "Relationship", RELATIONSHIP_UPDATE_FIELDS);
  return {
    ...relationship,
    attributes:
      update.attributes !== undefined
        ? normalizeJsonObject(update.attributes, "attributes")
        : relationship.attributes,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : relationship.metadata,
    modifiedAt: readClock(clock),
    version: relationship.version + 1,
  };
}

export function archiveRelationship(
  relationship: Relationship,
  clock: Clock = systemClock,
): Relationship {
  if (relationship.archivedAt !== null) {
    return relationship;
  }
  const now = readClock(clock);
  return {
    ...relationship,
    archivedAt: now,
    modifiedAt: now,
    version: relationship.version + 1,
  };
}

/**
 * Determines whether two relationship identities describe the same logical
 * relationship. Directed relationships preserve orientation; undirected
 * relationships treat source and target as interchangeable.
 */
export function areRelationshipsEquivalent(
  left: RelationshipIdentity,
  right: RelationshipIdentity,
): boolean {
  if (left.worldId !== right.worldId || left.relationshipType !== right.relationshipType) {
    return false;
  }
  const forward =
    left.sourceEntityType === right.sourceEntityType &&
    left.sourceEntityId === right.sourceEntityId &&
    left.targetEntityType === right.targetEntityType &&
    left.targetEntityId === right.targetEntityId;
  if (forward) {
    return true;
  }
  if (RELATIONSHIP_TYPE_DEFINITIONS[left.relationshipType].directed) {
    return false;
  }
  return (
    left.sourceEntityType === right.targetEntityType &&
    left.sourceEntityId === right.targetEntityId &&
    left.targetEntityType === right.sourceEntityType &&
    left.targetEntityId === right.sourceEntityId
  );
}

export function relationshipDescription(relationship: Relationship): string {
  return `${relationship.sourceEntityType}:${relationship.sourceEntityId} ${relationship.relationshipType} ${relationship.targetEntityType}:${relationship.targetEntityId}`;
}
