import {
  APP_PALETTES,
  DENSITIES,
  LANGUAGES,
  MOTION_PREFERENCES,
  NAVIGATION_STYLES,
  type AppPalette,
  type Density,
  type Language,
  type MotionPreference,
  type NavigationStyle,
} from "../design/tokens";
import {
  defaultSection,
  ENVIRONMENTS,
  isSection,
  type DensityEnvironment,
  type Environment,
} from "../navigation/routes";

export const PREFERENCES_STORAGE_KEY = "narrative.vis001.preferences.v1";
export const CONTEXT_STORAGE_KEY = "narrative.vis001.context.v1";

export type TextScale = "standard" | "large";

export interface Preferences {
  readonly density: Readonly<Record<DensityEnvironment, Density>>;
  readonly appearance: {
    readonly textScale: TextScale;
    readonly palette: AppPalette;
    readonly language: Language;
  };
  readonly navigation: { readonly style: NavigationStyle };
  readonly workspace: { readonly restoreLastEnvironment: boolean };
  readonly accessibility: {
    readonly motion: MotionPreference;
    readonly strongFocus: boolean;
  };
}

export interface PanelState {
  readonly inspector: boolean;
  readonly activity: boolean;
}

export interface NavigationContextState {
  readonly worldId: string | null;
  readonly lastEnvironment: Environment | null;
  readonly lastSections: Readonly<Partial<Record<Exclude<Environment, "home">, string>>>;
  readonly panels: Readonly<Record<DensityEnvironment, PanelState>>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const TEXT_SCALES = ["standard", "large"] as const;

export function createDefaultPreferences(): Preferences {
  return {
    density: {
      studio: "balanced",
      characters: "balanced",
      observatory: "balanced",
      archive: "balanced",
    },
    appearance: { textScale: "standard", palette: "obsidian", language: "en" },
    navigation: { style: "adaptive" },
    workspace: { restoreLastEnvironment: false },
    accessibility: { motion: "system", strongFocus: false },
  };
}

export function createDefaultContext(): NavigationContextState {
  return {
    worldId: null,
    lastEnvironment: null,
    lastSections: {},
    panels: {
      studio: { inspector: false, activity: false },
      characters: { inspector: false, activity: false },
      observatory: { inspector: false, activity: false },
      archive: { inspector: false, activity: false },
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDensity(value: unknown): value is Density {
  return typeof value === "string" && (DENSITIES as readonly string[]).includes(value);
}

/** Validates untrusted stored preferences and falls back field-by-field to defaults. */
export function sanitizePreferences(value: unknown): Preferences {
  const defaults = createDefaultPreferences();
  if (!isRecord(value)) return defaults;

  const densityInput = isRecord(value.density) ? value.density : {};
  const density = {
    studio: isDensity(densityInput.studio) ? densityInput.studio : defaults.density.studio,
    characters: isDensity(densityInput.characters)
      ? densityInput.characters
      : defaults.density.characters,
    observatory: isDensity(densityInput.observatory)
      ? densityInput.observatory
      : defaults.density.observatory,
    archive: isDensity(densityInput.archive) ? densityInput.archive : defaults.density.archive,
  } satisfies Record<DensityEnvironment, Density>;

  const appearanceInput = isRecord(value.appearance) ? value.appearance : {};
  const textScale: TextScale =
    appearanceInput.textScale === "large" ? "large" : defaults.appearance.textScale;
  const palette: AppPalette =
    typeof appearanceInput.palette === "string" &&
    (APP_PALETTES as readonly string[]).includes(appearanceInput.palette)
      ? (appearanceInput.palette as AppPalette)
      : defaults.appearance.palette;
  const language: Language =
    typeof appearanceInput.language === "string" &&
    (LANGUAGES as readonly string[]).includes(appearanceInput.language)
      ? (appearanceInput.language as Language)
      : defaults.appearance.language;

  const navigationInput = isRecord(value.navigation) ? value.navigation : {};
  const navigationStyle: NavigationStyle =
    typeof navigationInput.style === "string" &&
    (NAVIGATION_STYLES as readonly string[]).includes(navigationInput.style)
      ? (navigationInput.style as NavigationStyle)
      : defaults.navigation.style;

  const workspaceInput = isRecord(value.workspace) ? value.workspace : {};
  const restoreLastEnvironment =
    typeof workspaceInput.restoreLastEnvironment === "boolean"
      ? workspaceInput.restoreLastEnvironment
      : defaults.workspace.restoreLastEnvironment;

  const accessibilityInput = isRecord(value.accessibility) ? value.accessibility : {};
  const motion: MotionPreference =
    typeof accessibilityInput.motion === "string" &&
    (MOTION_PREFERENCES as readonly string[]).includes(accessibilityInput.motion)
      ? (accessibilityInput.motion as MotionPreference)
      : defaults.accessibility.motion;
  const strongFocus =
    typeof accessibilityInput.strongFocus === "boolean"
      ? accessibilityInput.strongFocus
      : defaults.accessibility.strongFocus;

  return {
    density,
    appearance: { textScale, palette, language },
    navigation: { style: navigationStyle },
    workspace: { restoreLastEnvironment },
    accessibility: { motion, strongFocus },
  };
}

export function parseStoredPreferences(raw: string | null): Preferences {
  if (raw === null) return createDefaultPreferences();
  try {
    return sanitizePreferences(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultPreferences();
  }
}

export function loadPreferences(storage: StorageLike): Preferences {
  try {
    return parseStoredPreferences(storage.getItem(PREFERENCES_STORAGE_KEY));
  } catch {
    return createDefaultPreferences();
  }
}

export function savePreferences(storage: StorageLike, preferences: Preferences): boolean {
  try {
    storage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export function setDensity(
  preferences: Preferences,
  environment: DensityEnvironment,
  density: Density,
): Preferences {
  return {
    ...preferences,
    density: { ...preferences.density, [environment]: density },
  };
}

function sanitizeEnvironment(value: unknown): Environment | null {
  return typeof value === "string" && (ENVIRONMENTS as readonly string[]).includes(value)
    ? (value as Environment)
    : null;
}

function sanitizePanel(value: unknown): PanelState {
  if (!isRecord(value)) return { inspector: false, activity: false };
  return {
    inspector: value.inspector === true,
    activity: value.activity === true,
  };
}

export function sanitizeContext(value: unknown): NavigationContextState {
  const defaults = createDefaultContext();
  if (!isRecord(value)) return defaults;

  const worldId =
    typeof value.worldId === "string" && value.worldId.trim().length > 0 ? value.worldId : null;
  const lastEnvironment = sanitizeEnvironment(value.lastEnvironment);

  const lastSections: Partial<Record<Exclude<Environment, "home">, string>> = {};
  if (isRecord(value.lastSections)) {
    for (const environment of [
      "studio",
      "characters",
      "observatory",
      "archive",
      "settings",
    ] as const) {
      const section = value.lastSections[environment];
      if (typeof section === "string" && isSection(environment, section)) {
        lastSections[environment] = section;
      }
    }
  }

  const panelsInput = isRecord(value.panels) ? value.panels : {};
  const panels = {
    studio: sanitizePanel(panelsInput.studio),
    characters: sanitizePanel(panelsInput.characters),
    observatory: sanitizePanel(panelsInput.observatory),
    archive: sanitizePanel(panelsInput.archive),
  };

  return { worldId, lastEnvironment, lastSections, panels };
}

export function parseStoredContext(raw: string | null): NavigationContextState {
  if (raw === null) return createDefaultContext();
  try {
    return sanitizeContext(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultContext();
  }
}

export function loadContext(storage: StorageLike): NavigationContextState {
  try {
    return parseStoredContext(storage.getItem(CONTEXT_STORAGE_KEY));
  } catch {
    return createDefaultContext();
  }
}

export function saveContext(storage: StorageLike, context: NavigationContextState): boolean {
  try {
    storage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify(context));
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves the hash to open at startup. Root without a hash can restore the
 * last environment when the workspace preference is enabled and the section
 * still exists.
 */
export function startupHash(
  rawHash: string,
  preferences: Preferences,
  context: NavigationContextState,
): string | null {
  if (!preferences.workspace.restoreLastEnvironment) return null;
  if (rawHash.replace(/^#\/?/, "").trim().length > 0) return null;
  const last = context.lastEnvironment;
  if (last === null || last === "home") return null;
  if (last === "settings") return "#/settings/appearance";
  const stored = context.lastSections[last];
  return `#/${last}/${stored !== undefined && isSection(last, stored) ? stored : defaultSection(last)}`;
}

/** Memory storage used by tests and as a fallback when browser storage is blocked. */
export function createMemoryStorage(): StorageLike {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

export function browserStorage(): StorageLike {
  try {
    if (typeof window !== "undefined" && window.localStorage !== undefined) {
      return window.localStorage;
    }
  } catch {
    // Storage can be blocked by privacy settings; fall back to memory.
  }
  return createMemoryStorage();
}
