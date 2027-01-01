import { useCallback, useEffect, useState } from "react";
import { parseCharacterCard } from "@narrative/contracts";
import type {
  CharacterDto,
  LocationDto,
  LocationTypeDto,
  StoryDto,
  StoryStatusDto,
  UniverseDto,
  WorldDto,
} from "@narrative/contracts";
import { Badge, type BadgeTone } from "../components/Badge";
import { Button } from "../components/Button";
import { CharacterPortrait } from "../components/CharacterPortrait";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { IconButton } from "../components/IconButton";
import { LoadingState } from "../components/LoadingState";
import { ActivityPanel, InspectorPanel } from "../components/Panels";
import { SearchField } from "../components/SearchField";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApiResource } from "../data/useApiResource";
import { formatTimestamp, latestFirst, prettyJson } from "../format";
import { useApp } from "../state/app-context";
import {
  ArchiveEntityDialog,
  EditCharacterDialog,
  EditLocationDialog,
  EditStoryDialog,
  EditUniverseDialog,
  EditWorldDialog,
} from "./ManageDialogs";
import { ContinuitiesSection } from "./ContinuitiesSection";
import { ConversationsSection } from "./ConversationsSection";
import { characterContextLine } from "./characterVisual";
import { DetailRow, EventFeed, NoWorldState, PageHeader, WorldNote } from "./shared";
import { t } from "../i18n";

type StudioSelection =
  | { readonly kind: "world"; readonly world: WorldDto }
  | { readonly kind: "story"; readonly story: StoryDto }
  | { readonly kind: "character"; readonly character: CharacterDto }
  | { readonly kind: "location"; readonly location: LocationDto };

const STORY_STATUSES = ["draft", "in_progress", "completed", "archived"] as const;
const LOCATION_TYPES = [
  "region",
  "settlement",
  "building",
  "room",
  "landmark",
  "other",
] as const satisfies readonly LocationTypeDto[];

function storyTone(status: StoryStatusDto): BadgeTone {
  switch (status) {
    case "draft":
      return "neutral";
    case "in_progress":
      return "bronze";
    case "completed":
      return "sage";
    case "archived":
      return "terracotta";
  }
}

function studioSelectionTitle(selection: StudioSelection | null): string {
  if (selection === null) return t("No selection");
  switch (selection.kind) {
    case "world":
      return selection.world.name;
    case "story":
      return selection.story.name;
    case "character":
      return selection.character.name;
    case "location":
      return selection.location.name;
  }
}

function StudioSelectionDetails({ selection }: { readonly selection: StudioSelection }) {
  if (selection.kind === "world") {
    const world = selection.world;
    return (
      <div className="inspector-details" data-testid="inspector-content">
        <p className="eyebrow">{t("World")}</p>
        <h3 className="inspector-heading editorial">{world.name}</h3>
        <p className="muted">
          {world.description.length > 0 ? world.description : t("No description.")}
        </p>
        <div className="badge-row">
          <Badge tone="bronze">
            {t("canon v")}
            {world.canonVersion}
          </Badge>
          <Badge>
            {t("record v")}
            {world.version}
          </Badge>
        </div>
        <dl className="detail-list">
          <DetailRow label={t("World ID")} mono>
            {world.id}
          </DetailRow>
          <DetailRow label={t("Universe ID")} mono>
            {world.universeId}
          </DetailRow>
          <DetailRow label={t("Created")}>{formatTimestamp(world.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(world.modifiedAt)}</DetailRow>
          <DetailRow label={t("Archived")}>{formatTimestamp(world.archivedAt)}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("World configuration")}</p>
          <pre className="json-block">{prettyJson(world.worldConfiguration)}</pre>
        </div>
        <div className="json-section">
          <p className="eyebrow">{t("Metadata")}</p>
          <pre className="json-block">{prettyJson(world.metadata)}</pre>
        </div>
      </div>
    );
  }

  if (selection.kind === "story") {
    const story = selection.story;
    return (
      <div className="inspector-details" data-testid="inspector-content">
        <p className="eyebrow">{t("Story")}</p>
        <h3 className="inspector-heading editorial">{story.name}</h3>
        <Badge tone={storyTone(story.status)}>{t(story.status)}</Badge>
        <p className="muted">
          {story.description.length > 0 ? story.description : t("No description.")}
        </p>
        <dl className="detail-list">
          <DetailRow label={t("Story ID")} mono>
            {story.id}
          </DetailRow>
          <DetailRow label={t("World ID")} mono>
            {story.worldId}
          </DetailRow>
          <DetailRow label={t("Record version")} mono>
            v{story.version}
          </DetailRow>
          <DetailRow label={t("Created")}>{formatTimestamp(story.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(story.modifiedAt)}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("Metadata")}</p>
          <pre className="json-block">{prettyJson(story.metadata)}</pre>
        </div>
      </div>
    );
  }

  if (selection.kind === "character") {
    const character = selection.character;
    return (
      <div className="inspector-details" data-testid="inspector-content">
        <p className="eyebrow">{t("Character")}</p>
        <h3 className="inspector-heading editorial">{character.name}</h3>
        <div className="badge-row">
          <Badge tone="sage">{character.currentState.status}</Badge>
          <Badge>
            {t("record v")}
            {character.version}
          </Badge>
        </div>
        <p className="muted">
          {character.description.length > 0 ? character.description : t("No description.")}
        </p>
        <dl className="detail-list">
          <DetailRow label={t("Character ID")} mono>
            {character.id}
          </DetailRow>
          <DetailRow label={t("World ID")} mono>
            {character.worldId}
          </DetailRow>
          <DetailRow label={t("Location")} mono>
            {character.currentState.locationId ?? t("None")}
          </DetailRow>
          <DetailRow label={t("Conditions")}>
            {character.currentState.conditions.length > 0
              ? character.currentState.conditions.join(", ")
              : t("None")}
          </DetailRow>
          <DetailRow label={t("Traits")}>
            {character.personality.traits.length > 0
              ? character.personality.traits.join(", ")
              : t("None recorded")}
          </DetailRow>
          <DetailRow label={t("Temperament")}>
            {character.personality.temperament ?? t("Not set")}
          </DetailRow>
          <DetailRow label={t("Created")}>{formatTimestamp(character.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(character.modifiedAt)}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("Attributes")}</p>
          <pre className="json-block">{prettyJson(character.attributes)}</pre>
        </div>
      </div>
    );
  }

  const location = selection.location;
  return (
    <div className="inspector-details" data-testid="inspector-content">
      <p className="eyebrow">{t("Location")}</p>
      <h3 className="inspector-heading editorial">{location.name}</h3>
      <div className="badge-row">
        <Badge tone="terracotta">{t(location.locationType)}</Badge>
        <Badge>
          {t("record v")}
          {location.version}
        </Badge>
      </div>
      <p className="muted">
        {location.description.length > 0 ? location.description : t("No description.")}
      </p>
      <dl className="detail-list">
        <DetailRow label={t("Location ID")} mono>
          {location.id}
        </DetailRow>
        <DetailRow label={t("World ID")} mono>
          {location.worldId}
        </DetailRow>
        <DetailRow label={t("Parent ID")} mono>
          {location.parentId ?? t("None (top level)")}
        </DetailRow>
        <DetailRow label={t("Created")}>{formatTimestamp(location.createdAt)}</DetailRow>
        <DetailRow label={t("Modified")}>{formatTimestamp(location.modifiedAt)}</DetailRow>
      </dl>
      <div className="json-section">
        <p className="eyebrow">{t("Metadata")}</p>
        <pre className="json-block">{prettyJson(location.metadata)}</pre>
      </div>
    </div>
  );
}

