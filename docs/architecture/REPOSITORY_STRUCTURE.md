# Repository Structure

This monorepo is managed with pnpm workspaces (`apps/*`, `packages/*`) and Turborepo. Everything needed for the foundation lives under this root; the current local checkout additionally keeps this project in a `narrative-platform/` folder inside a larger Git repository.

## Tree

```
narrative-platform/
├── .editorconfig
├── .github/
│   └── workflows/
│       └── ci.yml                  # Quality matrix, Playwright E2E, desktop packaging
├── .gitignore
├── .prettierignore
├── README.md
├── package.json                    # Root scripts, pinned tooling, packageManager
├── pnpm-lock.yaml                  # Reproducible dependency lockfile (committed)
├── pnpm-workspace.yaml             # Workspace globs + approved install scripts (esbuild)
├── prettier.config.mjs             # Re-exports shared Prettier config
├── turbo.json                      # Task graph and outputs
├── tsconfig.base.json              # Root TS options extending shared strict preset
├── apps/
│   ├── server/                     # @narrative/server — Fastify backend
│   │   ├── .env.example
│   │   ├── eslint.config.mjs
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── app.ts              # buildApp(): plugins, routes, error/not-found handlers
│   │   │   ├── config.ts           # Zod env schema + loadServerConfig()
│   │   │   ├── index.ts            # Process entrypoint, graceful shutdown
│   │   │   └── version.ts          # Version from package.json
│   │   ├── tests/
│   │   │   ├── app.test.ts         # Endpoint, CORS, request-id, error-handler tests
│   │   │   ├── env.test.ts         # Invalid/missing environment tests
│   │   │   └── integration.test.ts # Real TCP socket + shared API client
│   │   ├── tsconfig.json
│   │   └── tsconfig.test.json
│   ├── web/                        # @narrative/web — React + Vite web client
│   │   ├── .env.e2e                # Committed E2E build env (points at port 3100)
│   │   ├── .env.example
│   │   ├── e2e/foundation.spec.ts  # Playwright tests (success + failure/retry)
│   │   ├── eslint.config.mjs
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── playwright.config.ts    # Starts built server + vite preview
│   │   ├── src/
│   │   │   ├── api.ts              # bootstrapWebApi()
│   │   │   ├── App.tsx
│   │   │   ├── config.ts           # resolveWebConfig()
│   │   │   ├── main.tsx
│   │   │   ├── styles.css
│   │   │   ├── vite-env.d.ts
│   │   │   ├── components/         # ConnectionBadge, ErrorPanel
│   │   │   ├── hooks/              # useBackendConnection, useHashRoute
│   │   │   └── views/              # OverviewView, SystemView
│   │   ├── tests/config.test.ts
│   │   ├── tsconfig.json
│   │   ├── tsconfig.node.json
│   │   ├── tsconfig.test.json
│   │   └── vite.config.ts
│   ├── desktop/                    # @narrative/desktop — Electron + React client
│   │   ├── .env.example
│   │   ├── electron-builder.yml    # App id, files, NSIS/AppImage/DMG targets
│   │   ├── electron.vite.config.ts # Main, preload and renderer builds
│   │   ├── eslint.config.mjs
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── main/index.ts       # Window hardening, IPC handlers, API client
│   │   │   ├── preload/index.ts    # contextBridge -> window.narrativeDesktop
│   │   │   └── renderer/
│   │   │       ├── index.html      # Strict CSP
│   │   │       └── src/            # App, components, hooks, views, styles, env.d.ts
│   │   ├── tsconfig.node.json
│   │   └── tsconfig.web.json
│   └── mobile/                     # @narrative/mobile — Expo + React Native client
│       ├── .env.example
│       ├── App.tsx                 # Tabs, header, config error handling
│       ├── app.json                # Expo app config (Android/iOS identifiers)
│       ├── env.d.ts                # EXPO_PUBLIC_* process.env typing
│       ├── eslint.config.mjs
│       ├── index.ts                # registerRootComponent(App)
│       ├── metro.config.js         # Monorepo watchFolders/nodeModulesPaths
│       ├── package.json
│       ├── src/
│       │   ├── theme.ts
│       │   ├── api/client.ts
│       │   ├── components/         # ConnectionBadge, ErrorPanel
│       │   ├── config/             # resolve-config.ts (pure), index.ts (Expo wiring)
│       │   ├── hooks/              # useBackendConnection
│       │   └── screens/            # OverviewScreen, SystemScreen
│       ├── tests/resolve-config.test.ts
│       ├── tsconfig.json
│       └── tsconfig.test.json
├── packages/
│   ├── contracts/                  # @narrative/contracts — shared types + Zod schemas
│   │   ├── src/{constants,common,health,errors,runtime,configuration,desktop-ipc,index}.ts
│   │   ├── tests/{health,errors,contracts}.test.ts
│   │   ├── eslint.config.mjs, package.json, tsconfig.json, tsconfig.test.json
│   ├── shared/                     # @narrative/shared — API client, errors, URL helpers
│   │   ├── src/{api-client,errors,url,index}.ts
│   │   ├── tests/api-client.test.ts
│   │   └── (config files)
│   ├── config/                     # @narrative/config — build/env tooling presets
│   │   ├── eslint/index.mjs        # createConfig/nodeConfig/reactConfig
│   │   ├── prettier/index.mjs
│   │   ├── src/{env,index}.ts      # parseEnvironment + EnvironmentValidationError
│   │   ├── tests/env.test.ts
│   │   ├── tsconfig/{strict,node,react}.json
│   │   └── (config files)
│   └── testing/                    # @narrative/testing — contract-valid fixtures
│       ├── src/{fixtures,index}.ts
│       ├── tests/fixtures.test.ts
│       └── (config files)
├── docs/
│   ├── architecture/{PROJECT_FOUNDATION,REPOSITORY_STRUCTURE}.md
│   ├── decisions/{ADR-001-MONOREPO,ADR-002-CROSS-PLATFORM,ADR-003-VERSIONS-AND-MODULES}.md
│   └── specifications/{PROJECT_FOUNDATION_SPEC,TECHNICAL_IMPLEMENTATION_SPEC_V1_0}.md
└── scripts/
    └── smoke-server.mjs            # Built-server smoke verification
```

