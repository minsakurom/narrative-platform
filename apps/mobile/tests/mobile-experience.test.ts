import { describe, expect, it } from "vitest";
import { hasMobileSpanishTranslation, translateMobile } from "../src/i18n";
import {
  MOBILE_CONTEXT_KEY,
  MOBILE_ENVIRONMENTS,
  MOBILE_PREFERENCES_KEY,
  createDefaultMobileContext,
  createDefaultMobilePreferences,
  createMemoryMobileStorage,
  loadMobileContext,
  loadMobilePreferences,
  sanitizeMobileContext,
  sanitizeMobilePreferences,
  saveMobileContext,
  saveMobilePreferences,
} from "../src/preferences";
import { APP_PALETTES, DENSITIES, DENSITY_METRICS, PALETTE_THEMES } from "../src/theme";

describe("Mobile visual tokens and palettes", () => {
  it("keeps Obsidian (#111210) as the default palette", () => {
    const obsidian = PALETTE_THEMES.obsidian;
    expect(obsidian.background).toBe("#111210");
    expect(obsidian.surface).toBe("#1C1D19");
    expect(obsidian.border).toBe("#30312B");
    expect(obsidian.text).toBe("#F0EEE6");
    expect(obsidian.accent).toBe("#C29A68");
    expect(obsidian.sage).toBe("#899783");
    expect(obsidian.terracotta).toBe("#B97870");
  });

  it("defines distinct curated themes for obsidian, basalt, umber and tide", () => {
    const backgrounds = APP_PALETTES.map((p) => PALETTE_THEMES[p].background);
    expect(new Set(backgrounds).size).toBe(4);
    for (const density of DENSITIES) {
      expect(DENSITY_METRICS[density].pad).toBeGreaterThan(0);
    }
  });
});

describe("Mobile preferences and context persistence", () => {
  it("defaults to obsidian palette, english language and balanced density", () => {
    expect(createDefaultMobilePreferences()).toEqual({
      palette: "obsidian",
      language: "en",
      density: "balanced",
    });
  });

  it("persists and sanitizes preferences and navigation context", () => {
    const storage = createMemoryMobileStorage();
    saveMobilePreferences({ palette: "basalt", language: "es", density: "spacious" }, storage);
    expect(storage.getItem(MOBILE_PREFERENCES_KEY)).not.toBeNull();
    expect(loadMobilePreferences(storage)).toEqual({
      palette: "basalt",
      language: "es",
      density: "spacious",
    });

    expect(
      sanitizeMobilePreferences({ palette: "invalid", language: "fr", density: "huge" }),
    ).toEqual(createDefaultMobilePreferences());

    saveMobileContext(
      {
        environment: "observatory",
        selectedWorldId: "world-42",
        sections: {
          studio: "characters",
          observatory: "events",
          archive: "sessions",
          settings: "diagnostics",
        },
      },
      storage,
    );
    expect(storage.getItem(MOBILE_CONTEXT_KEY)).not.toBeNull();
    expect(loadMobileContext(storage)).toEqual({
      environment: "observatory",
      selectedWorldId: "world-42",
      sections: {
        studio: "characters",
        observatory: "events",
        archive: "sessions",
        settings: "diagnostics",
      },
    });

    expect(
      sanitizeMobileContext({
        environment: "invalid",
        selectedWorldId: "   ",
        sections: { studio: "broken" },
      }),
    ).toEqual(createDefaultMobileContext());
  });
});

describe("Mobile i18n coverage", () => {
  it("translates all top-level environments and core labels to Spanish without English fallback leakage", () => {
    const requiredKeys = [
      ...MOBILE_ENVIRONMENTS.map((env) => env.charAt(0).toUpperCase() + env.slice(1)),
      "Preferences",
      "Diagnostics",
      "Worlds",
      "Stories",
      "Characters",
      "Locations",
      "Relationships",
      "Events",
      "Analysis",
      "Library",
      "Sessions",
      "Obsidian",
      "Basalt",
      "Umber",
      "Tide",
      "Compact",
      "Balanced",
      "Spacious",
      "Select world",
      "Continue working",
      "Send interaction",
      "character.move",
      "Edit universe",
      "Edit world",
      "Edit story",
      "Edit character",
      "Edit location",
      "New universe",
      "New world",
      "New story",
      "New character",
      "New location",
    ];
    for (const key of requiredKeys) {
      expect(hasMobileSpanishTranslation(key), `Missing Spanish translation for ${key}`).toBe(true);
      expect(translateMobile("es", key).length).toBeGreaterThan(0);
    }
    expect(translateMobile("es", "seq {n}", { n: 4 })).toBe("sec 4");
  });
});
