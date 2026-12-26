import {
  RuntimeError,
  RuntimeKernel,
  RuntimeServices,
  assertEntityId,
  assertNonEmptyString,
  isPlainJsonObject,
  runtimeError,
  validateRuntimeCommand,
  type ExecutionContext,
  type ExecutionTracker,
  type PipelineStage,
} from "@narrative/core-runtime";
import {
  DomainError,
  assertVersionMatches,
  systemClock,
  type Event,
  type JsonObject,
  type RelatedEntityRef,
  type Session,
} from "@narrative/domain";
import {
  InMemoryEventPublisher,
  TransactionalEventRecorder,
  listAllEvents,
  type EventPublisher,
  type PublicationReport,
} from "@narrative/event-system";
import type { NarrativeStorage, StorageRepositories } from "@narrative/storage";
import { ControlModeRegistry } from "./control-modes.js";
import { createDefaultInteractionRegistry } from "./interaction-registry.js";
import type { InteractionRegistry } from "./interaction-registry.js";
import type {
  InteractionExecutionOutcome,
  InteractionHandler,
  InteractionRuleDecision,
} from "./interaction-handler.js";
import {
  describeLifecycleCommand,
  normalizeLifecycleInput,
  planLifecycle,
  type LifecyclePlan,
  type NormalizedLifecycleInput,
} from "./lifecycle.js";
import { recoverSession as recoverSessionFromStorage } from "./recovery.js";
import { loadSession, resolveStoryWorldContext } from "./session-context.js";
import {
  CONTROL_MODES_SERVICE,
  EVENT_PUBLISHER_SERVICE,
  EVENT_RECORDER_SERVICE,
  INTERACTIONS_SERVICE,
} from "./tokens.js";
import type {
  ExecutionSummary,
  InteractionInput,
  InteractionResult,
  NarrativeRuntime,
  NarrativeRuntimeOptions,
  SessionContext,
  SessionLifecycleInput,
  SessionLifecycleResult,
  SessionRecoveryResult,
} from "./types.js";

const EMPTY_PUBLICATION: PublicationReport = Object.freeze({
  delivered: 0,
  failed: 0,
  pending: 0,
});

function requireOk<T>(
  result:
    { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown },
): T {
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}

/**
 * Pre-commit failures keep typed domain/runtime errors untouched and wrap any
 * unexpected infrastructure failure in a typed EXECUTION_FAILED error. The
 * storage transaction has rolled back (or never started), so nothing durable
 * was committed.
 */
function normalizePreCommitFailure(
  error: unknown,
  details: { readonly sessionId: string; readonly commandType: string },
): RuntimeError | DomainError {
  if (error instanceof RuntimeError || error instanceof DomainError) {
    return error;
  }
  return runtimeError(
    "EXECUTION_FAILED",
    "Execution failed before commit; no state or events were persisted",
    { committed: false, ...details },
    error,
  );
}

function buildExecutionSummary(
  context: ExecutionContext,
  tracker: ExecutionTracker,
  status: ExecutionSummary["status"],
  controlMode: string,
): ExecutionSummary {
  const snapshot = tracker.snapshot();
  if (snapshot.completedAt === null) {
    throw runtimeError(
      "EXECUTION_STATE_INVALID",
      "Execution was not completed before building a summary",
      {
        executionId: context.executionId,
        state: snapshot.state,
      },
    );
  }
  return {
    executionId: context.executionId,
    commandId: context.commandId,
    commandType: context.commandType,
    status,
    controlMode,
    stages: [...snapshot.stages],
    startedAt: snapshot.startedAt,
    completedAt: snapshot.completedAt,
  };
}

function requireHandler(state: InteractionState): InteractionHandler {
  if (state.handler === null) {
    throw runtimeError("EXECUTION_STATE_INVALID", "Interaction handler was not resolved");
  }
  return state.handler;
}

function requireSessionContext(state: {
  readonly sessionContext: SessionContext | null;
}): SessionContext {
  if (state.sessionContext === null) {
    throw runtimeError("EXECUTION_STATE_INVALID", "Session context was not resolved");
  }
  return state.sessionContext;
}

function requireDecision(state: InteractionState): InteractionRuleDecision {
  if (state.decision === null) {
    throw runtimeError("EXECUTION_STATE_INVALID", "Interaction rules were not evaluated");
  }
  return state.decision;
}

function requireOutcome(state: InteractionState): InteractionExecutionOutcome {
  if (state.outcome === null) {
    throw runtimeError("EXECUTION_STATE_INVALID", "Interaction operations were not executed");
  }
  return state.outcome;
}

