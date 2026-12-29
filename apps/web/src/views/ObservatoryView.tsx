import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type {
  CharacterDto,
  EntityType,
  EventDto,
  LocationDto,
  RelationshipDto,
  RelationshipTypeDto,
  SessionDto,
  StoryDto,
} from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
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
import { formatTimestamp, latestFirst, prettyJson, sessionStatusLabel } from "../format";
import { useApp } from "../state/app-context";
import { ArchiveEntityDialog, EditRelationshipDialog } from "./ManageDialogs";
import {
  DetailRow,
  EventFeed,
  InlineNotice,
  NoWorldState,
  PageHeader,
  StatBlock,
  WorldNote,
} from "./shared";
import { t } from "../i18n";

type ObservatorySelection =
  | { readonly kind: "relationship"; readonly relationship: RelationshipDto }
  | { readonly kind: "event"; readonly event: EventDto }
  | { readonly kind: "session"; readonly session: SessionDto };

const RELATIONSHIP_TYPES = [
  "ally",
  "rival",
  "family",
  "mentor",
  "knows",
  "self",
] as const satisfies readonly RelationshipTypeDto[];

function selectionTitle(selection: ObservatorySelection | null): string {
  if (selection === null) return t("No selection");
  if (selection.kind === "relationship")
    return t("{type} relationship", {
      type: t(selection.relationship.relationshipType),
    });
  if (selection.kind === "event") return selection.event.eventType;
  return t("Session {id}…", { id: selection.session.id.slice(0, 8) });
}

function sessionTone(status: SessionDto["status"]) {
  switch (status) {
    case "Active":
      return "sage" as const;
    case "Paused":
      return "warning" as const;
    case "Archived":
      return "terracotta" as const;
    case "Completed":
      return "bronze" as const;
    default:
      return "neutral" as const;
  }
}

function ObservationDetails({ selection }: { readonly selection: ObservatorySelection }) {
  if (selection.kind === "relationship") {
    const relationship = selection.relationship;
    return (
      <div className="inspector-details" data-testid="inspector-content">
        <p className="eyebrow">{t("Relationship")}</p>
        <h3 className="inspector-heading editorial">{t(relationship.relationshipType)}</h3>
        <div className="badge-row">
          <Badge tone="sage">{t(relationship.relationshipType)}</Badge>
          <Badge>{relationship.directed ? t("Directed") : t("Undirected")}</Badge>
          <Badge>v{relationship.version}</Badge>
        </div>
        <dl className="detail-list">
          <DetailRow label={t("Relationship ID")} mono>
            {relationship.id}
          </DetailRow>
          <DetailRow label={t("Source")} mono>
            {t(relationship.sourceEntityType)} · {relationship.sourceEntityId}
          </DetailRow>
          <DetailRow label={t("Target")} mono>
            {t(relationship.targetEntityType)} · {relationship.targetEntityId}
          </DetailRow>
          <DetailRow label={t("Created")}>{formatTimestamp(relationship.createdAt)}</DetailRow>
          <DetailRow label={t("Modified")}>{formatTimestamp(relationship.modifiedAt)}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("Attributes")}</p>
          <pre className="json-block">{prettyJson(relationship.attributes)}</pre>
        </div>
      </div>
    );
  }
  if (selection.kind === "event") {
    const event = selection.event;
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
          {event.sessionId !== null ? <Badge tone="sage">{t("session event")}</Badge> : null}
        </div>
        <dl className="detail-list">
          <DetailRow label={t("Event ID")} mono>
            {event.id}
          </DetailRow>
          <DetailRow label={t("Occurred")}>{formatTimestamp(event.occurredAt)}</DetailRow>
          <DetailRow label={t("Recorded")}>{formatTimestamp(event.recordedAt)}</DetailRow>
          <DetailRow label={t("Session")} mono>
            {event.sessionId ?? t("None (world event)")}
          </DetailRow>
          <DetailRow label={t("Caused by")} mono>
            {event.causedByEventId ?? t("None")}
          </DetailRow>
          <DetailRow label={t("Related entities")}>{event.relatedEntities.length}</DetailRow>
        </dl>
        <div className="json-section">
          <p className="eyebrow">{t("Payload")}</p>
          <pre className="json-block">{prettyJson(event.payload)}</pre>
        </div>
        <p className="subtle">
          {t("Events are immutable. The API rejects updates and deletions with a conflict error.")}
        </p>
      </div>
    );
  }
  const session = selection.session;
  return (
    <div className="inspector-details" data-testid="inspector-content">
      <p className="eyebrow">{t("Session")}</p>
      <h3 className="inspector-heading mono">{session.id.slice(0, 8)}…</h3>
      <div className="badge-row">
        <Badge tone={sessionTone(session.status)}>{sessionStatusLabel(session.status)}</Badge>
        <Badge>v{session.version}</Badge>
      </div>
      <dl className="detail-list">
        <DetailRow label={t("Session ID")} mono>
          {session.id}
        </DetailRow>
        <DetailRow label={t("Story ID")} mono>
          {session.storyId}
        </DetailRow>
        <DetailRow label={t("World ID")} mono>
          {session.worldId}
        </DetailRow>
        <DetailRow label={t("Started")}>{formatTimestamp(session.startedAt)}</DetailRow>
        <DetailRow label={t("Created")}>{formatTimestamp(session.createdAt)}</DetailRow>
        <DetailRow label={t("Modified")}>{formatTimestamp(session.modifiedAt)}</DetailRow>
      </dl>
      <div className="json-section">
        <p className="eyebrow">{t("Current state")}</p>
        <pre className="json-block">{prettyJson(session.currentState)}</pre>
      </div>
      <p className="subtle">
        {t("Lifecycle commands and interactions run from Archive → Sessions.")}
      </p>
    </div>
  );
}

