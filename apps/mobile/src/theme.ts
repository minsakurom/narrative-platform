export const APP_PALETTES = ["obsidian", "basalt", "umber", "tide"] as const;
export type AppPalette = (typeof APP_PALETTES)[number];

export const DENSITIES = ["compact", "balanced", "spacious"] as const;
export type Density = (typeof DENSITIES)[number];

export interface PaletteTheme {
  readonly id: AppPalette;
  readonly label: string;
  readonly background: string;
  readonly surface: string;
  readonly surfaceAlt: string;
  readonly border: string;
  readonly text: string;
  readonly muted: string;
  readonly accent: string;
  readonly accentStrong: string;
  readonly onAccent: string;
  readonly sage: string;
  readonly terracotta: string;
  readonly ok: string;
  readonly danger: string;
  readonly pending: string;
}

export const PALETTE_THEMES: Readonly<Record<AppPalette, PaletteTheme>> = {
  obsidian: {
    id: "obsidian",
    label: "Obsidian",
    background: "#111210",
    surface: "#1C1D19",
    surfaceAlt: "#24251F",
    border: "#30312B",
    text: "#F0EEE6",
    muted: "#BDBAB0",
    accent: "#C29A68",
    accentStrong: "#C29A68",
    onAccent: "#17140F",
    sage: "#899783",
    terracotta: "#B97870",
    ok: "#9DB594",
    danger: "#D79A92",
    pending: "#D8B681",
  },
  basalt: {
    id: "basalt",
    label: "Basalt",
    background: "#101416",
    surface: "#1A2023",
    surfaceAlt: "#21292C",
    border: "#2D3639",
    text: "#ECEFF0",
    muted: "#B6BDC0",
    accent: "#C4A878",
    accentStrong: "#C4A878",
    onAccent: "#14130F",
    sage: "#8AA69C",
    terracotta: "#C0857D",
    ok: "#A4C2B6",
    danger: "#DFAAA3",
    pending: "#DCC08D",
  },
  umber: {
    id: "umber",
    label: "Umber",
    background: "#14110E",
    surface: "#201C17",
    surfaceAlt: "#29241D",
    border: "#373027",
    text: "#F2ECE1",
    muted: "#C1B9AB",
    accent: "#CFA76D",
    accentStrong: "#CFA76D",
    onAccent: "#17130D",
    sage: "#98A582",
    terracotta: "#C17C6D",
    ok: "#AEC09E",
    danger: "#DCA398",
    pending: "#E0BC86",
  },
  tide: {
    id: "tide",
    label: "Tide",
    background: "#0E1415",
    surface: "#162022",
    surfaceAlt: "#1D292B",
    border: "#283638",
    text: "#E9EFEC",
    muted: "#B2C0BD",
    accent: "#C9A877",
    accentStrong: "#C9A877",
    onAccent: "#101413",
    sage: "#86B0A4",
    terracotta: "#C98F83",
    ok: "#9FC2B8",
    danger: "#E2ACA3",
    pending: "#DDC08F",
  },
};

export interface DensityMetrics {
  readonly pad: number;
  readonly gap: number;
  readonly controlPadY: number;
  readonly controlPadX: number;
  readonly bodyFont: number;
  readonly smallFont: number;
}

export const DENSITY_METRICS: Readonly<Record<Density, DensityMetrics>> = {
  compact: {
    pad: 12,
    gap: 10,
    controlPadY: 7,
    controlPadX: 10,
    bodyFont: 13,
    smallFont: 11,
  },
  balanced: {
    pad: 16,
    gap: 14,
    controlPadY: 10,
    controlPadX: 14,
    bodyFont: 14,
    smallFont: 12,
  },
  spacious: {
    pad: 22,
    gap: 18,
    controlPadY: 12,
    controlPadX: 16,
    bodyFont: 15,
    smallFont: 13,
  },
};

export const colors = PALETTE_THEMES.obsidian;
