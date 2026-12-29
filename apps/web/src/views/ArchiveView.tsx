import { useCallback, useEffect, useState } from "react";
import type {
  CharacterDto,
  EventDto,
  LocationDto,
  SessionDto,
  StoryDto,
  UniverseDto,
  WorldDto,
} from "@narrative/contracts";
import { Badge, type BadgeTone } from "../components/Badge";
import { Button } from "../components/Button";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { LoadingState } from "../components/LoadingState";
import { ActivityPanel, InspectorPanel } from "../components/Panels";
import { SearchField } from "../components/SearchField";
import { Tabs } from "../components/Tabs";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApiResource } from "../data/useApiResource";
import { formatTimestamp, latestFirst, prettyJson, sessionStatusLabel } from "../format";
import {
  buildPreservationBundle,
  downloadJsonFile,
  preservationFileName,
} from "../export/preservation";
import { useApp } from "../state/app-context";
import { SessionInspector } from "./SessionInspector";
import { DetailRow, EventFeed, InlineNotice, PageHeader, WorldNote } from "./shared";
import { t } from "../i18n";

type LibraryRecord =
  | { readonly kind: "universe"; readonly universe: UniverseDto }
  | { readonly kind: "world"; readonly world: WorldDto }
  | { readonly kind: "story"; readonly story: StoryDto }
  | { readonly kind: "character"; readonly character: CharacterDto }
  | { readonly kind: "location"; readonly location: LocationDto };

type ArchiveSelection =
  | LibraryRecord
  | { readonly kind: "event"; readonly event: EventDto }
  | { readonly kind: "session"; readonly session: SessionDto };

type LibraryTab = "universes" | "worlds" | "stories" | "characters" | "locations";

const VERSION_TYPES = [
  "all",
  "World",
  "Universe",
  "Story",
  "Character",
  "Location",
  "Relationship",
  "Session",
] as const;
type VersionTypeFilter = (typeof VERSION_TYPES)[number];

interface VersionRow {
  readonly id: string;
  readonly type: Exclude<VersionTypeFilter, "all">;
  readonly name: string;
  readonly scope: string;
  readonly version: number;
  readonly modifiedAt: string;
}

function libraryRecordTitle(record: LibraryRecord): string {
  switch (record.kind) {
    case "universe":
      return record.universe.name;
    case "world":
      return record.world.name;
    case "story":
      return record.story.name;
    case "character":
      return record.character.name;
    case "location":
      return record.location.name;
  }
}

function archiveSelectionTitle(selection: ArchiveSelection | null): string {
  if (selection === null) return t("No selection");
  if (selection.kind === "event") return selection.event.eventType;
  if (selection.kind === "session") {
    return t("Session {id}…", { id: selection.session.id.slice(0, 8) });
  }
  return libraryRecordTitle(selection);
}

function storyTone(status: StoryDto["status"]): BadgeTone {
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

function LibraryRecordDetails({ record }: { readonly record: LibraryRecord }) {
  if (record.kind === "universe") {
    const universe = record.universe;
    return (
      <div className="inspector-details" data-testid="inspector-content">
        <p className="eyebrow">{t("Universe")}</p>
        <h3 className="inspector-heading editorial">{universe.name}</h3>
        <p className="muted">
          {universe.description.length > 0 ? universe.description : t("No description.")}
        </p>
        <div className="badge-row">
          <Badge>
            {t("record v")}
            {universe.version}
          </Badge>
        </div>
        <dl className="detail-list">
          <DetailRow label={t("Universe ID")} mono>
            {universe.id}
          </DetailRow>
          <DetailRow label={t("Created")}>{formatTimestamp(universe.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(universe.modifiedAt)}</DetailRow>
          <DetailRow label={t("Archived")}>{formatTimestamp(universe.archivedAt)}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("Metadata")}</p>
          <pre className="json-block">{prettyJson(universe.metadata)}</pre>
        </div>
      </div>
    );
  }
  if (record.kind === "world") {
    const world = record.world;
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
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("World configuration")}</p>
          <pre className="json-block">{prettyJson(world.worldConfiguration)}</pre>
        </div>
      </div>
    );
  }
  if (record.kind === "story") {
    const story = record.story;
    return (
      <div className="inspector-details" data-testid="inspector-content">
        <p className="eyebrow">{t("Story")}</p>
        <h3 className="inspector-heading editorial">{story.name}</h3>
        <div className="badge-row">
          <Badge tone={storyTone(story.status)}>{t(story.status)}</Badge>
          <Badge>
            {t("record v")}
            {story.version}
          </Badge>
        </div>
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
          <DetailRow label={t("Created")}>{formatTimestamp(story.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(story.modifiedAt)}</DetailRow>
        </dl>
      </div>
    );
  }
  if (record.kind === "character") {
    const character = record.character;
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
          <DetailRow label={t("Created")}>{formatTimestamp(character.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(character.modifiedAt)}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("Personality")}</p>
          <pre className="json-block">{prettyJson(character.personality)}</pre>
        </div>
      </div>
    );
  }
  const location = record.location;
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
    </div>
  );
}