export function ObservatoryView({ section }: { readonly section: string }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, preferences, context } = app;
  const panels = context.panels.observatory;
  const [selection, setSelection] = useState<ObservatorySelection | null>(null);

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

  function select(next: ObservatorySelection): void {
    setSelection(next);
    app.setPanel("observatory", "inspector", true);
  }

  const inspector = panels.inspector ? (
    <InspectorPanel
      title={selectionTitle(selection)}
      subtitle={selection !== null ? t("Stored record") : t("Select a row or timeline entry")}
      onClose={() => app.setPanel("observatory", "inspector", false)}
    >
      {selection !== null ? (
        <ObservationDetails selection={selection} />
      ) : (
        <EmptyState
          title={t("Nothing selected")}
          description={t(
            "Select a relationship, timeline entry, event or session to inspect its stored fields.",
          )}
          icon="inspector"
          compact
        />
      )}
    </InspectorPanel>
  ) : null;

  const activity = panels.activity ? (
    <ActivityPanel
      title={t("Observatory activity")}
      subtitle={selectedWorld ? selectedWorld.name : t("All worlds")}
      onClose={() => app.setPanel("observatory", "activity", false)}
      onRefresh={events.reload}
      refreshing={events.refreshing}
    >
      {events.state.status === "loading" ? (
        <LoadingState label={t("Loading events…")} compact />
      ) : null}
      {events.state.status === "error" ? (
        <ErrorState
          title={t("Event stream unavailable")}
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
      data-density={preferences.density.observatory}
      data-inspector={panels.inspector ? "true" : undefined}
      data-activity={panels.activity ? "true" : undefined}
      data-testid="observatory-view"
    >
      <main id="main-content" className="env-main" tabIndex={-1}>
        {section === "timeline" ? (
          <TimelineSection onSelect={(event) => select({ kind: "event", event })} />
        ) : section === "events" ? (
          <EventsSection onSelect={(event) => select({ kind: "event", event })} />
        ) : section === "analysis" ? (
          <AnalysisSection />
        ) : section === "simulations" ? (
          <SimulationsSection onSelect={(session) => select({ kind: "session", session })} />
        ) : (
          <RelationshipsSection
            onSelect={(relationship) => select({ kind: "relationship", relationship })}
          />
        )}
      </main>
      {inspector}
      {activity}
    </div>
  );
}

/* ------------------------------------------------------------ Relationships */

function RelationshipsSection({
  onSelect,
}: {
  readonly onSelect: (relationship: RelationshipDto) => void;
}) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, reloadWorkspace } = app;
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<RelationshipDto | null>(null);
  const [archiving, setArchiving] = useState<RelationshipDto | null>(null);

  const loader = useCallback(
    async (signal: AbortSignal) => {
      if (selectedWorldId === null) throw new Error(t("No world selected"));
      const [characters, locations, relationships] = await Promise.all([
        client.listCharacters({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listLocations({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listRelationships({ worldId: selectedWorldId, limit: 100 }, { signal }),
      ]);
      return { characters, locations, relationships };
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
  const data = resource.state.status === "success" ? resource.state.data : null;

  const entityNames = new Map<string, string>();
  for (const character of data?.characters.items ?? []) {
    entityNames.set(`character:${character.id}`, character.name);
  }
  for (const location of data?.locations.items ?? []) {
    entityNames.set(`location:${location.id}`, location.name);
  }
  const entityLabel = (type: EntityType, id: string): string =>
    entityNames.get(`${type}:${id}`) ?? t("{type} {id}…", { type: t(type), id: id.slice(0, 8) });

  const normalized = query.trim().toLowerCase();
  const relationships = latestFirst(data?.relationships.items ?? []);
  const visible = relationships.filter((relationship) => {
    if (normalized.length === 0) return true;
    return (
      relationship.relationshipType.includes(normalized) ||
      entityLabel(relationship.sourceEntityType, relationship.sourceEntityId)
        .toLowerCase()
        .includes(normalized) ||
      entityLabel(relationship.targetEntityType, relationship.targetEntityId)
        .toLowerCase()
        .includes(normalized)
    );
  });

  const columns: readonly DataTableColumn<RelationshipDto>[] = [
    {
      id: "type",
      header: t("Type"),
      cell: (relationship) => <Badge tone="sage">{t(relationship.relationshipType)}</Badge>,
    },
    {
      id: "source",
      header: t("Source"),
      cell: (relationship) => (
        <span>
          {entityLabel(relationship.sourceEntityType, relationship.sourceEntityId)}
          <span className="subtle mono">
            {" · "}
            {t(relationship.sourceEntityType)}
          </span>
        </span>
      ),
    },
    {
      id: "target",
      header: t("Target"),
      cell: (relationship) => (
        <span>
          {entityLabel(relationship.targetEntityType, relationship.targetEntityId)}
          <span className="subtle mono">
            {" · "}
            {t(relationship.targetEntityType)}
          </span>
        </span>
      ),
    },
    {
      id: "direction",
      header: t("Direction"),
      cell: (relationship) => (relationship.directed ? t("Directed") : t("Undirected")),
      hideOnCompact: true,
    },
    {
      id: "version",
      header: t("Version"),
      cell: (relationship) => <span className="mono">v{relationship.version}</span>,
    },
    {
      id: "actions",
      header: t("Actions"),
      width: "92px",
      cell: (relationship) => (
        <span className="row-actions">
          <IconButton
            label={t("Edit relationship {type}", {
              type: t(relationship.relationshipType),
            })}
            icon="edit"
            size="sm"
            tooltip={false}
            onClick={(event) => {
              event.stopPropagation();
              setEditing(relationship);
            }}
          />
          <IconButton
            label={t("Archive relationship {type}", {
              type: t(relationship.relationshipType),
            })}
            icon="archive"
            size="sm"
            tooltip={false}
            onClick={(event) => {
              event.stopPropagation();
              setArchiving(relationship);
            }}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="page" data-testid="observatory-relationships">
      <PageHeader
        eyebrow={t("Observatory · Analyze")}
        title={t("Relationships")}
        description={t(
          "The graph and table are built from stored relationship records, connected characters and locations in the selected world.",
        )}
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setOpen(true)}
            disabled={selectedWorld === null}
          >
            {t("New relationship")}
          </Button>
        }
      />

      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading relationship graph…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Relationships unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {data !== null ? (
            data.relationships.items.length === 0 ? (
              <EmptyState
                title={t("No relationships in this world")}
                description={t(
                  "Relationships connect existing characters and locations. Create entities in Studio, then connect them here.",
                )}
                icon="relationship"
                action={
                  <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
                    {t("New relationship")}
                  </Button>
                }
                secondaryAction={
                  <a className="btn" data-variant="ghost" href="#/studio/characters">
                    <span className="btn__label">{t("Open Studio · Characters")}</span>
                  </a>
                }
              />
            ) : (
              <>
                <RelationshipGraph
                  characters={data.characters.items}
                  locations={data.locations.items}
                  relationships={data.relationships.items}
                  onSelect={onSelect}
                  onEdit={(relationship) => setEditing(relationship)}
                  onArchive={(relationship) => setArchiving(relationship)}
                />
                <SearchField
                  label={t("Search relationships")}
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Filter by type or entity name")}
                />
                <DataTable
                  columns={columns}
                  rows={visible}
                  getRowKey={(relationship) => relationship.id}
                  caption={t("Stored relationships in the selected world")}
                  onRowActivate={onSelect}
                  emptyContent={
                    <span className="subtle">{t("No relationships match this filter.")}</span>
                  }
                />
                {data.relationships.hasMore ? (
                  <p className="subtle table-note">
                    {t("Showing the first {n} of {m} relationships. The graph is partial.", {
                      n: data.relationships.items.length,
                      m: data.relationships.total,
                    })}
                  </p>
                ) : null}
              </>
            )
          ) : null}
        </>
      )}

      {editing !== null ? (
        <EditRelationshipDialog
          relationship={editing}
          sourceLabel={entityLabel(editing.sourceEntityType, editing.sourceEntityId)}
          targetLabel={entityLabel(editing.targetEntityType, editing.targetEntityId)}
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
          entityKind="relationship"
          entityName={`${t(archiving.relationshipType)}: ${entityLabel(
            archiving.sourceEntityType,
            archiving.sourceEntityId,
          )} → ${entityLabel(archiving.targetEntityType, archiving.targetEntityId)}`}
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            const archived = await client.archiveRelationship(archiving.id);
            toast.notify({
              tone: "success",
              title: t("Relationship archived"),
              description: t(archived.relationshipType),
            });
            setArchiving(null);
            resource.reload();
            reloadWorkspace();
          }}
        />
      ) : null}
      {open && selectedWorldId !== null ? (
        <NewRelationshipDialog
          worldId={selectedWorldId}
          characters={data?.characters.items ?? []}
          locations={data?.locations.items ?? []}
          onClose={() => setOpen(false)}
          onCreated={() => {
            resource.reload();
            reloadWorkspace();
          }}
          onNotify={(relationship) =>
            toast.notify({
              tone: "success",
              title: t("Relationship created"),
              description: relationship.relationshipType,
            })
          }
        />
      ) : null}
    </div>
  );
}

function RelationshipGraph({
  characters,
  locations,
  relationships,
  onSelect,
  onEdit,
  onArchive,
}: {
  readonly characters: readonly CharacterDto[];
  readonly locations: readonly LocationDto[];
  readonly relationships: readonly RelationshipDto[];
  readonly onSelect: (relationship: RelationshipDto) => void;
  readonly onEdit: (relationship: RelationshipDto) => void;
  readonly onArchive: (relationship: RelationshipDto) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const nodes = useMemo(
    () => [
      ...characters.map((character) => ({
        key: `character:${character.id}`,
        id: character.id,
        name: character.name,
        type: "character" as const,
      })),
      ...locations.map((location) => ({
        key: `location:${location.id}`,
        id: location.id,
        name: location.name,
        type: "location" as const,
      })),
    ],
    [characters, locations],
  );

  const width = 680;
  const height = 420;
  const centerX = width / 2;
  const centerY = height / 2;
  const radiusX = 250;
  const radiusY = 155;
  const positions = new Map<string, { x: number; y: number }>();
  nodes.forEach((node, index) => {
    if (nodes.length === 1) {
      positions.set(node.id, { x: centerX, y: centerY });
      return;
    }
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / nodes.length;
    positions.set(node.id, {
      x: centerX + Math.cos(angle) * radiusX,
      y: centerY + Math.sin(angle) * radiusY,
    });
  });

  const graphEdges = relationships
    .map((relationship) => {
      const source = positions.get(relationship.sourceEntityId);
      const target = positions.get(relationship.targetEntityId);
      if (source === undefined || target === undefined) return null;
      return { relationship, source, target };
    })
    .filter((edge): edge is NonNullable<typeof edge> => edge !== null);

  const describedBy = graphEdges
    .map((edge) =>
      t("{type}: {source} → {target}", {
        type: t(edge.relationship.relationshipType),
        source:
          nodes.find((node) => node.id === edge.relationship.sourceEntityId)?.name ??
          edge.relationship.sourceEntityId,
        target:
          nodes.find((node) => node.id === edge.relationship.targetEntityId)?.name ??
          edge.relationship.targetEntityId,
      }),
    )
    .join("; ");

  const selectedNode = nodes.find((node) => node.key === selectedNodeKey) ?? null;
  const selectedEdge = graphEdges.find((edge) => edge.relationship.id === selectedEdgeId) ?? null;
  const nodeEdges =
    selectedNode !== null
      ? graphEdges.filter(
          (edge) =>
            edge.relationship.sourceEntityId === selectedNode.id ||
            edge.relationship.targetEntityId === selectedNode.id,
        )
      : [];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  function clampZoom(value: number): number {
    return Math.min(2.5, Math.max(0.6, Math.round(value * 100) / 100));
  }

  function handlePointerDown(event: ReactPointerEvent<SVGSVGElement>): void {
    if (event.button !== 0) return;
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>): void {
    const state = dragState.current;
    if (state === null || state.pointerId !== event.pointerId) return;
    const scaleX = width / (event.currentTarget.clientWidth || width);
    const scaleY = height / (event.currentTarget.clientHeight || height);
    const nextX = state.panX + (event.clientX - state.startX) * scaleX;
    const nextY = state.panY + (event.clientY - state.startY) * scaleY;
    setPan({
      x: Math.max(-width, Math.min(width, nextX)),
      y: Math.max(-height, Math.min(height, nextY)),
    });
  }

  function endDrag(event: ReactPointerEvent<SVGSVGElement>): void {
    if (dragState.current?.pointerId !== event.pointerId) return;
    dragState.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function renderEdgeActions(relationship: RelationshipDto): ReactNode {
    return (
      <span className="graph-inspector__actions">
        <Button
          variant="secondary"
          size="sm"
          icon="inspector"
          onClick={() => onSelect(relationship)}
        >
          {t("Inspect")}
        </Button>
        <Button variant="secondary" size="sm" icon="edit" onClick={() => onEdit(relationship)}>
          {t("Edit")}
        </Button>
        <Button variant="ghost" size="sm" icon="archive" onClick={() => onArchive(relationship)}>
          {t("Archive (verb)")}
        </Button>
      </span>
    );
  }

  return (
    <figure className="graph-figure" data-testid="relationship-graph">
      <div className="graph-toolbar">
        <div className="graph-toolbar__group" role="group" aria-label={t("Graph zoom")}>
          <Button
            variant="secondary"
            size="sm"
            aria-label={t("Zoom out")}
            disabled={zoom <= 0.6}
            onClick={() => setZoom((value) => clampZoom(value - 0.2))}
          >
            <span aria-hidden="true">-</span>
          </Button>
          <span className="mono graph-toolbar__zoom" data-testid="graph-zoom">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            aria-label={t("Zoom in")}
            disabled={zoom >= 2.5}
            onClick={() => setZoom((value) => clampZoom(value + 0.2))}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            {t("Reset view")}
          </Button>
        </div>
        <p className="subtle graph-toolbar__hint">
          {t(
            "Drag the canvas to pan. Select a node or connection to inspect and edit its records.",
          )}
        </p>
      </div>
      <div className="graph-figure__canvas">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={t("Relationship graph with {nodes} entities and {connections} connections", {
            nodes: nodes.length,
            connections: graphEdges.length,
          })}
          data-dragging={dragging ? "true" : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <desc>{describedBy.length > 0 ? describedBy : t("No connections drawn.")}</desc>
          <defs>
            <marker
              id="graph-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-sage)" />
            </marker>
          </defs>
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            {graphEdges.map(({ relationship, source, target }) => {
              const self = relationship.sourceEntityId === relationship.targetEntityId;
              const path = self
                ? `M ${source.x} ${source.y - 12} C ${source.x + 34} ${source.y - 48}, ${source.x - 34} ${source.y - 48}, ${source.x} ${source.y - 12}`
                : `M ${source.x} ${source.y} L ${target.x} ${target.y}`;
              const midX = self ? source.x : (source.x + target.x) / 2;
              const midY = self ? source.y - 46 : (source.y + target.y) / 2;
              const edgeSelected = selectedEdgeId === relationship.id;
              return (
                <g
                  key={relationship.id}
                  className="graph-edge"
                  data-selected={edgeSelected ? "true" : undefined}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedEdgeId(relationship.id);
                    setSelectedNodeKey(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedEdgeId(relationship.id);
                      setSelectedNodeKey(null);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={t("{type}: {source} → {target}", {
                    type: t(relationship.relationshipType),
                    source:
                      nodeById.get(relationship.sourceEntityId)?.name ??
                      relationship.sourceEntityId,
                    target:
                      nodeById.get(relationship.targetEntityId)?.name ??
                      relationship.targetEntityId,
                  })}
                >
                  <path d={path} fill="none" stroke="transparent" strokeWidth="14" />
                  <path
                    d={path}
                    fill="none"
                    stroke={edgeSelected ? "var(--color-action)" : "var(--color-sage)"}
                    strokeWidth={edgeSelected ? "2.4" : "1.4"}
                    strokeOpacity={edgeSelected ? "1" : "0.72"}
                    markerEnd={relationship.directed && !self ? "url(#graph-arrow)" : undefined}
                  />
                  <text
                    x={midX}
                    y={midY - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--color-text-subtle)"
                    fontFamily="var(--font-mono)"
                  >
                    {t(relationship.relationshipType)}
                  </text>
                </g>
              );
            })}
            {nodes.map((node) => {
              const position = positions.get(node.id);
              if (position === undefined) return null;
              const nodeSelected = selectedNodeKey === node.key;
              return (
                <g
                  key={node.key}
                  className="graph-node"
                  data-node-type={node.type}
                  data-selected={nodeSelected ? "true" : undefined}
                  transform={`translate(${position.x} ${position.y})`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedNodeKey(node.key);
                    setSelectedEdgeId(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedNodeKey(node.key);
                      setSelectedEdgeId(null);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={t("{type}: {name}", { type: t(node.type), name: node.name })}
                  aria-pressed={nodeSelected}
                >
                  <title>
                    {t(node.type)}: {node.name}
                  </title>
                  <circle
                    r="17"
                    fill="var(--color-graphite)"
                    stroke={
                      nodeSelected
                        ? "var(--color-action)"
                        : node.type === "character"
                          ? "var(--color-bronze)"
                          : "var(--color-terracotta)"
                    }
                    strokeWidth={nodeSelected ? "3" : "1.6"}
                  />
                  <circle
                    r="4"
                    fill={
                      node.type === "character" ? "var(--color-bronze)" : "var(--color-terracotta)"
                    }
                  />
                  <text
                    y="33"
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--color-text)"
                    fontFamily="var(--font-interface)"
                  >
                    {node.name.length > 20 ? `${node.name.slice(0, 19)}.` : node.name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <div
        className="graph-inspector"
        data-testid="graph-inspector"
        role="region"
        aria-live="polite"
      >
        {selectedNode !== null ? (
          <>
            <div className="graph-inspector__head">
              <div>
                <p className="eyebrow">{t(selectedNode.type)}</p>
                <h3 className="graph-inspector__title editorial">{selectedNode.name}</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedNodeKey(null)}>
                {t("Clear selection")}
              </Button>
            </div>
            <p className="subtle">
              {t("{count} stored relationship(s) touch this node.", { count: nodeEdges.length })}
            </p>
            {nodeEdges.length === 0 ? (
              <p className="muted">{t("No stored relationships touch this node.")}</p>
            ) : (
              <ul className="graph-inspector__edges">
                {nodeEdges.map(({ relationship }) => {
                  const otherId =
                    relationship.sourceEntityId === selectedNode.id
                      ? relationship.targetEntityId
                      : relationship.sourceEntityId;
                  const other = nodeById.get(otherId);
                  return (
                    <li key={relationship.id} className="graph-inspector__edge">
                      <div>
                        <p className="graph-inspector__edge-title">
                          <Badge tone="sage">{t(relationship.relationshipType)}</Badge>{" "}
                          {other?.name ?? otherId}
                        </p>
                        <p className="subtle mono graph-inspector__edge-meta">
                          v{relationship.version} {"·"}{" "}
                          {relationship.directed ? t("Directed") : t("Undirected")}
                        </p>
                      </div>
                      {renderEdgeActions(relationship)}
                    </li>
                  );
                })}
              </ul>
            )}
            <span className="graph-inspector__actions">
              {selectedNode.type === "character" ? (
                <a
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  href="#/characters/catalog"
                >
                  <span className="btn__label">{t("Open Characters")}</span>
                </a>
              ) : (
                <a
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  href="#/studio/locations"
                >
                  <span className="btn__label">{t("Open Studio · Locations")}</span>
                </a>
              )}
            </span>
          </>
        ) : selectedEdge !== null ? (
          <>
            <div className="graph-inspector__head">
              <div>
                <p className="eyebrow">{t("Relationship")}</p>
                <h3 className="graph-inspector__title editorial">
                  {t(selectedEdge.relationship.relationshipType)}
                </h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedEdgeId(null)}>
                {t("Clear selection")}
              </Button>
            </div>
            <p className="muted">
              {nodeById.get(selectedEdge.relationship.sourceEntityId)?.name ??
                selectedEdge.relationship.sourceEntityId}
              {" → "}
              {nodeById.get(selectedEdge.relationship.targetEntityId)?.name ??
                selectedEdge.relationship.targetEntityId}
            </p>
            <p className="subtle mono">
              {selectedEdge.relationship.directed ? t("Directed") : t("Undirected")} {"·"} v
              {selectedEdge.relationship.version}
            </p>
            {renderEdgeActions(selectedEdge.relationship)}
          </>
        ) : (
          <p className="muted">
            {t(
              "Select a character, location or connection in the graph to inspect its stored relationships.",
            )}
          </p>
        )}
      </div>
      <figcaption className="graph-figure__caption">
        <span>
          <span className="legend-dot legend-dot--bronze" aria-hidden="true" /> {t("Character")}
        </span>
        <span>
          <span className="legend-dot legend-dot--terracotta" aria-hidden="true" /> {t("Location")}
        </span>
        <span>
          <span className="legend-line" aria-hidden="true" />{" "}
          {t("Relationship ({count})", { count: relationships.length })}
        </span>
        <span className="subtle">{t("Arrowheads mark directed relation types.")}</span>
      </figcaption>
    </figure>
  );
}

function NewRelationshipDialog({
  worldId,
  characters,
  locations,
  onClose,
  onCreated,
  onNotify,
}: {
  readonly worldId: string;
  readonly characters: readonly CharacterDto[];
  readonly locations: readonly LocationDto[];
  readonly onClose: () => void;
  readonly onCreated: () => void;
  readonly onNotify: (relationship: RelationshipDto) => void;
}) {
  const app = useApp();
  const options = [
    ...characters.map((character) => ({
      key: `character:${character.id}`,
      type: "character" as EntityType,
      id: character.id,
      name: character.name,
      group: t("Characters"),
    })),
    ...locations.map((location) => ({
      key: `location:${location.id}`,
      type: "location" as EntityType,
      id: location.id,
      name: location.name,
      group: t("Locations"),
    })),
  ];
  const [sourceKey, setSourceKey] = useState(options[0]?.key ?? "");
  const [targetKey, setTargetKey] = useState(options[0]?.key ?? "");
  const [relationshipType, setRelationshipType] = useState<RelationshipTypeDto>("ally");

  const characterOptions = options.filter((option) => option.type === "character");
  const locationOptions = options.filter((option) => option.type === "location");

  async function submit(): Promise<FormSubmitResult> {
    const source = options.find((option) => option.key === sourceKey);
    const target = options.find((option) => option.key === targetKey);
    if (source === undefined || target === undefined) {
      return { ok: false, message: t("Select both a source and a target entity.") };
    }
    try {
      const relationship = await app.client.createRelationship({
        worldId,
        relationshipType,
        sourceEntityType: source.type,
        sourceEntityId: source.id,
        targetEntityType: target.type,
        targetEntityId: target.id,
      });
      onNotify(relationship);
      onCreated();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New relationship")}
      description={t(
        "Relationships link existing characters and locations in the selected world. The backend validates allowed source and target types for each relationship type.",
      )}
      submitLabel={t("Create relationship")}
      onClose={onClose}
      onSubmit={submit}
      size="lg"
      submitDisabled={options.length === 0}
    >
      {options.length === 0 ? (
        <InlineNotice tone="info" title={t("No entities to connect")}>
          {t("Create at least one character or location in Studio before creating a relationship.")}
        </InlineNotice>
      ) : (
        <>
          <div className="field-row">
            <label className="field">
              <span className="field__label">{t("Source entity")}</span>
              <select
                className="select"
                value={sourceKey}
                onChange={(event) => setSourceKey(event.target.value)}
                required
              >
                {characterOptions.length > 0 ? (
                  <optgroup label={t("Characters")}>
                    {characterOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {locationOptions.length > 0 ? (
                  <optgroup label={t("Locations")}>
                    {locationOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            </label>
            <label className="field">
              <span className="field__label">{t("Target entity")}</span>
              <select
                className="select"
                value={targetKey}
                onChange={(event) => setTargetKey(event.target.value)}
                required
              >
                {characterOptions.length > 0 ? (
                  <optgroup label={t("Characters")}>
                    {characterOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {locationOptions.length > 0 ? (
                  <optgroup label={t("Locations")}>
                    {locationOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            </label>
          </div>
          <label className="field">
            <span className="field__label">{t("Relationship type")}</span>
            <select
              className="select"
              value={relationshipType}
              onChange={(event) => setRelationshipType(event.target.value as RelationshipTypeDto)}
            >
              {RELATIONSHIP_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <span className="field__hint">
              {t(
                "Direction and allowed entity types are defined by the domain model and enforced by the backend.",
              )}
            </span>
          </label>
        </>
      )}
    </FormDialog>
  );
}

/* ------------------------------------------------------------------ Timeline */

function TimelineSection({ onSelect }: { readonly onSelect: (event: EventDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId } = app;
  const [query, setQuery] = useState("");
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);
  const loader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) return Promise.reject(new Error(t("No world selected")));
      return client.listEvents({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
  const events =
    resource.state.status === "success"
      ? [...resource.state.data.items].sort(
          (a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.sequence - a.sequence,
        )
      : [];
  const normalized = query.trim().toLowerCase();
  const visible = events.filter(
    (event) =>
      normalized.length === 0 ||
      event.eventType.toLowerCase().includes(normalized) ||
      JSON.stringify(event.payload).toLowerCase().includes(normalized),
  );
  const focusedIndex = visible.findIndex((event) => event.id === focusedEventId);
  const focusedEvent = focusedIndex >= 0 ? (visible[focusedIndex] ?? null) : null;

  function focusEvent(event: EventDto): void {
    setFocusedEventId(event.id);
    onSelect(event);
  }

  function step(delta: number): void {
    if (visible.length === 0) return;
    const base = focusedIndex >= 0 ? focusedIndex : 0;
    const nextIndex = Math.max(0, Math.min(visible.length - 1, base + delta));
    const next = visible[nextIndex];
    if (next !== undefined) focusEvent(next);
  }

  return (
    <div className="page" data-testid="observatory-timeline">
      <PageHeader
        eyebrow={t("Observatory · Analyze")}
        title={t("Timeline")}
        description={t(
          "Recorded events in the selected world ordered by occurrence time, newest first. Times come from the immutable event log.",
        )}
      />
      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading timeline…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Timeline unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            resource.state.data.items.length === 0 ? (
              <EmptyState
                title={t("No events recorded")}
                description={t(
                  "The event log for this world is empty. Runtime session commands and interactions append events; this view never fabricates activity.",
                )}
                icon="timeline"
              />
            ) : (
              <>
                <div className="timeline-controls">
                  <SearchField
                    label={t("Search timeline")}
                    value={query}
                    onChange={(next) => {
                      setQuery(next);
                      setFocusedEventId(null);
                    }}
                    placeholder={t("Filter by event type or payload text")}
                  />
                  <div
                    className="timeline-controls__nav"
                    role="group"
                    aria-label={t("Timeline navigation")}
                  >
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={visible.length === 0 || focusedIndex <= 0}
                      onClick={() => step(-1)}
                    >
                      {t("Previous event")}
                    </Button>
                    <span className="subtle mono" data-testid="timeline-position">
                      {focusedEvent !== null
                        ? t("{position} of {total}", {
                            position: focusedIndex + 1,
                            total: visible.length,
                          })
                        : t("{total} event(s)", { total: visible.length })}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={visible.length === 0 || focusedIndex >= visible.length - 1}
                      onClick={() => step(1)}
                    >
                      {t("Next event")}
                    </Button>
                  </div>
                </div>
                {focusedEvent !== null ? (
                  <div className="timeline-focus" data-testid="timeline-focus">
                    <div>
                      <p className="eyebrow">{t("Focused event")}</p>
                      <p className="mono timeline-focus__type">{focusedEvent.eventType}</p>
                      <p className="subtle">
                        {formatTimestamp(focusedEvent.occurredAt)} {"·"} {t("seq")}{" "}
                        {focusedEvent.sequence}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      icon="inspector"
                      onClick={() => onSelect(focusedEvent)}
                    >
                      {t("Inspect event")}
                    </Button>
                  </div>
                ) : null}
                {visible.length === 0 ? (
                  <p className="subtle">{t("No timeline entries match this filter.")}</p>
                ) : (
                  <ol className="timeline-list">
                    {visible.map((event) => (
                      <li key={event.id}>
                        <button
                          type="button"
                          className="timeline-item"
                          data-selected={event.id === focusedEventId ? "true" : undefined}
                          onClick={() => focusEvent(event)}
                        >
                          <span className="timeline-item__marker" aria-hidden="true" />
                          <span className="timeline-item__time mono">
                            {formatTimestamp(event.occurredAt)}
                          </span>
                          <span className="timeline-item__type mono">{event.eventType}</span>
                          <span className="timeline-item__meta">
                            <Badge tone="bronze">
                              {t("seq")} {event.sequence}
                            </Badge>
                            {event.sessionId !== null ? (
                              <Badge tone="sage">{t("session")}</Badge>
                            ) : (
                              <Badge>{t("world")}</Badge>
                            )}
                            <span className="subtle">
                              {t("{count} related · recorded {time}", {
                                count: event.relatedEntities.length,
                                time: formatTimestamp(event.recordedAt),
                              })}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
                <p className="subtle table-note">
                  {t(
                    "Newest first. Showing {n} of {m} stored events in the first fetched page{more}.",
                    {
                      n: visible.length,
                      m: resource.state.data.total,
                      more: resource.state.data.hasMore ? ` ${t("(more exist)")}` : "",
                    },
                  )}
                </p>
              </>
            )
          ) : null}
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- Events */

function EventsSection({ onSelect }: { readonly onSelect: (event: EventDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId } = app;
  const [query, setQuery] = useState("");
  const loader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) return Promise.reject(new Error(t("No world selected")));
      return client.listEvents({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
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
    {
      id: "related",
      header: t("Related"),
      cell: (event) => event.relatedEntities.length,
      hideOnCompact: true,
    },
  ];

  return (
    <div className="page" data-testid="observatory-events">
      <PageHeader
        eyebrow={t("Observatory · Analyze")}
        title={t("Events")}
        description={t(
          "Immutable event records for the selected world. Events can be appended and read through the API, but never modified or deleted.",
        )}
      />
      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading events…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Events unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            resource.state.data.items.length === 0 ? (
              <EmptyState
                title={t("No events recorded")}
                description={t("Nothing has been appended to the event log for this world yet.")}
                icon="event"
              />
            ) : (
              <>
                <SearchField
                  label={t("Search events")}
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Filter by type, sequence or payload text")}
                />
                <DataTable
                  columns={columns}
                  rows={visible}
                  getRowKey={(event) => event.id}
                  caption={t("Immutable events in the selected world")}
                  onRowActivate={onSelect}
                  emptyContent={<span className="subtle">{t("No events match this filter.")}</span>}
                />
                <p className="subtle table-note">
                  {t(
                    "Newest first. Showing {n} of {m} stored events in the first fetched page{more}.",
                    {
                      n: visible.length,
                      m: resource.state.data.total,
                      more: resource.state.data.hasMore ? ` ${t("(more exist)")}` : "",
                    },
                  )}
                </p>
              </>
            )
          ) : null}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Analysis */

interface AnalysisData {
  readonly characters: readonly CharacterDto[];
  readonly locations: readonly LocationDto[];
  readonly stories: readonly StoryDto[];
  readonly relationships: readonly RelationshipDto[];
  readonly sessions: readonly SessionDto[];
  readonly events: readonly EventDto[];
  readonly totals: Readonly<Record<string, number>>;
  readonly anyHasMore: boolean;
}

function countBy<T>(items: readonly T[], key: (item: T) => string): readonly [string, number][] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const value = key(item);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function DistributionList({
  title,
  entries,
  emptyLabel,
}: {
  readonly title: string;
  readonly entries: readonly [string, number][];
  readonly emptyLabel: string;
}) {
  const max = entries.reduce((highest, [, count]) => Math.max(highest, count), 0);
  return (
    <section className="analysis-card" aria-label={t(title)}>
      <h3 className="analysis-card__title">{t(title)}</h3>
      {entries.length === 0 ? (
        <p className="subtle">{t(emptyLabel)}</p>
      ) : (
        <ul className="distribution-list">
          {entries.map(([label, count]) => (
            <li key={label} className="distribution-row">
              <span className="distribution-row__label mono">{t(label)}</span>
              <span className="distribution-row__track" aria-hidden="true">
                <span
                  className="distribution-row__fill"
                  style={{ width: `${max === 0 ? 0 : Math.round((count / max) * 100)}%` }}
                />
              </span>
              <span className="distribution-row__count mono">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AnalysisSection() {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId } = app;
  const loader = useCallback(
    async (signal: AbortSignal): Promise<AnalysisData> => {
      if (selectedWorldId === null) throw new Error(t("No world selected"));
      const [characters, locations, stories, relationships, sessions, events] = await Promise.all([
        client.listCharacters({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listLocations({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listStories({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listRelationships({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listSessions({ worldId: selectedWorldId, limit: 100 }, { signal }),
        client.listEvents({ worldId: selectedWorldId, limit: 100 }, { signal }),
      ]);
      const anyHasMore =
        characters.hasMore ||
        locations.hasMore ||
        stories.hasMore ||
        relationships.hasMore ||
        sessions.hasMore ||
        events.hasMore;
      return {
        characters: characters.items,
        locations: locations.items,
        stories: stories.items,
        relationships: relationships.items,
        sessions: sessions.items,
        events: events.items,
        totals: {
          characters: characters.total,
          locations: locations.total,
          stories: stories.total,
          relationships: relationships.total,
          sessions: sessions.total,
          events: events.total,
        },
        anyHasMore,
      };
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);

  return (
    <div className="page" data-testid="observatory-analysis">
      <PageHeader
        eyebrow={t("Observatory · Analyze")}
        title={t("Analysis")}
        description={t(
          "Descriptive analysis computed in the browser from the records returned by the platform API. It is not a server-side analytics engine and makes no causal claims.",
        )}
      />
      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          <InlineNotice tone="info" title={t("Derived, partial dataset")}>
            {t(
              "Counts are computed from up to the first 100 records per collection for this world.",
            )}
            {resource.state.status === "success" && resource.state.data.anyHasMore
              ? t(
                  " At least one collection has more records than were loaded, so these numbers are partial.",
                )
              : t(" No collection reported additional pages beyond the loaded records.")}
          </InlineNotice>
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading records for analysis…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Analysis data unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            <AnalysisContent data={resource.state.data} />
          ) : null}
        </>
      )}
    </div>
  );
}

function AnalysisContent({ data }: { readonly data: AnalysisData }) {
  const relationshipTypes = countBy(data.relationships, (item) => item.relationshipType);
  const eventTypes = countBy(data.events, (item) => item.eventType).slice(0, 8);
  const locationTypes = countBy(data.locations, (item) => item.locationType);
  const storyStatuses = countBy(data.stories, (item) => item.status);
  const characterStates = countBy(data.characters, (item) => item.currentState.status);
  const sessionStatuses = countBy(data.sessions, (item) => item.status);
  const totalLoaded =
    data.characters.length +
    data.locations.length +
    data.stories.length +
    data.relationships.length +
    data.sessions.length +
    data.events.length;

  if (totalLoaded === 0) {
    return (
      <EmptyState
        title={t("Nothing to analyze yet")}
        description={t(
          "No records exist for the loaded collections in this world. Analysis appears once characters, locations, stories, relationships, sessions or events exist.",
        )}
        icon="layers"
      />
    );
  }

  return (
    <>
      <section className="stat-grid" aria-label={t("Collection counts")}>
        <StatBlock
          label={t("Characters")}
          value={data.totals.characters ?? 0}
          hint={t("{count} loaded", { count: data.characters.length })}
        />
        <StatBlock
          label={t("Locations")}
          value={data.totals.locations ?? 0}
          hint={t("{count} loaded", { count: data.locations.length })}
        />
        <StatBlock
          label={t("Stories")}
          value={data.totals.stories ?? 0}
          hint={t("{count} loaded", { count: data.stories.length })}
        />
        <StatBlock
          label={t("Relationships")}
          value={data.totals.relationships ?? 0}
          hint={t("{count} loaded", { count: data.relationships.length })}
        />
        <StatBlock
          label={t("Sessions")}
          value={data.totals.sessions ?? 0}
          hint={t("{count} loaded", { count: data.sessions.length })}
        />
        <StatBlock
          label={t("Events")}
          value={data.totals.events ?? 0}
          hint={t("{count} loaded", { count: data.events.length })}
        />
      </section>
      <div className="analysis-grid">
        <DistributionList
          title={t("Relationships by type")}
          entries={relationshipTypes}
          emptyLabel={t("No relationships recorded.")}
        />
        <DistributionList
          title={t("Events by type")}
          entries={eventTypes}
          emptyLabel={t("No events recorded.")}
        />
        <DistributionList
          title={t("Locations by type")}
          entries={locationTypes}
          emptyLabel={t("No locations recorded.")}
        />
        <DistributionList
          title={t("Stories by status")}
          entries={storyStatuses}
          emptyLabel={t("No stories recorded.")}
        />
        <DistributionList
          title={t("Characters by current state")}
          entries={characterStates}
          emptyLabel={t("No characters recorded.")}
        />
        <DistributionList
          title={t("Sessions by status")}
          entries={sessionStatuses}
          emptyLabel={t("No sessions recorded.")}
        />
      </div>
    </>
  );
}

/* --------------------------------------------------------------- Simulations */

function SimulationsSection({ onSelect }: { readonly onSelect: (session: SessionDto) => void }) {
  const app = useApp();
  const { client, selectedWorld, selectedWorldId, connection } = app;
  const loader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) return Promise.reject(new Error(t("No world selected")));
      return client.listSessions({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const resource = useApiResource(selectedWorldId === null ? null : loader);
  const sessions =
    resource.state.status === "success" ? latestFirst(resource.state.data.items) : [];
  const capability =
    connection.status === "connected"
      ? connection.systemInfo.capabilities.find((item) => item.id === "simulation.runtime")
      : undefined;

  const columns: readonly DataTableColumn<SessionDto>[] = [
    {
      id: "id",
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
    <div className="page" data-testid="observatory-simulations">
      <PageHeader
        eyebrow={t("Observatory · Analyze")}
        title={t("Simulations")}
        description={t(
          "Session records executed by the narrative runtime for the selected world. Lifecycle commands and interactions are issued from Archive → Sessions.",
        )}
      />
      {selectedWorld === null ? (
        <NoWorldState />
      ) : (
        <>
          <WorldNote name={selectedWorld.name} canonVersion={selectedWorld.canonVersion} />
          <div className="capability-row">
            <Badge tone={capability?.status === "available" ? "sage" : "neutral"} dot>
              simulation.runtime:{" "}
              {capability?.status !== undefined ? t(capability.status) : t("unknown")}
            </Badge>
            <span className="subtle">
              {capability?.description ??
                t("Runtime capability status is loaded from the backend system information.")}
            </span>
          </div>
          <div className="actions-row">
            <a className="btn" data-variant="secondary" href="#/archive/sessions">
              <span className="btn__label">{t("Open Archive · Sessions")}</span>
            </a>
          </div>
          {resource.state.status === "loading" ? (
            <LoadingState label={t("Loading sessions…")} />
          ) : null}
          {resource.state.status === "error" ? (
            <ErrorState
              title={t("Sessions unavailable")}
              message={resource.state.error.message}
              onRetry={resource.reload}
            />
          ) : null}
          {resource.state.status === "success" ? (
            sessions.length === 0 ? (
              <EmptyState
                title={t("No sessions in this world")}
                description={t(
                  "Simulation sessions are created from the Archive once a story exists in this world.",
                )}
                icon="session"
              />
            ) : (
              <>
                <DataTable
                  columns={columns}
                  rows={sessions}
                  getRowKey={(session) => session.id}
                  caption={t("Sessions stored for the selected world")}
                  onRowActivate={onSelect}
                />
                <p className="subtle table-note">
                  {t("Showing {n} of {m} sessions in the first fetched page.", {
                    n: sessions.length,
                    m: resource.state.data.total,
                  })}
                </p>
              </>
            )
          ) : null}
        </>
      )}
    </div>
  );
}
