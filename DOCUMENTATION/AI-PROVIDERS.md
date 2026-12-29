# AI Providers

Narrative Platform uses a server-side AI provider registry for roleplay replies, plus an
optional environment-variable fallback. The browser never talks to an AI provider directly;
all requests to provider `/models` and `/chat/completions` endpoints are made by the backend.

Manual roleplay chat (writing messages yourself, editing/archiving records, reviewing canon
proposals) works without any AI provider configured. When no provider is active, requests to
generate an AI reply return a sanitized `503 SERVICE_UNAVAILABLE` error with
`details.reason = "AI_NOT_CONFIGURED"`; the platform never fabricates a reply.

## Provider types and defaults

| `providerType` | Meaning | Default `baseUrl` |
| --- | --- | --- |
| `openai` | Official OpenAI API | `https://api.openai.com/v1` |
| `openai-compatible` | Any server implementing OpenAI-compatible `/models` and `/chat/completions` | `https://api.openai.com/v1` |
| `ollama` | Local Ollama through its OpenAI-compatible `/v1` endpoints only | `http://127.0.0.1:11434/v1` |

Ollama is supported **only** through its OpenAI-compatible `/v1` API (`/v1/models` and
`/v1/chat/completions`). The native Ollama `/api/*` endpoints are not used.

## Configuration fields and validation

| Field | Required | Rules |
| --- | --- | --- |
| `name` | Yes | 1-120 characters after trimming |
| `providerType` | Yes | `openai`, `openai-compatible` or `ollama` |
| `baseUrl` | No on create | Defaults by type (see above). Must be an `http(s)` URL without embedded credentials, query string or fragment; trailing slashes are stripped. Changing `providerType` without providing `baseUrl` resets it to the new type's default. |
| `apiKey` | No | Optional on create; nullable. Trimmed; an empty string is normalized to `null`. Maximum 4096 characters. Never returned by the API. |
| `model` | Yes | 1-200 characters after trimming |
| `temperature` | No | Number from 0 to 2; default `0.7` |
| `maxTokens` | No | Integer from 64 to 32768, or `null` for no explicit limit; default `null` |

Updates accept a partial set of fields plus the required `expectedVersion` for optimistic
concurrency. Omitting `apiKey` keeps the stored key; sending `apiKey: null` clears it. Other
fields not sent are preserved. A stale `expectedVersion` returns `409 CONFLICT`.

## Storage

Stored providers live in the `ai_providers` table (migration `0005_ai_providers`) in both
SQLite and PostgreSQL. Migration runs automatically when the server opens storage.

The API key is stored in that table as a server-side secret. The application does not encrypt
it at rest; protect database files, backups and database access accordingly. It is excluded
from all API DTOs, logs, error details and the Archive export.

## REST API

All routes are under `/api/v1/ai/providers` and return JSON.

| Method | Route | Purpose | Success |
| --- | --- | --- | --- |
| `GET` | `/ai/providers` | List stored providers and the active id | `200 { items, activeProviderId }` |
| `POST` | `/ai/providers` | Create a provider | `201 AiProviderDto` |
| `GET` | `/ai/providers/:id` | Read one provider | `200 AiProviderDto` |
| `PATCH` | `/ai/providers/:id` | Update fields with `expectedVersion` | `200 AiProviderDto` |
| `DELETE` | `/ai/providers/:id` | Delete a provider and its key | `200 AiProviderDto` (deleted record, redacted) |
| `POST` | `/ai/providers/:id/activate` | Make this provider the sole active one | `200 AiProviderDto` |
| `POST` | `/ai/providers/:id/test` | Test connectivity using saved config | `200 { ok, models, message, latencyMs }` |
| `GET` | `/ai/providers/:id/models` | Discover available models | `200 { models }` or `503` sanitized error |