function EventDetails({ event }: { readonly event: EventDto }) {
  return (
    <div className="inspector-details" data-testid="inspector-content">
      <p className="eyebrow">{t("Immutable event")}</p>
      <h3 className="inspector-heading mono">{event.eventType}</h3>
      <div className="badge-row">
        <Badge tone="bronze">
          {t("seq")} {event.sequence}
        </Badge>
        <Badge>
          {t("schema v")}
          {event.schemaVersion}
        </Badge>
        {event.sessionId !== null ? (
          <Badge tone="sage">{t("session event")}</Badge>
        ) : (
          <Badge>{t("world event")}</Badge>
        )}
      </div>
      <dl className="detail-list">
        <DetailRow label={t("Event ID")} mono>
          {event.id}
        </DetailRow>
        <DetailRow label={t("World ID")} mono>
          {event.worldId}
        </DetailRow>
        <DetailRow label={t("Session ID")} mono>
          {event.sessionId ?? t("None")}
        </DetailRow>
        <DetailRow label={t("Occurred")}>{formatTimestamp(event.occurredAt)}</DetailRow>
        <DetailRow label={t("Recorded")}>{formatTimestamp(event.recordedAt)}</DetailRow>
        <DetailRow label={t("Caused by")} mono>
          {event.causedByEventId ?? t("None")}
        </DetailRow>
      </dl>
      <div className="json-section">
        <p className="eyebrow">{t("Payload")}</p>
        <pre className="json-block">{prettyJson(event.payload)}</pre>
      </div>
      <div className="json-section">
        <p className="eyebrow">
          {t("Related entities ({count})", { count: event.relatedEntities.length })}
        </p>
        <pre className="json-block">{prettyJson(event.relatedEntities)}</pre>
      </div>
    </div>
  );
}

export function ArchiveView({ section }: { readonly section: string }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, preferences, context } = app;
  const panels = context.panels.archive;
  const [selection, setSelection] = useState<ArchiveSelection | null>(null);
  const [sessionsRefreshKey, setSessionsRefreshKey] = useState(0);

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

  function select(next: ArchiveSelection): void {
    setSelection(next);
    app.setPanel("archive", "inspector", true);
  }

  const inspector = panels.inspector ? (
    <InspectorPanel
      title={archiveSelectionTitle(selection)}
      subtitle={
        selection === null
          ? t("Select a record to inspect")
          : selection.kind === "session"
            ? t("{status} · v{version} · runtime console", {
                status: sessionStatusLabel(selection.session.status),
                version: selection.session.version,
              })
            : selection.kind === "event"
              ? t("Immutable event record")
              : t("Stored record")
      }
      onClose={() => app.setPanel("archive", "inspector", false)}
    >
      {selection === null ? (
        <EmptyState
          title={t("Nothing selected")}
          description={t(
            "Select a catalog record or event to inspect it, or select a session to open its recovery state and runtime controls.",
          )}
          icon="inspector"
          compact
        />
      ) : selection.kind === "session" ? (
        <SessionInspector
          key={selection.session.id}
          session={selection.session}
          onSessionUpdated={(updated) => {
            setSelection((previous) =>
              previous !== null && previous.kind === "session" && previous.session.id === updated.id
                ? { kind: "session", session: updated }
                : previous,
            );
          }}
          onRefreshList={() => setSessionsRefreshKey((value) => value + 1)}
        />
      ) : selection.kind === "event" ? (
        <EventDetails event={selection.event} />
      ) : (
        <LibraryRecordDetails record={selection} />
      )}
    </InspectorPanel>
  ) : null;

  const activity = panels.activity ? (
    <ActivityPanel
      title={t("Archive activity")}
      subtitle={selectedWorld ? selectedWorld.name : t("All worlds")}
      onClose={() => app.setPanel("archive", "activity", false)}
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
      data-density={preferences.density.archive}
      data-inspector={panels.inspector ? "true" : undefined}
      data-activity={panels.activity ? "true" : undefined}
      data-testid="archive-view"
    >
      <main id="main-content" className="env-main" tabIndex={-1}>
        {section === "versions" ? (
          <VersionsSection />
        ) : section === "events" ? (
          <ArchiveEventsSection onSelect={(event) => select({ kind: "event", event })} />
        ) : section === "sessions" ? (
          <SessionsSection
            refreshKey={sessionsRefreshKey}
            onSelect={(session) => select({ kind: "session", session })}
          />
        ) : (
          <LibrarySection onSelect={(record) => select(record)} />
        )}
      </main>
      {inspector}
      {activity}
    </div>
  );
}

/* ------------------------------------------------------------------- Library */

