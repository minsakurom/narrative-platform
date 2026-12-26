import {
  RELATIONSHIP_TYPE_DEFINITIONS,
  type EntityType,
  type RelationshipType,
} from "@narrative/domain";

/**
 * Computes a deterministic canonical endpoint key for uniqueness checks.
 * Directed relationships preserve source -> target orientation; undirected
 * relationships sort the two endpoint pairs lexicographically so (A, B) and
 * (B, A) map to the same canonical key.
 */
export function computeRelationshipCanonicalKey(params: {
  readonly relationshipType: RelationshipType;
  readonly sourceEntityType: EntityType;
  readonly sourceEntityId: string;
  readonly targetEntityType: EntityType;
  readonly targetEntityId: string;
}): string {
  const sourceKey = `${params.sourceEntityType}:${params.sourceEntityId}`;
  const targetKey = `${params.targetEntityType}:${params.targetEntityId}`;
  const definition = RELATIONSHIP_TYPE_DEFINITIONS[params.relationshipType];
  if (definition.directed || sourceKey <= targetKey) {
    return `${sourceKey}->${targetKey}`;
  }
  return `${targetKey}->${sourceKey}`;
}