function requireLifecycleSession(state: LifecycleState): Session {
  if (state.session === null) {
    throw runtimeError("EXECUTION_STATE_INVALID", "Session was not loaded");
  }
  return state.session;
}

function requireLifecyclePlan(state: LifecycleState): LifecyclePlan {
  if (state.plan === null) {
    throw runtimeError("EXECUTION_STATE_INVALID", "Session lifecycle was not planned");
  }
  return state.plan;
}

interface NormalizedInteractionInput {
  readonly sessionId: string;
  readonly interactionType: string;
  readonly payload: JsonObject;
  readonly causedByEventId: string | null;
}

interface InteractionState {
  readonly normalized: NormalizedInteractionInput;
  handler: InteractionHandler | null;
  parsedPayload: unknown;
  session: Session | null;
  sessionContext: SessionContext | null;
  controlMode: string | null;
  replayed: boolean;
  replayEvent: Event | null;
  entities: unknown;
  decision: InteractionRuleDecision | null;
  prepared: unknown;
  outcome: InteractionExecutionOutcome | null;
  events: readonly Event[];
}

interface LifecycleState {
  readonly normalized: NormalizedLifecycleInput;
  session: Session | null;
  sessionContext: SessionContext | null;
  controlMode: string | null;
  plan: LifecyclePlan | null;
  updatedSession: Session | null;
  events: readonly Event[];
}

/**
 * Coordinates narrative sessions on top of the core runtime, event system and
 * storage. Commands own a single storage transaction for state + events;
 * post-commit publication happens only after that transaction resolved.
 */
export class NarrativeRuntimeCoordinator implements NarrativeRuntime {
  readonly kernel: RuntimeKernel;
  readonly publisher: EventPublisher;
  readonly controlModes: ControlModeRegistry;
  readonly interactions: InteractionRegistry;
  private readonly storage: NarrativeStorage;
  private readonly recorder: TransactionalEventRecorder;

  constructor(options: NarrativeRuntimeOptions) {
    const clock = options.clock ?? systemClock;
    this.storage = options.storage;
    this.publisher = options.publisher ?? new InMemoryEventPublisher();
    this.controlModes = options.controlModes ?? new ControlModeRegistry();
    this.interactions = options.interactions ?? createDefaultInteractionRegistry();
    this.recorder = new TransactionalEventRecorder(clock);

    const services = new RuntimeServices();
    services.register(EVENT_RECORDER_SERVICE, this.recorder);
    services.register(EVENT_PUBLISHER_SERVICE, this.publisher);
    services.register(CONTROL_MODES_SERVICE, this.controlModes);
    services.register(INTERACTIONS_SERVICE, this.interactions);

    this.kernel = new RuntimeKernel({
      storage: options.storage,
      clock,
      ...(options.limits !== undefined ? { limits: options.limits } : {}),
      services,
    });
  }

