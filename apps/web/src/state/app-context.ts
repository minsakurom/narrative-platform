import { createContext, useContext } from "react";
import type { UniverseListResponse, WorldDto, WorldListResponse } from "@narrative/contracts";
import type { NarrativeApiClient } from "@narrative/shared";
import type { ApiResource } from "../data/useApiResource";
import type { ConnectionState } from "../hooks/useBackendConnection";
import type { DensityEnvironment, Environment, AppRoute } from "../navigation/routes";
import type { NavigationContextState, PanelState, Preferences } from "../preferences/preferences";

export interface WorkspaceData {
  readonly universes: UniverseListResponse;
  readonly worlds: WorldListResponse;
}

export interface AppContextValue {
  readonly client: NarrativeApiClient;
  readonly apiBaseUrl: string;
  readonly connection: ConnectionState;
  readonly refreshConnection: () => void;
  readonly route: AppRoute;
  readonly workspace: ApiResource<WorkspaceData>;
  readonly reloadWorkspace: () => void;
  readonly selectedWorldId: string | null;
  readonly selectedWorld: WorldDto | null;
  readonly selectWorld: (worldId: string | null) => void;
  readonly preferences: Preferences;
  readonly updatePreferences: (next: Preferences) => void;
  readonly context: NavigationContextState;
  readonly setPanel: (
    environment: DensityEnvironment,
    panel: keyof PanelState,
    open: boolean,
  ) => void;
  readonly togglePanel: (environment: DensityEnvironment, panel: keyof PanelState) => void;
  readonly rememberSection: (environment: Exclude<Environment, "home">, section: string) => void;
  readonly environmentHref: (environment: Exclude<Environment, "home">) => string;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (value === null) {
    throw new Error("useApp must be used within the application shell");
  }
  return value;
}
