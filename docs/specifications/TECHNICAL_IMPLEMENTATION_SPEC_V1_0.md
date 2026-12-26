# Technical Implementation Specification v1.0 — Foundation Alignment

This document records how the Project Foundation (PF-001) maps onto the long-term **Narrative Platform Technical Implementation Specification v1.0**. The v1.0 specification is the product-level architecture reference across six chapters; it is intentionally much larger than PF-001. None of the future chapters are implemented by the foundation, and this project must not pretend otherwise.

## Chapter map

| Chapter                     | Long-term concern                                                             | Implemented in PF-001                                                                                                                                                                                     | Deferred to later phases                                                                             |
| --------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 01 — System Architecture    | Modular components, contracts between them, independent backend, client apps  | Monorepo layout with strict dependency direction; shared contracts + API client; Fastify backend; web/desktop/mobile clients; health/system-info endpoints                                                | Simulation engine, persistence, realtime transport, service decomposition beyond the Fastify app     |
| 02 — Engine Specification   | Narrative simulation engine (world state, time, characters, events, actions)  | Capability entries `simulation.runtime` and `realtime.websocket` reported as `"planned"` to keep status honest                                                                                            | All engine behavior, scheduling, rules, state machines and engine-facing APIs                        |
| 03 — Data Model             | Domain entities, relationships, storage and migrations                        | Contract conventions (Zod strict objects, explicit TypeScript types, versioned API prefix `/api/v1`, stable error envelope)                                                                               | Domain schemas, database selection, migrations, repositories                                         |
| 04 — AI and Memory          | Model providers, prompt/context assembly, memory retrieval, safety controls   | None deliberately; no provider SDKs, secrets handling or abstractions are added prematurely                                                                                                               | AI integrations, memory storage/retrieval, evaluation tooling                                        |
| 05 — Platform Specification | Desktop, web and mobile product surfaces, navigation, identity, configuration | Four apps with consistent identity/status/navigation/system views; configurable backend endpoints; secure desktop IPC; platform-aware mobile addressing; error and retry UX; packaging/export preparation | Domain UX, editors, readers, simulation controls, offline sync, authentication                       |
| 06 — Testing and Acceptance | Unit, integration, contract, E2E and acceptance verification across platforms | Strict TS + lint; contract/env/server/client/config tests; real-socket integration; Playwright E2E; server smoke script; CI quality matrix + E2E + packaging                                              | Phase acceptance suites for engine/model/AI/platform features and performance/security certification |

## Architectural commitments carried forward

1. **Contracts-first boundaries.** Every new API, event or IPC channel should add TypeScript types and Zod schemas in `packages/contracts` before implementation, validated at runtime on both producer and consumer sides. Breaking contract changes require explicit versioning.
2. **Standard error envelope.** HTTP APIs return `{ error: { code, message, details?, requestId } }`; clients normalize failures through `ApiClientError` kinds. Future endpoints inherit this instead of inventing per-route shapes.
3. **Runtime-agnostic shared code.** Code in `packages/shared` must rely only on web-standard APIs available in browsers, Electron main and React Native, or be split into platform-specific entrypoints when a runtime differs.
4. **Independent server, thin clients.** Clients depend only on published HTTP/IPC contracts, never on server internals. Electron keeps network and privileged operations in the main process behind narrow validated IPC.
5. **Configuration is explicit and validated.** Environment variables are documented, parsed with Zod and fail clearly. Application identity, backend URLs and timeouts are configuration, not hardcoded assumptions.
6. **Truthful capability reporting.** `GET /api/v1/system/info` lists only what is actually available as `"available"`; future work appears as `"planned"` or not at all until implemented.
7. **Verification is executable evidence.** Features are accepted only with automated tests and, where applicable, real process/E2E/smoke verification on the platforms where they are claimed to work. Local platform gaps are reported as not executed/blocked, not implied as passing.
8. **Strictness by default.** TypeScript strict flags and ESLint rules are shared presets; workspace configs must not weaken them to bypass errors.

## Phase sequencing guidance

- Future domain packages (for example engine, data, ai/memory) should be added under `packages/` with acyclic dependencies pointing toward `contracts`, consumed by the server and, where relevant, shared with clients.
- Additive API evolution stays under `/api/v1`; breaking changes introduce `/api/v2` (or explicit contract versioning) and update shared contracts/clients together.
- Realtime channels, persistence and AI capabilities should arrive with their own ADRs, environment variables, tests and honest capability status updates.
- Native mobile binaries, signing and store delivery require dedicated platform pipelines (Android SDK/Xcode/EAS) and should not be conflated with `expo export`.

## Status statement

At PF-001 completion, only the foundation column above is implemented and tested. Chapters 02, 03 and 04 have **no functional implementation**, and chapter 05 covers foundation-level application shells only. This file should be revised whenever a later phase implements part of the specification.

## Later phase updates

- **PF-002 (domain & storage foundation):** Chapter 03 now has pure domain entities/state machines/event registry (`@narrative/domain`) and relational persistence with SQLite + PostgreSQL adapter, migrations and repository conformance (`@narrative/storage`); chapter 02 has session/world/story/character/event entities, not a complete engine.
- **PF-003 (Narrative Engine & Simulation Runtime Core):** Chapter 02 now has a real runtime core (`@narrative/core-runtime`, `@narrative/event-system`, `@narrative/narrative-runtime`): session lifecycle, interaction pipeline with built-in `character.move`, `manual` control-mode authorization, causal event sequencing, atomic state+event transactions, post-commit in-memory publication and read-only session recovery. `simulation.runtime` is reported `available`. Scheduling/time progression, AI autonomy, simulation/multi-agent control modes, durable outbox, realtime transport and full world recovery remain deferred.
- Chapters 04 (AI/memory), realtime transport and later platform features are still not implemented. PostgreSQL adapter SQL is verified on embedded PGlite, not a real PostgreSQL server, and standalone multi-connection PostgreSQL behaviour is unverified locally.
