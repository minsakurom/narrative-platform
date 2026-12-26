# ADR-011: Interaction Pipeline and Extension Points

Status: Accepted (PF-003)

## Context

Interactions combine validation, context resolution, entity checks, domain rules, state mutation, event recording, transaction commit and notification. PF-003 needs one reusable pipeline that separates these concerns and can later host AI, simulation and richer narrative handlers without rewriting orchestration.

## Decision

The runtime executes every interaction through a staged pipeline in one `storage.transaction`:

`validate` → `resolve-context` → `identify-session-world` → `authorize-control-mode` → `idempotency-check` → `validate-entities` → `evaluate-rules` → `prepare-changes` → `execute-operations` → `record-events` → `commit` → `publish`.

Handlers implement `InteractionHandler` with `type`, `description`, and methods corresponding to the handler-owned stages (`validatePayload`, `validateEntities`, `evaluateRules`, `prepareChanges`, `executeOperations`). `InteractionRegistry` stores handlers by unique `type`, returns `COMMAND_NOT_SUPPORTED` for unknown types, `EXECUTION_STATE_INVALID` for duplicate registration and `INVALID_COMMAND` for invalid registration. Pipeline state is held in the transient execution context, never persisted.

Idempotency: optional `idempotencyKey` on interactions. Authorization happens before the lookup. A prior `interaction.applied` event in the same session with the same key and interaction type yields a replayed result (`replayed: true`, prior applied event, status `replayed`, zero publication, no writes, no new events); the same key with a different type raises `INVALID_COMMAND`. Replay returns a stage list ending at `commit`.

Built-in interaction `character.move` is strict `{ characterId, locationId, expectedVersion? }`; it validates an `Active` session, non-archived world, same-world non-archived character and destination, destination differs from current; updates the character with `expectedVersion`; records `character.moved { from, to }` when a prior location exists, else `character.arrived { location }`, followed by `interaction.applied` caused by that primary event.

## Consequences

- Validation, context, execution, persistence and publication are separated by stages and covered by the execution tracker (stage budget, deadline).
- Handlers cannot bypass transaction scoping: they receive the transaction-scoped repositories and cannot call `storage.transaction`.
- Multiple primary events from one handler are chained causally in emission order; `interaction.applied` is caused by the last primary event and dedupes related entities starting with the session.
- New interactions are added through `InteractionRegistry.register` without changing transport or coordinator code.
