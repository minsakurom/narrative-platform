import { useCallback } from "react";
import { APPLICATION_NAME, CONTRACT_VERSION } from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { ErrorPanel } from "../components/ErrorPanel";
import { ErrorState } from "../components/ErrorState";
import { Icon, type IconName } from "../components/Icon";
import { LoadingState } from "../components/LoadingState";
import { useApiResource } from "../data/useApiResource";
import { formatTimestamp, latestFirst, sessionStatusLabel } from "../format";
import { useApp } from "../state/app-context";
import { EventFeed } from "./shared";
import { t } from "../i18n";

interface EnvironmentCard {
  readonly id: "studio" | "characters" | "observatory" | "archive";
  readonly label: string;
  readonly icon: IconName;
  readonly eyebrow: string;
  readonly description: string;
}

const ENVIRONMENT_CARDS: readonly EnvironmentCard[] = [
  {
    id: "studio",
    label: "Creative Studio",
    icon: "studio",
    eyebrow: "Construct",
    description:
      "Create and shape universes, worlds, stories, characters and locations. Selection opens the entity inspector.",
  },
  {
    id: "characters",
    label: "Characters",
    icon: "character",
    eyebrow: "Roleplay",
    description:
      "Browse the visual character catalog, inspect each card and open a persistent roleplay conversation directly.",
  },
  {
    id: "observatory",
    label: "Observatory",
    icon: "observatory",
    eyebrow: "Analyze",
    description:
      "Read the relationship graph, timeline, events and descriptive analysis derived from the stored records.",
  },
  {
    id: "archive",
    label: "World Archive",
    icon: "archive",
    eyebrow: "Preserve",
    description:
      "Consult the catalog, current version numbers, immutable event history and session recovery.",
  },
];

