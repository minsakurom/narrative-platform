import type { ActorRef, ExecutionLimits } from "@narrative/core-runtime";
import type { Clock, Event, JsonObject, Session, Story, World } from "@narrative/domain";
import type { EventPublisher, PublicationReport } from "@narrative/event-system";
import type { NarrativeStorage } from "@narrative/storage";
import type { ControlModeRegistry } from "./control-modes.js";
import type { InteractionRegistry } from "./interaction-registry.js";

export const SESSION_LIFECYCLE_ACTIONS = [
  "start",
  "continue",
  "pause",
  "resume",
  "finish",
  "archive",
] as const;

export type SessionLifecycleAction = (typeof SESSION_LIFECYCLE_ACTIONS)[number];

export interface SessionLifecycleInput {
  readonly sessionId: string;
  readonly action: SessionLifecycleAction;
  readonly expectedVersion?: number;
  readonly commandId?: string;
  readonly actor?: ActorRef;
  readonly causedByEventId?: string | null;
  readonly reason?: string;
  readonly note?: string;
}

export interface InteractionInput {
  readonly sessionId: string;
  readonly type: string;
  readonly payload: JsonObject;
  readonly commandId?: string;
  readonly actor?: ActorRef;
  readonly idempotencyKey?: string;
  readonly causedByEventId?: string | null;
  readonly metadata?: JsonObject;
}

export interface ExecutionSummary {
  readonly executionId: string;
  readonly commandId: string;
  readonly commandType: string;
  readonly status: "completed" | "replayed";
  readonly controlMode: string;
  readonly stages: readonly string[];
  readonly startedAt: string;
  readonly completedAt: string;
}

export interface SessionLifecycleResult {
  readonly session: Session;
  readonly events: readonly Event[];
  readonly execution: ExecutionSummary;
  readonly publication: PublicationReport;
}

export interface InteractionResult {
  readonly replayed: boolean;
  readonly interactionType: string;
  readonly session: Session;
  readonly events: readonly Event[];
  readonly execution: ExecutionSummary;
  readonly publication: PublicationReport;
}

export interface SessionRecoveryResult {
  readonly session: Session;
  readonly story: Story;
  readonly world: World;
  readonly events: readonly Event[];
  readonly nextSequence: number;
  readonly unsequencedEventCount: number;
  readonly sequenceContiguous: boolean;
  readonly consistent: boolean;
  readonly notes: readonly string[];
}

export interface SessionContext {
  readonly session: Session;
  readonly story: Story;
  readonly world: World;
}

/**
 * Stable runtime surface consumed by transport adapters. Implementations must
 * keep domain rules in domain/runtime packages and never in HTTP handlers.
 */
export interface NarrativeRuntime {
  executeLifecycle(input: SessionLifecycleInput): Promise<SessionLifecycleResult>;
  executeInteraction(input: InteractionInput): Promise<InteractionResult>;
  recoverSession(sessionId: string): Promise<SessionRecoveryResult>;
}

export interface NarrativeRuntimeOptions {
  readonly storage: NarrativeStorage;
  readonly clock?: Clock;
  readonly limits?: ExecutionLimits;
  readonly publisher?: EventPublisher;
  readonly controlModes?: ControlModeRegistry;
  readonly interactions?: InteractionRegistry;
}
