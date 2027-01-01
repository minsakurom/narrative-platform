import { afterEach, describe, expect, it } from "vitest";
import { setActiveLanguage } from "../src/i18n";
import {
  applyMessageEdit,
  executeSlashCommand,
  isSlashCommand,
  readMessageSwipes,
  switchMessageVariant,
} from "../src/views/chatCommands";
import {
  CHAT_THEMES,
  CHAT_THEME_STORAGE_KEY,
  isChatTheme,
  loadChatTheme,
  saveChatTheme,
  type ChatThemeStorage,
} from "../src/preferences/chatTheme";

afterEach(() => {
  setActiveLanguage("en");
});

function fakeStorage(initial: Record<string, string> = {}): ChatThemeStorage & {
  readonly data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? (data[key] ?? null) : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
  };
}

describe("chat slash commands", () => {
  it("recognizes commands and leaves ordinary text untouched", () => {
    expect(isSlashCommand("  /help")).toBe(true);
    expect(isSlashCommand("hello /help")).toBe(false);
    expect(executeSlashCommand("Just roleplay narration.")).toBeNull();
    expect(executeSlashCommand("/help")).toMatchObject({
      kind: "notice",
      message: expect.stringContaining("Commands:"),
    });
    expect(executeSlashCommand("/clear")).toEqual({ kind: "clear" });
    expect(executeSlashCommand("/me smiles softly")).toEqual({
      kind: "message",
      role: "user",
      content: "*smiles softly*",
    });
    expect(executeSlashCommand("/ooc I need a break")).toEqual({
      kind: "message",
      role: "user",
      content: "((I need a break))",
    });
    expect(executeSlashCommand("/me")).toMatchObject({
      kind: "notice",
      message: expect.stringContaining("Usage: /me"),
    });
    expect(executeSlashCommand("/ooc")).toMatchObject({
      kind: "notice",
      message: expect.stringContaining("Usage: /ooc"),
    });
    expect(executeSlashCommand("/dance")).toMatchObject({
      kind: "notice",
      message: expect.stringContaining("Unknown command /dance"),
    });
  });

  it("rolls deterministic dice with injectable RNG", () => {
    const samples = [0, 0.5];
    const outcome = executeSlashCommand("/roll 2d6+1", {
      rng: () => samples.shift() ?? 0,
    });
    expect(outcome).toEqual({
      kind: "message",
      role: "user",
      content: "Rolled 2d6+1: 1, 4 = 6",
    });
    expect(executeSlashCommand("/roll", { rng: () => 0.999 })).toEqual({
      kind: "message",
      role: "user",
      content: "Rolled 1d20: 20 = 20",
    });
    expect(executeSlashCommand("/roll 2d6-2", { rng: () => 0 })).toEqual({
      kind: "message",
      role: "user",
      content: "Rolled 2d6-2: 1, 1 = 0",
    });
    expect(executeSlashCommand("/roll banana")).toMatchObject({
      kind: "notice",
      message: expect.stringContaining("Usage: /roll"),
    });
  });
});

describe("persistent message variants", () => {
  it("appends and replaces swipes and moves between them", () => {
    const original = { content: "First draft", metadata: {} };
    expect(readMessageSwipes(original)).toEqual({ swipes: ["First draft"], index: 0 });
    expect(switchMessageVariant(original, 1)).toBeNull();
    expect(switchMessageVariant(original, -1)).toBeNull();

    const appended = applyMessageEdit(original, "Second draft", "append");
    expect(appended).toEqual({
      content: "Second draft",
      metadata: { swipes: ["First draft", "Second draft"], swipeIndex: 1 },
    });
    const appendedMessage = {
      content: appended.content,
      metadata: appended.metadata as { swipes: string[]; swipeIndex: number },
    };
    const previous = switchMessageVariant(appendedMessage, -1);
    expect(previous).toEqual({
      content: "First draft",
      metadata: { swipes: ["First draft", "Second draft"], swipeIndex: 0 },
    });
    expect(switchMessageVariant(appendedMessage, 1)).toBeNull();

    const replaced = applyMessageEdit(appendedMessage, "Second revised", "replace");
    expect(replaced).toEqual({
      content: "Second revised",
      metadata: { swipes: ["First draft", "Second revised"], swipeIndex: 1 },
    });

    const replacedFirst = applyMessageEdit(
      {
        content: "First draft",
        metadata: { swipes: ["First draft", "Second revised"], swipeIndex: 0 },
      },
      "First revised",
      "replace",
    );
    expect(replacedFirst).toEqual({
      content: "First revised",
      metadata: { swipes: ["First revised", "Second revised"], swipeIndex: 0 },
    });
  });

  it("tolerates malformed swipe metadata and clamps the active index", () => {
    expect(
      readMessageSwipes({
        content: "Current",
        metadata: { swipes: ["A", 4, "", "B"], swipeIndex: 99 },
      }),
    ).toEqual({ swipes: ["A", "Current"], index: 1 });
    expect(
      readMessageSwipes({
        content: "Outside",
        metadata: { swipes: ["A", "B"], swipeIndex: 0 },
      }),
    ).toEqual({ swipes: ["Outside", "B"], index: 0 });
    expect(readMessageSwipes({ content: "Only", metadata: { swipes: "broken" } })).toEqual({
      swipes: ["Only"],
      index: 0,
    });
  });
});

describe("chat-scoped appearance themes", () => {
  it("reads, validates and persists theme identifiers", () => {
    expect(CHAT_THEMES).toContain("parchment");
    expect(isChatTheme("midnight")).toBe(true);
    expect(isChatTheme("neon")).toBe(false);
    expect(loadChatTheme(null)).toBe("default");

    const storage = fakeStorage();
    expect(loadChatTheme(storage)).toBe("default");
    expect(saveChatTheme(storage, "forest")).toBe(true);
    expect(storage.data[CHAT_THEME_STORAGE_KEY]).toBe("forest");
    expect(loadChatTheme(storage)).toBe("forest");
    expect(saveChatTheme(storage, "parchment")).toBe(true);
    expect(loadChatTheme(storage)).toBe("parchment");
  });

  it("falls back safely when storage is corrupted or throws", () => {
    expect(loadChatTheme(fakeStorage({ [CHAT_THEME_STORAGE_KEY]: "unknown-theme" }))).toBe(
      "default",
    );
    const throwing: ChatThemeStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("quota");
      },
    };
    expect(loadChatTheme(throwing)).toBe("default");
    expect(saveChatTheme(throwing, "midnight")).toBe(false);
  });
});