export function HomeView() {
  const app = useApp();
  const { client, connection, workspace, selectedWorld, context } = app;

  const loadRecentEvents = useCallback(
    (signal: AbortSignal) => client.listEvents({ limit: 10 }, { signal }),
    [client],
  );
  const events = useApiResource(loadRecentEvents);

  const loadRecentSessions = useCallback(
    (signal: AbortSignal) => client.listSessions({ limit: 8 }, { signal }),
    [client],
  );
  const sessions = useApiResource(loadRecentSessions);

  const loadAiStatus = useCallback(
    (signal: AbortSignal) => client.getAiStatus({ signal }),
    [client],
  );
  const aiStatus = useApiResource(loadAiStatus);
  const ai = aiStatus.state.status === "success" ? aiStatus.state.data : null;

  const universes = workspace.state.status === "success" ? workspace.state.data.universes : null;
  const worlds = workspace.state.status === "success" ? workspace.state.data.worlds : null;
  const recentWorlds = worlds !== null ? latestFirst(worlds.items).slice(0, 4) : [];
  const recentEvents =
    events.state.status === "success" ? latestFirst(events.state.data.items).slice(0, 7) : [];
  const recentSessions =
    sessions.state.status === "success" ? latestFirst(sessions.state.data.items).slice(0, 4) : [];

  const universeName = (universeId: string): string =>
    universes?.items.find((universe) => universe.id === universeId)?.name ?? t("Unknown universe");

  function openWorldIn(
    worldId: string,
    environment: "studio" | "characters" | "observatory" | "archive",
  ): void {
    app.selectWorld(worldId);
    app.rememberSection(
      environment,
      environment === "studio"
        ? "worlds"
        : environment === "characters"
          ? "catalog"
          : environment === "observatory"
            ? "relationships"
            : "library",
    );
  }

  return (
    <div className="page-scroll" data-testid="home-view">
      <main id="main-content" className="page home-page" tabIndex={-1}>
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero__copy">
            <p className="eyebrow">{t("Narrative Platform · workspace")}</p>
            <h1 id="home-title" className="home-hero__title">
              {t("Narrative Platform")}
            </h1>
            <p className="home-hero__lead editorial">
              {t(
                "One structured place for narrative worlds: construct in the Studio, roleplay in Characters, observe in the Observatory and preserve in the Archive. Every view reads the live platform API.",
              )}
            </p>
            <div className="home-hero__actions">
              <a className="btn" data-variant="primary" href="#/characters/catalog">
                <Icon name="character" size={16} />
                <span className="btn__label">{t("Open Characters")}</span>
              </a>
              <a className="btn" data-variant="secondary" href="#/studio/conversations">
                <Icon name="conversation" size={16} />
                <span className="btn__label">{t("Open Conversations")}</span>
              </a>
              <a className="btn" data-variant="secondary" href="#/studio/worlds">
                <Icon name="studio" size={16} />
                <span className="btn__label">{t("Open Studio")}</span>
              </a>
              <a className="btn" data-variant="ghost" href="#/observatory/relationships">
                <Icon name="observatory" size={16} />
                <span className="btn__label">{t("Open Observatory")}</span>
              </a>
              <a className="btn" data-variant="ghost" href="#/archive/library">
                <Icon name="archive" size={16} />
                <span className="btn__label">{t("Open Archive")}</span>
              </a>
            </div>
            <dl className="home-hero__meta">
              <div>
                <dt>{t("Application")}</dt>
                <dd className="mono">{APPLICATION_NAME}</dd>
              </div>
              <div>
                <dt>{t("Backend URL")}</dt>
                <dd className="mono" data-testid="backend-url">
                  {app.apiBaseUrl}
                </dd>
              </div>
              <div>
                <dt>{t("Backend version")}</dt>
                <dd>
                  {connection.status === "connected" ? (
                    <span className="mono" data-testid="health-version">
                      {connection.health.version}
                    </span>
                  ) : (
                    <span className="subtle">{t("Unavailable until connected")}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>{t("Contracts")}</dt>
                <dd className="mono">v{CONTRACT_VERSION}</dd>
              </div>
              <div>
                <dt>{t("AI engine")}</dt>
                <dd data-testid="home-ai-status">
                  {ai === null ? (
                    <span className="subtle">{t("Checking")}</span>
                  ) : ai.configured ? (
                    <span className="mono">{ai.model}</span>
                  ) : (
                    <span className="subtle">{t("Not configured")}</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
          <div className="home-hero__mark">
            <div className="home-hero__mark-head" aria-hidden="true">
              <span className="home-hero__numeral">01</span>
              <span className="home-hero__mark-icon">
                <Icon name="conversation" size={18} />
              </span>
            </div>
            <p className="home-hero__motto editorial">
              {t("Worlds persist.")}
              <br />
              {t("Perspectives change.")}
            </p>
            <nav className="home-hero__quick" aria-label={t("Roleplay quick access")}>
              <a href="#/characters/catalog">
                <Icon name="character" size={15} />
                <span>{t("Character cards")}</span>
              </a>
              <a href="#/studio/conversations">
                <Icon name="conversation" size={15} />
                <span>{t("Conversations")}</span>
              </a>
            </nav>
          </div>
        </section>

        {connection.status === "checking" ? (
          <LoadingState label={t("Contacting the Narrative Platform backend…")} />
        ) : null}

        {connection.status === "error" ? (
          <ErrorPanel failure={connection.error} onRetry={app.refreshConnection} />
        ) : null}

        <section className="home-environments" aria-labelledby="home-environments-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t("Four environments, one shell")}</p>
              <h2 id="home-environments-title">{t("Choose how to work")}</h2>
            </div>
          </div>
          <div className="environment-grid">
            {ENVIRONMENT_CARDS.map((card) => (
              <a
                key={card.id}
                className="environment-card"
                href={app.environmentHref(card.id)}
                data-environment={card.id}
              >
                <div className="environment-card__top">
                  <span className="environment-card__icon" aria-hidden="true">
                    <Icon name={card.icon} size={22} />
                  </span>
                  <span className="environment-card__index mono">
                    {card.id === "studio"
                      ? "01"
                      : card.id === "characters"
                        ? "02"
                        : card.id === "observatory"
                          ? "03"
                          : "04"}
                  </span>
                </div>
                <p className="eyebrow environment-card__eyebrow">{t(card.eyebrow)}</p>
                <h3 className="environment-card__title">{t(card.label)}</h3>
                <p className="environment-card__description">{t(card.description)}</p>
                <span className="environment-card__action">
                  {t("Enter {environment}", {
                    environment:
                      card.id === "studio"
                        ? t("Studio")
                        : card.id === "characters"
                          ? t("Characters")
                          : card.id === "observatory"
                            ? t("Observatory")
                            : t("Archive"),
                  })}
                  <Icon name="arrowRight" size={16} />
                </span>
              </a>
            ))}
          </div>
        </section>

        {selectedWorld !== null ? (
          <section className="home-continue" aria-labelledby="home-continue-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{t("Current workspace context")}</p>
                <h2 id="home-continue-title">
                  {t("Continue working in {name}", { name: selectedWorld.name })}
                </h2>
              </div>
              <Badge tone="bronze" dot>
                {t("Selected world")}
              </Badge>
            </div>
            <div className="continue-card">
              <div className="continue-card__text">
                <p className="continue-card__description editorial">
                  {selectedWorld.description.length > 0
                    ? selectedWorld.description
                    : t("This world has no description yet. Add one from the Studio.")}
                </p>
                <p className="subtle mono">
                  {t("canon v")}
                  {selectedWorld.canonVersion} · {t("record v")}
                  {selectedWorld.version} · {t("modified")}{" "}
                  {formatTimestamp(selectedWorld.modifiedAt)}
                </p>
              </div>
              <div className="continue-card__actions">
                <a
                  className="btn"
                  data-variant="primary"
                  href="#/characters/catalog"
                  onClick={() => openWorldIn(selectedWorld.id, "characters")}
                >
                  <span className="btn__label">{t("Open Characters")}</span>
                </a>
                <a
                  className="btn"
                  data-variant="secondary"
                  href="#/studio/characters"
                  onClick={() => openWorldIn(selectedWorld.id, "studio")}
                >
                  <span className="btn__label">{t("Edit in Studio")}</span>
                </a>
                <a
                  className="btn"
                  data-variant="secondary"
                  href="#/observatory/timeline"
                  onClick={() => openWorldIn(selectedWorld.id, "observatory")}
                >
                  <span className="btn__label">{t("Timeline")}</span>
                </a>
                <a
                  className="btn"
                  data-variant="secondary"
                  href="#/archive/sessions"
                  onClick={() => openWorldIn(selectedWorld.id, "archive")}
                >
                  <span className="btn__label">{t("Sessions")}</span>
                </a>
              </div>
            </div>
          </section>
        ) : null}

        <div className="home-columns">
          <section className="page-section" aria-labelledby="home-worlds-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{t("Stored in the platform")}</p>
                <h2 id="home-worlds-title">{t("Recent worlds")}</h2>
              </div>
              {worlds !== null ? (
                <span className="subtle mono">
                  {worlds.total === 1 ? t("1 world") : t("{count} worlds", { count: worlds.total })}{" "}
                  ·{" "}
                  {(universes?.total ?? 0) === 1
                    ? t("1 universe")
                    : t("{count} universes", { count: universes?.total ?? 0 })}
                </span>
              ) : null}
            </div>

            {workspace.state.status === "loading" ? (
              <LoadingState label={t("Loading worlds…")} />
            ) : null}

            {workspace.state.status === "error" ? (
              <ErrorState
                title={t("Workspace data unavailable")}
                message={workspace.state.error.message}
                onRetry={app.reloadWorkspace}
                details={[
                  ...(workspace.state.error.requestId !== undefined
                    ? [{ label: t("Request ID"), value: workspace.state.error.requestId }]
                    : []),
                ]}
              />
            ) : null}

            {worlds !== null && recentWorlds.length === 0 ? (
              <EmptyState
                title={t("No worlds yet")}
                description={t(
                  "Create a universe and a world in Studio to begin building canon, characters and sessions. Nothing is pre-filled: this space stays empty until real records exist.",
                )}
                icon="world"
                action={
                  <a className="btn" data-variant="primary" href="#/studio/worlds">
                    <span className="btn__label">{t("Create a world in Studio")}</span>
                  </a>
                }
                compact
              />
            ) : null}

            {recentWorlds.length > 0 ? (
              <ul className="world-cards">
                {recentWorlds.map((world) => (
                  <li key={world.id} className="world-card">
                    <div className="world-card__head">
                      <h3 className="world-card__name editorial">{world.name}</h3>
                      {selectedWorld?.id === world.id ? (
                        <Badge tone="bronze" dot>
                          {t("Current")}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="subtle world-card__universe">{universeName(world.universeId)}</p>
                    <p className="world-card__description">
                      {world.description.length > 0
                        ? world.description
                        : t("No description recorded.")}
                    </p>
                    <div className="world-card__meta mono">
                      {t("canon v")}
                      {world.canonVersion} · {t("record v")}
                      {world.version}
                    </div>
                    <div className="world-card__links">
                      <a href="#/studio/worlds" onClick={() => openWorldIn(world.id, "studio")}>
                        {t("Studio")}
                      </a>
                      <a
                        href="#/characters/catalog"
                        onClick={() => openWorldIn(world.id, "characters")}
                      >
                        {t("Characters")}
                      </a>
                      <a
                        href="#/observatory/relationships"
                        onClick={() => openWorldIn(world.id, "observatory")}
                      >
                        {t("Observatory")}
                      </a>
                      <a href="#/archive/library" onClick={() => openWorldIn(world.id, "archive")}>
                        {t("Archive")}
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}

            {worlds !== null && worlds.hasMore ? (
              <p className="subtle table-note">
                {t(
                  "Showing the first {n} of {m} stored worlds. Pagination beyond this page is not available in this view.",
                  { n: worlds.items.length, m: worlds.total },
                )}
              </p>
            ) : null}
          </section>

          <div className="home-side">
            <section className="page-section" aria-labelledby="home-activity-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">{t("From the event log")}</p>
                  <h2 id="home-activity-title">{t("Relevant activity")}</h2>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="refresh"
                  loading={events.refreshing}
                  onClick={events.reload}
                >
                  {t("Refresh")}
                </Button>
              </div>
              {events.state.status === "loading" ? (
                <LoadingState label={t("Loading recent events…")} compact />
              ) : null}
              {events.state.status === "error" ? (
                <ErrorState
                  title={t("Activity unavailable")}
                  message={events.state.error.message}
                  onRetry={events.reload}
                />
              ) : null}
              {events.state.status === "success" ? (
                <>
                  <EventFeed
                    events={recentEvents}
                    emptyLabel={t(
                      "No events recorded yet. Runtime and creation operations will appear here.",
                    )}
                    compact
                  />
                  <p className="subtle table-note">
                    {t("Latest {n} of {m} events (first fetched page, newest first).", {
                      n: recentEvents.length,
                      m: events.state.data.total,
                    })}
                  </p>
                </>
              ) : null}
            </section>

            <section className="page-section" aria-labelledby="home-sessions-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">{t("Runtime sessions")}</p>
                  <h2 id="home-sessions-title">{t("Recent sessions")}</h2>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="refresh"
                  loading={sessions.refreshing}
                  onClick={sessions.reload}
                >
                  {t("Refresh")}
                </Button>
              </div>
              {sessions.state.status === "loading" ? (
                <LoadingState label={t("Loading sessions…")} compact />
              ) : null}
              {sessions.state.status === "error" ? (
                <ErrorState
                  title={t("Sessions unavailable")}
                  message={sessions.state.error.message}
                  onRetry={sessions.reload}
                />
              ) : null}
              {sessions.state.status === "success" && recentSessions.length === 0 ? (
                <p className="subtle">
                  {t(
                    "No sessions yet. Sessions are created from the Archive once a world and story exist.",
                  )}
                </p>
              ) : null}
              {recentSessions.length > 0 ? (
                <ul className="session-mini-list">
                  {recentSessions.map((session) => (
                    <li key={session.id} className="session-mini">
                      <div>
                        <p className="mono session-mini__id">{session.id.slice(0, 8)}…</p>
                        <p className="subtle">
                          v{session.version} ·{" "}
                          {t("created {time}", { time: formatTimestamp(session.createdAt) })}
                        </p>
                      </div>
                      <Badge
                        tone={
                          session.status === "Active"
                            ? "sage"
                            : session.status === "Paused"
                              ? "warning"
                              : session.status === "Archived"
                                ? "terracotta"
                                : "neutral"
                        }
                      >
                        {sessionStatusLabel(session.status)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="subtle table-note">
                {context.lastEnvironment !== null
                  ? t("Last environment visited: {environment}.", {
                      environment: t(context.lastEnvironment),
                    })
                  : t("No environment visited yet in this browser.")}
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
