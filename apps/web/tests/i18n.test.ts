import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import {
  formatDate,
  formatTimestamp,
  parseJsonObjectInput,
  sessionStatusLabel,
  shortenId,
} from "../src/format";
import {
  I18nProvider,
  getActiveLanguage,
  hasSpanishTranslation,
  setActiveLanguage,
  t,
  translate,
} from "../src/i18n";
import { esTranslations } from "../src/i18n/es";

const INTENTIONALLY_IDENTICAL = new Set([
  ",",
  "canon v",
  "{type}: {source} → {target}",
  "{type} {id}…",
  "Canon",
  "Global",
  "Persona",
  "Narrative Platform",
  "Obsidian",
  "Basalt",
  "Umber",
  "Tide",
  "Editorial · Literata",
  "IconButton",
  "Tooltip",
  "Badge",
  "SearchField",
  "ContextMenu",
  "Inspector",
  "Backend",
  "Error",
  "rival",
  "mentor",
  "OpenAI",
  "Ollama",
  "v{version}",
  "Manrope → Segoe UI → Helvetica Neue → system-ui",
  "Literata → Iowan Old Style → Palatino Linotype → Georgia",
  "IBM Plex Mono → Cascadia Code → SFMono-Regular → Consolas",
]);

function placeholders(template: string): readonly string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

function Probe(): string {
  return t("Create world");
}

afterEach(() => {
  setActiveLanguage("en");
});

describe("PF-004 bilingual Spanish/English interface", () => {
  it("translates phrases with placeholder interpolation in both languages", () => {
    expect(translate("en", "Edit world {name}", { name: "Aster" })).toBe("Edit world Aster");
    expect(translate("es", "Edit world {name}", { name: "Aster" })).toBe("Editar mundo Aster");
    expect(translate("es", "Worlds ({count})", { count: 3 })).toBe("Mundos (3)");
    expect(
      translate("es", "Session is now {status} (v{version}). {publication}", {
        status: "Activa",
        version: 2,
        publication: "ok",
      }),
    ).toBe("La sesión ahora tiene estado Activa (v2). ok");
    // Disambiguation keys render clean English phrases and their Spanish verb/noun.
    expect(translate("en", "Archive (verb)")).toBe("Archive");
    expect(translate("en", "Archive")).toBe("Archive");
    expect(translate("es", "Archive (verb)")).toBe("Archivar");
    expect(translate("es", "Archive")).toBe("Archivo");
    expect(translate("en", "Created (session)")).toBe("Created");
    expect(translate("es", "Created (session)")).toBe("Creada");
    // Unknown phrases pass through untouched instead of being replaced by empty text.
    expect(translate("es", "User supplied phrase")).toBe("User supplied phrase");
    // Whitespace in JSX-wrapped source strings is normalized before lookup.
    expect(translate("es", "  Show   more  ")).toBe(translate("es", "Show more"));
  });

  it("keeps every Spanish template placeholder in parity with its English source", () => {
    const mismatches: string[] = [];
    for (const [key, value] of Object.entries(esTranslations)) {
      const source = placeholders(key);
      const target = placeholders(value);
      if (source.length !== target.length || source.some((name, index) => name !== target[index])) {
        mismatches.push(`${JSON.stringify(key)} -> ${JSON.stringify(value)}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("does not leave untranslated Spanish interface phrases unless they are proper names or symbols", () => {
    const untranslated = Object.entries(esTranslations)
      .filter(([key, value]) => key === value && !INTENTIONALLY_IDENTICAL.has(key))
      .map(([key]) => key);
    expect(untranslated).toEqual([]);
  });

  it("covers key interface phrases used by every workspace", () => {
    const requiredKeys = [
      "Home",
      "Studio",
      "Observatory",
      "Archive",
      "Settings",
      "Worlds",
      "Stories",
      "Characters",
      "Locations",
      "Conversations",
      "Relationships",
      "Timeline",
      "Events",
      "Analysis",
      "Simulations",
      "Library",
      "Versions",
      "Sessions",
      "Appearance",
      "Density",
      "Navigation",
      "Workspace",
      "Accessibility",
      "Interface palette",
      "Interface language",
      "Save changes",
      "Archive {kind}",
      "Create world",
      "Create story",
      "Create session",
      "Event history",
      "Loading sessions…",
      "Context & memory",
      "Confirmed canon",
      "Narrative memory",
      "Non-canon memory",
      "Cancel generation",
      "Streaming reply",
      "Delete conversation",
      "Restore",
      "Top P",
      "Context window",
      "Probe streaming & chat",
      "Session is now {status} (v{version}). {publication}",
      "Publication report: {delivered} delivered, {failed} failed, {pending} pending. Execution {execution}… ({status}); {events} event(s).",
    ];
    for (const key of requiredKeys) {
      expect(hasSpanishTranslation(key), key).toBe(true);
      expect(translate("es", key), key).not.toBe(key);
    }
  });

  it("applies the active language to helper functions and session status labels", () => {
    expect(getActiveLanguage()).toBe("en");
    expect(sessionStatusLabel("Created")).toBe("Created");
    expect(sessionStatusLabel("Active")).toBe("Active");

    setActiveLanguage("es");
    expect(getActiveLanguage()).toBe("es");
    expect(sessionStatusLabel("Created")).toBe("Creada");
    expect(sessionStatusLabel("Active")).toBe("Activa");
    expect(sessionStatusLabel("Completed")).toBe("Completada");
    expect(t("Loading sessions…")).toBe("Cargando sesiones…");
  });

  it("formats dates in Spanish locale when Spanish is active", () => {
    setActiveLanguage("en");
    const enDate = formatDate("2026-12-24T10:15:30.000Z");
    const enTime = formatTimestamp("2026-12-24T10:15:30.000Z");
    expect(enTime).toMatch(/2026/);

    setActiveLanguage("es");
    const esDate = formatDate("2026-12-24T10:15:30.000Z");
    const esTime = formatTimestamp("2026-12-24T10:15:30.000Z");
    expect(esDate).not.toBe(enDate);
    expect(esTime).not.toBe(enTime);
    expect(esDate).toMatch(/2026/);
  });

  it("renders components in Spanish through the provider", () => {
    const markup = renderToStaticMarkup(
      createElement(I18nProvider, { language: "es", children: createElement(Probe) }),
    );
    expect(markup).toContain("Crear mundo");
    expect(getActiveLanguage()).toBe("es");
  });

  it("hardens helper parsing used by dialogs and identifiers", () => {
    expect(parseJsonObjectInput("")).toEqual({});
    expect(parseJsonObjectInput('{"tone":"warm"}')).toEqual({ tone: "warm" });
    expect(parseJsonObjectInput("[1,2]")).toBeNull();
    expect(parseJsonObjectInput("{broken")).toBeNull();
    expect(shortenId("short")).toBe("short");
    expect(shortenId("1234567890abcdef")).toBe("12345678…");
  });
});
