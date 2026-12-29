import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CharacterPortrait } from "../src/components/CharacterPortrait";
import {
  buildPreservationBundle,
  downloadJsonFile,
  preservationFileName,
} from "../src/export/preservation";
import {
  characterContextLine,
  characterInitials,
  characterPortraitUrl,
} from "../src/views/characterVisual";
import {
  AI_PROVIDER_DEFAULTS,
  isHttpBaseUrl,
  validateProviderForm,
  type ProviderFormValues,
} from "../src/views/aiProviderForm";

describe("character portrait helpers", () => {
  it("accepts only safe image URLs for portraits", () => {
    expect(
      characterPortraitUrl({ metadata: { portraitUrl: "https://cdn.example.test/a.png" } }),
    ).toBe("https://cdn.example.test/a.png");
    expect(
      characterPortraitUrl({ metadata: { portraitUrl: "http://localhost:8000/a.webp" } }),
    ).toBe("http://localhost:8000/a.webp");
    expect(characterPortraitUrl({ metadata: { portraitUrl: "/assets/kaladin.jpg" } })).toBe(
      "/assets/kaladin.jpg",
    );
    expect(
      characterPortraitUrl({
        metadata: { portraitUrl: "data:image/png;base64,iVBORw0KGgo=" },
      }),
    ).toBe("data:image/png;base64,iVBORw0KGgo=");

    for (const unsafe of [
      "",
      "   ",
      "javascript:alert(1)",
      "//evil.example.test/a.png",
      "ftp://example.test/a.png",
      "data:image/svg+xml;base64,PHN2Zz4=",
      "https://example.test/a b.png",
      "/path with space.png",
      "relative/path.png",
      null,
      42,
    ]) {
      expect(characterPortraitUrl({ metadata: { portraitUrl: unsafe } })).toBeNull();
    }
    expect(characterPortraitUrl({ metadata: {} })).toBeNull();
  });

  it("derives initials and a context line from stored character fields", () => {
    expect(characterInitials("Kaladin Stormblessed")).toBe("KS");
    expect(characterInitials("  shallan   davar ")).toBe("SD");
    expect(characterInitials("Adolin")).toBe("A");
    expect(characterInitials("")).toBe("?");

    const withConditions = {
      currentState: { status: "active", conditions: ["determined", "wounded"] },
      personality: { traits: ["protective"] },
    } as unknown as Parameters<typeof characterContextLine>[0];
    expect(characterContextLine(withConditions)).toBe("determined \u00b7 wounded");

    const withTraits = {
      currentState: { status: "idle", conditions: [] },
      personality: { traits: ["curious", "witty"] },
    } as unknown as Parameters<typeof characterContextLine>[0];
    expect(characterContextLine(withTraits)).toBe("curious \u00b7 witty");

    const statusOnly = {
      currentState: { status: "resting", conditions: [] },
      personality: { traits: [] },
    } as unknown as Parameters<typeof characterContextLine>[0];
    expect(characterContextLine(statusOnly)).toBe("resting");
  });

  it("renders a safe portrait image or falls back to a monogram", () => {
    const withImage = renderToStaticMarkup(
      createElement(CharacterPortrait, {
        character: { name: "Kaladin", metadata: { portraitUrl: "https://cdn.example.test/k.png" } },
      }),
    );
    expect(withImage).toContain("<img");
    expect(withImage).toContain('src="https://cdn.example.test/k.png"');
    expect(withImage.toLowerCase()).toContain('referrerpolicy="no-referrer"');
    expect(withImage).toContain('data-has-image="true"');
    expect(withImage).not.toContain("character-portrait__monogram");

    const fallback = renderToStaticMarkup(
      createElement(CharacterPortrait, {
        character: {
          name: "Kaladin Stormblessed",
          metadata: { portraitUrl: "javascript:alert(1)" },
        },
        size: "lg",
      }),
    );
    expect(fallback).not.toContain("<img");
    expect(fallback).toContain("character-portrait__monogram");
    expect(fallback).toContain("KS");
    expect(fallback).toContain('data-size="lg"');
  });
});

describe("archive preservation helpers", () => {
  it("bundles only loaded records and marks partial collections honestly", () => {
    const bundle = buildPreservationBundle(
      {
        worlds: { items: [{ id: "w1" }, { id: "w2" }], total: 5, hasMore: true },
        characters: { items: [{ id: "c1" }], total: 1, hasMore: false },
      },
      "2026-12-29T10:00:00.000Z",
    );
    expect(bundle.format).toBe("narrative-platform-preservation");
    expect(bundle.schemaVersion).toBe(1);
    expect(bundle.exportedAt).toBe("2026-12-29T10:00:00.000Z");
    expect(bundle.note).toContain("not a database backup");
    expect(bundle.collections.worlds).toEqual({
      loadedCount: 2,
      total: 5,
      hasMore: true,
      items: [{ id: "w1" }, { id: "w2" }],
    });
    expect(bundle.collections.characters).toEqual({
      loadedCount: 1,
      total: 1,
      hasMore: false,
      items: [{ id: "c1" }],
    });
  });

  it("builds a filesystem-safe filename and skips download without a DOM", () => {
    const name = preservationFileName(new Date("2026-12-29T10:11:12.345Z"));
    expect(name).toBe("narrative-archive-2026-12-29T10-11-12-345Z.json");
    expect(downloadJsonFile(name, { ok: true })).toBe(false);
  });
});

