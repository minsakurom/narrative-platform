import { LANGUAGES, type Language } from "./i18n";
import { APP_PALETTES, DENSITIES, type AppPalette, type Density } from "./theme";

export const MOBILE_PREFERENCES_KEY = "narrative.mobile.preferences.v1";
export const MOBILE_CONTEXT_KEY = "narrative.mobile.context.v1";

export const MOBILE_ENVIRONMENTS = [
  "home",
  "studio",
  "observatory",
  "archive",
  "settings",
] as const;
export type MobileEnvironment = (typeof MOBILE_ENVIRONMENTS)[number];

export interface MobilePreferences {
  readonly palette: AppPalette;
  readonly language: Language;
  readonly density: Density;
}

export interface MobileNavigationContext {
  readonly environment: MobileEnvironment;
  readonly selectedWorldId: string | null;
  readonly sections: {
    readonly studio: "worlds" | "stories" | "characters" | "locations";
    readonly observatory: "relationships" | "events" | "analysis";
    readonly archive: "library" | "events" | "sessions";
    readonly settings: "preferences" | "diagnostics";
  };
}

export interface MobileStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createDefaultMobilePreferences(): MobilePreferences {
  return {
    palette: "obsidian",
    language: "en",
    density: "balanced",
  };
}

export function createDefaultMobileContext(): MobileNavigationContext {
  return {
    environment: "home",
    selectedWorldId: null,
    sections: {
      studio: "worlds",
      observatory: "relationships",
      archive: "library",
      settings: "preferences",
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sanitizeMobilePreferences(value: unknown): MobilePreferences {
  const defaults = createDefaultMobilePreferences();
  if (!isRecord(value)) return defaults;

  const palette =
    typeof value.palette === "string" && (APP_PALETTES as readonly string[]).includes(value.palette)
      ? (value.palette as AppPalette)
      : defaults.palette;
  const language =
    typeof value.language === "string" && (LANGUAGES as readonly string[]).includes(value.language)
      ? (value.language as Language)
      : defaults.language;
  const density =
    typeof value.density === "string" && (DENSITIES as readonly string[]).includes(value.density)
      ? (value.density as Density)
      : defaults.density;

  return { palette, language, density };
}

export function sanitizeMobileContext(value: unknown): MobileNavigationContext {
  const defaults = createDefaultMobileContext();
  if (!isRecord(value)) return defaults;

  const environment =
    typeof value.environment === "string" &&
    (MOBILE_ENVIRONMENTS as readonly string[]).includes(value.environment)
      ? (value.environment as MobileEnvironment)
      : defaults.environment;
  const selectedWorldId =
    typeof value.selectedWorldId === "string" && value.selectedWorldId.trim().length > 0
      ? value.selectedWorldId
      : null;

  const sec = isRecord(value.sections) ? value.sections : {};
  const studio =
    sec.studio === "worlds" ||
    sec.studio === "stories" ||
    sec.studio === "characters" ||
    sec.studio === "locations"
      ? sec.studio
      : defaults.sections.studio;
  const observatory =
    sec.observatory === "relationships" ||
    sec.observatory === "events" ||
    sec.observatory === "analysis"
      ? sec.observatory
      : defaults.sections.observatory;
  const archive =
    sec.archive === "library" || sec.archive === "events" || sec.archive === "sessions"
      ? sec.archive
      : defaults.sections.archive;
  const settings =
    sec.settings === "preferences" || sec.settings === "diagnostics"
      ? sec.settings
      : defaults.sections.settings;

  return {
    environment,
    selectedWorldId,
    sections: { studio, observatory, archive, settings },
  };
}

export function createMemoryMobileStorage(): MobileStorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

const fallbackStore = createMemoryMobileStorage();

export function defaultMobileStorage(): MobileStorageLike {
  try {
    const maybeGlobal = globalThis as { readonly localStorage?: MobileStorageLike };
    if (maybeGlobal.localStorage !== undefined) {
      return maybeGlobal.localStorage;
    }
  } catch {
    // Blocked or unavailable in native runtime; fall back to in-memory session storage.
  }
  return fallbackStore;
}

export function loadMobilePreferences(
  storage: MobileStorageLike = defaultMobileStorage(),
): MobilePreferences {
  try {
    const raw = storage.getItem(MOBILE_PREFERENCES_KEY);
    if (raw === null) return createDefaultMobilePreferences();
    return sanitizeMobilePreferences(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultMobilePreferences();
  }
}

export function saveMobilePreferences(
  preferences: MobilePreferences,
  storage: MobileStorageLike = defaultMobileStorage(),
): void {
  try {
    storage.setItem(MOBILE_PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}

export function loadMobileContext(
  storage: MobileStorageLike = defaultMobileStorage(),
): MobileNavigationContext {
  try {
    const raw = storage.getItem(MOBILE_CONTEXT_KEY);
    if (raw === null) return createDefaultMobileContext();
    return sanitizeMobileContext(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultMobileContext();
  }
}

export function saveMobileContext(
  context: MobileNavigationContext,
  storage: MobileStorageLike = defaultMobileStorage(),
): void {
  try {
    storage.setItem(MOBILE_CONTEXT_KEY, JSON.stringify(context));
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}
