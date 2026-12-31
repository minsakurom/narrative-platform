# Setup and Local Development

This guide covers running Narrative Platform locally, configuring storage and AI providers,
and running the verification suite. All commands are run from the `narrative-platform/`
directory unless stated otherwise.

## Requirements

- **Node.js >= 22.12.0** (CI uses Node 24; Node 22.12+ is supported).
- **pnpm 10.12.1** via Corepack:
  ```bash
  corepack enable
  corepack prepare pnpm@10.12.1 --activate
  ```
- Git.
- Optional: desktop packaging needs the Electron binary downloaded by `pnpm install`;
  mobile native builds need Android Studio/SDK or Xcode/CocoaPods. Web and server development
  do not require those SDKs.

## Install and build

```bash
pnpm install
pnpm build:packages   # builds shared packages required by server/web/clients
```

Full build and verification commands:

```bash
pnpm typecheck
pnpm lint
pnpm test             # all workspaces (web, server, packages)
pnpm test:api         # server API + socket integration suites
pnpm test:db          # storage SQLite + embedded PGlite suites
pnpm build            # all workspaces (server, web, desktop, mobile export)
```

If Playwright e2e is needed:

```bash
pnpm --filter @narrative/web exec playwright install chromium
pnpm test:e2e
```

## Server configuration

Copy the example environment file and edit as needed:

```bash
cp apps/server/.env.example apps/server/.env
```

`.env` files are git-ignored. Existing process environment variables take precedence over the
file. The server loads `apps/server/.env` with `process.loadEnvFile()` when present.

| Variable                | Default                     | Rules / notes                                                                               |
| ----------------------- | --------------------------- | ------------------------------------------------------------------------------------------- |
| `NODE_ENV`              | `development`               | `development`, `test` or `production`                                                       |
| `HOST`                  | `127.0.0.1`                 | Non-empty bind address                                                                      |
| `PORT`                  | `3000`                      | Integer 1-65535                                                                             |
| `LOG_LEVEL`             | `info`                      | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`                                |
| `CORS_ORIGINS`          | empty                       | Comma-separated bare `http(s)` origins, or `*`. Empty disables cross-origin browser access. |
| `STORAGE_DRIVER`        | `sqlite`                    | `sqlite` or `postgresql`                                                                    |
| `SQLITE_PATH`           | `./data/narrative.db`       | SQLite file path or `:memory:` (SQLite driver only)                                         |
| `DATABASE_URL`          | unset                       | `postgresql://` or `postgres://` URL; required when `STORAGE_DRIVER=postgresql`             |
| `NARRATIVE_AI_API_KEY`  | unset                       | Optional server-side AI fallback key                                                        |
| `NARRATIVE_AI_BASE_URL` | `https://api.openai.com/v1` | Optional fallback base URL; `http(s)` without embedded credentials                          |
| `NARRATIVE_AI_MODEL`    | unset                       | Optional fallback model (1-200 chars)                                                       |

Invalid configuration fails fast with a list of every invalid variable.

### Storage and migrations

SQLite is the default and creates `./data/narrative.db` if needed. Both SQLite and PostgreSQL
apply pending migrations automatically when the server opens storage (`0005_ai_providers` adds
`ai_providers`; `0006_chat_memory_and_generations` adds `ai_generations`, `narrative_memories`, and
2.1 provider capability/parameter columns; `0007_narrative_continuities_and_inheritance` adds
`narrative_continuities`, `memory_inheritances` and `continuity_migration_review`, backfills one
main continuity per world, attaches legacy conversations/memories/proposals to it with documented
decisions, and records legacy review indicators without reclassifying conversations). No separate
migration command is required. See `CONTINUITY-MIGRATION.md` for details.

For PostgreSQL:

```bash
STORAGE_DRIVER=postgresql \
DATABASE_URL=postgresql://narrative:narrative@127.0.0.1:5432/narrative \
pnpm --filter @narrative/server dev
```

The PostgreSQL adapter has embedded PGlite test coverage, but a real PostgreSQL server was
not available for runtime verification in the environment where 2.0 was implemented. Verify
against your PostgreSQL instance before relying on it in production.

Note: the default SQLite path `./data/narrative.db` is relative to the server process
working directory (`apps/server` when started with `pnpm --filter @narrative/server ...`).

## Running the app

Terminal 1 - backend on `http://127.0.0.1:3000`:

```bash
pnpm dev:server
```

Terminal 2 - web app on `http://127.0.0.1:5173`:

```bash
pnpm dev:web
```

In development the web app calls the same origin and Vite proxies `/health` and `/api` to
`NARRATIVE_DEV_API_TARGET` (default `http://127.0.0.1:3000`).

Verify the backend directly:

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/v1/system/info
```

Other clients:

```bash
pnpm dev:desktop
pnpm dev:mobile
```

### Web build configuration

Copy `apps/web/.env.example` to `apps/web/.env` if you need overrides:

| Variable              | Default     | Purpose                                                |
| --------------------- | ----------- | ------------------------------------------------------ |
| `VITE_API_BASE_URL`   | same origin | Public backend origin baked into the production bundle |
| `VITE_API_TIMEOUT_MS` | `10000`     | Request timeout in milliseconds (100-120000)           |

For a production web build served from a different origin than the API, set
`VITE_API_BASE_URL` and add the web origin to the server's `CORS_ORIGINS`.

## Using the web app

After both processes start, open `http://127.0.0.1:5173`. The default interface language is
Spanish; English can be selected in Settings. Default palette is the dark violet `obsidian`
preset, with `basalt`, `umber` and `tide` alternatives.

