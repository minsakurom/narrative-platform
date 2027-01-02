import { useEffect } from "react";
import { APPLICATION_NAME, CONTRACT_VERSION } from "@narrative/contracts";
import { ConnectionBadge } from "../components/ConnectionBadge";
import { BrandMark, Icon } from "../components/Icon";
import { IconButton } from "../components/IconButton";
import {
  ENVIRONMENT_DEFINITIONS,
  activeEnvironment,
  isSection,
  sectionsFor,
  type Environment,
} from "../navigation/routes";
import { useApp } from "../state/app-context";
import { ArchiveView } from "../views/ArchiveView";
import { CharactersView } from "../views/CharactersView";
import { HomeView } from "../views/HomeView";
import { ObservatoryView } from "../views/ObservatoryView";
import { OverviewView } from "../views/OverviewView";
import { SettingsView } from "../views/SettingsView";
import { StudioView } from "../views/StudioView";
import { SystemView } from "../views/SystemView";
import { t } from "../i18n";

function environmentLabel(environment: Environment): string {
  return t(ENVIRONMENT_DEFINITIONS.find((item) => item.id === environment)?.label ?? "Home");
}

export function AppShell() {
  const app = useApp();
  const { route, preferences, connection, context, workspace, selectedWorld, selectedWorldId } =
    app;
  const activeEnv = activeEnvironment(route);
  const densityEnvironment =
    route.kind === "environment" && route.environment !== "settings" ? route.environment : null;
  const panels = densityEnvironment !== null ? context.panels[densityEnvironment] : null;

  useEffect(() => {
    if (densityEnvironment === null) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"], [role="menu"]') !== null) return;
      const current = context.panels[densityEnvironment];
      if (!current.inspector && !current.activity) return;
      app.setPanel(densityEnvironment, "inspector", false);
      app.setPanel(densityEnvironment, "activity", false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [densityEnvironment, context.panels, app]);

  useEffect(() => {
    document.documentElement.dataset.palette = preferences.appearance.palette;
    return () => {
      delete document.documentElement.dataset.palette;
    };
  }, [preferences.appearance.palette]);

  const worldItems = workspace.state.status === "success" ? workspace.state.data.worlds.items : [];

  const topbarTitle =
    route.kind === "environment"
      ? environmentLabel(route.environment)
      : route.kind === "legacy"
        ? route.route === "system"
          ? t("System")
          : t("Overview")
        : t("Home");
  const topbarSubtitle =
    route.kind === "environment"
      ? t(
          sectionsFor(route.environment).find((section) => section.id === route.section)?.label ??
            "",
        )
      : route.kind === "legacy"
        ? t("Foundation diagnostics")
        : t("Entry experience");

  return (
    <div
      className="app"
      data-nav={preferences.navigation.style}
      data-motion={preferences.accessibility.motion === "reduced" ? "reduced" : undefined}
      data-focus={preferences.accessibility.strongFocus ? "strong" : undefined}
      data-text-scale={preferences.appearance.textScale}
      data-palette={preferences.appearance.palette}
      lang={preferences.appearance.language}
    >
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          const target = document.getElementById("main-content");
          if (target !== null) {
            target.focus();
            target.scrollIntoView({ block: "start" });
          }
        }}
      >
        {t("Skip to main content")}
      </a>

      <aside className="global-nav" aria-label={t("Global navigation")}>
        <a className="brand-button" href="#/home" aria-label={t("Narrative Platform home")}>
          <BrandMark size={30} />
        </a>
        <nav className="global-nav__list" aria-label={t("Global")}>
          {ENVIRONMENT_DEFINITIONS.map((environment) => {
            const href = environment.id === "home" ? "#/home" : app.environmentHref(environment.id);
            const isActive = activeEnv === environment.id;
            return (
              <a
                key={environment.id}
                className="global-link"
                href={href}
                aria-current={isActive ? "page" : undefined}
                data-active={isActive ? "true" : undefined}
              >
                <Icon name={environment.icon} size={20} />
                <span>{t(environment.label)}</span>
              </a>
            );
          })}
        </nav>
        <div className="global-nav__footer">
          <span className="global-nav__rule" aria-hidden="true" />
          <a
            className="global-legacy-link"
            href="#/overview"
            aria-current={
              route.kind === "legacy" && route.route === "overview" ? "page" : undefined
            }
          >
            {t("Overview")}
          </a>
          <a
            className="global-legacy-link"
            href="#/system"
            aria-current={route.kind === "legacy" && route.route === "system" ? "page" : undefined}
          >
            {t("System")}
          </a>
        </div>
      </aside>

      <div className="app-body">
        <header className="topbar">
          <div className="topbar__context">
            <p className="eyebrow topbar__eyebrow">{topbarTitle}</p>
            <p className="topbar__subtitle" data-testid="topbar-context">
              {topbarSubtitle}
            </p>
          </div>

          {densityEnvironment !== null ? (
            <label className="world-select">
              <span className="world-select__label">{t("World")}</span>
              <span className="world-select__icon" aria-hidden="true">
                <Icon name="world" size={14} />
              </span>
              <select
                className="world-select__control"
                aria-label={t("Workspace world")}
                value={selectedWorld !== null ? selectedWorld.id : ""}
                onChange={(event) => {
                  const next = event.target.value;
                  app.selectWorld(next.length > 0 ? next : null);
                }}
                disabled={workspace.state.status !== "success" || worldItems.length === 0}
              >
                <option value="">
                  {workspace.state.status === "loading"
                    ? t("Loading worlds…")
                    : workspace.state.status === "error"
                      ? t("Worlds unavailable")
                      : worldItems.length === 0
                        ? t("No worlds yet")
                        : t("Select a world")}
                </option>
                {worldItems.map((world) => (
                  <option key={world.id} value={world.id}>
                    {world.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="topbar__spacer" />
          )}

          <div className="topbar__actions">
            <ConnectionBadge state={connection} configured />
            <IconButton
              label={t("Refresh workspace and connection")}
              icon="refresh"
              loading={workspace.refreshing || connection.status === "checking"}
              onClick={app.refreshConnection}
              tooltipSide="bottom"
            />
            {densityEnvironment !== null && panels !== null ? (
              <>
                <IconButton
                  label={panels.inspector ? t("Hide inspector") : t("Show inspector")}
                  icon="inspector"
                  active={panels.inspector}
                  onClick={() => app.togglePanel(densityEnvironment, "inspector")}
                  tooltipSide="bottom"
                />
                <IconButton
                  label={panels.activity ? t("Hide activity") : t("Show activity")}
                  icon="activity"
                  active={panels.activity}
                  onClick={() => app.togglePanel(densityEnvironment, "activity")}
                  tooltipSide="bottom"
                />
              </>
            ) : null}
          </div>
        </header>

        {route.kind === "environment" ? (
          <nav
            className="context-nav"
            aria-label={t("{environment} sections", {
              environment: environmentLabel(route.environment),
            })}
          >
            {sectionsFor(route.environment).map((section) => {
              const isActive = isSection(route.environment, route.section)
                ? route.section === section.id
                : false;
              return (
                <a
                  key={section.id}
                  className="context-link"
                  href={`#/${route.environment}/${section.id}`}
                  aria-current={isActive ? "page" : undefined}
                  data-active={isActive ? "true" : undefined}
                  title={t(section.description)}
                >
                  <Icon name={section.icon} size={16} />
                  <span>{t(section.label)}</span>
                </a>
              );
            })}
          </nav>
        ) : null}

        <div className="shell-body" data-environment={activeEnv}>
          <ShellRoute />
        </div>
      </div>

      <span className="sr-only" data-testid="app-version">
        {APPLICATION_NAME} {t("contracts v")}
        {CONTRACT_VERSION}
      </span>
      <span className="sr-only" data-testid="selected-world-id">
        {selectedWorldId ?? "none"}
      </span>
    </div>
  );
}

function ShellRoute() {
  const app = useApp();
  const { route } = app;

  if (route.kind === "legacy") {
    if (route.route === "system") {
      return (
        <SystemView
          state={app.connection}
          apiBaseUrl={app.apiBaseUrl}
          onRefresh={app.refreshConnection}
        />
      );
    }
    return (
      <OverviewView
        state={app.connection}
        apiBaseUrl={app.apiBaseUrl}
        onRefresh={app.refreshConnection}
      />
    );
  }

  if (route.kind === "home") return <HomeView />;
  if (route.environment === "studio") return <StudioView section={route.section} />;
  if (route.environment === "characters") return <CharactersView section={route.section} />;
  if (route.environment === "observatory") {
    return <ObservatoryView section={route.section} />;
  }
  if (route.environment === "archive") return <ArchiveView section={route.section} />;
  return <SettingsView section={route.section} />;
}
