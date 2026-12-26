# ADR-003: Dependency Versions, TypeScript Baseline and Module Strategy

- Status: Accepted
- Date: 2026-12-24
- Deciders: Narrative Platform engineering
- Related: ADR-001 (monorepo), ADR-002 (cross-platform)

## Context

The foundation must use current, mutually compatible stable versions, install reproducibly and stay maintainable. During implementation (registry state as of December 2026) the following constraints were observed:

- The latest TypeScript release on the registry was 7.1.2, while `typescript-eslint@8.77.0` declares a peer range of `typescript >=4.8.4 <6.1.0`. Using TypeScript 7 would break typed linting/peer resolution.
- Node.js 24.14.0 was the local runtime; Node 22.12+ is the current LTS-supported floor.
- Expo SDK 58 uses React 19.3 and React Native 0.88, with TypeScript `~6.0.3` in its official TypeScript template.
- Web/desktop use React 19 with Vite 8; Electron 45 bundles its own Node/Chromium versions; electron-vite builds main/preload as CommonJS by default when the package is not ESM.
- pnpm 10 disables dependency install scripts unless explicitly approved.

## Decision

1. **Pin exact versions** (no `^`/`~` in workspace `package.json` files) for all direct dependencies and devDependencies. Record the resolved tree in a committed `pnpm-lock.yaml`. Pin `packageManager: "pnpm@10.12.1"`.
2. **TypeScript 6.0.3 (exact)** across all workspaces, chosen instead of 7.x until `typescript-eslint` supports it. This keeps typed ESLint working without `--force` peer overrides.
3. **Node.js engine `>=22.12.0`**; CI runs Node 24. Server code uses Node 22+ built-ins (`process.loadEnvFile`, built-in `fetch`, `node:test`-independent tooling). Development/test dependencies target `@types/node` 24.
4. **Strict compiler baseline in `@narrative/config`:**
   - `strict`, `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `useUnknownInCatchVariables`, `forceConsistentCasingInFileNames`.
   - Root base: ES2022 target/lib, `module: ESNext`, `moduleResolution: Bundler`, `verbatimModuleSyntax`, `isolatedModules`, `resolveJsonModule`, `skipLibCheck`, `noEmitOnError`.
   - Node preset: `NodeNext` modules/resolution; React preset: DOM libs, `react-jsx`, `useDefineForClassFields`.
   - Workspaces never disable strict flags. Tests have separate `tsconfig.test.json` with `noEmit` including test sources.
5. **Module strategy:**
   - All workspace libraries (`config`, `contracts`, `shared`, `testing`) and the server are `"type": "module"` ESM, compiled by `tsc` under `NodeNext` with explicit `.js` extensions on relative imports. Package exports map `types` → `dist/index.d.ts`, `import` → `dist/index.js`.
   - Web and mobile are bundled by Vite and Metro respectively; they consume ESM source/types from workspace packages' built `dist`.
   - Desktop's package remains CommonJS (no `"type": "module"`) because electron-vite outputs CJS for the main and preload processes by default and Electron entrypoints are loaded as CJS. Workspace packages are bundled into the main process via `externalizeDepsPlugin({ exclude: ["@narrative/contracts", "@narrative/shared"] })`, avoiding ESM `require` failures and letting electron-builder package only `out/**`.
6. **Selected major versions** (pinned exact versions live in the manifests):

   | Concern           | Choice                                                                                                                                           | Notes                                                                                               |
   | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
   | Task runner       | Turborepo 2.11.x                                                                                                                                 | Minimal task graph, caching                                                                         |
   | Backend framework | Fastify 5.12.x + `@fastify/cors` 11                                                                                                              | Native TS types, Pino logger, plugin ecosystem                                                      |
   | Validation        | Zod 4.6.x                                                                                                                                        | Shared contracts, env parsing, IPC results                                                          |
   | Web UI            | React 19.3.x + React DOM 19.3.x, Vite 8.4.x, `@vitejs/plugin-react` 6.4.x                                                                        | Matches current ecosystem; Vite 8 requires Node 20.19+/22.12+                                       |
   | Desktop           | Electron 45.8.x, electron-vite 6.0.x, electron-builder 26.18.x                                                                                   | Current stable trio; React 19.3.x renderer                                                          |
   | Mobile            | Expo 58.1.x, React Native 0.88.x, React/React DOM 19.3.1, `expo-constants` 58.0.16, `expo-status-bar` 58.0.6                                     | Aligned with Expo SDK 58 template; React DOM is pinned to match React for workspace peer resolution |
   | Testing           | Vitest 5.1.x (unit/integration), Playwright 1.66.x (E2E)                                                                                         | Vitest reuses Vite transform; Playwright uses real Chromium                                         |
   | Lint/format       | ESLint 10.17.x, `@eslint/js` 10, `typescript-eslint` 8.77.x, `eslint-config-prettier` 10.2.x, `eslint-plugin-react-hooks` 7.1.x, Prettier 3.10.x | Flat config in a shared package                                                                     |
   | Env loading       | `tsx` 4.23.x (server dev watch)                                                                                                                  | No nodemon/ts-node                                                                                  |

7. **Minimal dependency policy:** no state-management library, router, CSS framework, HTTP library, database or logging library beyond what Fastify/Electron/Expo provide. React apps use native `fetch` via the shared client and hash/local navigation. Utility packages are added only when a concrete requirement justifies them.

## Alternatives considered

- **TypeScript 7.1.2 (latest).** Rejected for now: outside `typescript-eslint` 8.77's supported peer range. Revisit when the lint stack supports TS 7; the shared presets should make the upgrade straightforward.
- **Semver ranges (`^`) for app dependencies.** Rejected: exact pins plus a lockfile make local and CI installs bit-for-bit reproducible and keep the foundation from drifting unexpectedly. Updates are deliberate.
- **Node 20 support.** Rejected: Node 20 is past end-of-life; Vite 8 requires Node 20.19+ or 22.12+, and Node 22+ LTS simplifies server runtime usage.
- **Full ESM desktop package.** Would require ESM preload (`.mjs`) and careful Electron/CJS interop; electron-vite defaults and Electron preload sandbox behavior are simplest and safest as CJS. The renderer is ESM-bundled regardless.
- **Project references / composite TS builds instead of package-level build + `exports`.** Rejected for simplicity: package builds through Turborepo already guarantee ordering, and `exports` maps validate the real consumed surface.
- **ts-node/ts-node-dev for server development.** `tsx` is faster, ESM-native and needs no loader configuration.

## Consequences

Positive:

- `pnpm install --frozen-lockfile` is deterministic; no peer conflicts from TypeScript 7.
- Strict compiler flags apply uniformly through presets; no per-workspace weakening.
- Generated packages expose real `.d.ts` + ESM outputs that hidden downstream consumers (Electron bundler, Expo Metro, Node) can resolve and verify.
- Minimal dependency surface reduces audit/maintenance load and keeps the foundation focused.

Trade-offs and obligations:

- Exact pins mean security/feature updates require explicit edits and lockfile refresh; a future automated update workflow (Renovate/Dependabot) can batch them.
- TypeScript 6 keeps the project one major behind the newest compiler until tooling catches up; the exact version and reason must be revisited periodically.
- Desktop workspace dependencies in `devDependencies` rely on bundling; adding non-bundled runtime deps requires reviewing `electron-builder` `files`/dependencies accordingly.
- Expo/Metro monorepo resolution relies on the custom `metro.config.js` (`watchFolders`, `nodeModulesPaths`) and imported workspace packages being built before Expo starts (`pnpm dev:mobile` runs `build:packages` first).
- pnpm install-script approval list in `pnpm-workspace.yaml` must be extended if a future dependency legitimately needs a postinstall build; the root `postinstall` currently invokes Electron's `install.js` explicitly because Electron 45 publishes it as the `install-electron` bin instead of a dependency lifecycle script.
