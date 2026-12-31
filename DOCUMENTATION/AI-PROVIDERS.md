# AI Providers

Narrative Platform uses a server-side AI provider registry for roleplay replies, plus an
optional environment-variable fallback. The browser never talks to an AI provider directly;
all requests to provider `/models` and `/chat/completions` endpoints are made by the backend.

Manual roleplay chat (writing messages yourself, editing/archiving records, reviewing canon
proposals) works without any AI provider configured. When no provider is active, requests to
generate an AI reply return a sanitized `503 SERVICE_UNAVAILABLE` error with
`details.reason = "AI_NOT_CONFIGURED"`; the platform never fabricates a reply.

## Provider types and defaults

| `providerType`      | Meaning                                                                     | Default `baseUrl`           |
| ------------------- | --------------------------------------------------------------------------- | --------------------------- |
| `openai`            | Official OpenAI API                                                         | `https://api.openai.com/v1` |
| `openai-compatible` | Any server implementing OpenAI-compatible `/models` and `/chat/completions` | `https://api.openai.com/v1` |
| `ollama`            | Local Ollama through its OpenAI-compatible `/v1` endpoints only             | `http://127.0.0.1:11434/v1` |

Ollama is supported **only** through its OpenAI-compatible `/v1` API (`/v1/models` and
`/v1/chat/completions`). The native Ollama `/api/*` endpoints are not used.

## Configuration fields and validation

| Field           | Required     | Rules                                                                                                                                                                                                                                  |
| --------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`          | Yes          | 1-120 characters after trimming                                                                                                                                                                                                        |
| `providerType`  | Yes          | `openai`, `openai-compatible` or `ollama`                                                                                                                                                                                              |
| `baseUrl`       | No on create | Defaults by type (see above). Must be an `http(s)` URL without embedded credentials, query string or fragment; trailing slashes are stripped. Changing `providerType` without providing `baseUrl` resets it to the new type's default. |
| `apiKey`        | No           | Optional on create; nullable. Trimmed; an empty string is normalized to `null`. Maximum 4096 characters. Never returned by the API.                                                                                                    |
| `model`         | Yes          | 1-200 characters after trimming                                                                                                                                                                                                        |
| `temperature`   | No           | Number from 0 to 2; default `0.7`                                                                                                                                                                                                      |
| `topP`          | No           | Number from 0 to 1, or `null` for provider default; omitted when unsupported                                                                                                                                                           |
| `maxTokens`     | No           | Integer from 64 to 32768, or `null` for no explicit limit; default `null`                                                                                                                                                              |
| `contextWindow` | No           | Integer from 256 to 10000000, or `null` to use default context budget (`8192`)                                                                                                                                                         |

Updates accept a partial set of fields plus the required `expectedVersion` for optimistic
concurrency. Omitting `apiKey` keeps the stored key; sending `apiKey: null` clears it. Other
fields not sent are preserved. A stale `expectedVersion` returns `409 CONFLICT`.

## Storage

Stored providers live in the `ai_providers` table (`0005_ai_providers`, extended in `0006_chat_memory_and_generations` with `top_p`, `context_window`, `capabilities_json`, `last_tested_at`, `last_test_status`, `last_test_message`, `last_test_latency_ms` and `discovered_models_json`) in both SQLite and PostgreSQL. Migrations run automatically when the server opens storage.

The API key is stored in that table as a server-side secret. The application does not encrypt
it at rest; protect database files, backups and database access accordingly. It is excluded
from all API DTOs, logs, error details and the Archive export.

## REST API

All routes are under `/api/v1/ai/providers` and return JSON.

| Method   | Route                        | Purpose                                                                                                                            | Success                                                 |
| -------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `GET`    | `/ai/providers`              | List stored providers and the active id                                                                                            | `200 { items, activeProviderId }`                       |
| `POST`   | `/ai/providers`              | Create a provider                                                                                                                  | `201 AiProviderDto`                                     |
| `GET`    | `/ai/providers/:id`          | Read one provider                                                                                                                  | `200 AiProviderDto`                                     |
| `PATCH`  | `/ai/providers/:id`          | Update fields with `expectedVersion`                                                                                               | `200 AiProviderDto`                                     |
| `DELETE` | `/ai/providers/:id`          | Delete a provider and its key                                                                                                      | `200 AiProviderDto` (deleted record, redacted)          |
| `POST`   | `/ai/providers/:id/activate` | Make this provider the sole active one                                                                                             | `200 AiProviderDto`                                     |
| `POST`   | `/ai/providers/:id/test`     | Test `/models` and optionally probe streaming/chat (`{ probeCapabilities?: boolean }`); persists last test result and capabilities | `200 { ok, models, message, latencyMs, capabilities? }` |
| `GET`    | `/ai/providers/:id/models`   | Discover available models and persist `discoveredModels`                                                                           | `200 { models }` or `503` sanitized error               |

`AiProviderDto` base fields: `id`, `name`, `providerType`, `baseUrl`, `hasApiKey`, `model`,
`temperature`, `maxTokens`, `isActive`, `createdAt`, `updatedAt`, `version`. Phase 2.1 adds optional
persisted fields when non-default/present: `topP`, `contextWindow`, `capabilities`, `lastTestedAt`,
`lastTestStatus`, `lastTestMessage`, `lastTestLatencyMs`, `discoveredModels`. There is no `apiKey`
field in any response.

### Activation semantics

- One stored provider can be active at a time.
- The first provider created becomes active only if no provider was already active. Later
  creations start inactive.
- `POST .../:id/activate` marks the target active and deactivates any other active provider.
- Deleting the active provider leaves **no** stored provider active (it does not promote
  another provider).
- The active stored provider is resolved per request, so changes take effect without restart.

### Per-request resolution and environment fallback

For each AI status request or reply generation, the server checks the active stored provider
first. If none is active, it falls back to server environment configuration:

- `NARRATIVE_AI_API_KEY`
- `NARRATIVE_AI_BASE_URL` (default `https://api.openai.com/v1`)
- `NARRATIVE_AI_MODEL`