## Workspace responsibilities

| Workspace                    | Name                           | Owns                                                                                                                             | May depend on                                                                                                               |
| ---------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `packages/domain`            | `@narrative/domain`            | Pure domain entities, value objects, invariants, lifecycle rules and domain errors                                               | zero runtime dependencies                                                                                                   |
| `packages/storage`           | `@narrative/storage`           | Repository ports, versioned migrations, Drizzle SQLite and PostgreSQL adapters                                                   | `domain` (`better-sqlite3`, `drizzle-orm`, `pg`)                                                                            |
| `packages/contracts`         | `@narrative/contracts`         | DTO/type/Zod contracts for HTTP, domain endpoints, errors, runtime, config, desktop IPC                                          | `domain/values`, `zod`                                                                                                      |
| `packages/config`            | `@narrative/config`            | Strict tsconfig presets, ESLint flat config factory, Prettier config, env parsing helpers                                        | third-party only (`zod` for env types)                                                                                      |
| `packages/shared`            | `@narrative/shared`            | `NarrativeApiClient`, `ApiClientError`, URL helpers                                                                              | `contracts`                                                                                                                 |
| `packages/testing`           | `@narrative/testing`           | Deterministic contract-valid fixtures (`createHealthResponseFixture`, …)                                                         | `contracts`                                                                                                                 |
| `packages/core-runtime`      | `@narrative/core-runtime`      | Runtime-generic kernel: `RuntimeError`, validation, execution context, tracker/limits, staged pipeline, service registry         | `domain`                                                                                                                    |
| `packages/event-system`      | `@narrative/event-system`      | `TransactionalEventRecorder`, `EventPublisher` port, `InMemoryEventPublisher`, event history helpers                             | `domain`, `core-runtime` (`@electric-sql/pglite` dev only)                                                                  |
| `packages/narrative-runtime` | `@narrative/narrative-runtime` | Session lifecycle, interaction pipeline/registry, `character.move`, control modes, runtime coordinator, recovery, service wiring | `core-runtime`, `domain`, `event-system`, `storage`                                                                         |
| `apps/server`                | `@narrative/server`            | Fastify app, env validation, domain/runtime/health routes, error mapping, logging, entrypoint                                    | `contracts`, `config`, `domain`, `storage`, `core-runtime`, `event-system`, `narrative-runtime` (+ dev `shared`, `testing`) |
| `apps/web`                   | `@narrative/web`               | Browser React UI, Vite config, web env resolver, Playwright E2E                                                                  | `contracts`, `shared`, `config` (dev)                                                                                       |
| `apps/desktop`               | `@narrative/desktop`           | Electron main/preload/renderer, IPC integration, packaging config                                                                | `contracts`, `shared`, `config`                                                                                             |
| `apps/mobile`                | `@narrative/mobile`            | Expo/React Native UI, platform-aware config resolver, Metro config                                                               | `contracts`, `shared`, `config` (dev)                                                                                       |