function LibrarySection({ onSelect }: { readonly onSelect: (record: LibraryRecord) => void }) {
  const app = useApp();
  const { client } = app;
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<LibraryTab>("worlds");
  const [query, setQuery] = useState("");

  const loader = useCallback(
    async (signal: AbortSignal) => {
      const [universes, worlds, stories, characters, locations] = await Promise.all([
        client.listUniverses({ limit: 100, includeArchived: true }, { signal }),
        client.listWorlds({ limit: 100, includeArchived: true }, { signal }),
        client.listStories({ limit: 100 }, { signal }),
        client.listCharacters({ limit: 100, includeArchived: true }, { signal }),
        client.listLocations({ limit: 100, includeArchived: true }, { signal }),
      ]);
      return { universes, worlds, stories, characters, locations };
    },
    [client],
  );
  const resource = useApiResource(loader);
  const data = resource.state.status === "success" ? resource.state.data : null;

  const normalized = query.trim().toLowerCase();
  const matches = (...values: readonly string[]): boolean =>
    normalized.length === 0 || values.some((value) => value.toLowerCase().includes(normalized));

  const worldNames = new Map((data?.worlds.items ?? []).map((world) => [world.id, world.name]));
  const universeNames = new Map(
    (data?.universes.items ?? []).map((universe) => [universe.id, universe.name]),
  );

  const worldColumns: readonly DataTableColumn<WorldDto>[] = [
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
    },
    {
      id: "modified",
      header: t("Modified"),
      cell: (world) => <span className="subtle mono">{formatTimestamp(world.modifiedAt)}</span>,
      hideOnCompact: true,
    },
  ];
  const universeColumns: readonly DataTableColumn<UniverseDto>[] = [
    {
      id: "name",
      header: t("Universe"),
      cell: (universe) => <span className="cell-title editorial">{universe.name}</span>,
    },
    {
      id: "description",
      header: t("Description"),
      cell: (universe) => (
        <span className="subtle">
          {universe.description.length > 0 ? universe.description : t("No description.")}
        </span>
      ),
      hideOnCompact: true,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (universe) => <span className="mono">v{universe.version}</span>,
    },
  ];
  const storyColumns: readonly DataTableColumn<StoryDto>[] = [
    {
      id: "name",
      header: t("Story"),
      cell: (story) => <span className="cell-title editorial">{story.name}</span>,
    },
    {
      id: "world",
      header: t("World"),
      cell: (story) => worldNames.get(story.worldId) ?? t("Unknown"),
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
  ];
  const characterColumns: readonly DataTableColumn<CharacterDto>[] = [
    {
      id: "name",
      header: t("Character"),
      cell: (character) => <span className="cell-title editorial">{character.name}</span>,
    },
    {
      id: "world",
      header: t("World"),
      cell: (character) => worldNames.get(character.worldId) ?? t("Unknown"),
    },
    {
      id: "state",
      header: t("State"),
      cell: (character) => <Badge tone="sage">{character.currentState.status}</Badge>,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (character) => <span className="mono">v{character.version}</span>,
    },
  ];
  const locationColumns: readonly DataTableColumn<LocationDto>[] = [
    {
      id: "name",
      header: t("Location"),
      cell: (location) => <span className="cell-title editorial">{location.name}</span>,
    },
    {
      id: "world",
      header: t("World"),
      cell: (location) => worldNames.get(location.worldId) ?? t("Unknown"),
    },
    {
      id: "type",
      header: t("Type"),
      cell: (location) => <Badge tone="terracotta">{t(location.locationType)}</Badge>,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (location) => <span className="mono">v{location.version}</span>,
    },
  ];

  const anyRecords =
    data !== null &&
    data.universes.items.length +
      data.worlds.items.length +
      data.stories.items.length +
      data.characters.items.length +
      data.locations.items.length >
      0;
  const anyHasMore =
    data !== null &&
    (data.universes.hasMore ||
      data.worlds.hasMore ||
      data.stories.hasMore ||
      data.characters.hasMore ||
      data.locations.hasMore);

  return (
    <div className="page" data-testid="archive-library">
      <PageHeader
        eyebrow={t("Archive · Preserve")}
        title={t("Library")}
        description={t(
          "Catalog of stored records across every world. Rows open their stored fields in the inspector; scope is global even when a workspace world is selected.",
        )}
        actions={
          <>
            <Button
              variant="secondary"
              icon="refresh"
              loading={resource.refreshing}
              onClick={resource.reload}
            >
              {t("Refresh catalog")}
            </Button>
            <Button
              variant="secondary"
              icon="archive"
              disabled={data === null || !anyRecords}
              onClick={() => {
                if (data === null) return;
                const bundle = buildPreservationBundle({
                  universes: data.universes,
                  worlds: data.worlds,
                  stories: data.stories,
                  characters: data.characters,
                  locations: data.locations,
                });
                const downloaded = downloadJsonFile(preservationFileName(), bundle);
                if (downloaded) {
                  toast.notify({
                    tone: "success",
                    title: t("Loaded records exported"),
                    description: t(
                      "The JSON file contains only the records loaded in this view, not unloaded pages.",
                    ),
                  });
                }
              }}
            >
              {t("Export loaded records")}
            </Button>
          </>
        }
      />
      {resource.state.status === "loading" ? <LoadingState label={t("Loading catalog…")} /> : null}
      {resource.state.status === "error" ? (
        <ErrorState
          title={t("Catalog unavailable")}
          message={resource.state.error.message}
          onRetry={resource.reload}
        />
      ) : null}
      {data !== null && !anyRecords ? (
        <EmptyState
          title={t("The catalog is empty")}
          description={t(
            "No universes, worlds, stories, characters or locations exist yet. Create records in Studio; they will appear here once stored.",
          )}
          icon="library"
          action={
            <a className="btn" data-variant="primary" href="#/studio/worlds">
              <span className="btn__label">{t("Open Studio · Worlds")}</span>
            </a>
          }
        />
      ) : null}
      {data !== null && anyRecords ? (
        <>
          <section
            className="settings-card archive-preservation"
            data-testid="archive-preservation"
          >
            <div className="settings-card__head">
              <div>
                <p className="eyebrow">{t("Preservation snapshot")}</p>
                <h2 className="settings-card__title">{t("Loaded records available for export")}</h2>
              </div>
              <Badge tone={anyHasMore ? "warning" : "sage"} dot>
                {anyHasMore ? t("Partial first page") : t("Complete loaded catalog")}
              </Badge>
            </div>
            <dl className="preservation-grid">
              {(
                [
                  ["Universes", data.universes],
                  ["Worlds", data.worlds],
                  ["Stories", data.stories],
                  ["Characters", data.characters],
                  ["Locations", data.locations],
                ] as const
              ).map(([label, collection]) => (
                <div key={label} className="preservation-stat">
                  <dt>{t(label)}</dt>
                  <dd>
                    <span className="mono preservation-stat__loaded">
                      {collection.items.length}
                    </span>
                    <span className="subtle"> / {collection.total}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="muted settings-note">
              {anyHasMore
                ? t(
                    "At least one collection has more records on the server than were loaded on the first page (up to 100 per collection). Export includes only the loaded records and marks the partial collections.",
                  )
                : t(
                    "Every collection fit on the first loaded page. The export is a JSON snapshot of the stored records shown here; it is not a database backup and contains no revision history.",
                  )}
            </p>
          </section>
          <SearchField
            label={t("Search library")}
            value={query}
            onChange={setQuery}
            placeholder={t("Filter the active catalog tab")}
          />
          <Tabs
            label={t("Catalog collections")}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as LibraryTab)}
            items={[
              {
                id: "worlds",
                label: t("Worlds ({count})", { count: data.worlds.total }),
                content: (
                  <DataTable
                    columns={worldColumns}
                    rows={latestFirst(
                      data.worlds.items.filter((world) =>
                        matches(
                          world.name,
                          world.description,
                          universeNames.get(world.universeId) ?? "",
                        ),
                      ),
                    )}
                    getRowKey={(world) => world.id}
                    caption="All worlds"
                    onRowActivate={(world) => onSelect({ kind: "world", world })}
                    emptyContent={
                      <span className="subtle">{t("No worlds match this filter.")}</span>
                    }
                  />
                ),
              },
              {
                id: "universes",
                label: t("Universes ({count})", { count: data.universes.total }),
                content: (
                  <DataTable
                    columns={universeColumns}
                    rows={latestFirst(
                      data.universes.items.filter((universe) =>
                        matches(universe.name, universe.description),
                      ),
                    )}
                    getRowKey={(universe) => universe.id}
                    caption="All universes"
                    onRowActivate={(universe) => onSelect({ kind: "universe", universe })}
                    emptyContent={
                      <span className="subtle">{t("No universes match this filter.")}</span>
                    }
                  />
                ),
              },
              {
                id: "stories",
                label: t("Stories ({count})", { count: data.stories.total }),
                content: (
                  <DataTable
                    columns={storyColumns}
                    rows={latestFirst(
                      data.stories.items.filter((story) =>
                        matches(
                          story.name,
                          story.description,
                          story.status,
                          worldNames.get(story.worldId) ?? "",
                        ),
                      ),
                    )}
                    getRowKey={(story) => story.id}
                    caption="All stories"
                    onRowActivate={(story) => onSelect({ kind: "story", story })}
                    emptyContent={
                      <span className="subtle">{t("No stories match this filter.")}</span>
                    }
                  />
                ),
              },
              {
                id: "characters",
                label: t("Characters ({count})", { count: data.characters.total }),
                content: (
                  <DataTable
                    columns={characterColumns}
                    rows={latestFirst(
                      data.characters.items.filter((character) =>
                        matches(
                          character.name,
                          character.description,
                          character.currentState.status,
                          worldNames.get(character.worldId) ?? "",
                        ),
                      ),
                    )}
                    getRowKey={(character) => character.id}
                    caption="All characters"
                    onRowActivate={(character) => onSelect({ kind: "character", character })}
                    emptyContent={
                      <span className="subtle">{t("No characters match this filter.")}</span>
                    }
                  />
                ),
              },
              {
                id: "locations",
                label: t("Locations ({count})", { count: data.locations.total }),
                content: (
                  <DataTable
                    columns={locationColumns}
                    rows={latestFirst(
                      data.locations.items.filter((location) =>
                        matches(
                          location.name,
                          location.description,
                          location.locationType,
                          worldNames.get(location.worldId) ?? "",
                        ),
                      ),
                    )}
                    getRowKey={(location) => location.id}
                    caption="All locations"
                    onRowActivate={(location) => onSelect({ kind: "location", location })}
                    emptyContent={
                      <span className="subtle">{t("No locations match this filter.")}</span>
                    }
                  />
                ),
              },
            ]}
          />
          <p className="subtle table-note">
            {t(
              "Counts are server-reported totals; tables show records from the first fetched page (up to 100 per collection).",
            )}
          </p>
        </>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Versions */

function VersionsSection() {
  const { client } = useApp();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<VersionTypeFilter>("all");

  const loader = useCallback(
    async (signal: AbortSignal) => {
      const [universes, worlds, stories, characters, locations, relationships, sessions] =
        await Promise.all([
          client.listUniverses({ limit: 100, includeArchived: true }, { signal }),
          client.listWorlds({ limit: 100, includeArchived: true }, { signal }),
          client.listStories({ limit: 100 }, { signal }),
          client.listCharacters({ limit: 100, includeArchived: true }, { signal }),
          client.listLocations({ limit: 100, includeArchived: true }, { signal }),
          client.listRelationships({ limit: 100, includeArchived: true }, { signal }),
          client.listSessions({ limit: 100 }, { signal }),
        ]);
      return { universes, worlds, stories, characters, locations, relationships, sessions };
    },
    [client],
  );
  const resource = useApiResource(loader);
  const data = resource.state.status === "success" ? resource.state.data : null;

  const rows: VersionRow[] = [];
  let anyHasMore = false;
  if (data !== null) {
    const worldNames = new Map(data.worlds.items.map((world) => [world.id, world.name]));
    const universeNames = new Map(
      data.universes.items.map((universe) => [universe.id, universe.name]),
    );
    const collections = [
      data.universes,
      data.worlds,
      data.stories,
      data.characters,
      data.locations,
      data.relationships,
      data.sessions,
    ];
    anyHasMore = collections.some((collection) => collection.hasMore);
    for (const universe of data.universes.items) {
      rows.push({
        id: universe.id,
        type: "Universe",
        name: universe.name,
        scope: "—",
        version: universe.version,
        modifiedAt: universe.modifiedAt,
      });
    }
    for (const world of data.worlds.items) {
      rows.push({
        id: world.id,
        type: "World",
        name: world.name,
        scope: universeNames.get(world.universeId) ?? t("Unknown universe"),
        version: world.version,
        modifiedAt: world.modifiedAt,
      });
    }
    for (const story of data.stories.items) {
      rows.push({
        id: story.id,
        type: "Story",
        name: story.name,
        scope: worldNames.get(story.worldId) ?? t("Unknown world"),
        version: story.version,
        modifiedAt: story.modifiedAt,
      });
    }
    for (const character of data.characters.items) {
      rows.push({
        id: character.id,
        type: "Character",
        name: character.name,
        scope: worldNames.get(character.worldId) ?? t("Unknown world"),
        version: character.version,
        modifiedAt: character.modifiedAt,
      });
    }
    for (const location of data.locations.items) {
      rows.push({
        id: location.id,
        type: "Location",
        name: location.name,
        scope: worldNames.get(location.worldId) ?? t("Unknown world"),
        version: location.version,
        modifiedAt: location.modifiedAt,
      });
    }
    for (const relationship of data.relationships.items) {
      rows.push({
        id: relationship.id,
        type: "Relationship",
        name: t("{type}: {source} → {target}", {
          type: t(relationship.relationshipType),
          source: relationship.sourceEntityId.slice(0, 8),
          target: relationship.targetEntityId.slice(0, 8),
        }),
        scope: worldNames.get(relationship.worldId) ?? t("Unknown world"),
        version: relationship.version,
        modifiedAt: relationship.modifiedAt,
      });
    }
    for (const session of data.sessions.items) {
      rows.push({
        id: session.id,
        type: "Session",
        name: session.id,
        scope: worldNames.get(session.worldId) ?? t("Unknown world"),
        version: session.version,
        modifiedAt: session.modifiedAt,
      });
    }
  }
  rows.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt) || a.type.localeCompare(b.type));

  const normalized = query.trim().toLowerCase();
  const visible = rows.filter((row) => {
    if (typeFilter !== "all" && row.type !== typeFilter) return false;
    if (normalized.length === 0) return true;
    return (
      row.name.toLowerCase().includes(normalized) ||
      row.scope.toLowerCase().includes(normalized) ||
      row.id.toLowerCase().includes(normalized) ||
      row.type.toLowerCase().includes(normalized)
    );
  });

  const columns: readonly DataTableColumn<VersionRow>[] = [
    {
      id: "type",
      header: t("Type"),
      cell: (row) => (
        <Badge tone={row.type === "World" ? "bronze" : "neutral"}>{t(row.type)}</Badge>
      ),
    },
    {
      id: "name",
      header: t("Record"),
      cell: (row) => (
        <span className="cell-title">
          {row.name.length > 42 ? `${row.name.slice(0, 40)}…` : row.name}
        </span>
      ),
    },
    {
      id: "scope",
      header: t("Scope"),
      cell: (row) => row.scope,
      hideOnCompact: true,
    },
    {
      id: "version",
      header: t("Current version"),
      cell: (row) => <span className="mono">v{row.version}</span>,
    },
    {
      id: "modified",
      header: t("Last modified"),
      cell: (row) => <span className="mono subtle">{formatTimestamp(row.modifiedAt)}</span>,
      hideOnCompact: true,
    },
  ];

  return (
    <div className="page" data-testid="archive-versions">
      <PageHeader
        eyebrow={t("Archive · Preserve")}
        title={t("Versions")}
        description={t(
          "Current version catalog of non-archived records returned by the list endpoints. Each record carries an optimistic version number.",
        )}
        actions={
          <Button
            variant="secondary"
            icon="refresh"
            loading={resource.refreshing}
            onClick={resource.reload}
          >
            {t("Refresh versions")}
          </Button>
        }
      />
      <InlineNotice tone="info" title={t("Current versions only — no revision history endpoint")}>
        {t(
          "The backend stores the current version of each record and rejects stale writes through expectedVersion checks. It does not expose previous revisions or a diff history, so this view shows only the current version catalog. Immutable events are separate (see Event history).",
        )}
      </InlineNotice>
      {resource.state.status === "loading" ? <LoadingState label={t("Loading versions…")} /> : null}
      {resource.state.status === "error" ? (
        <ErrorState
          title={t("Version catalog unavailable")}
          message={resource.state.error.message}
          onRetry={resource.reload}
        />
      ) : null}
      {data !== null ? (
        rows.length === 0 ? (
          <EmptyState
            title={t("No stored records")}
            description={t(
              "There are no current records to catalog. Create a universe or world in Studio to begin.",
            )}
            icon="versions"
          />
        ) : (
          <>
            <div className="filter-row">
              <SearchField
                label={t("Search versions")}
                value={query}
                onChange={setQuery}
                placeholder={t("Filter by record, scope, type or ID")}
              />
              <label className="field field--inline">
                <span className="field__label">{t("Record type")}</span>
                <select
                  className="select"
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value as VersionTypeFilter)}
                >
                  {VERSION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type === "all" ? t("All types") : t(type)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <DataTable
              columns={columns}
              rows={visible}
              getRowKey={(row) => `${row.type}:${row.id}`}
              caption="Current version of each stored record"
              emptyContent={<span className="subtle">{t("No records match these filters.")}</span>}
            />
            <p className="subtle table-note">
              {t(
                "Showing {n} of {m} loaded records. Each collection is loaded from its first page (up to 100 records){more}.",
                {
                  n: visible.length,
                  m: rows.length,
                  more: anyHasMore
                    ? t("; at least one collection has additional pages not loaded here")
                    : "",
                },
              )}
            </p>
          </>
        )
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------- Event history */

function ArchiveEventsSection({ onSelect }: { readonly onSelect: (event: EventDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, workspace } = app;
  const [query, setQuery] = useState("");

  const loader = useCallback(
    (signal: AbortSignal) =>
      client.listEvents({ limit: 100, worldId: selectedWorldId ?? undefined }, { signal }),
    [client, selectedWorldId],
  );
  const resource = useApiResource(loader);
  const worldNames = new Map(
    (workspace.state.status === "success" ? workspace.state.data.worlds.items : []).map((world) => [
      world.id,
      world.name,
    ]),
  );
  const events = resource.state.status === "success" ? latestFirst(resource.state.data.items) : [];
  const normalized = query.trim().toLowerCase();
  const visible = events.filter(
    (event) =>
      normalized.length === 0 ||
      event.eventType.toLowerCase().includes(normalized) ||
      String(event.sequence).includes(normalized) ||
      JSON.stringify(event.payload).toLowerCase().includes(normalized),
  );

  const columns: readonly DataTableColumn<EventDto>[] = [
    {
      id: "sequence",
      header: t("Seq"),
      cell: (event) => <span className="mono">{event.sequence}</span>,
    },
    {
      id: "type",
      header: t("Event type"),
      cell: (event) => <span className="mono cell-title">{event.eventType}</span>,
    },
    {
      id: "world",
      header: t("World"),
      cell: (event) => worldNames.get(event.worldId) ?? `${event.worldId.slice(0, 8)}…`,
      hideOnCompact: true,
    },
    {
      id: "occurred",
      header: t("Occurred"),
      cell: (event) => <span className="mono subtle">{formatTimestamp(event.occurredAt)}</span>,
    },
    {
      id: "session",
      header: t("Session"),
      cell: (event) =>
        event.sessionId !== null ? (
          <span className="mono">{event.sessionId.slice(0, 8)}…</span>
        ) : (
          <span className="subtle">{t("World event")}</span>
        ),
      hideOnCompact: true,
    },
  ];

  return (
    <div className="page" data-testid="archive-events">
      <PageHeader
        eyebrow={t("Archive · Preserve")}
        title={t("Event history")}
        description={t(
          "Immutable event records retained by the runtime. Updates and deletions are rejected by the API; this view is read-only by design.",
        )}
        actions={
          <Button
            variant="secondary"
            icon="refresh"
            loading={resource.refreshing}
            onClick={resource.reload}
          >
            {t("Refresh history")}
          </Button>
        }
      />
      {selectedWorld !== null ? (
        <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
      ) : (
        <p className="context-note">
          <span className="context-note__label">{t("Scope")}</span>
          <span className="context-note__value editorial">{t("All worlds")}</span>
        </p>
      )}
      {resource.state.status === "loading" ? (
        <LoadingState label={t("Loading event history…")} />
      ) : null}
      {resource.state.status === "error" ? (
        <ErrorState
          title={t("Event history unavailable")}
          message={resource.state.error.message}
          onRetry={resource.reload}
        />
      ) : null}
      {resource.state.status === "success" ? (
        resource.state.data.items.length === 0 ? (
          <EmptyState
            title={t("No events stored")}
            description={t(
              "The event log is empty for this scope. Recorded runtime and order events will be retained here immutably.",
            )}
            icon="event"
          />
        ) : (
          <>
            <SearchField
              label={t("Search event history")}
              value={query}
              onChange={setQuery}
              placeholder={t("Filter by type, sequence or payload text")}
            />
            <DataTable
              columns={columns}
              rows={visible}
              getRowKey={(event) => event.id}
              caption="Immutable event history"
              onRowActivate={onSelect}
              emptyContent={<span className="subtle">{t("No events match this filter.")}</span>}
            />
            <p className="subtle table-note">
              {t(
                "Newest first. Showing {n} of {m} stored events in the first fetched page{more}.",
                {
                  n: visible.length,
                  m: resource.state.data.total,
                  more: resource.state.data.hasMore ? ` ${t("(more exist beyond this page)")}` : "",
                },
              )}
            </p>
          </>
        )
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Sessions */

function sessionTone(status: SessionDto["status"]): BadgeTone {
  switch (status) {
    case "Active":
      return "sage";
    case "Paused":
      return "warning";
    case "Archived":
      return "terracotta";
    case "Completed":
      return "bronze";
    default:
      return "neutral";
  }
}

function SessionsSection({
  refreshKey,
  onSelect,
}: {
  readonly refreshKey: number;
  readonly onSelect: (session: SessionDto) => void;
}) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, workspace } = app;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const sessionsLoader = useCallback(
    (signal: AbortSignal) =>
      client.listSessions({ limit: 100, worldId: selectedWorldId ?? undefined }, { signal }),
    [client, selectedWorldId],
  );
  const sessions = useApiResource(sessionsLoader);
  const reloadSessions = sessions.reload;

  const storiesLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) return Promise.reject(new Error(t("No world selected")));
      return client.listStories({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const stories = useApiResource(selectedWorldId === null ? null : storiesLoader);
  const storyList = stories.state.status === "success" ? stories.state.data.items : [];

  useEffect(() => {
    if (refreshKey > 0) reloadSessions();
  }, [refreshKey, reloadSessions]);

  const worldNames = new Map(
    (workspace.state.status === "success" ? workspace.state.data.worlds.items : []).map((world) => [
      world.id,
      world.name,
    ]),
  );
  const storyNames = new Map(storyList.map((story) => [story.id, story.name]));
  const sessionItems =
    sessions.state.status === "success" ? latestFirst(sessions.state.data.items) : [];
  const normalized = query.trim().toLowerCase();
  const visible = sessionItems.filter(
    (session) =>
      normalized.length === 0 ||
      session.id.toLowerCase().includes(normalized) ||
      session.status.toLowerCase().includes(normalized) ||
      (worldNames.get(session.worldId) ?? "").toLowerCase().includes(normalized),
  );

  const columns: readonly DataTableColumn<SessionDto>[] = [
    {
      id: "session",
      header: t("Session"),
      cell: (session) => <span className="mono cell-title">{session.id.slice(0, 8)}…</span>,
    },
    {
      id: "status",
      header: t("Status"),
      cell: (session) => (
        <Badge tone={sessionTone(session.status)}>{sessionStatusLabel(session.status)}</Badge>
      ),
    },
    {
      id: "world",
      header: t("World"),
      cell: (session) => worldNames.get(session.worldId) ?? `${session.worldId.slice(0, 8)}…`,
      hideOnCompact: true,
    },
    {
      id: "story",
      header: t("Story"),
      cell: (session) =>
        session.worldId === selectedWorldId && storyNames.has(session.storyId)
          ? (storyNames.get(session.storyId) ?? session.storyId.slice(0, 8))
          : `${session.storyId.slice(0, 8)}…`,
      hideOnCompact: true,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (session) => <span className="mono">v{session.version}</span>,
    },
    {
      id: "started",
      header: t("Started"),
      cell: (session) => <span className="mono subtle">{formatTimestamp(session.startedAt)}</span>,
      hideOnCompact: true,
    },
  ];

  return (
    <div className="page" data-testid="archive-sessions">
      <PageHeader
        eyebrow={t("Archive · Preserve")}
        title={t("Sessions")}
        description={t(
          "Session records for simulation runs. Select a session to open its recovery state, runtime lifecycle commands and interaction console in the inspector.",
        )}
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setOpen(true)}
            disabled={selectedWorld === null}
          >
            {t("New session")}
          </Button>
        }
      />
      {selectedWorld !== null ? (
        <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
      ) : (
        <InlineNotice tone="info" title={t("No world selected")}>
          {t(
            "Showing sessions across all worlds. Select a world in the topbar to create a new session and to tie runtime commands to a world scope.",
          )}
        </InlineNotice>
      )}
      {sessions.state.status === "loading" ? <LoadingState label={t("Loading sessions…")} /> : null}
      {sessions.state.status === "error" ? (
        <ErrorState
          title={t("Sessions unavailable")}
          message={sessions.state.error.message}
          onRetry={sessions.reload}
        />
      ) : null}
      {sessions.state.status === "success" ? (
        sessions.state.data.items.length === 0 ? (
          <EmptyState
            title={t("No sessions yet")}
            description={
              selectedWorld === null
                ? t(
                    "No sessions exist in any world. Select a world and create a session once that world has a story.",
                  )
                : t(
                    "Create a session for a story in this world. The runtime owns all lifecycle rules; the session starts in Created state.",
                  )
            }
            icon="session"
            action={
              selectedWorld !== null ? (
                <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
                  {t("New session")}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <SearchField
              label={t("Search sessions")}
              value={query}
              onChange={setQuery}
              placeholder={t("Filter by session ID, status or world")}
            />
            <DataTable
              columns={columns}
              rows={visible}
              getRowKey={(session) => session.id}
              caption="Sessions"
              activeRowKey={undefined}
              onRowActivate={onSelect}
              emptyContent={<span className="subtle">{t("No sessions match this filter.")}</span>}
            />
            <p className="subtle table-note">
              {t(
                "Showing {n} of {m} sessions in the first fetched page{more}. Session creation and lifecycle use the real backend runtime endpoints.",
                {
                  n: visible.length,
                  m: sessions.state.data.total,
                  more: sessions.state.data.hasMore ? ` ${t("(more exist)")}` : "",
                },
              )}
            </p>
          </>
        )
      ) : null}

      {open && selectedWorldId !== null ? (
        <NewSessionDialog
          worldId={selectedWorldId}
          stories={storyList}
          storiesLoading={stories.state.status === "loading"}
          onClose={() => setOpen(false)}
          onCreated={(session) => {
            reloadSessions();
            onSelect(session);
          }}
        />
      ) : null}
    </div>
  );
}

function NewSessionDialog({
  worldId,
  stories,
  storiesLoading,
  onClose,
  onCreated,
}: {
  readonly worldId: string;
  readonly stories: readonly StoryDto[];
  readonly storiesLoading: boolean;
  readonly onClose: () => void;
  readonly onCreated: (session: SessionDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [storyId, setStoryId] = useState(stories[0]?.id ?? "");
  const effectiveStoryId = storyId.length > 0 ? storyId : (stories[0]?.id ?? "");

  async function submit(): Promise<FormSubmitResult> {
    if (effectiveStoryId.length === 0) {
      return { ok: false, message: t("Select a story. Create one in Studio → Stories first.") };
    }
    try {
      const session = await app.client.createSession({ storyId: effectiveStoryId, worldId });
      toast.notify({
        tone: "success",
        title: t("Session created"),
        description: t("Session {id}… is {status}.", {
          id: session.id.slice(0, 8),
          status: sessionStatusLabel(session.status),
        }),
      });
      onCreated(session);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New session")}
      description={t(
        "Sessions are created in Created state. Start and further lifecycle commands are issued from the session inspector.",
      )}
      submitLabel={t("Create session")}
      onClose={onClose}
      onSubmit={submit}
      submitDisabled={storiesLoading || stories.length === 0}
    >
      {storiesLoading ? (
        <LoadingState label={t("Loading stories for this world…")} compact />
      ) : stories.length === 0 ? (
        <InlineNotice tone="info" title={t("No stories in this world")}>
          {t("A session must reference a story. Create a story in Studio → Stories first.")}{" "}
          <a href="#/studio/stories">{t("Open Studio · Stories")}</a>
        </InlineNotice>
      ) : (
        <label className="field">
          <span className="field__label">{t("Story")}</span>
          <select
            className="select"
            value={effectiveStoryId}
            onChange={(event) => setStoryId(event.target.value)}
            required
          >
            {stories.map((story) => (
              <option key={story.id} value={story.id}>
                {story.name} ({t(story.status)})
              </option>
            ))}
          </select>
        </label>
      )}
    </FormDialog>
  );
}