  async executeLifecycle(input: SessionLifecycleInput): Promise<SessionLifecycleResult> {
    const normalized = normalizeLifecycleInput(input);
    const command = validateRuntimeCommand({
      type: describeLifecycleCommand(normalized.action),
      ...(normalized.commandId !== undefined ? { commandId: normalized.commandId } : {}),
      ...(input.actor !== undefined ? { actor: input.actor } : {}),
      metadata: {
        sessionId: normalized.sessionId,
        action: normalized.action,
      },
    });
    const context = this.kernel.createContext({
      commandType: command.type,
      commandId: command.commandId,
      actor: command.actor,
      metadata: command.metadata,
    });
    const tracker = this.kernel.createTracker(context);

    let transactionResult: { readonly state: LifecycleState; readonly session: Session };
    try {
      transactionResult = await this.kernel.storage.transaction(async (repos) => {
        const initialState: LifecycleState = {
          normalized,
          session: null,
          sessionContext: null,
          controlMode: null,
          plan: null,
          updatedSession: null,
          events: [],
        };

        const stages: readonly PipelineStage<LifecycleState>[] = [
          {
            name: "resolve-context",
            execute: async (state) => {
              const session = await loadSession(repos, normalized.sessionId);
              return { ...state, session };
            },
          },
          {
            name: "identify-session-world",
            execute: async (state) => {
              const session = requireLifecycleSession(state);
              const sessionContext = await resolveStoryWorldContext(repos, session);
              return { ...state, sessionContext };
            },
          },
          {
            name: "authorize-control-mode",
            execute: (state) => {
              const sessionContext = requireSessionContext(state);
              const mode = this.controlModes.authorize(
                sessionContext.session,
                context.commandType,
                context.actor,
              );
              return { ...state, controlMode: mode.id };
            },
          },
          {
            name: "plan-transition",
            execute: (state) => {
              const sessionContext = requireSessionContext(state);
              if (normalized.expectedVersion !== null) {
                assertVersionMatches(
                  "Session",
                  sessionContext.session.version,
                  normalized.expectedVersion,
                );
              }
              const plan = planLifecycle(
                normalized.action,
                sessionContext.session,
                normalized.reason,
                normalized.note,
              );
              return { ...state, plan };
            },
          },
          {
            name: "execute-transition",
            execute: async (state) => {
              const sessionContext = requireSessionContext(state);
              const plan = requireLifecyclePlan(state);
              if (plan.kind === "continue") {
                return { ...state, updatedSession: sessionContext.session };
              }
              const updated = requireOk(
                await repos.sessions.transition(sessionContext.session.id, {
                  status: plan.status,
                  ...(normalized.expectedVersion !== null
                    ? { expectedVersion: normalized.expectedVersion }
                    : {}),
                }),
              );
              return { ...state, updatedSession: updated };
            },
          },
          {
            name: "record-events",
            execute: async (state) => {
              const sessionContext = requireSessionContext(state);
              const plan = requireLifecyclePlan(state);
              const event = await this.recorder.record(repos, {
                worldId: sessionContext.world.id,
                sessionId: sessionContext.session.id,
                eventType: plan.eventType,
                payload: plan.payload,
                relatedEntities: [{ entityType: "session", entityId: sessionContext.session.id }],
                causedByEventId: normalized.causedByEventId,
              });
              return { ...state, events: [event] };
            },
          },
        ];

        const state = await this.kernel.runPipeline(tracker, initialState, stages, context);
        const session = requireOk(await repos.sessions.getById(normalized.sessionId));
        return { state, session };
      });
    } catch (error) {
      const failure = normalizePreCommitFailure(error, {
        sessionId: normalized.sessionId,
        commandType: `session.${normalized.action}`,
      });
      tracker.fail(failure);
      throw failure;
    }

    tracker.recordPostCommitStage("commit");
    tracker.recordPostCommitStage("publish");

    const events = transactionResult.state.events;
    let publication: PublicationReport;
    try {
      publication = await this.publisher.publish(events);
    } catch (error) {
      tracker.fail(error);
      throw runtimeError(
        "EXECUTION_FAILED",
        "Session state and events committed, but post-commit publication failed",
        {
          committed: true,
          sessionId: normalized.sessionId,
          eventIds: events.map((event) => event.id),
        },
        error,
      );
    }

    tracker.complete();
    const controlMode = transactionResult.state.controlMode;
    if (controlMode === null) {
      throw runtimeError("EXECUTION_STATE_INVALID", "Control mode was not authorized");
    }

    return {
      session: transactionResult.session,
      events,
      execution: buildExecutionSummary(context, tracker, "completed", controlMode),
      publication,
    };
  }

