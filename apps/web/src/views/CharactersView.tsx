import { useCallback, useEffect, useMemo, useState } from "react";
import { parseCharacterCard } from "@narrative/contracts";
import type { CharacterDto } from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { CharacterPortrait } from "../components/CharacterPortrait";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Icon } from "../components/Icon";
import { LoadingState } from "../components/LoadingState";
import { ActivityPanel, InspectorPanel } from "../components/Panels";
import { SearchField } from "../components/SearchField";
import { useApiResource } from "../data/useApiResource";
import { latestFirst } from "../format";
import { useApp } from "../state/app-context";
import { ConversationsSection } from "./ConversationsSection";
import { EditCharacterDialog } from "./ManageDialogs";
import { NewCharacterDialog } from "./StudioView";
import { characterContextLine } from "./characterVisual";
import { DetailRow, EventFeed, InlineNotice, PageHeader } from "./shared";
import { t } from "../i18n";

export function CharactersView({ section }: { readonly section: string }) {
  const app = useApp();
  const { client, workspace, selectedWorldId, preferences, context } = app;
  const panels = context.panels.characters;
  const [chatCharacterId, setChatCharacterId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [worldFilter, setWorldFilter] = useState<string>(selectedWorldId ?? "all");
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [editing, setEditing] = useState<CharacterDto | null>(null);

  useEffect(() => {
    setChatCharacterId(null);
    setFocusedId(null);
  }, [section]);

  useEffect(() => {
    setWorldFilter(selectedWorldId ?? "all");
  }, [selectedWorldId]);

  const charactersLoader = useCallback(
    async (signal: AbortSignal) => {
      const characters = await client.listCharacters(
        { includeArchived: false, limit: 100 },
        { signal },
      );
      return characters;
    },
    [client],
  );
  const characters = useApiResource(charactersLoader);

  const eventsLoader = useCallback(
    (signal: AbortSignal) =>
      client.listEvents({ limit: 12, worldId: selectedWorldId ?? undefined }, { signal }),
    [client, selectedWorldId],
  );
  const events = useApiResource(eventsLoader);

  const worlds = useMemo(
    () => (workspace.state.status === "success" ? workspace.state.data.worlds.items : []),
    [workspace.state],
  );
  const worldNames = useMemo(
    () => new Map(worlds.map((world) => [world.id, world.name])),
    [worlds],
  );
  const allCharacters = useMemo(
    () =>
      characters.state.status === "success"
        ? latestFirst(
            characters.state.data.items.filter((character) => character.archivedAt === null),
          )
        : [],
    [characters.state],
  );
  const charactersTotal = characters.state.status === "success" ? characters.state.data.total : 0;
  const charactersHasMore =
    characters.state.status === "success" ? characters.state.data.hasMore : false;
  const loadedCharacterCount =
    characters.state.status === "success" ? characters.state.data.items.length : 0;
  const focused =
    focusedId !== null ? (allCharacters.find((item) => item.id === focusedId) ?? null) : null;
  const focusedCard = focused !== null ? parseCharacterCard(focused.metadata) : null;

  function openChat(character: CharacterDto): void {
    if (app.selectedWorldId !== character.worldId) {
      app.selectWorld(character.worldId);
    }
    setChatCharacterId(character.id);
    app.rememberSection("characters", "catalog");
  }

  if (section === "conversations" || chatCharacterId !== null) {
    return (
      <div
        className="env-layout"
        data-density={preferences.density.characters}
        data-testid="characters-view"
      >
        <main id="main-content" className="env-main" tabIndex={-1}>
          <ConversationsSection
            key={`${selectedWorldId ?? "none"}:${chatCharacterId ?? "all"}`}
            initialCharacterId={chatCharacterId}
            {...(chatCharacterId !== null
              ? { onBackToCatalog: () => setChatCharacterId(null) }
              : {})}
          />
        </main>
      </div>
    );
  }

  const normalized = query.trim().toLowerCase();
  const visible = allCharacters.filter((character) => {
    if (worldFilter !== "all" && character.worldId !== worldFilter) return false;
    if (normalized.length === 0) return true;
    const card = parseCharacterCard(character.metadata);
    return (
      character.name.toLowerCase().includes(normalized) ||
      character.description.toLowerCase().includes(normalized) ||
      character.currentState.status.toLowerCase().includes(normalized) ||
      card.scenario.toLowerCase().includes(normalized) ||
      card.tags.some((tag) => tag.toLowerCase().includes(normalized)) ||
      (worldNames.get(character.worldId) ?? "").toLowerCase().includes(normalized)
    );
  });

  const recentEvents =
    events.state.status === "success" ? latestFirst(events.state.data.items) : [];

  const inspector = panels.inspector ? (
    <InspectorPanel
      title={focused !== null ? focused.name : t("Character inspector")}
      subtitle={focused !== null ? t("Character record") : t("Select a character card")}
      onClose={() => app.setPanel("characters", "inspector", false)}
    >
      {focused !== null ? (
        <div className="inspector-stack">
          <div className="character-inspector__hero">
            <CharacterPortrait character={focused} size="lg" />
            <div>
              <p className="eyebrow">{worldNames.get(focused.worldId) ?? t("Unknown world")}</p>
              <h3 className="inspector-heading editorial">{focused.name}</h3>
              <Badge tone="sage">{focused.currentState.status}</Badge>
            </div>
          </div>
          <p className="muted">
            {focused.description.length > 0 ? focused.description : t("No description recorded.")}
          </p>
          {focusedCard !== null &&
          (focusedCard.scenario.length > 0 ||
            focusedCard.firstMessage.length > 0 ||
            focusedCard.tags.length > 0 ||
            focusedCard.creatorNotes.length > 0) ? (
            <div className="character-card__card-fields">
              {focusedCard.tags.length > 0 ? (
                <div className="badge-row">
                  {focusedCard.tags.map((tag) => (
                    <Badge key={tag} tone="bronze">
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : null}
              {focusedCard.scenario.length > 0 ? (
                <p className="subtle">
                  <strong>{t("Scenario")}:</strong> {focusedCard.scenario}
                </p>
              ) : null}
              {focusedCard.firstMessage.length > 0 ? (
                <p className="subtle">
                  <strong>{t("Greeting")}:</strong> {focusedCard.firstMessage}
                </p>
              ) : null}
              {focusedCard.creatorNotes.length > 0 ? (
                <p className="subtle">
                  <strong>{t("Creator notes")}:</strong> {focusedCard.creatorNotes}
                </p>
              ) : null}
            </div>
          ) : null}
          <dl className="detail-list">
            <DetailRow label="World">
              {worldNames.get(focused.worldId) ?? t("Unknown world")}
            </DetailRow>
            <DetailRow label="State">{focused.currentState.status}</DetailRow>
            <DetailRow label="Context">{characterContextLine(focused)}</DetailRow>
            <DetailRow label="Traits">
              {focused.personality.traits.length > 0 ? focused.personality.traits.join(", ") : "—"}
            </DetailRow>
            <DetailRow label="Temperament">{focused.personality.temperament ?? "—"}</DetailRow>
            <DetailRow label="Version" mono>
              v{focused.version}
            </DetailRow>
          </dl>
          <div className="actions-row">
            <Button variant="primary" icon="conversation" onClick={() => openChat(focused)}>
              {t("Open chat")}
            </Button>
            <Button variant="secondary" icon="edit" onClick={() => setEditing(focused)}>
              {t("Edit character")}
            </Button>
          </div>
        </div>
      ) : (
        <EmptyState
          title={t("Nothing selected")}
          description={t(
            "Select Inspect on a character card to review its stored fields without leaving the visual catalog.",
          )}
          icon="character"
          compact
        />
      )}
    </InspectorPanel>
  ) : null;

  const activity = panels.activity ? (
    <ActivityPanel
      title={t("Character activity")}
      subtitle={app.selectedWorld ? app.selectedWorld.name : t("All worlds")}
      onClose={() => app.setPanel("characters", "activity", false)}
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
      data-density={preferences.density.characters}
      data-inspector={panels.inspector ? "true" : undefined}
      data-activity={panels.activity ? "true" : undefined}
      data-testid="characters-view"
    >
      <main id="main-content" className="env-main" tabIndex={-1}>
        <div className="page characters-page">
          <PageHeader
            eyebrow={t("Characters · Roleplay")}
            title={t("Character catalog")}
            description={t(
              "Browse the cast as a visual library. Each card carries portrait, name, summary, state, world and narrative context; open chat directly without going through forms.",
            )}
            actions={
              <>
                <a className="btn" data-variant="secondary" href="#/characters/conversations">
                  <Icon name="conversation" size={16} />
                  <span className="btn__label">{t("Conversations")}</span>
                </a>
                <Button
                  variant="primary"
                  icon="plus"
                  disabled={app.selectedWorld === null}
                  onClick={() => setNewOpen(true)}
                >
                  {t("New character")}
                </Button>
              </>
            }
          />

          {app.selectedWorld === null && allCharacters.length === 0 ? (
            <InlineNotice tone="info" title={t("No world context selected")}>
              {t(
                "Select a world in the workspace selector to create characters. Existing characters from every world remain visible here.",
              )}
            </InlineNotice>
          ) : null}

          {workspace.state.status === "loading" || characters.state.status === "loading" ? (
            <LoadingState label={t("Loading characters and worlds.")} />
          ) : null}
          {workspace.state.status === "error" ? (
            <ErrorState
              title={t("Workspace data unavailable")}
              message={workspace.state.error.message}
              onRetry={app.reloadWorkspace}
            />
          ) : null}
          {characters.state.status === "error" ? (
            <ErrorState
              title={t("Characters unavailable")}
              message={characters.state.error.message}
              onRetry={characters.reload}
            />
          ) : null}

          {characters.state.status === "success" && allCharacters.length === 0 ? (
            <EmptyState
              title={t("No characters yet")}
              description={t(
                "Create a world in Studio and add its first character. The character will appear here as a visual card ready for roleplay chat.",
              )}
              icon="character"
              action={
                <a className="btn" data-variant="primary" href="#/studio/characters">
                  <span className="btn__label">{t("Open Studio · Characters")}</span>
                </a>
              }
            />
          ) : null}

          {allCharacters.length > 0 ? (
            <>
              <div className="catalog-toolbar">
                <SearchField
                  label={t("Search characters")}
                  value={query}
                  onChange={setQuery}
                  placeholder={t("Filter by name, summary, state or world")}
                />
                <label className="field catalog-toolbar__world">
                  <span className="field__label">{t("World")}</span>
                  <select
                    className="select"
                    value={worldFilter}
                    onChange={(event) => setWorldFilter(event.target.value)}
                  >
                    <option value="all">{t("All worlds")}</option>
                    {worlds.map((world) => (
                      <option key={world.id} value={world.id}>
                        {world.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {visible.length === 0 ? (
                <p className="subtle">{t("No characters match this filter.")}</p>
              ) : (
                <div className="character-grid character-grid--catalog">
                  {visible.map((character) => {
                    const worldName = worldNames.get(character.worldId) ?? t("Unknown world");
                    const selected = focused?.id === character.id;
                    const card = parseCharacterCard(character.metadata);
                    return (
                      <article
                        key={character.id}
                        className="character-card character-card--catalog"
                        data-selected={selected ? "true" : undefined}
                      >
                        <div className="character-card__media">
                          <CharacterPortrait character={character} size="lg" />
                          <div className="character-card__media-copy">
                            <p className="eyebrow">{worldName}</p>
                            <h2 className="character-card__name editorial">{character.name}</h2>
                            <div className="character-card__badges">
                              <Badge tone="sage">{character.currentState.status}</Badge>
                              <Badge>{t("v{version}", { version: character.version })}</Badge>
                            </div>
                          </div>
                        </div>
                        <p className="character-card__summary">
                          {character.description.length > 0
                            ? character.description
                            : t("No description recorded.")}
                        </p>
                        {card.scenario.length > 0 ? (
                          <p className="character-card__scenario subtle">
                            <strong>{t("Scenario")}:</strong> {card.scenario}
                          </p>
                        ) : null}
                        {card.tags.length > 0 ? (
                          <div className="badge-row character-card__tags">
                            {card.tags.map((tag) => (
                              <Badge key={tag} tone="bronze">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                        <p className="character-card__context subtle">
                          {characterContextLine(character)}
                        </p>
                        <div className="character-card__actions">
                          <Button
                            variant="primary"
                            size="sm"
                            icon="conversation"
                            onClick={() => openChat(character)}
                          >
                            {t("Open chat")}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            icon="inspector"
                            onClick={() => {
                              setFocusedId(character.id);
                              app.setPanel("characters", "inspector", true);
                            }}
                          >
                            {t("Inspect")}
                          </Button>
                          <span className="row-actions">
                            <Button
                              variant="ghost"
                              size="sm"
                              icon="edit"
                              onClick={() => setEditing(character)}
                            >
                              {t("Edit")}
                            </Button>
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
              <p className="subtle table-note">
                {t(
                  "Showing {n} of {m} active characters. Cards read live records from the selected worlds; no placeholder or fabricated characters are displayed.",
                  { n: visible.length, m: charactersTotal },
                )}
              </p>
              {charactersHasMore ? (
                <p className="subtle table-note">
                  {t("Showing the first {n} of {m} characters.", {
                    n: loadedCharacterCount,
                    m: charactersTotal,
                  })}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </main>
      {inspector}
      {activity}

      {newOpen && app.selectedWorldId !== null ? (
        <NewCharacterDialog
          worldId={app.selectedWorldId}
          onClose={() => setNewOpen(false)}
          onCreated={() => {
            characters.reload();
            app.reloadWorkspace();
          }}
          onNotify={(character) => {
            setFocusedId(character.id);
          }}
        />
      ) : null}
      {editing !== null ? (
        <EditCharacterDialog
          character={editing}
          onClose={() => setEditing(null)}
          onUpdated={(updated) => {
            setEditing(null);
            characters.reload();
            app.reloadWorkspace();
            setFocusedId(updated.id);
          }}
        />
      ) : null}
    </div>
  );
}
