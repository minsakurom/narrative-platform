# ADR-001: Monorepo with pnpm Workspaces and Turborepo

- Status: Accepted
- Date: 2026-12-24
- Deciders: Narrative Platform engineering

## Context

Narrative Platform needs a backend API, three client applications (web, desktop, mobile), shared TypeScript contracts, shared runtime code, build/test tooling and documentation. These parts must stay compatible while evolving independently, remain buildable/testable from one root, and avoid duplicated DTOs or divergent configuration. The long-term architecture (Technical Implementation Specification v1.0) anticipates additional domain packages (engine, data, AI/memory) that will be consumed by the backend and possibly clients.

The foundation also has to be approachable: one install, one lint/typecheck/test/build graph, clear ownership per folder, and no circular dependencies.

## Decision

Use a **single TypeScript monorepo** managed by **pnpm workspaces** and **Turborepo**:

- Workspace globs: `apps/*` and `packages/*`.
- `apps/` contains deployable/executable surfaces: `server` (Fastify), `web` (React + Vite), `desktop` (Electron + React), `mobile` (Expo + React Native).
- `packages/` contains reusable libraries and tooling:
  - `contracts`: TypeScript types + Zod schemas for every shared boundary;
  - `shared`: runtime-agnostic `NarrativeApiClient`, error model and URL helpers;
  - `config`: strict tsconfig presets, ESLint flat config factory, Prettier config, environment parsing helper;
  - `testing`: deterministic contract-valid fixtures and future test utilities.
- Dependency direction is acyclic: `contracts`/`config` at the bottom, `shared`/`testing` above `contracts`, apps on top. Packages never import apps; apps share code only through packages.
- Every workspace is built to its own `dist/` (or `out/` for Electron) with an explicit `exports`/`main`/`types` map. Internal packages are consumed as built workspace packages (`workspace:*`), not via TypeScript path aliases into source.
- Turborepo encodes the task graph:
  - `build` depends on `^build`, outputs `dist/**` and `out/**`;
  - `typecheck` and `test` depend on `^build` so declarations exist;
  - `lint` is independent;
  - `test:integration` and `test:e2e` are uncached;
  - `dev` is persistent and uncached;
  - `clean` is uncached.
- Root scripts provide the canonical commands: `install`, `lint`, `typecheck`, `test`, `build`, `dev`, `dev:server`, `dev:web`, `dev:desktop`, `dev:mobile`, plus helper scripts (`build:packages`, `test:integration`, `test:e2e`, `smoke:server`, `package:desktop:dir`, `format`, `format:check`, `clean`).
- Electron 45 no longer declares a dependency lifecycle hook in its own `package.json`; its binary download is the `install-electron` script (`install.js`). The root `postinstall` script runs that file (`node apps/desktop/node_modules/electron/install.js`, a no-op when already installed) so `pnpm install` always yields a runnable Electron binary regardless of pnpm's script restrictions. `pnpm-workspace.yaml` keeps `onlyBuiltDependencies: [esbuild]` for pnpm 10's install-script allow-list; the package manager version is pinned with `packageManager: "pnpm@10.12.1"` plus a committed lockfile.
- The repository is delivered as a self-contained folder. Because the current Git checkout nests it under `narrative-platform/` within a larger repository, an outer workflow mirrors the inner CI with path filters and `working-directory: narrative-platform`; if the folder becomes its own repository the inner `.github/workflows/ci.yml` is used directly.

## Alternatives considered

1. **Separate repositories per app/package.** Rejected: contract drift, coordinated versioning overhead and duplicated tooling are too costly for a product whose clients must stay aligned with shared contracts and rapid foundation changes.
2. **Single package with folders (no workspaces).** Rejected: cannot enforce dependency boundaries, cannot build/tests per workspace with Turborepo caching, and bundlers would accidentally pull in platform-specific code.
3. **npm or Yarn workspaces.** Rejected in favor of pnpm: stricter dependency isolation (good for catching undeclared dependencies), fast content-addressed store, strong workspace protocol, and first-class Turborepo support. npm's install was also unreliable in the delivery environment, whereas pnpm was installed via Corepack.
4. **Nx instead of Turborepo.** Nx offers more generators and plugins but adds heavier configuration and concepts than needed for a foundation. Turborepo has a minimal JSON task graph and caches builds/tests well at this scale.
5. **Consume workspace packages from source via path aliases.** Rejected: it blurs package boundaries, complicates NodeNext/Electron/Expo resolution, and can hide missing build configuration. Building each package to `dist` verifies the public package surface as consumers see it.

## Consequences

Positive:

- One install and one command surface for all platforms; CI and local flows match.
- Contracts cannot drift between server and clients: all import the same package.
- Turborepo builds only what changed and runs tasks in parallel with clear dependency ordering.
- New domain packages (engine/data/AI) can be added under `packages/` following the same rules.

Trade-offs and obligations:

- Because packages are consumed as built output, changing `contracts`/`shared` requires rebuilding them before dependent typecheck/tests; the Turborepo `^build` dependency automates this for `pnpm typecheck`, `pnpm test` and `pnpm build`, while root `dev:*` scripts run `build:packages` first.
- Root scripts that start apps need the packages built; `pnpm dev:*` handles this, direct workspace scripts assume outputs exist.
- pnpm strictness requires declaring every dependency per workspace (including dev-only test dependencies such as `@narrative/shared` in the server for integration tests).
- The nested-folder delivery temporarily requires two CI files (inner canonical, outer wrapper); they must be kept in sync while nested.
- Turborepo task configuration must be updated when new task names or output locations are introduced.
