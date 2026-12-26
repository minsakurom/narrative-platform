import type { JsonObject } from "@narrative/domain";
import {
  assertActorRef,
  assertCommandType,
  normalizeCommandId,
  normalizeIdempotencyKey,
  normalizeMetadata,
  type ActorRef,
} from "./validation.js";

/**
 * Base envelope accepted by runtime command entry points. Narrative-specific
 * commands extend this shape with their own payload contracts.
 */
export interface RuntimeCommandBase {
  readonly type: string;
  readonly commandId?: string;
  readonly actor?: ActorRef;
  readonly idempotencyKey?: string;
  readonly metadata?: JsonObject;
}

export interface NormalizedRuntimeCommand {
  readonly type: string;
  readonly commandId: string;
  readonly actor: ActorRef;
  readonly idempotencyKey: string | null;
  readonly metadata: JsonObject;
}

export function validateRuntimeCommand(command: RuntimeCommandBase): NormalizedRuntimeCommand {
  return {
    type: assertCommandType(command.type),
    commandId: normalizeCommandId(command.commandId),
    actor: assertActorRef(command.actor),
    idempotencyKey: normalizeIdempotencyKey(command.idempotencyKey),
    metadata: normalizeMetadata(command.metadata),
  };
}
