import { runtimeError, type ActorRef } from "@narrative/core-runtime";
import type { Session } from "@narrative/domain";

export const DEFAULT_CONTROL_MODE_ID = "manual";
export const CONTROL_MODE_CONFIG_KEY = "controlMode";

export interface ControlModeAuthorizationRequest {
  readonly commandType: string;
  readonly actor: ActorRef;
  readonly session: Session;
}

export interface ControlModeAuthorization {
  readonly allowed: boolean;
  readonly reason?: string;
}

export interface ControlMode {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  authorize(request: ControlModeAuthorizationRequest): ControlModeAuthorization;
}

/**
 * The only control mode implemented in PF-003. Human and system actors may
 * drive manual sessions; AI, simulation and multi-agent modes are intentionally
 * not invented here. Future modes register through `ControlModeRegistry`.
 */
export const MANUAL_CONTROL_MODE: ControlMode = Object.freeze({
  id: "manual",
  name: "Manual control",
  description: "A human operator (or the hosting system) drives session commands and interactions.",
  authorize: ({ actor }: ControlModeAuthorizationRequest): ControlModeAuthorization =>
    actor.kind === "human" || actor.kind === "system"
      ? { allowed: true }
      : {
          allowed: false,
          reason: `Control mode manual does not accept ${actor.kind} actors`,
        },
});

export class ControlModeRegistry {
  private readonly modes = new Map<string, ControlMode>();

  constructor(modes: readonly ControlMode[] = [MANUAL_CONTROL_MODE]) {
    for (const mode of modes) {
      this.register(mode);
    }
  }

  register(mode: ControlMode): void {
    const id = mode.id.trim();
    if (id.length === 0 || id.length > 64) {
      throw runtimeError("INVALID_COMMAND", "Control mode id must contain 1-64 characters", {
        controlMode: mode.id,
      });
    }
    if (this.modes.has(id)) {
      throw runtimeError("EXECUTION_STATE_INVALID", `Control mode ${id} is already registered`, {
        controlMode: id,
      });
    }
    this.modes.set(id, mode);
  }

  get(id: string): ControlMode | undefined {
    return this.modes.get(id);
  }

  require(id: string): ControlMode {
    const mode = this.modes.get(id);
    if (mode === undefined) {
      throw runtimeError("CONTROL_MODE_UNSUPPORTED", `Control mode ${id} is not registered`, {
        controlMode: id,
      });
    }
    return mode;
  }

  list(): readonly ControlMode[] {
    return [...this.modes.values()].sort((left, right) => left.id.localeCompare(right.id));
  }

  resolveForSession(session: Session): ControlMode {
    const configured = session.config[CONTROL_MODE_CONFIG_KEY];
    if (configured === undefined) {
      return this.require(DEFAULT_CONTROL_MODE_ID);
    }
    if (typeof configured !== "string" || configured.trim().length === 0) {
      throw runtimeError(
        "CONTROL_MODE_UNSUPPORTED",
        `Session config.${CONTROL_MODE_CONFIG_KEY} must be a non-empty string`,
        { sessionId: session.id },
      );
    }
    return this.require(configured.trim());
  }

  authorize(session: Session, commandType: string, actor: ActorRef): ControlMode {
    const mode = this.resolveForSession(session);
    const decision = mode.authorize({ commandType, actor, session });
    if (!decision.allowed) {
      throw runtimeError(
        "CONTROL_MODE_DENIED",
        decision.reason ??
          `Actor ${actor.kind}:${actor.id} is not allowed by control mode ${mode.id}`,
        { sessionId: session.id, commandType, actor, controlMode: mode.id },
      );
    }
    return mode;
  }
}
