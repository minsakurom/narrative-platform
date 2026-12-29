# Chat Engine (Phase 2.1)

The Chat Engine powers persistent roleplay conversations between users and world characters across
reload, cancellation and server restart. It is implemented across `@narrative/contracts`,
`@narrative/domain`, `@narrative/storage`, `@narrative/shared`, `apps/server`, and `apps/web`.

## Architecture and Persistence

- **Conversations (`conversations`)**: scoped to `(worldId, characterId, storyId?)` with
  title, scene, status (`active | archived`), `modifiedAt` activity ordering, optimistic locking
  (`version`), `archive`, `restore`, and transactional permanent `delete` (cascading proposals,
  messages, generations, and memories inside a single transaction).
- **Messages (`messages`)**: append-only sequence numbers per conversation (`UNIQUE (conversation_id,
sequence)`). Every appended message updates the parent conversation's `modifiedAt` timestamp so
  recent threads sort first. Partial replies from cancelled or interrupted generations store
  `metadata.incomplete = true` alongside `generationStatus`.
- **Generations (`ai_generations`)**: persisted lifecycle records (`pending | streaming |
completed | cancelled | failed | interrupted`) storing `providerId`, `providerName`,
  `providerType`, `model`, `transport` (`stream | non_stream`), live `partialContent`, optional
  `finalMessageId`, and sanitized errors.

## Streaming Protocol (SSE)

`POST /api/v1/conversations/:id/replies/stream` optionally appends the user's message and opens a
`text/event-stream` response validated with `replyStreamEventSchema`:

1. `event: start` — provides `{ type: "start", generation, transport }`. Transport is `"stream"`
   when SSE deltas are arriving, or `"non_stream"` if the upstream provider answered with plain JSON
   or required non-streaming fallback (`400`/`422` retry). The engine never fakes streaming when
   upstream does not support it.
2. `event: delta` — emitted progressively (`{ type: "delta", generationId, delta, content }`) while
   progressively decoding the `"reply"` string from JSON envelopes (`extractReplyJsonPrefix`).
   `partialContent` is checkpointed to storage during streaming.
3. Terminal event (exactly one):
   - `event: done`: atomically appends the finalized `assistant` message, stores any optional
     pending `canonProposal`, and finalizes the generation as `completed`.
   - `event: cancelled`: saves any accumulated `partialContent` (if non-empty) once as an incomplete
     assistant message and marks the generation `cancelled`.
   - `event: error`: saves any non-empty `partialContent` as incomplete/failed, records sanitized
     error codes, and marks the generation `failed`.

## Cancellation and Restart Recovery

- **Client/API cancellation**: clicking **Cancel generation** aborts the client fetch stream and
  calls `POST /api/v1/conversations/:id/generations/:generationId/cancel`, which signals the
  server's `ActiveGenerationRegistry` `AbortController`, awaits settlement, and persists at most one
  partial assistant message without duplication.
- **Process restart recovery**: when `buildApp()` starts in `apps/server/src/app.ts`,
  `repositories.generations.markActiveInterrupted()` transitions any orphaned `pending` or
  `streaming` generation from an interrupted process into `interrupted`, preserving its last
  saved `partialContent`. When the user reopens the conversation in `apps/web`, an interrupted
  generation banner offers a direct retry.

## Web Interface Controls

- `CharacterPortrait` in conversation headers and assistant message bubbles.
- Paginated message history loading the newest 50 messages with a **Load older messages** trigger,
  scroll-preserving prepend, smart bottom tracking, and a **Jump to latest** button.
- Comfortable composer supporting `Enter` (manual send), `Shift+Enter` (newline), and
  `Ctrl/Cmd+Enter` (send + AI reply).
- Collapsible **Context & memory** inspection drawer and collapsible canon proposal drawer.
- Archive/Restore toggle and explicit confirmation dialog for permanent conversation deletion.

## Known Limitations

- In-flight stream cancellation signals through `ActiveGenerationRegistry` are process-local (single
  server instance); clustered multi-process deployments would need a shared cancellation bus.
- No real-time WebSocket multi-tab broadcast exists yet (`realtime.websocket` remains `planned`).
