import { describe, expect, it } from "vitest";
import {
  normalizeLorebookEntry,
  parseCharacterCard,
  parseLorebook,
  parseQuickReplies,
  parseRoleplayConfig,
  selectLorebookEntries,
  withRoleplayConfig,
} from "../src/index.js";

describe("roleplay metadata helpers", () => {
  it("parses character card fields tolerantly and supports SillyTavern legacy keys", () => {
    expect(parseCharacterCard(null)).toEqual({
      scenario: "",
      firstMessage: "",
      exampleDialogue: "",
      creatorNotes: "",
      tags: [],
    });
    const parsed = parseCharacterCard({
      scenario: "  A stormy bridge.  ",
      first_mes: "  The wind rises.  ",
      mes_example: "<START>\n{{user}}: Hello",
      creator_notes: "Authored by a tester",
      tags: [" storm ", "Storm", "", "bridge", 7],
    });
    expect(parsed).toEqual({
      scenario: "A stormy bridge.",
      firstMessage: "The wind rises.",
      exampleDialogue: "<START>\n{{user}}: Hello",
      creatorNotes: "Authored by a tester",
      tags: ["storm", "bridge"],
    });
  });

  it("normalizes lorebook entries, keys and ids deterministically", () => {
    expect(normalizeLorebookEntry({ content: "   " }, 0)).toBeNull();
    const entry = normalizeLorebookEntry(
      {
        keys: "Harbor, beacon, HARBOR",
        content: "  The harbor beacon warns ships.  ",
        constant: true,
        priority: 4.9,
        caseSensitive: true,
      },
      2,
    );
    expect(entry).toEqual({
      id: "lore-3",
      keys: ["Harbor", "beacon"],
      content: "The harbor beacon warns ships.",
      enabled: true,
      constant: true,
      priority: 4,
      caseSensitive: true,
    });

    const lorebook = parseLorebook({
      lorebook: [
        { keys: ["fog"], content: "Fog rolls in." },
        { id: "lore-1", keys: "fog", content: "Duplicate id gets suffixed.", enabled: false },
        { content: "" },
      ],
    });
    expect(lorebook.map((item) => item.id)).toEqual(["lore-1", "lore-1-2"]);
    expect(lorebook[1]?.enabled).toBe(false);
  });

  it("selects constant and keyword lorebook entries by priority and case sensitivity", () => {
    const metadata = {
      lorebook: [
        { id: "const", constant: true, content: "Always known.", priority: -1 },
        { id: "harbor", keys: ["harbor", "beacon"], content: "Harbor lore.", priority: 2 },
        { id: "case", keys: ["Storm"], content: "Case-sensitive storm.", caseSensitive: true },
        { id: "off", keys: ["harbor"], content: "Disabled.", enabled: false },
      ],
    };
    const matched = selectLorebookEntries(metadata, "The HARBOR storm is coming.");
    expect(matched.map((entry) => entry.id)).toEqual(["const", "harbor"]);
    const caseMatched = selectLorebookEntries(metadata, "A Storm arrives at the Harbor.");
    expect(caseMatched.map((entry) => entry.id)).toEqual(["const", "harbor", "case"]);
    expect(selectLorebookEntries(metadata, "Nothing relevant here.").map((e) => e.id)).toEqual([
      "const",
    ]);
    expect(selectLorebookEntries(metadata, "harbor", 1).map((e) => e.id)).toEqual(["const"]);
  });

  it("parses and merges per-conversation roleplay config without dropping metadata", () => {
    expect(parseRoleplayConfig(undefined)).toEqual({
      persona: { name: "", description: "" },
      preset: { name: "", systemPrompt: "", authorNote: "" },
    });
    const merged = withRoleplayConfig(
      { quickReplies: [{ id: "qr-1", label: "Hi", content: "Hello" }], marker: true },
      {
        persona: { name: "Aria", description: "A cartographer." },
        preset: {
          name: "Slow burn",
          systemPrompt: "Stay in character.",
          authorNote: "Keep it tense.",
        },
      },
    );
    expect(merged["marker"]).toBe(true);
    expect(merged["quickReplies"]).toEqual([{ id: "qr-1", label: "Hi", content: "Hello" }]);
    expect(parseRoleplayConfig(merged)).toEqual({
      persona: { name: "Aria", description: "A cartographer." },
      preset: {
        name: "Slow burn",
        systemPrompt: "Stay in character.",
        authorNote: "Keep it tense.",
      },
    });
    const partial = withRoleplayConfig(merged, { persona: { name: "Bram" } });
    expect(parseRoleplayConfig(partial).persona).toEqual({
      name: "Bram",
      description: "A cartographer.",
    });
    expect(parseRoleplayConfig(partial).preset.name).toBe("Slow burn");
  });

  it("normalizes quick replies and falls back labels to content", () => {
    expect(parseQuickReplies({ quickReplies: "nope" })).toEqual([]);
    const replies = parseQuickReplies({
      quickReplies: [
        { content: "  /roll d20  " },
        { id: "qr-1", label: "  Greet  ", content: "Hello there" },
        { id: "qr-1", label: "", content: "Second" },
        { content: "" },
      ],
    });
    expect(replies).toEqual([
      { id: "qr-1", label: "/roll d20", content: "/roll d20" },
      { id: "qr-1-2", label: "Greet", content: "Hello there" },
      { id: "qr-1-3", label: "Second", content: "Second" },
    ]);
  });
});
