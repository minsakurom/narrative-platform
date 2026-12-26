# ADR-012: Runtime Execution Contracts and Error Model

Status: Accepted (PF-003)

## Context

Runtime consumers (HTTP today, future workers/AI/tooling) need stable typed inputs, results, execution metadata and errors that distinguish transport validation, runtime orchestration failures and domain rule failures.

## Decision

- **Inputs**: `SessionLifecycleInput`, `InteractionInput` with `ActorRef` (`human` | `ai` | `simulation` | `system`), optional `commandId`, `causedByEventId`; interactions add `type`, JSON-object `payload`, `idempotencyKey`, `metadata`. Lifecycle inputs enforce action-specific fields.
- **Execution summary**: `executionId`, `commandId` (generated if absent), `commandType` (`session.<action>` or `interaction.execute`), `status: "completed" | "replayed"`, `controlMode`, `stages`, `startedAt`, `completedAt`.
- **Results**: `SessionLifecycleResult { session, events, execution, publication }`, `InteractionResult { replayed, interactionType, session, events, execution, publication }`, `SessionRecoveryResult { session, story, world, events, nextSequence, unsequencedEventCount, sequenceContiguous, consistent, notes }`.
- **Execution limits**: configurable `ExecutionLimits { maxStages, timeoutMs }` with defaults `{ 32, 30000 }` and injectable clock. Limits are enforced before commit; post-commit stage markers (`commit`, `publish`) are recorded without budget/deadline checks so a committed execution is never reported as failed by bookkeeping.
- **Runtime errors**: `RuntimeError` with codes `INVALID_COMMAND`, `COMMAND_NOT_SUPPORTED`, `CONTROL_MODE_UNSUPPORTED`, `CONTROL_MODE_DENIED`, `EXECUTION_LIMIT_EXCEEDED`, `EXECUTION_STATE_INVALID`, `EXECUTION_FAILED`, `SERVICE_NOT_REGISTERED`, optional `details` and `cause`. Domain invariant failures remain `DomainError`.
- **Failure normalization**: expected `RuntimeError`/`DomainError` pre-commit failures propagate unchanged. Unexpected pre-commit failures are wrapped as `EXECUTION_FAILED` with `{ committed: false, sessionId, commandType }` and cause; storage transaction rolls back. Publisher failures after commit become `EXECUTION_FAILED` with `{ committed: true, sessionId, eventIds }`.

Server mapping adds `details.runtimeCode` and optional `details.details`: `INVALID_COMMAND` → 400 `VALIDATION_ERROR`; `COMMAND_NOT_SUPPORTED`, `CONTROL_MODE_UNSUPPORTED`, `CONTROL_MODE_DENIED`, `EXECUTION_LIMIT_EXCEEDED` → 422 `UNPROCESSABLE_ENTITY`; `EXECUTION_STATE_INVALID`, `EXECUTION_FAILED`, `SERVICE_NOT_REGISTERED` → 500 `INTERNAL_ERROR`. Domain errors keep the existing mapping.

Shared contract schemas in `@narrative/contracts/runtime-execution` mirror these DTOs for HTTP (strict request objects, lifecycle request requires `expectedVersion`, routes helpers `sessionLifecycleRoute`, `sessionInteractionsRoute`, `sessionRecoveryRoute`).

## Consequences

- Consumers can programmatically tell "retry safely" (pre-commit failure, no committed flag) from "state may already be committed" (`details.committed === true`).
- Server routes never duplicate runtime rules; they only map DTOs and errors.
- Execution metadata is returned as DTOs but transient execution context/tracker internals are not persisted.