describe("AI provider form validation", () => {
  const base = {
    name: "Local Ollama",
    baseUrl: "http://127.0.0.1:11434/v1/",
    model: "llama3.2",
    temperature: "0.7",
    maxTokens: "",
  };

  it("exposes provider defaults consistent with the server", () => {
    expect(AI_PROVIDER_DEFAULTS.openai).toBe("https://api.openai.com/v1");
    expect(AI_PROVIDER_DEFAULTS["openai-compatible"]).toBe("https://api.openai.com/v1");
    expect(AI_PROVIDER_DEFAULTS.ollama).toBe("http://127.0.0.1:11434/v1");
  });

  it("normalizes valid values and accepts boundary constraints", () => {
    const parsed = validateProviderForm({
      ...base,
      name: "  Local Ollama  ",
      model: "  llama3.2  ",
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        name: "Local Ollama",
        baseUrl: "http://127.0.0.1:11434/v1",
        model: "llama3.2",
        temperature: 0.7,
        topP: null,
        maxTokens: null,
        contextWindow: null,
      },
    });

    const min = validateProviderForm({
      ...base,
      temperature: "0",
      topP: "0",
      maxTokens: "64",
      contextWindow: "256",
    });
    expect(min.ok && min.value.temperature).toBe(0);
    expect(min.ok && min.value.topP).toBe(0);
    expect(min.ok && min.value.maxTokens).toBe(64);
    expect(min.ok && min.value.contextWindow).toBe(256);

    const max = validateProviderForm({
      ...base,
      temperature: "2",
      topP: "1",
      maxTokens: "32768",
      contextWindow: "128000",
    });
    expect(max.ok && max.value.temperature).toBe(2);
    expect(max.ok && max.value.topP).toBe(1);
    expect(max.ok && max.value.maxTokens).toBe(32768);
    expect(max.ok && max.value.contextWindow).toBe(128000);
  });

  it("rejects invalid names, URLs, models, temperature, topP, max tokens and context window", () => {
    const cases: Array<[ProviderFormValues, string]> = [
      [{ ...base, name: "   " }, "A provider name is required."],
      [
        { ...base, baseUrl: "ftp://example.test/v1" },
        "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.",
      ],
      [
        { ...base, baseUrl: "https://user:pass@example.test/v1" },
        "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.",
      ],
      [
        { ...base, baseUrl: "https://example.test/v1?x=1" },
        "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.",
      ],
      [
        { ...base, baseUrl: "https://example.test/v1#frag" },
        "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.",
      ],
      [
        { ...base, baseUrl: "/relative" },
        "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.",
      ],
      [{ ...base, model: "  " }, "A model is required."],
      [{ ...base, temperature: "" }, "Temperature must be a number between 0 and 2."],
      [{ ...base, temperature: "abc" }, "Temperature must be a number between 0 and 2."],
      [{ ...base, temperature: "-0.1" }, "Temperature must be a number between 0 and 2."],
      [{ ...base, temperature: "2.1" }, "Temperature must be a number between 0 and 2."],
      [{ ...base, topP: "-0.1" }, "Top P must be a number between 0 and 1, or blank."],
      [{ ...base, topP: "1.1" }, "Top P must be a number between 0 and 1, or blank."],
      [{ ...base, topP: "abc" }, "Top P must be a number between 0 and 1, or blank."],
      [
        { ...base, maxTokens: "63" },
        "Max tokens must be an integer between 64 and 32768, or blank for no limit.",
      ],
      [
        { ...base, maxTokens: "32769" },
        "Max tokens must be an integer between 64 and 32768, or blank for no limit.",
      ],
      [
        { ...base, maxTokens: "128.5" },
        "Max tokens must be an integer between 64 and 32768, or blank for no limit.",
      ],
      [
        { ...base, maxTokens: "abc" },
        "Max tokens must be an integer between 64 and 32768, or blank for no limit.",
      ],
      [
        { ...base, contextWindow: "255" },
        "Context window must be an integer between 256 and 10000000, or blank for the default budget.",
      ],
      [
        { ...base, contextWindow: "8192.5" },
        "Context window must be an integer between 256 and 10000000, or blank for the default budget.",
      ],
      [
        { ...base, contextWindow: "abc" },
        "Context window must be an integer between 256 and 10000000, or blank for the default budget.",
      ],
    ];
    for (const [values, errorKey] of cases) {
      expect(validateProviderForm(values), JSON.stringify(values)).toEqual({ ok: false, errorKey });
    }
  });

  it("validates http base URLs without credentials, queries or fragments", () => {
    expect(isHttpBaseUrl("https://api.openai.com/v1")).toBe(true);
    expect(isHttpBaseUrl("http://127.0.0.1:11434/v1")).toBe(true);
    expect(isHttpBaseUrl("http://localhost:8080")).toBe(true);
    expect(isHttpBaseUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpBaseUrl("https://user@example.test/v1")).toBe(false);
    expect(isHttpBaseUrl("https://example.test/v1?x=1")).toBe(false);
    expect(isHttpBaseUrl("https://example.test/v1#x")).toBe(false);
    expect(isHttpBaseUrl("")).toBe(false);
  });
});
