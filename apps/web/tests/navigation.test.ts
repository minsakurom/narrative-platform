import { describe, expect, it } from "vitest";
import {
  ARCHIVE_SECTIONS,
  CHARACTERS_SECTIONS,
  DENSITY_ENVIRONMENTS,
  ENVIRONMENTS,
  ENVIRONMENT_DEFINITIONS,
  LEGACY_ROUTES,
  OBSERVATORY_SECTIONS,
  SETTINGS_SECTIONS,
  STUDIO_SECTIONS,
  activeEnvironment,
  defaultSection,
  environmentHash,
  isSection,
  legacyHash,
  parseRoute,
  routeToHash,
  sectionsFor,
} from "../src/navigation/routes";

describe("VIS-001 navigation routes", () => {
  it("exposes the six product environments in order", () => {
    expect(ENVIRONMENTS).toEqual([
      "home",
      "studio",
      "characters",
      "observatory",
      "archive",
      "settings",
    ]);
    expect(ENVIRONMENT_DEFINITIONS.map((item) => item.id)).toEqual([...ENVIRONMENTS]);
    expect(DENSITY_ENVIRONMENTS).toEqual(["studio", "characters", "observatory", "archive"]);
  });

  it("keeps legacy routes addressable", () => {
    expect(LEGACY_ROUTES).toEqual(["overview", "system"]);
    expect(routeToHash({ kind: "legacy", route: "overview" })).toBe("#/overview");
    expect(legacyHash("system")).toBe("#/system");
  });

  it("gives each environment non-empty, unique sections", () => {
    const seen = new Set<string>();
    for (const environment of [
      "studio",
      "characters",
      "observatory",
      "archive",
      "settings",
    ] as const) {
      const sections = sectionsFor(environment);
      expect(sections.length).toBeGreaterThan(0);
      expect(defaultSection(environment)).toBe(sections[0]?.id);
      for (const section of sections) {
        const key = `${environment}/${section.id}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        expect(isSection(environment, section.id)).toBe(true);
      }
    }
    expect(STUDIO_SECTIONS.map((item) => item.id)).toEqual([
      "worlds",
      "stories",
      "characters",
      "locations",
      "conversations",
      "continuities",
    ]);
    expect(CHARACTERS_SECTIONS.map((item) => item.id)).toEqual(["catalog", "conversations"]);
    expect(OBSERVATORY_SECTIONS.map((item) => item.id)).toEqual([
      "relationships",
      "timeline",
      "events",
      "analysis",
      "simulations",
    ]);
    expect(ARCHIVE_SECTIONS.map((item) => item.id)).toEqual([
      "library",
      "versions",
      "events",
      "sessions",
    ]);
    expect(SETTINGS_SECTIONS.map((item) => item.id)).toEqual([
      "appearance",
      "density",
      "ai",
      "navigation",
      "workspace",
      "accessibility",
      "reference",
    ]);
  });

  it("parses home, environment, legacy and unknown hashes", () => {
    expect(parseRoute("")).toEqual({ kind: "home" });
    expect(parseRoute("#")).toEqual({ kind: "home" });
    expect(parseRoute("#/")).toEqual({ kind: "home" });
    expect(parseRoute("#/home")).toEqual({ kind: "home" });
    expect(parseRoute("#/home/anything")).toEqual({ kind: "home" });
    expect(parseRoute("#/studio/worlds")).toEqual({
      kind: "environment",
      environment: "studio",
      section: "worlds",
    });
    expect(parseRoute("#/observatory/analysis")).toEqual({
      kind: "environment",
      environment: "observatory",
      section: "analysis",
    });
    expect(parseRoute("#/overview")).toEqual({ kind: "legacy", route: "overview" });
    expect(parseRoute("#/system")).toEqual({ kind: "legacy", route: "system" });
    expect(parseRoute("#/unknown/path")).toEqual({ kind: "home" });
    expect(parseRoute("#/studio/not-a-section")).toEqual({
      kind: "environment",
      environment: "studio",
      section: "worlds",
    });
    expect(parseRoute("#/settings/bogus")).toEqual({
      kind: "environment",
      environment: "settings",
      section: "appearance",
    });
  });

  it("builds canonical hashes and preserves legacy route mapping", () => {
    expect(routeToHash({ kind: "home" })).toBe("#/home");
    expect(routeToHash({ kind: "environment", environment: "archive", section: "sessions" })).toBe(
      "#/archive/sessions",
    );
    expect(environmentHash("observatory", "timeline")).toBe("#/observatory/timeline");
    expect(environmentHash("observatory", "nope")).toBe("#/observatory/relationships");
    expect(environmentHash("settings", "reference")).toBe("#/settings/reference");
    expect(activeEnvironment(parseRoute("#/studio/stories"))).toBe("studio");
    expect(activeEnvironment(parseRoute("#/overview"))).toBe("home");
  });

  it("uses a shared section id only within an environment's own namespace", () => {
    const combined = [
      ...STUDIO_SECTIONS,
      ...CHARACTERS_SECTIONS,
      ...OBSERVATORY_SECTIONS,
      ...ARCHIVE_SECTIONS,
      ...SETTINGS_SECTIONS,
    ].map((item) => item.id);
    // `conversations` exists in Studio and Characters; `events` in Observatory and Archive.
    const duplicates = combined.filter((id, index) => combined.indexOf(id) !== index);
    expect(duplicates).toEqual(["conversations", "events"]);
  });
});
