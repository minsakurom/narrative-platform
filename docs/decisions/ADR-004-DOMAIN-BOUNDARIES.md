# ADR-004: Domain Boundaries and Contract Separation

- Status: Accepted
- Date: 2026-12-24
- Deciders: Narrative Platform engineering
- Related: ADR-001 (monorepo), ADR-003 (versions and modules), ADR-005 (persistence strategy)

## Context

PF-002 introduces the Narrative Platform domain model (`Universe`, `World`, `Character`, `Location`, `Relationship`, `Story`, `Session`, `Event`) across backend, storage, and shared HTTP contracts. Several architectural tensions must be resolved cleanly:

1. Browser, desktop, and mobile clients consume `@narrative/contracts`, so pulling server/database dependencies or Node-only builtins into contract imports would break client bundles.
2. Fastify and database schemas must remain interchangeable details rather than leaking into domain rules.
3. The v1.0 specification (`TECHNICAL_IMPLEMENTATION_SPEC_V1_0.md`) uses `Project` in its long-term Chapter 03 sketch, whereas PF-002 explicitly defines `Universe` as the top-level container and `Story` as the narrative project within a `World`.

## Decision

1. **Dedicated `@narrative/domain` package with zero framework/storage dependencies.** All entities, value objects, lifecycle rules, hierarchy validators, reference checks, and `DomainError` live in `packages/domain`.
2. **Runtime-neutral domain primitives.** Entity IDs are UUIDv7 strings generated via `globalThis.crypto.getRandomValues` instead of `node:crypto`. Timestamps use an injectable `Clock` interface returning ISO-8601 strings.
3. **Zero-dependency `@narrative/domain/values` subpath export.** Pure enumerations and validation limits (`ENTITY_TYPES`, `LOCATION_TYPES`, `RELATIONSHIP_TYPES`, `STORY_STATUSES`, `SESSION_STATUSES`, `ENTITY_ID_PATTERN`, size caps) are exported via `@narrative/domain/values` so `@narrative/contracts` reuses the single source of truth without pulling domain logic into client bundles.
4. **Separate transport DTOs in `@narrative/contracts`.** Zod schemas validate HTTP payloads and responses independently of persistence models and expose standard `{ error: { code, message, details?, requestId } }` error envelopes.
5. **Align `Universe` + `Story` intentionally.** `Universe` serves as the multi-world container in PF-002, and `Story` represents a narrative project associated with a `World` (distinct from `Session`). A future `Project` workspace entity can wrap or reference `Universe`/`Story` without breaking existing PF-002 tables or contracts.
6. **Keep PF-002 strictly scoped.** AI agents, simulation scheduling, memory retrieval, vector indexing, real-time multiplayer, synchronization, and authentication remain excluded from this phase.

## Consequences

- Domain unit tests execute in milliseconds with zero database or HTTP server overhead.
- Client applications (`web`, `desktop`, `mobile`) continue building cleanly while sharing exact domain enumerations through `@narrative/contracts`.
- Future simulation and AI packages can depend on `@narrative/domain` and `@narrative/storage` ports without coupling to Fastify or React.