  async executeInteraction(input: InteractionInput): Promise<InteractionResult> {
    if (input === null || typeof input !== "object") {
      throw runtimeError("INVALID_COMMAND", "Interaction input must be an object");
    }
    const sessionId = assertEntityId(input.sessionId, "sessionId");
    const interactionType = assertNonEmptyString(input.type, "type", 128);
    if (!isPlainJsonObject(input.payload)) {
      throw runtimeError("INVALID_COMMAND", "payload must be a JSON object", {
        field: "payload",
      });
    }
    let causedByEventId: string | null = null;
    if (input.causedByEventId !== undefined && input.causedByEventId !== null) {
      causedByEventId = assertEntityId(input.causedByEventId, "causedByEventId");
    }
    const command = validateRuntimeCommand({
      type: "interaction.execute",
      ...(input.commandId !== undefined ? { commandId: input.commandId } : {}),
      ...(input.actor !== undefined ? { actor: input.actor } : {}),
      ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    });
    const context = this.kernel.createContext({
      commandType: command.type,
      commandId: command.commandId,
      actor: command.actor,
      idempotencyKey: command.idempotencyKey,
      metadata: {
        ...command.metadata,
        sessionId,
        interactionType,
      },
    });
    const tracker = this.kernel.createTracker(context);
    const normalized: NormalizedInteractionInput = {
      sessionId,
      interactionType,
      payload: input.payload,
      causedByEventId,
    };

    let transactionResult: { readonly state: InteractionState; readonly session: Session };
    try {
      transactionResult = await this.kernel.storage.transaction(async (repos) => {
        const initialState: InteractionState = {
          normalized,
          handler: null,
          parsedPayload: null,
          session: null,
          sessionContext: null,
          controlMode: null,
          replayed: false,
          replayEvent: null,
          entities: null,
          decision: null,
          prepared: null,
          outcome: null,
          events: [],
        };

        const preflightStages: readonly PipelineStage<InteractionState>[] = [
          {
            name: "validate",
            execute: (state) => {
              const handler = this.interactions.require(state.normalized.interactionType);
              const parsedPayload = handler.validatePayload(state.normalized.payload);
              return { ...state, handler, parsedPayload };
            },
          },
          {
            name: "resolve-context",
            execute: async (state) => {
              const session = await loadSession(repos, state.normalized.sessionId);
              return { ...state, session };
            },
          },
          {
            name: "identify-session-world",
            execute: async (state) => {
              const session = state.session;
              if (session === null) {
                throw runtimeError("EXECUTION_STATE_INVALID", "Session was not loaded");
              }
              const sessionContext = await resolveStoryWorldContext(repos, session);
              return { ...state, sessionContext };
            },
          },
          {
            name: "authorize-control-mode",
            execute: (state) => {
              const sessionContext = requireSessionContext(state);
              const mode = this.controlModes.authorize(
                sessionContext.session,
                context.commandType,
                context.actor,
              );
              return { ...state, controlMode: mode.id };
            },
          },
          {
            name: "idempotency-check",
            execute: async (state) => {
              if (command.idempotencyKey === null) {
                return state;
              }
              const sessionContext = requireSessionContext(state);
              const appliedEvents = await listAllEvents(repos, {
                worldId: sessionContext.world.id,
                sessionId: sessionContext.session.id,
                eventType: "interaction.applied",
              });
              const prior = appliedEvents.find(
                (event) => event.payload.idempotencyKey === command.idempotencyKey,
              );
              if (prior === undefined) {
                return state;
              }
              if (prior.payload.interactionType !== state.normalized.interactionType) {
                throw runtimeError(
                  "INVALID_COMMAND",
                  "idempotencyKey was already used for a different interaction type",
                  {
                    idempotencyKey: command.idempotencyKey,
                    existingInteractionType: prior.payload.interactionType,
                    requestedInteractionType: state.normalized.interactionType,
                    priorEventId: prior.id,
                  },
                );
              }
              return {
                ...state,
                replayed: true,
                replayEvent: prior,
                events: [prior],
              };
            },
          },
        ];

        let state = await this.kernel.runPipeline(tracker, initialState, preflightStages, context);

        if (!state.replayed) {
          const applyStages: readonly PipelineStage<InteractionState>[] = [
            {
              name: "validate-entities",
              execute: async (current) => {
                const handler = requireHandler(current);
                const sessionContext = requireSessionContext(current);
                const entities = await handler.validateEntities(
                  repos,
                  sessionContext,
                  current.parsedPayload,
                );
                return { ...current, entities };
              },
            },
            {
              name: "evaluate-rules",
              execute: (current) => {
                const handler = requireHandler(current);
                const sessionContext = requireSessionContext(current);
                const decision = handler.evaluateRules(
                  sessionContext,
                  current.parsedPayload,
                  current.entities,
                );
                if (!decision.allowed) {
                  throw new DomainError(
                    decision.code,
                    decision.message,
                    decision.details !== undefined ? { details: decision.details } : {},
                  );
                }
                return { ...current, decision };
              },
            },
            {
              name: "prepare-changes",
              execute: (current) => {
                const handler = requireHandler(current);
                const sessionContext = requireSessionContext(current);
                const decision = requireDecision(current);
                const prepared = handler.prepareChanges(
                  sessionContext,
                  current.parsedPayload,
                  current.entities,
                  decision,
                );
                return { ...current, prepared };
              },
            },
            {
              name: "execute-operations",
              execute: async (current) => {
                const handler = requireHandler(current);
                const sessionContext = requireSessionContext(current);
                const outcome = await handler.executeOperations(
                  repos,
                  sessionContext,
                  current.parsedPayload,
                  current.entities,
                  current.prepared,
                );
                return { ...current, outcome };
              },
            },
            {
              name: "record-events",
              execute: async (current) => {
                const sessionContext = requireSessionContext(current);
                const outcome = requireOutcome(current);
                const recorded: Event[] = [];
                let cause: string | null = current.normalized.causedByEventId;

                for (const draft of outcome.events) {
                  const event = await this.recorder.record(repos, {
                    worldId: sessionContext.world.id,
                    sessionId: sessionContext.session.id,
                    eventType: draft.eventType,
                    payload: draft.payload ?? {},
                    relatedEntities: draft.relatedEntities ?? [],
                    causedByEventId: cause,
                  });
                  recorded.push(event);
                  cause = event.id;
                }

                const relatedEntities: RelatedEntityRef[] = [];
                const seenRelated = new Set<string>();
                const addRelated = (ref: RelatedEntityRef): void => {
                  const key = `${ref.entityType}:${ref.entityId}`;
                  if (!seenRelated.has(key)) {
                    seenRelated.add(key);
                    relatedEntities.push(ref);
                  }
                };
                addRelated({ entityType: "session", entityId: sessionContext.session.id });
                for (const draft of outcome.events) {
                  for (const ref of draft.relatedEntities ?? []) {
                    addRelated(ref);
                  }
                }

                const appliedPayload: JsonObject = {
                  commandId: context.commandId,
                  interactionType: current.normalized.interactionType,
                  ...(command.idempotencyKey !== null
                    ? { idempotencyKey: command.idempotencyKey }
                    : {}),
                  outcome: outcome.summary,
                };
                const appliedEvent = await this.recorder.record(repos, {
                  worldId: sessionContext.world.id,
                  sessionId: sessionContext.session.id,
                  eventType: "interaction.applied",
                  payload: appliedPayload,
                  relatedEntities,
                  causedByEventId: cause,
                });
                recorded.push(appliedEvent);
                return { ...current, events: recorded };
              },
            },
          ];

          state = await this.kernel.runPipeline(tracker, state, applyStages, context);
        }

        const session = requireOk(await repos.sessions.getById(state.normalized.sessionId));
        return { state, session };
      });
    } catch (error) {
      const failure = normalizePreCommitFailure(error, {
        sessionId,
        commandType: "interaction.execute",
      });
      tracker.fail(failure);
      throw failure;
    }

    tracker.recordPostCommitStage("commit");

    const events = transactionResult.state.events;
    let publication: PublicationReport = EMPTY_PUBLICATION;
    if (!transactionResult.state.replayed) {
      tracker.recordPostCommitStage("publish");
      try {
        publication = await this.publisher.publish(events);
      } catch (error) {
        tracker.fail(error);
        throw runtimeError(
          "EXECUTION_FAILED",
          "Interaction state and events committed, but post-commit publication failed",
          {
            committed: true,
            sessionId,
            eventIds: events.map((event) => event.id),
          },
          error,
        );
      }
    }

    tracker.complete();
    const controlMode = transactionResult.state.controlMode;
    if (controlMode === null) {
      throw runtimeError("EXECUTION_STATE_INVALID", "Control mode was not authorized");
    }

    return {
      replayed: transactionResult.state.replayed,
      interactionType,
      session: transactionResult.session,
      events,
      execution: buildExecutionSummary(
        context,
        tracker,
        transactionResult.state.replayed ? "replayed" : "completed",
        controlMode,
      ),
      publication,
    };
  }

  recoverSession(sessionId: string): Promise<SessionRecoveryResult> {
    return recoverSessionFromStorage(this.storage, sessionId);
  }
}

export function createNarrativeRuntime(
  options: NarrativeRuntimeOptions,
): NarrativeRuntimeCoordinator {
  return new NarrativeRuntimeCoordinator(options);
}

/**
 * Helper exported for tests and transport adapters that want a standalone
 * runtime kernel over already-created services.
 */
export function createRuntimeServices(options: {
  readonly publisher: EventPublisher;
  readonly controlModes: ControlModeRegistry;
  readonly interactions: InteractionRegistry;
  readonly clock?: typeof systemClock;
}): RuntimeServices {
  const services = new RuntimeServices();
  services.register(
    EVENT_RECORDER_SERVICE,
    new TransactionalEventRecorder(options.clock ?? systemClock),
  );
  services.register(EVENT_PUBLISHER_SERVICE, options.publisher);
  services.register(CONTROL_MODES_SERVICE, options.controlModes);
  services.register(INTERACTIONS_SERVICE, options.interactions);
  return services;
}

export type { StorageRepositories };
