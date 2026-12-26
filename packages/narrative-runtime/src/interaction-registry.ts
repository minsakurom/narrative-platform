import { runtimeError } from "@narrative/core-runtime";
import type { InteractionHandler } from "./interaction-handler.js";
import { createCharacterMoveHandler } from "./interactions/character-move.js";

export class InteractionRegistry {
  private readonly handlers = new Map<string, InteractionHandler>();

  constructor(handlers: readonly InteractionHandler[] = []) {
    for (const handler of handlers) {
      this.register(handler);
    }
  }

  register(handler: InteractionHandler): void {
    const type = handler.type.trim();
    if (type.length === 0 || type.length > 116) {
      throw runtimeError("INVALID_COMMAND", "Interaction type must contain 1-116 characters", {
        interactionType: handler.type,
      });
    }
    if (this.handlers.has(type)) {
      throw runtimeError(
        "EXECUTION_STATE_INVALID",
        `Interaction type ${type} is already registered`,
        { interactionType: type },
      );
    }
    this.handlers.set(type, handler);
  }

  get(type: string): InteractionHandler | undefined {
    return this.handlers.get(type);
  }

  require(type: string): InteractionHandler {
    const handler = this.handlers.get(type);
    if (handler === undefined) {
      throw runtimeError("COMMAND_NOT_SUPPORTED", `Interaction type ${type} is not registered`, {
        interactionType: type,
      });
    }
    return handler;
  }

  list(): readonly InteractionHandler[] {
    return [...this.handlers.values()].sort((left, right) => left.type.localeCompare(right.type));
  }
}

export function createDefaultInteractionRegistry(): InteractionRegistry {
  return new InteractionRegistry([createCharacterMoveHandler()]);
}
