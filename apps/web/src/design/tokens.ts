export const PALETTE = {
  obsidian: "#0B0A12",
  graphite: "#141221",
  ash: "#2A2540",
  ivory: "#F4F1FF",
  bronze: "#A78BFA",
  sage: "#67E8F9",
  terracotta: "#FB7185",
} as const;

export type PaletteName = keyof typeof PALETTE;

export const PALETTE_ROLES: readonly { readonly name: PaletteName; readonly role: string }[] = [
  { name: "obsidian", role: "Main background and deepest surface" },
  { name: "graphite", role: "Primary surfaces, navigation and panels" },
  { name: "ash", role: "Borders, separators and quiet structure" },
  { name: "ivory", role: "Primary text and high-emphasis content" },
  { name: "bronze", role: "Primary accent, actions and active state (violet)" },
  { name: "sage", role: "Secondary accent, analytical marks and success (cyan)" },
  { name: "terracotta", role: "Alerts, categories and archive emphasis (rose)" },
];

export const DENSITIES = ["compact", "balanced", "spacious"] as const;
export type Density = (typeof DENSITIES)[number];

export const DENSITY_LABELS: Readonly<Record<Density, string>> = {
  compact: "Compact",
  balanced: "Balanced",
  spacious: "Spacious",
};

export const NAVIGATION_STYLES = ["adaptive", "compact"] as const;
export type NavigationStyle = (typeof NAVIGATION_STYLES)[number];

export const LANGUAGES = ["es", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Readonly<Record<Language, string>> = {
  es: "Español",
  en: "English",
};

export const APP_PALETTES = ["obsidian", "basalt", "umber", "tide"] as const;
export type AppPalette = (typeof APP_PALETTES)[number];

export const PALETTE_PRESETS: readonly {
  readonly id: AppPalette;
  readonly label: string;
  readonly description: string;
  readonly swatches: readonly string[];
}[] = [
  {
    id: "obsidian",
    label: "Obsidian",
    description:
      "Default 2.0 theme: violet-night surfaces with luminous violet, cyan and rose accents.",
    swatches: ["#0B0A12", "#141221", "#F4F1FF", "#A78BFA", "#67E8F9"],
  },
  {
    id: "basalt",
    label: "Basalt",
    description: "Cool indigo-black surfaces with periwinkle violet and ice-cyan accents.",
    swatches: ["#0B1020", "#131A2E", "#EEF2FF", "#A5B4FC", "#67E8F9"],
  },
  {
    id: "umber",
    label: "Umber",
    description: "Warm plum night surfaces with orchid violet and rose highlights.",
    swatches: ["#130D15", "#1F1622", "#F7EEF7", "#D0A8FF", "#F0ABFC"],
  },
  {
    id: "tide",
    label: "Tide",
    description: "Deep petrol and indigo surfaces with sky-violet and sea-glass accents.",
    swatches: ["#091116", "#101E26", "#EAF6F7", "#A5C8FF", "#99F6E4"],
  },
];

export const MOTION_PREFERENCES = ["system", "reduced"] as const;
export type MotionPreference = (typeof MOTION_PREFERENCES)[number];

export const FONT_STACKS = {
  interface: '"Manrope", "Segoe UI", "Helvetica Neue", Arial, system-ui, -apple-system, sans-serif',
  editorial: '"Literata", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
  mono: '"IBM Plex Mono", "Cascadia Code", "SFMono-Regular", Consolas, monospace',
} as const;
