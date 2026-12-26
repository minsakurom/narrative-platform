import type { DomainErrorCode, JsonObject, RelatedEntityRef } from "@narrative/domain";
import type { StorageRepositories } from "@narrative/storage";
import type { SessionContext } from "./types.js";

export interface InteractionEventDraft {
  readonly eventType: string;
  readonly payload?: JsonObject;
  readonly relatedEntities?: readonly RelatedEntityRef[];
}

export type InteractionRuleDecision =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly code: DomainErrorCode;
      readonly message: string;
      readonly details?: unknown;
    };

export interface InteractionExecutionOutcome {
  readonly summary: JsonObject;
  readonly events: readonly InteractionEventDraft[];
}

/**
 * Extensible interaction contract. Each method maps to one explicit pipeline
 * stage so validation, entity checks, domain-rule evaluation, change
 * preparation, persistence and event building stay separated. Handlers must
 * not perform network, AI or other external calls inside these methods because
 * they run inside the storage transaction.
 */
export interface InteractionHandler {
  readonly type: string;
  readonly description: string;
  validatePayload(payload: JsonObject): unknown;
  validateEntities(
    repos: StorageRepositories,
    state: SessionContext,
    payload: unknown,
  ): Promise<unknown>;
  evaluateRules(
    state: SessionContext,
    payload: unknown,
    entities: unknown,
  ): InteractionRuleDecision;
  prepareChanges(
    state: SessionContext,
    payload: unknown,
    entities: unknown,
    decision: InteractionRuleDecision,
  ): unknown;
  executeOperations(
    repos: StorageRepositories,
    state: SessionContext,
    payload: unknown,
    entities: unknown,
    prepared: unknown,
  ): Promise<InteractionExecutionOutcome>;
}
