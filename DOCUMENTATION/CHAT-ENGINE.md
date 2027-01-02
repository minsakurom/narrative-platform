# Chat Engine (Phase 2.1)

The Chat Engine powers persistent roleplay conversations between users and world characters across
reload, cancellation and server restart. It is implemented across `@narrative/contracts`,
`@narrative/domain`, `@narrative/storage`, `@narrative/shared`, `apps/server`, and `apps/web`.

## Architecture and Persistence

- **Conversations (`conversations`)**: scoped to `(worldId, continuityId, characterId, storyId?)` with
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

## Narrative Continuities (Phase 2.2)

- **Continuity scoping**: every conversation belongs to a narrative continuity inside its world
  (`continuity_id`). Creating a world creates exactly one `main` continuity; when a conversation is
  created without a continuity, the world's main continuity is resolved. An alternate/experimental
  continuity must be created explicitly (`POST /api/v1/worlds/:worldId/continuities` or a fork).
- **Archived continuity**: appending messages to a conversation whose continuity is archived fails
  with `INVALID_TRANSITION`; existing messages, generations, memories and canon remain readable and
  untouched.
- **Context & memory drawer**: the drawer is implemented in `NarrativeContextDrawer.tsx` and shows
  the 10-layer context (A–J), the active continuity and its memory/canon policies, confirmed vs.
  inherited canon, inherited memory snapshots, current summary, retrieved individual/shared
  collective memories with provenance, and relationships.
- **Chat header**: displays the active narrative reality (main or branch type) and memory policy.
  The **Change continuity** selector switches the viewed conversation/continuity explicitly without
  mutating the conversation or losing history; new conversations require choosing an active
  continuity.
- **Conversations list**: groups and filters conversations by continuity so the Personajes
  environment inherits the same grouping without a separate admin panel.
- See `NARRATIVE-CONTINUITIES.md` and `MEMORY-INHERITANCE.md` for full semantics and API routes.

## Roleplay Workbench (v3.0.0 — SillyTavern Hybrid)

- **Character Cards**: stored tolerantly in `character.metadata` (`scenario`, `firstMessage` /
  optional automatic greeting when creating a conversation, `exampleDialogue`, `creatorNotes`,
  `tags`), editable via `EditCharacterDialog` and previewed read-only in `ChatWorkbench`.
- **World Info / Lorebook**: keyword-triggered and `constant` entries stored in
  `world.metadata.lorebook` (with priority, enabled flag and case-sensitivity), editable in the
  **World Info** tab and matched deterministically into narrative context & prompts.
- **Persona, Prompt Presets & Author's Note**: configured per conversation in `conversation.metadata`
  and layered into the prompt sent to AI providers.
- **Quick Replies & Slash Commands**: per-conversation quick-reply buttons (plain text or immediate
  commands) paired with composer commands (`/help`, `/roll [NdS±M]`, `/me <action>`, `/ooc <text>`,
  `/clear`).
- **Message Editing, Variants (Swipes) & Deletion**: persistent single-message edit, variant
  branching/switching (`metadata.variants`), and explicit confirmed deletion via
  `PATCH`/`DELETE /api/v1/conversations/:id/messages/:messageId`.
- **Scoped Chat Themes**: `default`, `parchment`, `midnight`, and `forest` themes persisted in
  `localStorage` (`narrative.chat-theme.v1`) and applied exclusively to the chat workspace via
  `data-chat-theme`.

## Visual Refresh (v3.1.0 — Roleplay Stage)

- **Chat-first roleplay stage**: the conversation panel now opens with a character banner, circular
  portraits in messages and the conversation list, prose-style message bubbles with distinct reader
  and character alignment, and a rounded composer card with pill-shaped quick replies.
- **Sticky workbench**: the roleplay workbench uses pill tabs and elevated cards for character cards,
  World Info entries, prompt settings and quick replies while staying sticky beside the thread on
  wide viewports.
- **Catalog and home polish**: character cards gain richer elevation and hover feedback, and the
  home screen surfaces Characters and Conversations as primary roleplay entry points.
- **Original implementation**: layout and styling draw UX inspiration from SillyTavern but are
  implemented with Narrative Platform's own tokens, components and CSS. Alternate palettes, chat
  themes, reduced motion, responsive breakpoints and all existing routes remain intact.

## Known Limitations

- In-flight stream cancellation signals through `ActiveGenerationRegistry` are process-local (single
  server instance); clustered multi-process deployments would need a shared cancellation bus.
- No real-time WebSocket multi-tab broadcast exists yet (`realtime.websocket` remains `planned`).