If any `NARRATIVE_AI_*` variable is set, both `NARRATIVE_AI_API_KEY` and
`NARRATIVE_AI_MODEL` must be present or the server fails fast at startup. Environment
credentials are read-only in the UI. Activating a stored provider overrides the fallback;
deleting it makes the environment fallback apply again if configured.

`GET /api/v1/ai/status` has two shapes:

- Environment fallback: exactly `{ "configured": true, "provider": "openai-compatible",
"model": "<model>" }` (or `{ "configured": false, "provider": null, "model": null }`).
- Stored provider: `configured: true`, `provider` (`"openai-compatible"` or `"ollama"`),
  `model`, plus optional `providerId`, `providerName`, `providerType` and
  `source: "stored"` (environment fallback may also report `source: "environment"`).

No shape includes the API key.

## Reply generation and streaming

- `POST /api/v1/conversations/:id/replies`: builds the layered narrative prompt (`layers A-J`:
  character identity, universe, world, continuity, canon, story & scene, relationships, inherited
  memory, local & shared memory, recent history) and requests a non-streaming completion. The
  prompt budget uses the provider's `contextWindow` (default 8192) and respects the active
  continuity's memory/canon policies; pending canon proposals and memories of other continuities
  are never sent.
- `POST /api/v1/conversations/:id/replies/stream`: opens a `text/event-stream` SSE response, sends
  `stream: true` when `capabilities.streaming` is enabled (and falls back cleanly to non-streaming
  JSON without fabricating deltas when upstream returns JSON or rejects `stream: true` with HTTP
  `400`/`422`), and honors `AbortSignal` cancellation.

Outbound `/chat/completions` payloads only include `temperature`, `top_p` and `max_tokens` when
the corresponding capability flag is enabled and the parameter is configured. Proposals remain
pending until confirmed explicitly; no canon record changes from an AI reply alone.

## Model discovery, connection tests and capability probing

`GET .../:models` and `POST .../:test` use the **currently saved** provider record and its stored key.

- `GET .../:models`: queries `/models` (15s timeout), persists non-empty results in
  `discoveredModels` on the provider record, and returns `{ models }`.
- `POST .../:test`: validates `/models` and persists `lastTestedAt`, `lastTestStatus`,
  `lastTestMessage`, `lastTestLatencyMs` and discovered models. When `{ "probeCapabilities": true }`
  is sent, it also sends a minimal probe to `/chat/completions` with `stream: true` to determine
  whether real SSE chunks are supported (`capabilities.streaming`).

## Settings UI

`Configuración > Espacio de trabajo > Proveedores de IA` (`#/settings/ai`) displays active status,
configured providers, persisted capability badges, last test status, discovered models, `temperature`,
`topP`, `maxTokens` and `contextWindow` inputs (disabling parameters reported unsupported by probing),
and a **Sondear streaming y chat** action.

## Security properties

- API keys are write-only from the client's perspective: no DTO, list, read, update, stream event,
  narrative context inspection or generation record exposes the key.
- Upstream response bodies are not forwarded to clients; errors carry sanitized messages and codes.
- Fastify logger redacts `req.headers.authorization` and `req.headers.cookie`.
- Archive exports exclude stored provider tables and keys.
- Base URLs reject embedded credentials, query strings and fragments.

## Limitations (honest)

- Providers labeled `openai-compatible` do not guarantee universal compatibility; real support for
  SSE streaming or parameters (`top_p`, `temperature`, `max_tokens`) depends on the upstream server
  and should be checked via **Probe streaming & chat**.
- Ollama is supported exclusively via its `/v1` OpenAI-compatible endpoints, not native `/api/*`.
- Discovery and tests run on explicit user action (no periodic background polling).
- API keys are stored unencrypted in SQLite/PostgreSQL; filesystem and DB access controls protect them.
- Automated tests run against deterministic local/mocked HTTP fetch transports and SQLite/PGlite,
  not external OpenAI or Ollama servers.
