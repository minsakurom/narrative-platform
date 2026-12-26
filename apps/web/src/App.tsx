import { useCallback, useEffect, useMemo, useState } from "react";
import { APPLICATION_NAME, CONTRACT_VERSION } from "@narrative/contracts";
import type { WebApiBootstrap } from "./api";
import { BrandMark, Icon } from "./components/Icon";
import { ToastProvider } from "./components/Toast";
import { useApiResource } from "./data/useApiResource";
import { useBackendConnection } from "./hooks/useBackendConnection";
import { useHashRoute } from "./hooks/useHashRoute";
import { I18nProvider, translate } from "./i18n";
import { defaultSection, type DensityEnvironment, type Environment } from "./navigation/routes";
import {
  browserStorage,
  loadContext,
  loadPreferences,
  saveContext,
  savePreferences,
  startupHash,
  type NavigationContextState,
  type PanelState,
  type Preferences,
} from "./preferences/preferences";
import { AppShell } from "./shell/AppShell";
import { AppContext, type AppContextValue, type WorkspaceData } from "./state/app-context";
import "./styles.css";

interface AppProps {
  readonly bootstrap: WebApiBootstrap;
}

function ConfigurationError({ message }: { readonly message: string }) {
  const language =
    typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("es")
      ? "es"
      : "en";
  const tr = (text: string): string => translate(language, text);
  return (
    <div className="config-error-page" lang={language}>
      <div className="config-error-card">
        <div className="brand-lockup">
          <BrandMark size={30} />
          <span className="brand-wordmark">{APPLICATION_NAME}</span>
        </div>
        <p className="eyebrow">{tr("Configuration")}</p>
        <h1>{tr("Invalid web configuration")}</h1>
        <div className="error-state" role="alert" data-testid="config-error">
          <span className="error-state__icon" aria-hidden="true">
            <Icon name="alert" size={18} />
          </span>
          <div className="error-state__body">
            <p className="error-state__message">{tr(message)}</p>
          </div>
        </div>
        <p className="muted">
          {tr(
            "Check VITE_API_BASE_URL and VITE_API_TIMEOUT_MS, then rebuild or restart the web application.",
          )}
        </p>
        <p className="mono subtle">
          {APPLICATION_NAME} {tr("· contracts v")}
          {CONTRACT_VERSION}
        </p>
      </div>
    </div>
  );
}

export function App({ bootstrap }: AppProps) {
  if (!bootstrap.ok) {
    return <ConfigurationError message={bootstrap.message} />;
  }
  return <ConfiguredApp bootstrap={bootstrap} />;
}

type ConfiguredBootstrap = Extract<WebApiBootstrap, { readonly ok: true }>;

function ConfiguredApp({ bootstrap }: { readonly bootstrap: ConfiguredBootstrap }) {
  const { client, apiBaseUrl } = bootstrap;
  const storage = useMemo(() => browserStorage(), []);
  const initialPreferences = useMemo(() => loadPreferences(storage), [storage]);
  const initialContext = useMemo(() => loadContext(storage), [storage]);
  const [preferences, setPreferences] = useState<Preferences>(initialPreferences);
  const [navigationContext, setNavigationContext] =
    useState<NavigationContextState>(initialContext);
  const route = useHashRoute();
  const { state: connection, refresh: refreshConnection } = useBackendConnection(client);

  useEffect(() => {
    savePreferences(storage, preferences);
  }, [storage, preferences]);

  useEffect(() => {
    saveContext(storage, navigationContext);
  }, [storage, navigationContext]);

  useEffect(() => {
    const target = startupHash(window.location.hash, initialPreferences, initialContext);
    if (target !== null && target !== window.location.hash) {
      window.location.hash = target;
    }
  }, [initialPreferences, initialContext]);

  useEffect(() => {
    if (route.kind !== "environment") return;
    const environment = route.environment;
    const section = route.section;
    setNavigationContext((previous) => {
      if (
        previous.lastEnvironment === environment &&
        previous.lastSections[environment] === section
      ) {
        return previous;
      }
      return {
        ...previous,
        lastEnvironment: environment,
        lastSections: { ...previous.lastSections, [environment]: section },
      };
    });
  }, [route]);

  const loadWorkspace = useCallback(
    async (signal: AbortSignal): Promise<WorkspaceData> => {
      const [universes, worlds] = await Promise.all([
        client.listUniverses({ limit: 100 }, { signal }),
        client.listWorlds({ limit: 100 }, { signal }),
      ]);
      return { universes, worlds };
    },
    [client],
  );
  const workspace = useApiResource(loadWorkspace);
  const reloadWorkspace = workspace.reload;

  const refreshAll = useCallback(() => {
    refreshConnection();
    reloadWorkspace();
  }, [refreshConnection, reloadWorkspace]);

  const workspaceData = workspace.state.status === "success" ? workspace.state.data : null;
  const selectedWorld =
    workspaceData !== null && navigationContext.worldId !== null
      ? (workspaceData.worlds.items.find((world) => world.id === navigationContext.worldId) ?? null)
      : null;

  const selectWorld = useCallback((worldId: string | null) => {
    setNavigationContext((previous) =>
      previous.worldId === worldId ? previous : { ...previous, worldId },
    );
  }, []);

  const setPanel = useCallback(
    (environment: DensityEnvironment, panel: keyof PanelState, open: boolean) => {
      setNavigationContext((previous) => {
        if (previous.panels[environment][panel] === open) return previous;
        return {
          ...previous,
          panels: {
            ...previous.panels,
            [environment]: { ...previous.panels[environment], [panel]: open },
          },
        };
      });
    },
    [],
  );

  const togglePanel = useCallback((environment: DensityEnvironment, panel: keyof PanelState) => {
    setNavigationContext((previous) => ({
      ...previous,
      panels: {
        ...previous.panels,
        [environment]: {
          ...previous.panels[environment],
          [panel]: !previous.panels[environment][panel],
        },
      },
    }));
  }, []);

  const rememberSection = useCallback(
    (environment: Exclude<Environment, "home">, section: string) => {
      setNavigationContext((previous) => ({
        ...previous,
        lastEnvironment: environment,
        lastSections: { ...previous.lastSections, [environment]: section },
      }));
    },
    [],
  );

  const environmentHref = useCallback(
    (environment: Exclude<Environment, "home">) => {
      const stored = navigationContext.lastSections[environment];
      return `#/${environment}/${stored ?? defaultSection(environment)}`;
    },
    [navigationContext.lastSections],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      client,
      apiBaseUrl,
      connection,
      refreshConnection: refreshAll,
      route,
      workspace,
      reloadWorkspace,
      selectedWorldId: navigationContext.worldId,
      selectedWorld,
      selectWorld,
      preferences,
      updatePreferences: setPreferences,
      context: navigationContext,
      setPanel,
      togglePanel,
      rememberSection,
      environmentHref,
    }),
    [
      client,
      apiBaseUrl,
      connection,
      refreshAll,
      route,
      workspace,
      reloadWorkspace,
      navigationContext,
      selectedWorld,
      selectWorld,
      preferences,
      setPanel,
      togglePanel,
      rememberSection,
      environmentHref,
    ],
  );

  return (
    <I18nProvider language={preferences.appearance.language}>
      <ToastProvider>
        <AppContext.Provider value={value}>
          <AppShell />
        </AppContext.Provider>
      </ToastProvider>
    </I18nProvider>
  );
}
