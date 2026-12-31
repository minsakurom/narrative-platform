# Narrative Memory Engine (Phase 2.1 → 2.2)

The Narrative Memory Engine builds bounded, isolated, inspectable prompts across conversations
without dumping unbounded history or mixing non-canon recollections with confirmed canon.

- Phase 2.1 introduced the deterministic memory engine and the 8-layer context.
- Phase 2.2 extends it to the **10-layer context (A–J)**, continuity-scoped individual memory,
  explicitly shared collective memory, and immutable inherited memory snapshots.

Implementation: `apps/server/src/narrative-context.ts`, `narrative_memories` table (migration
`0006_chat_memory_and_generations`, extended by `0007_narrative_continuities_and_inheritance`), and
`GET /api/v1/conversations/:id/context`. See `MEMORY-INHERITANCE.md` for scopes, sharing and
inheritance, and `NARRATIVE-CONTINUITIES.md` for continuity and canon semantics.

## 10-Layer Context Architecture (A–J)

When generating a reply or inspecting `GET /api/v1/conversations/:id/context`,
`buildNarrativeContext()` constructs ten separated layers:

- **Layer A — Character identity**: active character name, description, personality profile,
  current state and conditions.
- **Layer B — Universe**: parent universe id, name and description.
- **Layer C — World**: selected world name, description, `canonVersion`, and configuration.
- **Layer D — Continuity**: the active continuity's id, name, type (`main | alternate |
experimental`), status, parent, inheritance mode, memory policy and canon policy. The response
  always exposes the active `continuityId` at top level.
- **Layer E — Canon**: confirmed world canon when `canonPolicy.inheritWorldCanon` is enabled,
  continuity-scoped confirmed proposals when `allowContinuityCanon` is enabled, plus inherited canon
  snapshots (with source continuity provenance). Pending and rejected proposals are strictly
  excluded.
- **Layer F — Story & scene**: conversation title, scene summary, and bound active story
  (archived stories are excluded).
- **Layer G — Relationships**: relevant non-archived relationships in the same world involving the
  active character whose endpoints are also active.
- **Layer H — Inherited memory**: immutable `MemoryInheritance` snapshots selected from other
  continuities, each tagged with source continuity, source type, selector and timestamp.
- **Layer I — Local & shared memory**: the conversation's own summary, retrieved individual
  memories and explicitly shared collective memories (non-canon, tagged `nonCanon: true`).
- **Layer J — Recent history**: sliding window of the most recent messages sized against the
  active provider's `contextWindow` (default budget `8192`, reserving up to 45% / 6000 tokens
  across at most 40 recent messages, preserving at least 2 turns).

The DTO keeps 2.1 compatibility aliases (`confirmedCanon`, `currentStoryScene`,
`narrativeMemory`) alongside the 2.2 fields (`storyScene`, `relevantRelationships`,
`inheritedMemory`, `localAndSharedMemory`).

## Memory Strategy & Non-Duplication

- Messages pushed outside the recent sliding window (`sequence < recent[0].sequence`) are
  condensed by `buildExtractiveSummary()` into a deterministic, no-model-call extractive summary
  saved in `narrative_memories` (`kind: "conversation_summary"`).
- A conversation's own `currentSummary` only includes older sequences strictly before its active
  `recentHistory` window, preventing duplication of recent turns inside the same prompt.
- Cross-conversation retrieval checks **other** active conversations in the same world and
  continuity, ensures extractive summaries are persisted if missing/stale, and ranks them
  deterministically by lexical token/keyword overlap against the current scene and recent user turns
  (top 3 retrieved). The current conversation's own summary is never repeated in `retrieved`.
- Retrieval respects continuity memory policies: `individualMemory`,
  `collectiveMemory` and `crossConversationRetrieval`. Disabling a flag blocks new retrievals
  without deleting stored memories.

## Strict Isolation & Canon Separation

1. **Canon vs. memory**: conversation memories always carry `nonCanon: true` and never mutate
   worlds, characters, stories or `canonVersion`. Model inferences must go through
   `canon_proposals` and explicit user confirmation. Confirmed continuity-scoped canon affects only
   that continuity; inheritance never converts a memory into confirmed canon.
2. **Continuity isolation**: conversations, memories, retrieval and canon queries filter strictly
   by `continuityId`; memories from another continuity are never read dynamically (only immutable
   inherited snapshots appear, in layer H).
3. **World isolation**: queries filter strictly by `conversation.worldId`; other worlds never cross
   over.
4. **Character isolation**: individual memories are scoped to `(worldId, continuityId,
characterId)`; a character never automatically accesses another character's memories.
   Collective memories require explicit sharing (`scope: collective`, `shared: true`) and record
   who experienced them, who remembers them, who shared them and with what justification/metadata.
5. **Archived exclusion**: archived conversations, archived stories, archived characters, archived
   relationships and streams in archived continuities are excluded from retrieval and context
   injection (message append into an archived continuity fails with `INVALID_TRANSITION`).

## Transparency Panel

In `apps/web`, the **Context & memory** toggle in any active conversation loads `GET
/api/v1/conversations/:id/context` through `NarrativeContextDrawer` to display the token budget vs.
configured context window, active continuity and policies, world/continuity confirmed canon and
inherited canon, inherited memory snapshots, current summary, retrieved individual memories,
shared collective memories with provenance and sharing justification, and active relationships.

## Limitations

- Memory summarization is extractive and keyword/lexical-overlap based; semantic embeddings and
  Qdrant vector retrieval are intentionally deferred until a later phase requires them.
- `buildNarrativeContext` runs only on active conversations (`assertConversationActive`).
- No background/scheduled summarisation runs; summaries are materialised on demand when context is
  built or memories are listed.
