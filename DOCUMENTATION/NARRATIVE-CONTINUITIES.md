# Narrative Continuities (Phase 2.2)

A **narrative continuity** is the unit of narrative isolation inside a world. It owns the
conversations, memories, and continuity-scoped canon that belong to one reality. A world can hold
several continuities (a main reality plus alternate/experimental branches), and nothing crosses
between them unless the user explicitly selects and materialises a snapshot.

Implementation map:

| Layer          | Location                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Domain         | `packages/domain/src/continuity.ts`, `values.ts`                                                                          |
| Contracts      | `packages/contracts/src/continuity.ts`                                                                                    |
| Storage        | `packages/storage/src/{sqlite,postgres}/{schema,migrations,repositories}.ts`                                              |
| Orchestration  | `apps/server/src/continuity-service.ts`                                                                                   |
| HTTP routes    | `apps/server/src/routes/continuities.ts`, registered in `app.ts`                                                          |
| Context engine | `apps/server/src/narrative-context.ts`                                                                                    |
| API client     | `packages/shared/src/api-client.ts`                                                                                       |
| Web UI         | `apps/web/src/views/ContinuitiesSection.tsx`, `continuityUi.ts`, `ConversationsSection.tsx`, `NarrativeContextDrawer.tsx` |

## Domain model

`NarrativeContinuity` fields:

| Field                 | Meaning                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------ |
| `worldId`             | Parent world. A continuity always belongs to a world, never directly to a character.       |
| `name`, `description` | Human-readable identity.                                                                   |
| `type`                | `main`, `alternate`, or `experimental`. Exactly one `main` per world.                      |
| `status`              | `active` or `archived`. Archiving hides a continuity from new chats without deleting data. |
| `parentContinuityId`  | Source continuity for a fork; `null` for the main continuity.                              |
| `inheritanceMode`     | `isolated` (main) or `selected_snapshot` (forks).                                          |
| `memoryPolicy`        | `{ individualMemory, collectiveMemory, crossConversationRetrieval }`.                      |
| `canonPolicy`         | `{ inheritWorldCanon, allowContinuityCanon }`.                                             |
| `metadata`            | Free-form JSON object.                                                                     |
| `version`             | Optimistic-locking counter.                                                                |

Default policies:

- **Main continuity**: `individualMemory: true`, `collectiveMemory: false`,
  `crossConversationRetrieval: true`, `inheritWorldCanon: true`, `allowContinuityCanon: true`.
- **New branch / fork**: same memory defaults except collective memory starts `false`, and
  `inheritWorldCanon: false`, `allowContinuityCanon: true`, so a branch is isolated by default but
  may record its own continuity-scoped canon.

### Main continuity per world

Creating a world (through the repository or API) creates its `main` continuity transactionally.
Both storage dialects enforce at most one `main` per world with a partial unique index
(`UNIQUE (world_id) WHERE type = 'main'` on SQLite; equivalent partial index on PostgreSQL), and the
repository treats a duplicate `main` insert as `CONFLICT`. An alternate/experimental continuity is
created only through `POST /api/v1/worlds/:worldId/continuities`.

## Conversations and branching

