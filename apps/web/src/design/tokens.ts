export const PALETTE = {
  obsidian: "#111210",
  graphite: "#1C1D19",
  ash: "#30312B",
  ivory: "#F0EEE6",
  bronze: "#C29A68",
  sage: "#899783",
  terracotta: "#B97870",
} as const;

export type PaletteName = keyof typeof PALETTE;

export const PALETTE_ROLES: readonly { readonly name: PaletteName; readonly role: string }[] = [
  { name: "obsidian", role: "Main background and deepest surface" },
  { name: "graphite", role: "Primary surfaces, navigation and panels" },
  { name: "ash", role: "Borders, separators and quiet structure" },
  { name: "ivory", role: "Primary text and high-emphasis content" },
  { name: "bronze", role: "Primary accent, actions and active state" },
  { name: "sage", role: "Secondary accent, analytical marks and success" },
  { name: "terracotta", role: "Alerts, categories and archive emphasis" },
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

export const LANGUAGES = ["en", "es"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Readonly<Record<Language, string>> = {
  en: "English",
  es: "Español",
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
    description: "Default VIS-001 mineral dark: obsidian, ivory, bronze, sage and terracotta.",
    swatches: ["#111210", "#1C1D19", "#F0EEE6", "#C29A68", "#899783"],
  },
  {
    id: "basalt",
    label: "Basalt",
    description: "Cool basalt surfaces with pale lichen grey and warm brass accents.",
    swatches: ["#101416", "#1A2023", "#ECEFF0", "#C4A878", "#8AA69C"],
  },
  {
    id: "umber",
    label: "Umber",
    description: "Warm umber and olive surfaces with sand and bronze highlights.",
    swatches: ["#14110E", "#201C17", "#F2ECE1", "#CFA76D", "#98A582"],
  },
  {
    id: "tide",
    label: "Tide",
    description: "Deep petrol surfaces with shell white, driftwood and sea-glass accents.",
    swatches: ["#0E1415", "#162022", "#E9EFEC", "#C9A877", "#86B0A4"],
  },
];

export const MOTION_PREFERENCES = ["system", "reduced"] as const;
export type MotionPreference = (typeof MOTION_PREFERENCES)[number];

export const FONT_STACKS = {
  interface: '"Manrope", "Segoe UI", "Helvetica Neue", Arial, system-ui, -apple-system, sans-serif',
  editorial: '"Literata", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
  mono: '"IBM Plex Mono", "Cascadia Code", "SFMono-Regular", Consolas, monospace',
} as const;
