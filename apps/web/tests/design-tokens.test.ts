import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/design/contrast";
import {
  APP_PALETTES,
  DENSITIES,
  FONT_STACKS,
  PALETTE,
  PALETTE_PRESETS,
  PALETTE_ROLES,
} from "../src/design/tokens";

function readStyle(name: string): string {
  return readFileSync(new URL(`../src/styles/${name}`, import.meta.url), "utf8");
}

describe("VIS-001 design tokens", () => {
  it("pins the approved violet-night palette values and roles", () => {
    expect(PALETTE).toEqual({
      obsidian: "#0B0A12",
      graphite: "#141221",
      ash: "#2A2540",
      ivory: "#F4F1FF",
      bronze: "#A78BFA",
      sage: "#67E8F9",
      terracotta: "#FB7185",
    });
    expect(PALETTE_ROLES.map((entry) => entry.name)).toEqual(Object.keys(PALETTE));
    expect(PALETTE_ROLES).toHaveLength(7);
  });

  it("defines the approved palette and semantic tokens in tokens.css", () => {
    const css = readStyle("tokens.css").toLowerCase();
    for (const hex of Object.values(PALETTE)) {
      expect(css).toContain(hex.toLowerCase());
    }
    for (const token of [
      "--color-bg",
      "--color-surface",
      "--color-surface-raised",
      "--color-surface-sunken",
      "--color-text",
      "--color-text-muted",
      "--color-text-subtle",
      "--color-border",
      "--color-action",
      "--color-focus",
      "--color-success",
      "--color-warning",
      "--color-error",
      "--color-info",
      "--font-interface",
      "--font-editorial",
      "--font-mono",
      "--density-pad",
      "--table-cell-pad-y",
      "--focus-ring",
    ]) {
      expect(css).toContain(`${token}:`);
    }
  });

  it("keeps raw color literals inside tokens.css only", () => {
    for (const file of ["components.css", "shell.css", "views.css", "base.css"]) {
      const css = readStyle(file);
      expect(css, `${file} should not contain raw hex colors`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, `${file} should not contain raw rgb colors`).not.toMatch(/rgba?\(/);
      expect(css, `${file} should not contain purple gradients`).not.toMatch(
        /linear-gradient|purple|#[89a-f][0-9a-f]{2}5[0-9a-f]f/i,
      );
    }
  });

  it("defines compact, balanced and spacious densities and text scale overrides", () => {
    const css = readStyle("tokens.css");
    for (const density of DENSITIES) {
      expect(css).toContain(`[data-density="${density}"]`);
    }
    expect(css).toContain('[data-text-scale="large"]');
    expect(css).toContain('[data-motion="reduced"]');
    expect(css).toContain('[data-focus="strong"]');
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toMatch(/\[data-density="compact"\]\s*\{[^}]*--density-pad:\s*12px/s);
    expect(css).toMatch(/\[data-density="balanced"\]\s*\{[^}]*--density-pad:\s*18px/s);
    expect(css).toMatch(/\[data-density="spacious"\]\s*\{[^}]*--density-pad:\s*24px/s);
  });

  it("keeps visible focus indicators and reduced motion rules", () => {
    const tokens = readStyle("tokens.css");
    const base = readStyle("base.css");
    expect(base).toContain(":focus-visible");
    expect(base).toMatch(/outline:\s*var\(--focus-ring\)/);
    expect(base).toMatch(/outline-offset:\s*var\(--focus-offset\)/);
    expect(tokens).toContain("--focus-ring: 2px solid");
    expect(tokens).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(tokens).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
  });

  it("does not use glow, glassmorphism or gradient decoration", () => {
    const all = ["tokens.css", "base.css", "components.css", "shell.css", "views.css"]
      .map((name) => readStyle(name))
      .join("\n");
    expect(all).not.toMatch(/backdrop-filter/i);
    expect(all).not.toMatch(/linear-gradient|radial-gradient/i);
    expect(all).not.toMatch(/text-shadow/i);
  });

  it("declares typography families with local fallbacks", () => {
    expect(FONT_STACKS.interface).toContain("Manrope");
    expect(FONT_STACKS.interface).toContain("system-ui");
    expect(FONT_STACKS.editorial).toContain("Literata");
    expect(FONT_STACKS.editorial).toContain("Georgia");
    expect(FONT_STACKS.mono).toContain("IBM Plex Mono");
    expect(FONT_STACKS.mono).toContain("monospace");
    const tokens = readStyle("tokens.css");
    expect(tokens).toMatch(/--font-interface:\s*"Manrope"/);
    expect(tokens).toMatch(/--font-editorial:\s*"Literata"/);
    expect(tokens).toMatch(/--font-mono:\s*"IBM Plex Mono"/);
  });

  it("declares responsive shell breakpoints and container-query layout rules", () => {
    const shell = readStyle("shell.css");
    const components = readStyle("components.css");
    expect(shell).toContain("@media (min-width: 1440px)");
    expect(shell).toContain("@media (max-width: 1439px)");
    expect(shell).toContain("@media (max-width: 899px)");
    expect(shell).toContain("@media (max-width: 620px)");
    expect(shell).toContain("overflow-x: hidden");
    expect(components).toContain("container-type: inline-size");
    expect(components).toMatch(/@container\s+vis-panel\s+\(max-width:\s*520px\)/);
  });

  it("meets WCAG AA contrast for text and interaction colors", () => {
    const pairs: readonly [string, string, string][] = [
      ["ivory on obsidian", "#F4F1FF", "#0B0A12"],
      ["ivory on graphite", "#F4F1FF", "#141221"],
      ["muted text on obsidian", "#c3bdd9", "#0B0A12"],
      ["muted text on graphite", "#c3bdd9", "#141221"],
      ["subtle text on obsidian", "#a29bbf", "#0B0A12"],
      ["subtle text on graphite", "#a29bbf", "#141221"],
      ["violet action on obsidian", "#A78BFA", "#0B0A12"],
      ["violet action on graphite", "#A78BFA", "#141221"],
      ["action text on violet", "#150f2a", "#A78BFA"],
      ["cyan secondary on obsidian", "#67E8F9", "#0B0A12"],
      ["rose category on obsidian", "#FB7185", "#0B0A12"],
      ["success on graphite", "#86efac", "#141221"],
      ["warning on graphite", "#fcd34d", "#141221"],
      ["error on graphite", "#fda4af", "#141221"],
      ["info on graphite", "#7dd3fc", "#141221"],
      ["focus on obsidian", "#c4b5fd", "#0B0A12"],
    ];
    for (const [label, foreground, background] of pairs) {
      const ratio = contrastRatio(foreground, background);
      expect(ratio, `${label} contrast ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("rejects malformed hex colors in the contrast helper", () => {
    expect(() => contrastRatio("#fff", "#000000")).toThrow(/Expected #RRGGBB/);
  });

  it("exposes alternating palettes as overrides over the untouched Obsidian defaults", () => {
    expect(APP_PALETTES).toEqual(["obsidian", "basalt", "umber", "tide"]);
    expect(PALETTE_PRESETS.map((preset) => preset.id)).toEqual(APP_PALETTES);
    expect(PALETTE_PRESETS[0]?.swatches).toContain(PALETTE.obsidian);
    const tokens = readStyle("tokens.css");

    // The Obsidian foundation block remains the :root default.
    expect(tokens).toMatch(/:root\s*\{[^}]*--color-obsidian:\s*#0b0a12/s);
    for (const palette of APP_PALETTES.slice(1)) {
      const block = tokens.match(
        new RegExp(`\\[data-palette="${palette}"\\]\\s*\\{([^}]*)\\}`, "s"),
      );
      expect(block, `${palette} override block`).not.toBeNull();
      const body = block?.[1] ?? "";
      for (const role of Object.keys(PALETTE)) {
        expect(body, `${palette} defines --color-${role}`).toContain(`--color-${role}:`);
      }
      // Alternate palettes must keep AA contrast for core text roles.
      const value = (name: string): string =>
        body.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
      for (const surface of ["obsidian", "graphite"] as const) {
        const background = value(surface);
        expect(
          contrastRatio(value("ivory"), background),
          `${palette} ivory on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(value("text-muted"), background),
          `${palette} muted on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(value("bronze"), background),
          `${palette} bronze on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("anchors preset overrides at the document root and binds the palette in the shell", () => {
    const tokens = readStyle("tokens.css");
    // Semantic aliases (--color-bg, --color-surface, --color-text, --color-action...)
    // are declared once on :root. Presets must override raw tokens at the same root
    // element, otherwise the aliases keep resolving the Obsidian values.
    for (const palette of APP_PALETTES.slice(1)) {
      expect(tokens).toContain(`:root[data-palette="${palette}"],`);
    }
    const shell = readFileSync(new URL("../src/shell/AppShell.tsx", import.meta.url), "utf8");
    expect(shell).toContain("document.documentElement.dataset.palette");
    expect(shell).toContain("data-palette={preferences.appearance.palette}");
  });
});