`AiProviderDto` fields: `id`, `name`, `providerType`, `baseUrl`, `hasApiKey`, `model`,
`temperature`, `maxTokens`, `isActive`, `createdAt`, `updatedAt`, `version`. There is no
`apiKey` field in any response.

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

## Reply generation

`POST /api/v1/conversations/:id/replies` builds a prompt from the stored conversation,
world, universe, character, story (if any) and messages, then sends a non-streaming
`POST {baseUrl}/chat/completions` request with:

- `Authorization: Bearer <apiKey>` only when a key is stored/present (Ollama and local
  compatible servers can run without a key),
- `model`, `temperature`, optional `max_tokens` when `maxTokens` is not `null`,
- a system prompt requiring a JSON reply payload with optional canon proposals.

The response is tolerantly parsed for JSON, then validated. Proposals remain pending until
the user explicitly confirms them; no canon record changes from an AI reply alone.

## Model discovery and connection tests

Both `GET .../:models` and `POST .../:test` query `GET {baseUrl}/models` using the
**currently saved** provider record and its stored key. Unsaved changes in the edit dialog
are not used.

- `GET .../:models`: returns sorted, de-duplicated model ids. Empty list returns
  `{ "models": [] }`. Upstream HTTP errors, unreachable hosts, timeouts and unreadable
  payloads return `503 SERVICE_UNAVAILABLE` with sanitized messages; upstream bodies are not
  forwarded. Discovery timeout is 15 seconds.
- `POST .../:test`: always returns `200` with `{ ok, models, message, latencyMs }`.
  `ok` is `true` when `/models` succeeds (including an empty list) and `false` on failure
  with `models: []` and a sanitized message. Reply generation timeout is 45 seconds.

## Settings UI

`Configuración > Espacio de trabajo > Proveedores de IA` (`#/settings/ai`) provides:

- Current AI status card showing active source (stored provider or environment fallback),
  provider/type and model, or an honest "not configured" state.
- Provider registry list with type, base URL, model, temperature, max tokens, key status
  (`Stored on server` / `Not required`), active badge, version and per-card actions:
  activate, test connection, edit, delete.
- Add/edit dialog with provider type, base URL (defaults per type, changed when type changes
  and URL is still empty or a default), optional write-only API key, remove stored key
  toggle, manual model, temperature, optional max tokens, and model discovery from the saved
  provider. Discovered models can be selected to fill the model field; the input remains
  editable for manual entry.
- Delete confirmation explaining that deleting an active provider removes AI until another
  provider is activated or the environment fallback applies.
- Client-side validation mirrors server rules (name, http(s) URL without credentials/query/
  fragment, model required, temperature 0-2, max tokens 64-32768 or blank).
- All actions show loading states and surface server errors inline/toasts.

Discovery/test controls in the edit dialog are disabled until the provider has been saved at
least once.

## Security properties

- API keys are write-only from the client's perspective: no DTO, list, read, update or
  delete response contains the key; responses expose only `hasApiKey`.
- Upstream provider response bodies and status details are not forwarded to clients; errors
  carry a sanitized message and (for reply/upstream failures) a status code where relevant.
- Fastify logger redacts `req.headers.authorization` and `req.headers.cookie`. Application
  code does not log provider keys.
- Archive exports include stored record data (`metadata`, descriptions, etc.) but not the
  `ai_providers` table or any provider keys.
- Base URLs reject embedded credentials, query strings and fragments.

## Limitations (honest)

- No streaming replies; `/chat/completions` is non-streaming.
- No automatic background health checks or periodic model refresh; discovery/test are explicit
  user actions.
- API keys are not encrypted at rest by the application (see Storage).
- Tests use mocked provider HTTP transports and do not contact real OpenAI or a real Ollama
  server. Real provider connectivity depends on your network and credentials; use the
  connection test in Settings to verify.
- PostgreSQL adapter paths are covered by embedded PGlite tests and schema parity; a real
  PostgreSQL server was not available for runtime verification in this environment.
