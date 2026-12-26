# ADR-016: Runtime Extension Points and PF-004 Readiness

Status: Accepted (PF-003)

## Context

PF-003 must be a stable base for later AI autonomy, multi-agent coordination, editable narrative memory, long simulations, World Studio, multiplayer, synchronization and visual tooling, without implementing PF-004 features or inventing capabilities now.

## Decision

The runtime exposes explicit, tested extension seams rather than speculative implementations:

- **Actors and control modes**: all commands carry `ActorRef { kind, id }`; `ControlModeRegistry` resolves `session.config.controlMode` and delegates authorization to pluggable `ControlMode` objects. Adding AI/simulation/multiplayer modes means registering a mode and configuring sessions, not editing HTTP routes or storage.
- **Interactions**: `InteractionRegistry` registers `InteractionHandler` implementations validated by the staged pipeline. New narrative actions (movement, dialogue, AI decisions, simulation ticks) plug in as handlers over the same transaction and event guarantees. External AI/tool calls must happen outside storage transactions and feed results back as commands.
- **Services**: `RuntimeServiceRegistry` with tokens (`EVENT_RECORDER_SERVICE`, `EVENT_PUBLISHER_SERVICE`, `CONTROL_MODES_SERVICE`, `INTERACTIONS_SERVICE`) and `createRuntimeServices` allow composing/injecting dependencies and future services without changing `NarrativeRuntime` consumers.
- **Events**: append-only, versioned by `(eventType, schemaVersion)`, aggregate-sequenced and causally linkable. New event contracts are added to the domain registry without rewriting history. `EventPublisher` is a port; future durable outbox/realtime channels replace `InMemoryEventPublisher` at the composition root.
- **Storage**: runtime depends only on `NarrativeStorage` ports and `transaction`. Multiplayer/sync, World Studio edits and memory storage extend repositories/migrations and call runtime commands; they do not bypass them.
- **Transport**: `NarrativeRuntime` is the stable interface for HTTP today and future WebSocket/worker adapters; contracts package holds DTO schemas separately from domain/runtime rules.

Explicit non-goals for PF-003: AI/simulation decision engines, multi-agent orchestration, memory retrieval/embeddings/vector storage, durable outbox, realtime WebSockets, auth/multiplayer, visual editing and full world-state recovery.

## Consequences

- PF-004 can add control modes, handlers, event contracts and publishers additively.
- Any extension must keep the transaction, causal event and honest publication guarantees documented in ADR-013/014/015.
