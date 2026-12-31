# Memory Engine 2.2 & Selective Inheritance

Phase 2.2 extends the Phase 2.1 chat memory engine from 8 to 10 context layers (A–J), scopes
memories to a continuity and character, introduces explicitly shared collective memory, and adds
selective snapshot inheritance between continuities. See `NARRATIVE-MEMORY.md` for the original
2.1 strategy and `NARRATIVE-CONTINUITIES.md` for continuation/fork/canon semantics.

## Memory scopes

Every `NarrativeMemory` belongs to a `(worldId, continuityId, characterId)` scope and additionally
records:

| Field                                                  | Meaning                                                                                    |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `continuityId`                                         | Continuity that owns the memory.                                                           |
| `scope`                                                | `individual` or `collective`.                                                              |
| `shared`                                               | Explicit sharing flag; collective memories must be `shared: true`.                         |
| `sharedAt`                                             | When sharing was enabled.                                                                  |
| `sharingJustification`                                 | Optional explanation (max 1000 chars).                                                     |
| `experiencedByCharacterId` / `rememberedByCharacterId` | Distinguishes who lived the event from who recalls it (defaults to `characterId`).         |
| `metadata`                                             | JSON object with extra provenance (conversation/continuity of origin, source, tags, etc.). |

Policy rules:

- `scope: "individual"` forces `shared: false`; `scope: "collective"` requires `shared: true`;
  omitting `scope` with `shared: true` implies `scope: "collective"`.
- Retrieval of individual memories is strictly scoped to the active continuity **and** the active
  character; a character never automatically accesses another character's memories.
- Collective memories are available only when the continuity policy `collectiveMemory: true` and
  the memory is explicitly `shared`. Turning collective memory on never auto-publishes individual
  memories.
- Disabling `individualMemory`, `collectiveMemory`, or `crossConversationRetrieval` blocks new
  retrievals without deleting stored data. Re-enabling restores retrieval of the retained data.
- Cross-conversation retrieval stays within the same continuity. Archived conversations and
  archived characters are excluded.

## Ten-layer context (A–J)

`GET /api/v1/conversations/:id/context` and reply generation use `buildNarrativeContext()` with ten
separated layers:

| Layer | Name                  | Content                                                                                         |
| ----- | --------------------- | ----------------------------------------------------------------------------------------------- |
| A     | Character identity    | Active character identity, description, personality, state and conditions.                      |
| B     | Universe              | Parent universe id, name and description.                                                       |
| C     | World                 | World metadata, `canonVersion`, configuration.                                                  |
| D     | Continuity            | Active continuity name, type, status, parent, inheritance mode and policies.                    |
| E     | Canon                 | Confirmed world canon (if `inheritWorldCanon`) + continuity canon (if `allowContinuityCanon`),  |
|       |                       | plus inherited canon snapshots with provenance. Pending proposals are excluded.                 |
| F     | Story & scene         | Conversation title, scene and bound active story.                                               |
| G     | Relationships         | Non-archived relevant relationships among active entities in the world.                         |
| H     | Inherited memory      | Immutable snapshots inherited from other continuities (`inheritedMemory.items`).                |
| I     | Local & shared memory | Current conversation summary, retrieved own/character memories, and shared collective memories. |
| J     | Recent history        | Sliding window sized against the provider `contextWindow`.                                      |

Budgeting keeps using the dynamic context window (default `8192`): recent history reserves up to
45% / 6000 tokens across at most 40 messages while preserving at least 2 turns. The current
conversation's own summary covers only older sequences strictly before the recent window so the same
turns are never duplicated. `retrieved` contains memories from **other** active conversations only;
the active conversation's summary is exposed as `currentSummary`.

The `NarrativeContextDto` keeps compatibility aliases from 2.1 (`confirmedCanon`, `currentStoryScene`,
`narrativeMemory`) alongside the 2.2 fields (`continuityId` is mandatory, `storyScene`,
`relevantRelationships`, `inheritedMemory`, `localAndSharedMemory`).

## Selective inheritance

`MemoryInheritance` records an immutable snapshot copied from a source continuity to a target
continuity:

| Field                                       | Meaning                                                                                |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| `sourceContinuityId` / `targetContinuityId` | Same world, distinct, both active at selection time.                                   |
| `sourceType`                                | `individual_memory`, `collective_memory`, or `canon_event`.                            |
| `sourceMemoryId` / `sourceCanonRecordId`    | Origin reference (exactly one non-null depending on `sourceType`).                     |
| `inheritedSnapshot`                         | Validated, immutable JSON snapshot of the item (including source provenance metadata). |
| `selectedBy` / `selectedAt` / `createdAt`   | Who selected it (default `user`) and when.                                             |

Rules:

- There is **no automatic inheritance**. A new branch starts isolated; `forkContinuity` and
  `POST /continuities/:id/inherit` copy only the explicitly selected items.
- Eligible items for inheritance: individual memories of the source, shared collective memories, and
  confirmed canon events. Pending canon proposals and unshared memories are never eligible.
- Non-canon memories stay non-canon after inheritance. A confirmed canon event keeps its original
  scope; canon at the source is never re-confirmed or mutated in the target by inheritance.
  Confirmed canon that should apply as destination canon requires a separate explicit canon
  operation.
- Later edits or deletion of the source memory/canon record never change the stored snapshot.
  Triggers in both SQLite and PostgreSQL reject UPDATE and DELETE on `memory_inheritances`.
- Identical transfers are deduplicated by the deterministic key
  `targetContinuityId|sourceContinuityId|sourceType|sourceMemoryId|sourceCanonRecordId`.
  Accidental repeats do not create duplicate snapshots.
- Inherited snapshots are retrieved through layer H and shown with source continuity and selection
  metadata; they do not become memories owned by the target character, nor do they become confirmed
  events.

### Inheritance workflow (UI)

Studio → **Continuities** → select a target continuity:

1. **Fork continuity** opens a dialog listing the source's inheritable items; nothing is checked by
   default.
2. **Inherit memories** lets you pick another active continuity of the same world as the source,
   review its inheritable items, and copy the selected ones.
3. **Inherited memories & canon** lists the resulting snapshots with source continuity, selector and
   timestamp.

## Limitations

- Summaries remain extractive and deterministic (keyword/lexical overlap); no vector embeddings are
  used.
- Sharing toggling is explicit per memory; there is no bulk sharing rule engine.
- Inherited snapshots are read-only by design. There is no UI to delete an inheritance record.
- Collective retrieval ranks shared memories by the same lexical overlap heuristic as individual
  retrieval; it is not a semantic search.
