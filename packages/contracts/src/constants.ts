export const APPLICATION_NAME = "narrative-platform" as const;
export const API_VERSION = "v1" as const;
export const API_PREFIX = `/api/${API_VERSION}` as const;
export const CONTRACT_VERSION = "3.1.0" as const;

export const API_ROUTES = {
  health: "/health",
  systemInfo: `${API_PREFIX}/system/info`,
  universes: `${API_PREFIX}/universes`,
  worlds: `${API_PREFIX}/worlds`,
  characters: `${API_PREFIX}/characters`,
  locations: `${API_PREFIX}/locations`,
  relationships: `${API_PREFIX}/relationships`,
  stories: `${API_PREFIX}/stories`,
  sessions: `${API_PREFIX}/sessions`,
  events: `${API_PREFIX}/events`,
  conversations: `${API_PREFIX}/conversations`,
  continuities: `${API_PREFIX}/continuities`,
  memories: `${API_PREFIX}/memories`,
  canonProposals: `${API_PREFIX}/canon-proposals`,
  aiStatus: `${API_PREFIX}/ai/status`,
  aiProviders: `${API_PREFIX}/ai/providers`,
} as const;

export type ApiRoute = (typeof API_ROUTES)[keyof typeof API_ROUTES];