export function StudioView({ section }: { readonly section: string }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, preferences, context } = app;
  const panels = context.panels.studio;
  const [selection, setSelection] = useState<StudioSelection | null>(null);

  useEffect(() => {
    setSelection(null);
  }, [section]);

  const eventsLoader = useCallback(
    (signal: AbortSignal) =>
      client.listEvents({ limit: 12, worldId: selectedWorldId ?? undefined }, { signal }),
    [client, selectedWorldId],
  );
  const events = useApiResource(eventsLoader);
  const recentEvents =
    events.state.status === "success" ? latestFirst(events.state.data.items) : [];

  function select(next: StudioSelection): void {
    setSelection(next);
    app.setPanel("studio", "inspector", true);
  }

  const inspector = panels.inspector ? (
    <InspectorPanel
      title={studioSelectionTitle(selection)}
      subtitle={
        selection !== null
          ? t("{kind} record", { kind: t(selection.kind) })
          : t("Select a record in the list")
      }
      onClose={() => app.setPanel("studio", "inspector", false)}
    >
      {selection !== null ? (
        <StudioSelectionDetails selection={selection} />
      ) : (
        <EmptyState
          title={t("Nothing selected")}
          description={t(
            "Select a world, story, character or location from the current list. The inspector shows its stored fields, version and metadata.",
          )}
          icon="inspector"
          compact
        />
      )}
    </InspectorPanel>
  ) : null;

  const activity = panels.activity ? (
    <ActivityPanel
      title={t("Studio activity")}
      subtitle={selectedWorld ? selectedWorld.name : t("All worlds")}
      onClose={() => app.setPanel("studio", "activity", false)}
      onRefresh={events.reload}
      refreshing={events.refreshing}
    >
      {events.state.status === "loading" ? (
        <LoadingState label={t("Loading events…")} compact />
      ) : null}
      {events.state.status === "error" ? (
        <ErrorState
          title={t("Event log unavailable")}
          message={events.state.error.message}
          onRetry={events.reload}
        />
      ) : null}
      {events.state.status === "success" ? (
        <>
          <EventFeed
            events={recentEvents}
            compact
            emptyLabel={t("No events recorded for this scope yet.")}
          />
          <p className="subtle table-note">
            {t("Latest {n} of {m} events in the first fetched page.", {
              n: recentEvents.length,
              m: events.state.data.total,
            })}
          </p>
        </>
      ) : null}
    </ActivityPanel>
  ) : null;

  return (
    <div
      className="env-layout"
      data-density={preferences.density.studio}
      data-inspector={panels.inspector ? "true" : undefined}
      data-activity={panels.activity ? "true" : undefined}
      data-testid="studio-view"
    >
      <main id="main-content" className="env-main" tabIndex={-1}>
        {section === "stories" ? (
          <StoriesSection onSelect={(story) => select({ kind: "story", story })} />
        ) : section === "characters" ? (
          <CharactersSection onSelect={(character) => select({ kind: "character", character })} />
        ) : section === "locations" ? (
          <LocationsSection onSelect={(location) => select({ kind: "location", location })} />
        ) : section === "conversations" ? (
          <ConversationsSection key={selectedWorldId ?? "no-world"} />
        ) : section === "continuities" ? (
          <ContinuitiesSection />
        ) : (
          <WorldsSection onSelect={(world) => select({ kind: "world", world })} />
        )}
      </main>
      {inspector}
      {activity}
    </div>
  );
}

