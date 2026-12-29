import { describe, expect, it } from "vitest";
import {
  CONTEXT_STORAGE_KEY,
  PREFERENCES_STORAGE_KEY,
  createDefaultContext,
  createDefaultPreferences,
  createMemoryStorage,
  loadContext,
  loadPreferences,
  parseStoredContext,
  parseStoredPreferences,
  sanitizeContext,
  sanitizePreferences,
  saveContext,
  savePreferences,
  setDensity,
  startupHash,
  type StorageLike,
} from "../src/preferences/preferences";

describe("VIS-001 preferences", () => {
  it("uses balanced density and conservative defaults", () => {
    expect(createDefaultPreferences()).toEqual({
      density: {
        studio: "balanced",
        characters: "balanced",
        observatory: "balanced",
        archive: "balanced",
      },
      appearance: { textScale: "standard", palette: "obsidian", language: "es" },
      navigation: { style: "adaptive" },
      workspace: { restoreLastEnvironment: false },
      accessibility: { motion: "system", strongFocus: false },
    });
    expect(createDefaultContext()).toEqual({
      worldId: null,
      lastEnvironment: null,
      lastSections: {},
      panels: {
        studio: { inspector: false, activity: false },
        characters: { inspector: false, activity: false },
        observatory: { inspector: false, activity: false },
        archive: { inspector: false, activity: false },
      },
    });
  });

  it("sanitizes untrusted stored preferences field by field", () => {
    expect(sanitizePreferences(null)).toEqual(createDefaultPreferences());
    expect(sanitizePreferences("broken")).toEqual(createDefaultPreferences());
    expect(sanitizePreferences([1, 2, 3])).toEqual(createDefaultPreferences());

    const sanitized = sanitizePreferences({
      density: {
        studio: "compact",
        characters: "spacious",
        observatory: "diagonal",
        archive: "spacious",
      },
      appearance: { textScale: "huge", palette: "crimson", language: "fr" },
      navigation: { style: "compact" },
      workspace: { restoreLastEnvironment: true },
      accessibility: { motion: "reduced", strongFocus: "yes" },
    });
    expect(sanitized).toEqual({
      density: {
        studio: "compact",
        characters: "spacious",
        observatory: "balanced",
        archive: "spacious",
      },
      appearance: { textScale: "standard", palette: "obsidian", language: "es" },
      navigation: { style: "compact" },
      workspace: { restoreLastEnvironment: true },
      accessibility: { motion: "reduced", strongFocus: false },
    });

    const large = sanitizePreferences({ appearance: { textScale: "large" } });
    expect(large.appearance.textScale).toBe("large");
    expect(large.appearance.palette).toBe("obsidian");
    expect(large.appearance.language).toBe("es");

    const personalized = sanitizePreferences({
      appearance: { palette: "tide", language: "es" },
    });
    expect(personalized.appearance.palette).toBe("tide");
    expect(personalized.appearance.language).toBe("es");
    expect(
      sanitizePreferences({ appearance: { palette: "umber", language: "es-ES" } }).appearance,
    ).toEqual({ textScale: "standard", palette: "umber", language: "es" });
  });

  it("parses stored JSON and survives corruption", () => {
    expect(parseStoredPreferences(null)).toEqual(createDefaultPreferences());
    expect(parseStoredPreferences("{not json")).toEqual(createDefaultPreferences());
    const stored = JSON.stringify({
      ...createDefaultPreferences(),
      density: {
        studio: "compact",
        characters: "compact",
        observatory: "spacious",
        archive: "balanced",
      },
    });
    expect(parseStoredPreferences(stored).density).toEqual({
      studio: "compact",
      characters: "compact",
      observatory: "spacious",
      archive: "balanced",
    });
  });

  it("round-trips preferences and context through storage", () => {
    const storage = createMemoryStorage();
    const preferences = setDensity(
      {
        ...createDefaultPreferences(),
        appearance: { ...createDefaultPreferences().appearance, textScale: "large" as const },
      },
      "studio",
      "compact",
    );
    expect(setDensity(preferences, "observatory", "spacious").density.studio).toBe("compact");
    expect(savePreferences(storage, preferences)).toBe(true);
    expect(loadPreferences(storage)).toEqual(preferences);

    const context = {
      worldId: "world-1",
      lastEnvironment: "observatory" as const,
      lastSections: { observatory: "timeline" },
      panels: {
        studio: { inspector: true, activity: false },
        characters: { inspector: true, activity: false },
        observatory: { inspector: true, activity: true },
        archive: { inspector: false, activity: false },
      },
    };
    expect(saveContext(storage, context)).toBe(true);
    expect(loadContext(storage)).toEqual(context);
    expect(storage.getItem(PREFERENCES_STORAGE_KEY)).toContain("compact");
    expect(storage.getItem(CONTEXT_STORAGE_KEY)).toContain("timeline");
  });

  it("falls back to defaults when storage throws", () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadPreferences(blocked)).toEqual(createDefaultPreferences());
    expect(loadContext(blocked)).toEqual(createDefaultContext());
    expect(savePreferences(blocked, createDefaultPreferences())).toBe(false);
    expect(saveContext(blocked, createDefaultContext())).toBe(false);
  });

  it("sanitizes stored workspace context", () => {
    expect(sanitizeContext(null)).toEqual(createDefaultContext());
    expect(sanitizeContext({ worldId: "   " }).worldId).toBeNull();
    const context = sanitizeContext({
      worldId: "world-9",
      lastEnvironment: "parallel-universe",
      lastSections: {
        studio: "characters",
        characters: "conversations",
        observatory: "invalid",
        archive: "events",
        settings: "reference",
        home: "ignored",
      },
      panels: {
        studio: { inspector: true, activity: "yes" },
        characters: { inspector: true, activity: false },
        observatory: "nope",
        archive: { inspector: 1, activity: true },
        settings: { inspector: true, activity: true },
      },
    });
    expect(context).toEqual({
      worldId: "world-9",
      lastEnvironment: null,
      lastSections: {
        studio: "characters",
        characters: "conversations",
        archive: "events",
        settings: "reference",
      },
      panels: {
        studio: { inspector: true, activity: false },
        characters: { inspector: true, activity: false },
        observatory: { inspector: false, activity: false },
        archive: { inspector: false, activity: true },
      },
    });
    expect(parseStoredContext("not-json")).toEqual(createDefaultContext());
    expect(
      parseStoredContext(JSON.stringify({ worldId: "world-1", lastEnvironment: "archive" })),
    ).toMatchObject({ worldId: "world-1", lastEnvironment: "archive" });
  });

  it("restores the last environment only when the preference is enabled and hash is empty", () => {
    const preferences = {
      ...createDefaultPreferences(),
      workspace: { restoreLastEnvironment: true },
    };
    const context = {
      ...createDefaultContext(),
      lastEnvironment: "observatory" as const,
      lastSections: { observatory: "timeline" },
    };
    expect(startupHash("", preferences, context)).toBe("#/observatory/timeline");
    expect(startupHash("#", preferences, context)).toBe("#/observatory/timeline");
    expect(startupHash("#/studio/worlds", preferences, context)).toBeNull();
    expect(startupHash("", createDefaultPreferences(), context)).toBeNull();
    expect(startupHash("", preferences, { ...context, lastEnvironment: "home" })).toBeNull();
    expect(startupHash("", preferences, { ...context, lastEnvironment: "settings" })).toBe(
      "#/settings/appearance",
    );
    expect(
      startupHash("", preferences, { ...context, lastEnvironment: "archive", lastSections: {} }),
    ).toBe("#/archive/library");
  });
});