Top-level environments:

1. **Inicio** - orientation, workspace entry cards and AI engine status.
2. **Estudio** - construct universes, worlds, stories, characters, locations and view
   conversations. Character forms accept an optional portrait URL stored in character
   `metadata.portraitUrl`.
3. **Personajes** - visual character catalog with portrait or monogram fallback, name,
   summary, state, world and context. Selecting a card opens chat interaction directly;
   **Inspeccionar** shows stored fields without leaving the catalog.
4. **Observatorio** - interactive relationship graph (characters and locations only; select,
   zoom, reset, drag to pan, inspect/edit/archive saved relationships) and a timeline with
   previous/next real-event navigation and event inspector.
5. **Archivo** - library catalog with a preservation snapshot and JSON export of the records
   actually loaded in the view, current version numbers (no revision history exists),
   immutable event history and session recovery console.
6. **Configuración** - appearance/palette, per-environment density (Estudio, Personajes,
   Observatorio, Archivo), AI providers, navigation rail style, workspace behavior,
   accessibility and component reference.

## Enabling AI replies

Manual roleplay chat works without AI.

### Option A - stored provider in Settings (recommended)

1. Start server and web app.
2. Go to `Configuración > Proveedores de IA` (`#/settings/ai`).
3. **Añadir proveedor**, choose type (`OpenAI`, `OpenAI-compatible` or `Ollama`), base URL,
   optional API key, model, temperature and optional max tokens.
4. Save. Discovery and connection tests only run against saved providers.
5. Use **Descubrir modelos** to query the saved provider's `/models` endpoint, then select a
   discovered model or type one manually.
6. Use **Probar conexión** (or the card's **Probar conexión**) to check connectivity. Errors
   are sanitized; the key is never shown again.
7. **Activar** to make the provider answer replies. Only one stored provider is active.

For local Ollama, start Ollama and use type `Ollama` with base URL
`http://127.0.0.1:11434/v1` (its OpenAI-compatible endpoints). No API key is required.

### Option B - environment fallback

Set all of `NARRATIVE_AI_API_KEY`, `NARRATIVE_AI_MODEL` and optionally
`NARRATIVE_AI_BASE_URL` before starting the server. If any `NARRATIVE_AI_*` variable is set,
both the key and model are required. The fallback is used only when no stored provider is
active and is read-only in Settings.

See [AI-PROVIDERS.md](./AI-PROVIDERS.md), [CHAT-ENGINE.md](./CHAT-ENGINE.md) and
[NARRATIVE-MEMORY.md](./NARRATIVE-MEMORY.md) for API details, streaming protocol, memory
architecture, security properties and limitations.

## Character portrait URLs

Portrait URLs use the existing character `metadata.portraitUrl` convention; no schema change
is required. The UI renders only `http(s)://`, root-relative `/...` or base64
`data:image/(png|jpeg|webp|gif)` URLs. Anything else (including `javascript:`, protocol-relative
`//...`, SVG data URLs or invalid values) falls back to a generated monogram. No image
generation or bundled art exists; the visual reference image was not present in the
workspace.

## Archive preservation and limits

- Export is generated in the browser from the records currently loaded in the Archive library
  (first page, up to 100 records per collection) as a JSON snapshot. Collections with
  `hasMore=true` are marked partial; unloaded pages are not fetched for export.
- The export is not a database backup and contains no AI provider keys.
- There is no backend revision history, diff or rollback API; the Versions view shows current
  record versions only. Immutable events and the session recovery console remain available.

## Tests and verification notes

- `pnpm --filter @narrative/web test` runs web unit tests (design token guards, i18n parity,
  navigation/preferences, component rendering, character portrait helpers, AI provider form
  validation, preservation bundle).
- `pnpm --filter @narrative/server test` includes AI provider route tests with mocked provider
  HTTP calls (CRUD, redaction, activation/deletion, env fallback, model discovery/test,
  replies through stored provider) and Phase 2.2 continuity tests (main continuity uniqueness,
  isolation, memory policy, fork/snapshot inheritance, multilevel canon, context layers A–J).
- `pnpm test:db` runs storage/migration tests for SQLite and embedded PGlite.
- Design tests forbid raw color literals outside `styles/tokens.css` and disallow gradients,
  glows, `backdrop-filter`, `text-shadow` and raw purple keywords in component styles.

## Troubleshooting

- **Port already in use**: stop the existing process or set `PORT` (server) / run Vite with a
  different `--port`.
- **Web calls fail with CORS**: in development prefer the Vite proxy (leave
  `VITE_API_BASE_URL` unset). For cross-origin production builds set `CORS_ORIGINS` on the
  server.
- **AI reply button errors with `AI_NOT_CONFIGURED`**: no stored provider is active and no
  environment fallback is configured. Add and activate a provider, or set the env variables
  and restart.
- **Connection test fails for Ollama**: confirm Ollama is running and listening on the base
  URL, and that it is reachable from the server process (not just the browser). Test the
  `/v1/models` endpoint from the server host.
- **Stored provider changes not reflected**: the active provider is resolved per request;
  refresh the Settings list after external changes. If the active status id is absent from
  the list, the UI shows a reconciliation notice and refresh reconciles it.
- **Reset local data**: stop the server and remove the SQLite file at `SQLITE_PATH`
  (default `apps/server/data/narrative.db`). This permanently deletes local records.
