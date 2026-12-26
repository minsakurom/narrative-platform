# ADR-009: Runtime Architecture and Package Responsibilities

Status: Accepted (PF-003)

## Context

PF-003 needs a real, modular, event-driven runtime for sessions, interactions, world-state changes and coherent event recording without putting narrative orchestration into HTTP routes, storage adapters or the domain package. The audit confirmed no runtime packages existed.

## Decision

Split the runtime into three packages with one-way dependencies:

- **`@narrative/core-runtime`** — runtime-generic kernel only: typed `RuntimeError`, command/service validation helpers, execution context, execution limits/tracker, staged pipeline and service registry. It knows nothing about sessions, worlds or events.
- **`@narrative/event-system`** — event-facing coordination: `TransactionalEventRecorder`, `EventPublisher` port, `InMemoryEventPublisher` and paginated event history helper. It depends on `@narrative/domain` (event registry/contracts) and `@narrative/core-runtime` (errors/validation), never on storage drivers.
- **`@narrative/narrative-runtime`** — narrative orchestration: session context, lifecycle plans, control modes, interaction registry/handlers, `character.move`, runtime coordinator, recovery and service wiring. It composes the two lower packages with `@narrative/storage` repository ports and `NarrativeStorage.transaction`.

`@narrative/domain` stays pure (no runtime/storage/transport imports). `@narrative/server` consumes `NarrativeRuntime`; HTTP handlers only parse/validate DTOs, call the runtime and map errors. Existing direct domain routes stay intact as additive compatibility surface.

## Consequences

- Narrative rules and extension points live in `@narrative/narrative-runtime`; later phases add handlers/control modes without modifying core-runtime or HTTP transport.
- Core-runtime and event-system are independently testable and reusable.
- Storage integration is expressed only through `NarrativeStorage` and its scoped repositories.