- Every conversation carries a `continuity_id` foreign key. The repository resolves a default when
  omitted (the world's main continuity) and validates that the continuity exists and belongs to the
  same world.
- Appending messages to a conversation whose continuity is archived fails with
  `INVALID_TRANSITION`; existing history remains readable and memories/canon stay intact.
- `forkContinuity(sourceContinuityId, configuration)` validates the source, creates a child
  continuity with `parentContinuityId = source` and `inheritanceMode = "selected_snapshot"`, records
  the fork, and materialises **only** the selected items as immutable `memory_inheritances`
  snapshots. The fork never queries the parent dynamically and never inherits anything implicitly.

## Multilevel canon

Canon is separated into two scopes:

- **World scope** (`{ type: "world", worldId }`): confirmed proposals affect world/character/story
  entities and increment `canonVersion`, preserving the Phase 2.1 behaviour.
- **Continuity scope** (`{ type: "continuity", worldId, continuityId }`): confirmed proposals are
  recorded as continuity canon only. They do not mutate world entities or `canonVersion`
  (`appliedChanges: []`).

`CanonProposal` records `originContinuityId` and `scope`. Default scope is `world` for proposals
created in the world's main continuity and `continuity` for proposals created in a branch. Pending
proposals never enter the model context; only explicit user confirmation promotes a proposal.
Memories never modify canon directly, and confirming canon in a branch never modifies the main
continuity automatically. Confirmed canon inherited through a snapshot keeps its provenance
(`sourceContinuityId`, `sourceCanonRecordId`) instead of being re-created as local canon.

## REST API

All routes live under `/api/v1` and return the shared error envelope (`VALIDATION_ERROR` 400,
`NOT_FOUND` 404, `CONFLICT` / `IMMUTABLE_RECORD` / `INVALID_TRANSITION` 409,
`INVALID_REFERENCE` / `INVARIANT_VIOLATION` 422).

| Method  | Route                                  | Purpose                                                                            |
| ------- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET`   | `/worlds/:worldId/continuities`        | Paginated list of continuities in a world (`includeArchived`, `type`, `status`).   |
| `POST`  | `/worlds/:worldId/continuities`        | Create an `alternate` or `experimental` continuity (never `main`).                 |
| `GET`   | `/continuities/:id`                    | Read one continuity.                                                               |
| `PATCH` | `/continuities/:id`                    | Update metadata/status/policies with `expectedVersion`.                            |
| `PATCH` | `/continuities/:id/memory-policy`      | Apply a partial memory-policy patch with `expectedVersion`.                        |
| `POST`  | `/continuities/:id/fork`               | Create a child continuity with optional `selectedItems` snapshots.                 |
| `GET`   | `/continuities/:id/lineage`            | Return ancestors and descendant branches.                                          |
| `GET`   | `/continuities/:id/memories`           | List memories stored in the continuity (`scope`, `characterId`, pagination).       |
| `POST`  | `/continuities/:id/memories`           | Create a memory directly in a continuity.                                          |
| `PATCH` | `/memories/:id/sharing`                | Explicitly share/unshare a memory (requires `shared: true` to become collective).  |
| `GET`   | `/continuities/:id/inheritable-items`  | List eligible memory/canon items of a continuity for snapshot selection.           |
| `POST`  | `/continuities/:id/inherit`            | Copy selected items from a source continuity into this one as immutable snapshots. |
| `GET`   | `/continuities/:id/inherited-memories` | List snapshots inherited by this continuity.                                       |
| `GET`   | `/conversations/:id/context`           | Inspect the 10-layer context (see `NARRATIVE-MEMORY.md`).                          |

Validation rules on the server:

- Cross-world access, unknown ids, archived targets for write operations, and malformed
  inheritance selections return errors rather than silently succeeding.
- `createContinuityRequestSchema` accepts only `alternate` or `experimental`; a `main` continuity
  cannot be requested through the API.
- `inherit` validates that source and target belong to the same world, differ, are active, and that
  every selection references an eligible item of the source.

## Web interface

Continuities are integrated into existing environments rather than a separate admin panel:

- **Studio → Continuities** (`ContinuitiesSection.tsx`): lists continuities per world, creates
  branches, forks from any active continuity with an explicit inheritable-item checklist, shows the
  genealogy (`lineage`), edits memory and canon policies with explicit save, shares/unshares
  memories, applies explicit inheritance from another active continuity, and lists inherited
  snapshots with provenance.
- **Studio → Conversations / Personajes** (`ConversationsSection.tsx`): conversations are grouped
  by continuity and can be filtered by continuity, the header shows the active reality, the new
  conversation dialog requires choosing an active continuity, and switching the viewed continuity
  only changes the view/list selection — it never mutates the open conversation or discards
  history.
- **Chat**: the conversation header shows the active continuity, its reality type, and its memory
  policy. The **Context & memory** drawer (`NarrativeContextDrawer.tsx`) inspects the 10 layers and
  shows provenance for inherited and collective memories.

## Verifiable examples

The server tests in `apps/server/tests/phase22-continuity.test.ts` exercise these behaviours
end-to-end with mocks; representative calls:

```bash
# List continuities for a world (main is created with the world).
curl "http://127.0.0.1:3000/api/v1/worlds/$WORLD_ID/continuities?includeArchived=true"

# Fork with one explicit snapshot item.
curl -X POST "http://127.0.0.1:3000/api/v1/continuities/$MAIN_ID/fork" \
  -H "content-type: application/json" \
  -d '{"name":"What if?","type":"alternate","selectedItems":[{"sourceType":"individual_memory","sourceMemoryId":"'$MEMORY_ID'"}]}'

# Inspect genealogy and inherited snapshots.
curl "http://127.0.0.1:3000/api/v1/continuities/$BRANCH_ID/lineage"
curl "http://127.0.0.1:3000/api/v1/continuities/$BRANCH_ID/inherited-memories"
```

## Limitations

- Continuities isolate narrative data logically; they do not encrypt or physically partition
  storage.
- A fork cannot be converted into the main continuity, and a world cannot have a second `main`.
- Archived continuities reject new messages but remain readable; there is no UI button yet to
  restore archived continuity `canon` or merge branches.
- The migration cannot infer historical alternate continuities from legacy free text; it only
  records review indicators (see `CONTINUITY-MIGRATION.md`).
