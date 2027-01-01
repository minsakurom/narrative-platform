/**
 * Chat-scoped appearance themes. They are applied through a
 * `data-chat-theme` attribute on the chat shell and scoped CSS variables, so
 * the global application palette and Settings preferences stay untouched.
 */

export const CHAT_THEMES = ["default", "parchment", "midnight", "forest"] as const;
export type ChatTheme = (typeof CHAT_THEMES)[number];

export const CHAT_THEME_STORAGE_KEY = "narrative.chat-theme.v1";

export interface ChatThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isChatTheme(value: unknown): value is ChatTheme {
  return typeof value === "string" && (CHAT_THEMES as readonly string[]).includes(value);
}

export function loadChatTheme(storage: ChatThemeStorage | null | undefined): ChatTheme {
  if (storage === null || storage === undefined) return "default";
  try {
    const raw = storage.getItem(CHAT_THEME_STORAGE_KEY);
    return isChatTheme(raw) ? raw : "default";
  } catch {
    return "default";
  }
}

export function saveChatTheme(
  storage: ChatThemeStorage | null | undefined,
  theme: ChatTheme,
): boolean {
  if (storage === null || storage === undefined) return false;
  try {
    storage.setItem(CHAT_THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}