No package imports from an app, and packages never import each other in a cycle. The lint/type/test/build graph respects `^build` so dependency outputs exist before dependents are checked.

PF-003 runtime modules:

- `packages/core-runtime/src/{errors,validation,context,command,services,lifecycle,pipeline,kernel,index}.ts`
- `packages/event-system/src/{event-contract,recorder,publication,history,index}.ts`
- `packages/narrative-runtime/src/{types,session-context,control-modes,interaction-handler,interaction-registry,lifecycle,recovery,tokens,runtime,index}.ts`, `src/interactions/character-move.ts`
- `apps/server/src/routes/runtime.ts` (runtime HTTP routes; `apps/server/src/app.ts` composes runtime over storage)
- Docs: `docs/architecture/RUNTIME_ARCHITECTURE.md`, `docs/decisions/ADR-009` through `ADR-016`.

## Outputs and generated artifacts

All generated paths are git-ignored (see `.gitignore`):

- `packages/*/dist` and `apps/server/dist` — compiled JS, declarations, source maps
- `apps/web/dist`, `apps/web/playwright-report`, `apps/web/test-results`
- `apps/desktop/out`, `apps/desktop/release`
- `apps/mobile/dist`, `apps/mobile/.expo`
- `.turbo`, `node_modules`, coverage directories
- local `.env` files (`.env.example` and `apps/web/.env.e2e` are committed intentionally)

## Tooling configuration

- **pnpm workspace** (`pnpm-workspace.yaml`): includes `apps/*` and `packages/*`; `onlyBuiltDependencies` explicitly permits install scripts for `esbuild`, keeping installs deterministic under pnpm 10 defaults. The root `postinstall` script runs Electron's `install.js` (exposed by Electron 45 as the `install-electron` binary rather than a dependency lifecycle hook) to download/extract the Electron runtime when missing; it is idempotent and verified by `pnpm install --frozen-lockfile`.
- **Turborepo** (`turbo.json`): `build`, `typecheck` and `test` depend on `^build`; `build` outputs `dist/**` and `out/**`; `lint` has no cache outputs; `test:integration` and `test:e2e` are uncached; `dev` is persistent and uncached; `clean` is uncached.
- **Strict TypeScript presets** (`packages/config/tsconfig/`):
  - `strict.json`: `strict`, `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `useUnknownInCatchVariables`, `forceConsistentCasingInFileNames`.
  - Root `tsconfig.base.json`: ES2022 target, ESNext modules with Bundler resolution, `verbatimModuleSyntax`, `isolatedModules`, `esModuleInterop`, `resolveJsonModule`, `skipLibCheck`, `noEmitOnError`.
  - `node.json`: NodeNext modules/resolution + Node types for Node libraries/apps.
  - `react.json`: DOM libs, `react-jsx`, `useDefineForClassFields`.
- **ESLint** (`packages/config/eslint/index.mjs`): flat config built from `@eslint/js`, `typescript-eslint` recommended, custom rules (`consistent-type-imports`, unused vars ignoring `_`, no explicit `any`, `eqeqeq`), optional React Hooks rules, Prettier conflict disabling, and common ignores. Each workspace's `eslint.config.mjs` calls the shared factory (`nodeConfig` or `reactConfig`); mobile extends it to declare the `__DEV__` global used by Metro.
- **Prettier** (`packages/config/prettier/index.mjs`): shared formatting options re-exported by the root config.

## Root-level wrapper in the parent repository

When this folder is nested inside another Git repository, GitHub Actions still only reads `.github/workflows/*.yml` at that outer root. The outer repository therefore contains `.github/workflows/narrative-platform-ci.yml`, which mirrors `narrative-platform/.github/workflows/ci.yml` with `defaults.run.working-directory: narrative-platform`, `package_json_file: narrative-platform/package.json`, lockfile cache path `narrative-platform/pnpm-lock.yaml`, and `paths` filters limited to `narrative-platform/**`. Keep both files in sync; if this directory becomes its own repository, the inner workflow is sufficient and the wrapper can be deleted.