/* ------------------------------------------------------------------ Worlds */

function WorldsSection({ onSelect }: { readonly onSelect: (world: WorldDto) => void }) {
  const app = useApp();
  const toast = useToast();
  const { workspace } = app;
  const [query, setQuery] = useState("");
  const [universeOpen, setUniverseOpen] = useState(false);
  const [worldOpen, setWorldOpen] = useState(false);
  const [editingUniverse, setEditingUniverse] = useState<UniverseDto | null>(null);
  const [editingWorld, setEditingWorld] = useState<WorldDto | null>(null);
  const [archiving, setArchiving] = useState<
    | { readonly kind: "universe"; readonly universe: UniverseDto }
    | { readonly kind: "world"; readonly world: WorldDto }
    | null
  >(null);

  const universes = workspace.state.status === "success" ? workspace.state.data.universes : null;
  const worlds = workspace.state.status === "success" ? workspace.state.data.worlds : null;
  const universeNames = new Map(
    universes?.items.map((universe) => [universe.id, universe.name]) ?? [],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const visibleWorlds = latestFirst(
    (worlds?.items ?? []).filter((world) => {
      if (normalizedQuery.length === 0) return true;
      return (
        world.name.toLowerCase().includes(normalizedQuery) ||
        world.description.toLowerCase().includes(normalizedQuery) ||
        (universeNames.get(world.universeId) ?? "").toLowerCase().includes(normalizedQuery)
      );
    }),
  );

  const columns: readonly DataTableColumn<WorldDto>[] = [
    {
      id: "name",
      header: t("World"),
      cell: (world) => <span className="cell-title editorial">{world.name}</span>,
    },
    {
      id: "universe",
      header: t("Universe"),
      cell: (world) => universeNames.get(world.universeId) ?? t("Unknown"),
    },
    {
      id: "canon",
      header: t("Canon"),
      cell: (world) => <span className="mono">v{world.canonVersion}</span>,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (world) => <span className="mono">v{world.version}</span>,
      hideOnCompact: true,
    },
    {
      id: "modified",
      header: t("Modified"),
      cell: (world) => <span className="mono subtle">{formatTimestamp(world.modifiedAt)}</span>,
      hideOnCompact: true,
    },
    {
      id: "actions",
      header: t("Actions"),
      width: "92px",
      cell: (world) => (
        <span className="row-actions">
          <IconButton
            label={t("Edit world {name}", { name: world.name })}
            icon="edit"
            size="sm"
            tooltip={false}
            onClick={(event) => {
              event.stopPropagation();
              setEditingWorld(world);
            }}
          />
          <IconButton
            label={t("Archive world {name}", { name: world.name })}
            icon="archive"
            size="sm"
            tooltip={false}
            onClick={(event) => {
              event.stopPropagation();
              setArchiving({ kind: "world", world });
            }}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="page" data-testid="studio-worlds">
      <PageHeader
        eyebrow={t("Studio · Construct")}
        title={t("Worlds")}
        description={t(
          "Worlds hold canon, stories, characters, locations and sessions. They belong to a universe; create a universe first, then a world.",
        )}
        actions={
          <>
            <Button variant="secondary" icon="plus" onClick={() => setUniverseOpen(true)}>
              {t("New universe")}
            </Button>
            <Button
              variant="primary"
              icon="plus"
              onClick={() => setWorldOpen(true)}
              disabled={universes === null || universes.items.length === 0}
            >
              {t("New world")}
            </Button>
          </>
        }
      />

      {workspace.state.status === "loading" ? <LoadingState label={t("Loading worlds…")} /> : null}
      {workspace.state.status === "error" ? (
        <ErrorState
          title={t("Workspace data unavailable")}
          message={workspace.state.error.message}
          onRetry={app.reloadWorkspace}
        />
      ) : null}

      {universes !== null && worlds !== null ? (
        <>
          {universes.items.length > 0 ? (
            <section className="universe-strip" aria-label={t("Universes")}>
              {universes.items.map((universe) => (
                <div key={universe.id} className="universe-chip">
                  <p className="universe-chip__name editorial">{universe.name}</p>
                  <p className="universe-chip__description">
                    {universe.description.length > 0 ? universe.description : t("No description.")}
                  </p>
                  <p className="mono subtle">
                    {worlds.items.filter((world) => world.universeId === universe.id).length}{" "}
                    {t("world(s)")} · v{universe.version}
                  </p>
                  <span className="row-actions universe-chip__actions">
                    <IconButton
                      label={t("Edit universe {name}", { name: universe.name })}
                      icon="edit"
                      size="sm"
                      tooltip={false}
                      onClick={() => setEditingUniverse(universe)}
                    />
                    <IconButton
                      label={t("Archive universe {name}", { name: universe.name })}
                      icon="archive"
                      size="sm"
                      tooltip={false}
                      onClick={() => setArchiving({ kind: "universe", universe })}
                    />
                  </span>
                </div>
              ))}
            </section>
          ) : null}

          {universes.items.length === 0 ? (
            <EmptyState
              title={t("No universe yet")}
              description={t(
                "Every world belongs to a universe. Create the first universe to unlock world creation.",
              )}
              icon="layers"
              action={
                <Button variant="primary" icon="plus" onClick={() => setUniverseOpen(true)}>
                  {t("New universe")}
                </Button>
              }
            />
          ) : worlds.items.length === 0 ? (
            <EmptyState
              title={t("No worlds yet")}
              description={t(
                "The universe exists but contains no worlds. Create the first world and it becomes available to Studio and the workspace selector.",
              )}
              icon="world"
              action={
                <Button variant="primary" icon="plus" onClick={() => setWorldOpen(true)}>
                  {t("New world")}
                </Button>
              }
            />
          ) : (
            <>
              <SearchField
                label={t("Search worlds")}
                value={query}
                onChange={setQuery}
                placeholder={t("Filter by world, universe or description")}
              />
              <DataTable
                columns={columns}
                rows={visibleWorlds}
                getRowKey={(world) => world.id}
                caption={t("Stored worlds")}
                onRowActivate={onSelect}
                emptyContent={<span className="subtle">{t("No worlds match this filter.")}</span>}
              />
              {worlds.hasMore ? (
                <p className="subtle table-note">
                  {t(
                    "Showing the first {n} of {m} stored worlds. Additional pages are not loaded by this view.",
                    { n: worlds.items.length, m: worlds.total },
                  )}
                </p>
              ) : (
                <p className="subtle table-note">
                  {t("{count} world(s) loaded. Select a row to inspect its stored fields.", {
                    count: worlds.items.length,
                  })}
                </p>
              )}
            </>
          )}
        </>
      ) : null}

      {universeOpen ? (
        <NewUniverseDialog
          onClose={() => setUniverseOpen(false)}
          onCreated={() => {
            app.reloadWorkspace();
          }}
        />
      ) : null}
      {editingUniverse !== null ? (
        <EditUniverseDialog
          universe={editingUniverse}
          onClose={() => setEditingUniverse(null)}
          onUpdated={() => {
            setEditingUniverse(null);
            app.reloadWorkspace();
          }}
        />
      ) : null}
      {editingWorld !== null ? (
        <EditWorldDialog
          world={editingWorld}
          onClose={() => setEditingWorld(null)}
          onUpdated={(updated) => {
            setEditingWorld(null);
            app.reloadWorkspace();
            onSelect(updated);
          }}
        />
      ) : null}
      {archiving !== null ? (
        <ArchiveEntityDialog
          entityKind={archiving.kind}
          entityName={
            archiving.kind === "universe" ? archiving.universe.name : archiving.world.name
          }
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            if (archiving.kind === "universe") {
              const archived = await app.client.archiveUniverse(archiving.universe.id);
              toast.notify({
                tone: "success",
                title: t("Universe archived"),
                description: archived.name,
              });
            } else {
              const archived = await app.client.archiveWorld(archiving.world.id);
              if (app.selectedWorldId === archived.id) app.selectWorld(null);
              toast.notify({
                tone: "success",
                title: t("World archived"),
                description: archived.name,
              });
            }
            setArchiving(null);
            app.reloadWorkspace();
          }}
        />
      ) : null}
      {worldOpen && universes !== null ? (
        <NewWorldDialog
          universeIds={universes.items.map((universe) => ({
            id: universe.id,
            name: universe.name,
          }))}
          onClose={() => setWorldOpen(false)}
          onCreated={(world) => {
            app.reloadWorkspace();
            app.selectWorld(world.id);
            onSelect(world);
          }}
        />
      ) : null}
    </div>
  );
}

function NewUniverseDialog({
  onClose,
  onCreated,
}: {
  readonly onClose: () => void;
  readonly onCreated: () => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      return { ok: false, message: t("A universe name is required.") };
    }
    try {
      const universe = await app.client.createUniverse({
        name: trimmed,
        description: description.trim(),
      });
      toast.notify({ tone: "success", title: t("Universe created"), description: universe.name });
      onCreated();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New universe")}
      description={t("A universe groups worlds under one narrative container.")}
      submitLabel={t("Create universe")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}

function NewWorldDialog({
  universeIds,
  onClose,
  onCreated,
}: {
  readonly universeIds: readonly { readonly id: string; readonly name: string }[];
  readonly onClose: () => void;
  readonly onCreated: (world: WorldDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const firstUniverseId = universeIds[0]?.id ?? "";
  const [universeId, setUniverseId] = useState(firstUniverseId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A world name is required.") };
    if (universeId.length === 0) return { ok: false, message: t("Select a universe.") };
    try {
      const world = await app.client.createWorld({
        universeId,
        name: trimmed,
        description: description.trim(),
      });
      toast.notify({ tone: "success", title: t("World created"), description: world.name });
      onCreated(world);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New world")}
      description={t("The new world is selected as the workspace context on success.")}
      submitLabel={t("Create world")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Universe")}</span>
        <select
          className="select"
          name="universeId"
          value={universeId}
          onChange={(event) => setUniverseId(event.target.value)}
          required
        >
          {universeIds.map((universe) => (
            <option key={universe.id} value={universe.id}>
              {universe.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}

/* ------------------------------------------------------------------ Stories */

function StoriesSection({ onSelect }: { readonly onSelect: (story: StoryDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, reloadWorkspace } = app;
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StoryDto | null>(null);
  const [archiving, setArchiving] = useState<StoryDto | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error(t("No world selected")));
      }
      return client.listStories({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
  // Stories are archived through their stored status; active Studio lists exclude them
  // while Archive keeps the preserved record visible.
  const items =
    resource.state.status === "success"
      ? latestFirst(resource.state.data.items.filter((story) => story.status !== "archived"))
      : [];
  const normalized = query.trim().toLowerCase();
  const visible = items.filter(
    (story) =>
      normalized.length === 0 ||
      story.name.toLowerCase().includes(normalized) ||
      story.description.toLowerCase().includes(normalized) ||
      story.status.includes(normalized),
  );

  const columns: readonly DataTableColumn<StoryDto>[] = [
    {
      id: "name",
      header: t("Story"),
      cell: (story) => <span className="cell-title editorial">{story.name}</span>,
    },
    {
      id: "status",
      header: t("Status"),
      cell: (story) => <Badge tone={storyTone(story.status)}>{t(story.status)}</Badge>,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (story) => <span className="mono">v{story.version}</span>,
    },
    {
      id: "modified",
      header: t("Modified"),
      cell: (story) => <span className="mono subtle">{formatTimestamp(story.modifiedAt)}</span>,
      hideOnCompact: true,
    },
    {
      id: "actions",
      header: t("Actions"),
      width: "92px",
      cell: (story) => (
        <span className="row-actions">
          <IconButton
            label={t("Edit story {name}", { name: story.name })}
            icon="edit"
            size="sm"
            tooltip={false}
            disabled={story.status === "archived"}
            onClick={(event) => {
              event.stopPropagation();
              setEditing(story);
            }}
          />
          <IconButton
            label={t("Archive story {name}", { name: story.name })}
            icon="archive"
            size="sm"
            tooltip={false}
            disabled={story.status === "archived"}
            onClick={(event) => {
              event.stopPropagation();
              setArchiving(story);
            }}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="page" data-testid="studio-stories">
      <PageHeader
        eyebrow={t("Studio · Construct")}
        title={t("Stories")}
        description={t(
          "Stories organize narrative arcs inside the selected world. Status reflects the stored story record.",
        )}
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setOpen(true)}
            disabled={selectedWorld === null}
          >
            {t("New story")}
          </Button>
        }
      />

      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading stories…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Stories unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            items.length === 0 ? (
              <EmptyState
                title={t("No stories in this world")}
                description={t(
                  "Create the first story to group sessions and narrative arcs under this world.",
                )}
                icon="story"
                action={
                  <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
                    {t("New story")}
                  </Button>
                }
              />
            ) : (
              <>
                <SearchField
                  label={t("Search stories")}
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Filter by name, description or status")}
                />
                <DataTable
                  columns={columns}
                  rows={visible}
                  getRowKey={(story) => story.id}
                  caption={t("Stories in the selected world")}
                  onRowActivate={onSelect}
                  emptyContent={
                    <span className="subtle">{t("No stories match this filter.")}</span>
                  }
                />
                {resource.state.data.hasMore ? (
                  <p className="subtle table-note">
                    {t("Showing the first {n} of {m} stories.", {
                      n: resource.state.data.items.length,
                      m: resource.state.data.total,
                    })}
                  </p>
                ) : null}
              </>
            )
          ) : null}
        </>
      )}

      {editing !== null ? (
        <EditStoryDialog
          story={editing}
          onClose={() => setEditing(null)}
          onUpdated={(updated) => {
            setEditing(null);
            resource.reload();
            reloadWorkspace();
            onSelect(updated);
          }}
        />
      ) : null}
      {archiving !== null ? (
        <ArchiveEntityDialog
          entityKind="story"
          entityName={archiving.name}
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            const archived = await app.client.archiveStory(archiving.id);
            toast.notify({
              tone: "success",
              title: t("Story archived"),
              description: archived.name,
            });
            setArchiving(null);
            resource.reload();
            reloadWorkspace();
            onSelect(archived);
          }}
        />
      ) : null}
      {open && selectedWorldId !== null ? (
        <NewStoryDialog
          worldId={selectedWorldId}
          onClose={() => setOpen(false)}
          onCreated={() => {
            resource.reload();
            reloadWorkspace();
          }}
          onNotify={(story) =>
            toast.notify({ tone: "success", title: t("Story created"), description: story.name })
          }
        />
      ) : null}
    </div>
  );
}

function NewStoryDialog({
  worldId,
  onClose,
  onCreated,
  onNotify,
}: {
  readonly worldId: string;
  readonly onClose: () => void;
  readonly onCreated: () => void;
  readonly onNotify: (story: StoryDto) => void;
}) {
  const app = useApp();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"draft" | "in_progress" | "completed">("draft");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A story name is required.") };
    try {
      const story = await app.client.createStory({
        worldId,
        name: trimmed,
        description: description.trim(),
        status,
      });
      onNotify(story);
      onCreated();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New story")}
      description={t("Stories are stored in the selected world.")}
      submitLabel={t("Create story")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Status")}</span>
        <select
          className="select"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as "draft" | "in_progress" | "completed")
          }
        >
          {STORY_STATUSES.filter((item) => item !== "archived").map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}

/* --------------------------------------------------------------- Characters */

function CharactersSection({ onSelect }: { readonly onSelect: (character: CharacterDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, reloadWorkspace } = app;
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CharacterDto | null>(null);
  const [archiving, setArchiving] = useState<CharacterDto | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error(t("No world selected")));
      }
      return client.listCharacters({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
  const items = resource.state.status === "success" ? latestFirst(resource.state.data.items) : [];
  const normalized = query.trim().toLowerCase();
  const visible = items.filter(
    (character) =>
      normalized.length === 0 ||
      character.name.toLowerCase().includes(normalized) ||
      character.description.toLowerCase().includes(normalized) ||
      character.currentState.status.toLowerCase().includes(normalized),
  );

  return (
    <div className="page" data-testid="studio-characters">
      <PageHeader
        eyebrow={t("Studio · Construct")}
        title={t("Characters")}
        description={t(
          "Characters belong to the selected world and carry a personality profile, attributes and current state.",
        )}
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setOpen(true)}
            disabled={selectedWorld === null}
          >
            {t("New character")}
          </Button>
        }
      />

      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading characters…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Characters unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            resource.state.data.items.length === 0 ? (
              <EmptyState
                title={t("No characters in this world")}
                description={t(
                  "Create the first character to begin building the cast of this world.",
                )}
                icon="character"
                action={
                  <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
                    {t("New character")}
                  </Button>
                }
              />
            ) : (
              <>
                <SearchField
                  label={t("Search characters")}
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Filter by name, description or state")}
                />
                {visible.length === 0 ? (
                  <p className="subtle">{t("No characters match this filter.")}</p>
                ) : (
                  <div
                    className="character-grid"
                    aria-label={t("Characters in the selected world")}
                  >
                    {visible.map((character) => (
                      <article key={character.id} className="character-card">
                        <div className="character-card__top">
                          <CharacterPortrait character={character} size="md" />
                          <div className="character-card__identity">
                            <p className="eyebrow">
                              {t("Character")} · v{character.version}
                            </p>
                            <h3 className="character-card__name editorial">{character.name}</h3>
                            <Badge tone="sage">{character.currentState.status}</Badge>
                          </div>
                        </div>
                        <p className="character-card__summary">
                          {character.description.length > 0
                            ? character.description
                            : t("No description recorded.")}
                        </p>
                        <p className="character-card__context subtle">
                          {characterContextLine(character)}
                        </p>
                        <div className="character-card__actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            icon="inspector"
                            onClick={() => onSelect(character)}
                          >
                            {t("Inspect")}
                          </Button>
                          <span className="row-actions">
                            <IconButton
                              label={t("Edit character {name}", { name: character.name })}
                              icon="edit"
                              size="sm"
                              tooltip={false}
                              onClick={() => setEditing(character)}
                            />
                            <IconButton
                              label={t("Archive character {name}", { name: character.name })}
                              icon="archive"
                              size="sm"
                              tooltip={false}
                              onClick={() => setArchiving(character)}
                            />
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                {resource.state.data.hasMore ? (
                  <p className="subtle table-note">
                    {t("Showing the first {n} of {m} characters.", {
                      n: resource.state.data.items.length,
                      m: resource.state.data.total,
                    })}
                  </p>
                ) : null}
              </>
            )
          ) : null}
        </>
      )}

      {editing !== null ? (
        <EditCharacterDialog
          character={editing}
          onClose={() => setEditing(null)}
          onUpdated={(updated) => {
            setEditing(null);
            resource.reload();
            reloadWorkspace();
            onSelect(updated);
          }}
        />
      ) : null}
      {archiving !== null ? (
        <ArchiveEntityDialog
          entityKind="character"
          entityName={archiving.name}
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            const archived = await app.client.archiveCharacter(archiving.id);
            toast.notify({
              tone: "success",
              title: t("Character archived"),
              description: archived.name,
            });
            setArchiving(null);
            resource.reload();
            reloadWorkspace();
            onSelect(archived);
          }}
        />
      ) : null}
      {open && selectedWorldId !== null ? (
        <NewCharacterDialog
          worldId={selectedWorldId}
          onClose={() => setOpen(false)}
          onCreated={() => {
            resource.reload();
            reloadWorkspace();
          }}
          onNotify={(character) =>
            toast.notify({
              tone: "success",
              title: t("Character created"),
              description: character.name,
            })
          }
        />
      ) : null}
    </div>
  );
}

export function NewCharacterDialog({
  worldId,
  onClose,
  onCreated,
  onNotify,
}: {
  readonly worldId: string;
  readonly onClose: () => void;
  readonly onCreated: () => void;
  readonly onNotify: (character: CharacterDto) => void;
}) {
  const app = useApp();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("active");
  const [portraitUrl, setPortraitUrl] = useState("");
  const [scenario, setScenario] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [exampleDialogue, setExampleDialogue] = useState("");
  const [creatorNotes, setCreatorNotes] = useState("");
  const [tags, setTags] = useState("");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A character name is required.") };
    const trimmedStatus = status.trim();
    if (trimmedStatus.length === 0) {
      return { ok: false, message: t("An initial state label is required.") };
    }
    try {
      const trimmedPortrait = portraitUrl.trim();
      const card = parseCharacterCard({
        scenario,
        firstMessage,
        exampleDialogue,
        creatorNotes,
        tags: tags.split(","),
      });
      const metadata: Record<string, string | string[]> = {};
      if (trimmedPortrait.length > 0) metadata["portraitUrl"] = trimmedPortrait;
      if (card.scenario.length > 0) metadata["scenario"] = card.scenario;
      if (card.firstMessage.length > 0) metadata["firstMessage"] = card.firstMessage;
      if (card.exampleDialogue.length > 0) metadata["exampleDialogue"] = card.exampleDialogue;
      if (card.creatorNotes.length > 0) metadata["creatorNotes"] = card.creatorNotes;
      if (card.tags.length > 0) metadata["tags"] = [...card.tags];
      const character = await app.client.createCharacter({
        worldId,
        name: trimmed,
        description: description.trim(),
        currentState: { status: trimmedStatus },
        ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      });
      onNotify(character);
      onCreated();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New character")}
      description={t(
        "Personality traits, attributes and conditions start empty and are shown in the inspector.",
      )}
      submitLabel={t("Create character")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Initial state")}</span>
        <input
          className="input"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          required
          maxLength={64}
          autoComplete="off"
        />
        <span className="field__hint">{t("Stored as the character's current state status.")}</span>
      </label>
      <label className="field">
        <span className="field__label">{t("Portrait URL (optional)")}</span>
        <input
          className="input"
          type="url"
          value={portraitUrl}
          onChange={(event) => setPortraitUrl(event.target.value)}
          maxLength={2000}
          placeholder="https://…"
          autoComplete="off"
        />
        <span className="field__hint">
          {t("Stored in character metadata as portraitUrl; falls back to a monogram.")}
        </span>
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
      <fieldset className="character-card-fields">
        <legend>{t("Character card")}</legend>
        <p className="field__hint">
          {t(
            "Card fields are optional, stored in character metadata and injected into narrative prompts.",
          )}
        </p>
        <label className="field">
          <span className="field__label">{t("Tags (comma separated)")}</span>
          <input
            className="input"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Scenario")}</span>
          <textarea
            className="textarea"
            value={scenario}
            onChange={(event) => setScenario(event.target.value)}
            rows={2}
            maxLength={4000}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Greeting")}</span>
          <textarea
            className="textarea"
            value={firstMessage}
            onChange={(event) => setFirstMessage(event.target.value)}
            rows={3}
            maxLength={8000}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Example dialogue")}</span>
          <textarea
            className="textarea"
            value={exampleDialogue}
            onChange={(event) => setExampleDialogue(event.target.value)}
            rows={3}
            maxLength={12000}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Creator notes")}</span>
          <textarea
            className="textarea"
            value={creatorNotes}
            onChange={(event) => setCreatorNotes(event.target.value)}
            rows={2}
            maxLength={4000}
          />
        </label>
      </fieldset>
    </FormDialog>
  );
}

/* ---------------------------------------------------------------- Locations */

function LocationsSection({ onSelect }: { readonly onSelect: (location: LocationDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, reloadWorkspace } = app;
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LocationDto | null>(null);
  const [archiving, setArchiving] = useState<LocationDto | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error(t("No world selected")));
      }
      return client.listLocations({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
  const items = resource.state.status === "success" ? latestFirst(resource.state.data.items) : [];
  const locationNames = new Map(
    (resource.state.status === "success" ? resource.state.data.items : []).map((location) => [
      location.id,
      location.name,
    ]),
  );
  const normalized = query.trim().toLowerCase();
  const visible = items.filter(
    (location) =>
      normalized.length === 0 ||
      location.name.toLowerCase().includes(normalized) ||
      location.description.toLowerCase().includes(normalized) ||
      location.locationType.includes(normalized),
  );

  const columns: readonly DataTableColumn<LocationDto>[] = [
    {
      id: "name",
      header: t("Location"),
      cell: (location) => <span className="cell-title editorial">{location.name}</span>,
    },
    {
      id: "type",
      header: t("Type"),
      cell: (location) => <Badge tone="terracotta">{t(location.locationType)}</Badge>,
    },
    {
      id: "parent",
      header: t("Parent"),
      cell: (location) =>
        location.parentId !== null
          ? (locationNames.get(location.parentId) ?? t("Unknown parent"))
          : "—",
      hideOnCompact: true,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (location) => <span className="mono">v{location.version}</span>,
    },
    {
      id: "actions",
      header: t("Actions"),
      width: "92px",
      cell: (location) => (
        <span className="row-actions">
          <IconButton
            label={t("Edit location {name}", { name: location.name })}
            icon="edit"
            size="sm"
            tooltip={false}
            onClick={(event) => {
              event.stopPropagation();
              setEditing(location);
            }}
          />
          <IconButton
            label={t("Archive location {name}", { name: location.name })}
            icon="archive"
            size="sm"
            tooltip={false}
            onClick={(event) => {
              event.stopPropagation();
              setArchiving(location);
            }}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="page" data-testid="studio-locations">
      <PageHeader
        eyebrow={t("Studio · Construct")}
        title={t("Locations")}
        description={t(
          "Locations describe places within the selected world and may reference a parent location.",
        )}
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setOpen(true)}
            disabled={selectedWorld === null}
          >
            {t("New location")}
          </Button>
        }
      />

      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading locations…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Locations unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            resource.state.data.items.length === 0 ? (
              <EmptyState
                title={t("No locations in this world")}
                description={t(
                  "Create regions, settlements, buildings, rooms or landmarks for this world.",
                )}
                icon="location"
                action={
                  <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
                    {t("New location")}
                  </Button>
                }
              />
            ) : (
              <>
                <SearchField
                  label={t("Search locations")}
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Filter by name, description or type")}
                />
                <DataTable
                  columns={columns}
                  rows={visible}
                  getRowKey={(location) => location.id}
                  caption={t("Locations in the selected world")}
                  onRowActivate={onSelect}
                  emptyContent={
                    <span className="subtle">{t("No locations match this filter.")}</span>
                  }
                />
                {resource.state.data.hasMore ? (
                  <p className="subtle table-note">
                    {t("Showing the first {n} of {m} locations.", {
                      n: resource.state.data.items.length,
                      m: resource.state.data.total,
                    })}
                  </p>
                ) : null}
              </>
            )
          ) : null}
        </>
      )}

      {editing !== null ? (
        <EditLocationDialog
          location={editing}
          parentOptions={
            resource.state.status === "success"
              ? resource.state.data.items.map((location) => ({
                  id: location.id,
                  name: location.name,
                }))
              : []
          }
          onClose={() => setEditing(null)}
          onUpdated={(updated) => {
            setEditing(null);
            resource.reload();
            reloadWorkspace();
            onSelect(updated);
          }}
        />
      ) : null}
      {archiving !== null ? (
        <ArchiveEntityDialog
          entityKind="location"
          entityName={archiving.name}
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            const archived = await app.client.archiveLocation(archiving.id);
            toast.notify({
              tone: "success",
              title: t("Location archived"),
              description: archived.name,
            });
            setArchiving(null);
            resource.reload();
            reloadWorkspace();
            onSelect(archived);
          }}
        />
      ) : null}
      {open && selectedWorldId !== null ? (
        <NewLocationDialog
          worldId={selectedWorldId}
          parentOptions={
            resource.state.status === "success"
              ? resource.state.data.items.map((location) => ({
                  id: location.id,
                  name: location.name,
                }))
              : []
          }
          onClose={() => setOpen(false)}
          onCreated={() => {
            resource.reload();
            reloadWorkspace();
          }}
          onNotify={(location) =>
            toast.notify({
              tone: "success",
              title: t("Location created"),
              description: location.name,
            })
          }
        />
      ) : null}
    </div>
  );
}

function NewLocationDialog({
  worldId,
  parentOptions,
  onClose,
  onCreated,
  onNotify,
}: {
  readonly worldId: string;
  readonly parentOptions: readonly { readonly id: string; readonly name: string }[];
  readonly onClose: () => void;
  readonly onCreated: () => void;
  readonly onNotify: (location: LocationDto) => void;
}) {
  const app = useApp();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [locationType, setLocationType] = useState<LocationTypeDto>("region");
  const [parentId, setParentId] = useState("");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A location name is required.") };
    try {
      const location = await app.client.createLocation({
        worldId,
        name: trimmed,
        description: description.trim(),
        locationType,
        ...(parentId.length > 0 ? { parentId } : {}),
      });
      onNotify(location);
      onCreated();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New location")}
      description={t("Locations are stored in the selected world.")}
      submitLabel={t("Create location")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">{t("Type")}</span>
          <select
            className="select"
            value={locationType}
            onChange={(event) => setLocationType(event.target.value as LocationTypeDto)}
          >
            {LOCATION_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{t("Parent location")}</span>
          <select
            className="select"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
          >
            <option value="">{t("None (top level)")}</option>
            {parentOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}
