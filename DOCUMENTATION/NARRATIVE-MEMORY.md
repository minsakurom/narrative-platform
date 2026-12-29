# Narrative Memory Engine (Phase 2.1)

The Narrative Memory Engine builds bounded, isolated, inspectable prompts across conversations
without dumping unbounded history or mixing non-canon recollections with confirmed canon.

Implementation: `apps/server/src/narrative-context.ts`, `narrative_memories` table (migration
`0006_chat_memory_and_generations`), and `GET /api/v1/conversations/:id/context`.

## 8-Layer Context Architecture (A–H)

When generating a reply or inspecting `GET /api/v1/conversations/:id/context`,
`buildNarrativeContext()` constructs eight separated layers:

- **Layer A — Character identity**: active character name, description, personality profile,
  current state and conditions.
- **Layer B — Universe**: parent universe id, name and description.
- **Layer C — World**: selected world name, description, `canonVersion`, and configuration.
- **Layer D — Confirmed canon**: explicit confirmed world/character/story canon plus the list of
  explicitly confirmed `canon_proposals`. Pending and rejected proposals are strictly excluded.
- **Layer E — Current story & scene**: conversation title, scene summary, and bound active story
  (archived stories are excluded).
- **Layer F — Relevant relationships**: non-archived relationships in the same world involving the
  active character whose endpoints are also active.
- **Layer G — Narrative memory (non-canon)**: deterministic extractive summaries tagged explicitly
  with `nonCanon: true` and `NARRATIVE_MEMORY_POLICY`.
- **Layer H — Recent history**: sliding window of the most recent messages sized against the
  active provider's `contextWindow` (default budget `8192`, reserving up to 45% / 6000 tokens
  across at most 40 recent messages, preserving at least 2 turns).

## Memory Strategy & Non-Duplication

- Messages pushed outside the recent sliding window (`sequence < recent[0].sequence`) are
  condensed by `buildExtractiveSummary()` into a deterministic, no-model-call extractive summary
  saved in `narrative_memories` (`kind: "conversation_summary"`).
- A conversation's own `currentSummary` only includes older sequences strictly before its active
  `recentHistory` window, preventing duplication of recent turns inside the same prompt.
- Cross-conversation retrieval checks other **active** conversations sharing the exact same
  `(worldId, characterId)`, ensures extractive summaries are persisted if missing/stale, and
  ranks them deterministically by lexical token/keyword overlap against the current scene and recent
  user turns (top 3 retrieved).

## Strict Isolation & Canon Separation

1. **Canon vs. Memory**: conversation memories always carry `nonCanon: true` and never mutate
   worlds, characters, stories or `canonVersion`. Model inferences must go through
   `canon_proposals` and explicit user confirmation.
2. **World isolation**: queries filter strictly by `conversation.worldId`; events/memories from
   other worlds never cross over.
3. **Character isolation**: cross-conversation retrieval filters strictly by
   `conversation.characterId`.
4. **Archived exclusion**: archived conversations, archived stories, archived characters, and
   archived relationships are excluded from retrieval and context injection.

## Transparency Panel

In `apps/web`, the **Context & memory** toggle in any active conversation loads `GET
/api/v1/conversations/:id/context` to display estimated token budget vs. configured context window,
confirmed canon records, current/retrieved non-canon summaries with covered sequence ranges and
keywords, and active relationships.

## Limitations

- Memory summarization is extractive and keyword/lexical-overlap based; semantic embeddings and
  Qdrant vector retrieval are intentionally deferred until a later phase requires them.
- `buildNarrativeContext` runs only on active conversations (`assertConversationActive`).
