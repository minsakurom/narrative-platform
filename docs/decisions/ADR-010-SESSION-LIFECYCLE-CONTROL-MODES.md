# ADR-010: Session Lifecycle and Control Modes

Status: Accepted (PF-003)

## Context

Sessions already had a domain state machine (`Created -> Active <-> Paused -> Completed -> Archived` with direct archiving allowed from valid states). PF-003 needs orchestratable lifecycle actions, persisted progression evidence and a real, extensible authorization mode without inventing AI/simulation behaviour.

## Decision

`NarrativeRuntime.executeLifecycle` supports `start`, `continue`, `pause`, `resume`, `finish`, `archive`:

| Action     | Required source state       | Result state | Event               | Payload                                  |
| ---------- | --------------------------- | ------------ | ------------------- | ---------------------------------------- |
| `start`    | `Created`                   | `Active`     | `session.started`   | `{}`                                     |
| `continue` | `Active`                    | `Active`     | `session.continued` | `{ note?: string }` (max 2000, trimmed)  |
| `pause`    | `Active`                    | `Paused`     | `session.paused`    | `{ reason?: string }` (max 200, trimmed) |
| `resume`   | `Paused`                    | `Active`     | `session.resumed`   | `{}`                                     |
| `finish`   | `Active` or `Paused`        | `Completed`  | `session.completed` | `{}`                                     |
| `archive`  | any valid domain transition | `Archived`   | `session.archived`  | `{}`                                     |

Each state-changing action transitions the session through the domain-backed repository and records its event in one storage transaction with the session's `expectedVersion` (validated against the loaded session first). `continue` requires `Active`, does not mutate the session/version, and records `session.continued` in the same transaction; progression is derived from the ordered event log rather than an invented counter. `note` is valid only for `continue`; `reason` only for `pause`; other actions reject them with `INVALID_COMMAND`. Repeated invalid transitions fail with `DomainError("INVALID_TRANSITION")` and write nothing. Lifecycle idempotency keys are not implemented.

Control modes are resolved from `session.config.controlMode` (optional string, default `manual`). Legacy `config.mode` values are ignored. Unknown modes fail with `CONTROL_MODE_UNSUPPORTED`. PF-003 implements only `manual`, which authorizes `human` and `system` actors and denies `ai` and `simulation` with `CONTROL_MODE_DENIED`. `ControlModeRegistry` is the extension point for future modes.

## Consequences

- Lifecycle state and lifecycle events are atomic and causally traceable through session-scoped sequences and optional `causedByEventId`.
- Sessions are never driven by AI or simulation in PF-003; adding a mode requires registering and implementing it, not changing the runtime.
- Archive allows recovery to inspect history while refusing new writes in archived worlds (`INVARIANT_VIOLATION`).
