/**
 * SillyTavern-inspired roleplay metadata helpers.
 *
 * These values live inside the existing JSON `metadata` objects of characters,
 * worlds (lorebooks) and conversations (persona, prompt preset, quick replies),
 * so no relational migration is needed. Parsers are deliberately tolerant:
 * malformed legacy metadata falls back to safe defaults instead of failing a
 * request.
 */

export const CHARACTER_CARD_LIMITS = {
  scenario: 4_000,
  firstMessage: 8_000,
  exampleDialogue: 12_000,
  creatorNotes: 4_000,
  tagLength: 40,
  tags: 32,
} as const;

export const LOREBOOK_LIMITS = {
  entries: 200,
  keysPerEntry: 32,
  keyLength: 80,
  content: 6_000,
  idLength: 120,
} as const;

export const ROLEPLAY_LIMITS = {
  personaName: 120,
  personaDescription: 4_000,
  presetName: 120,
  systemPrompt: 8_000,
  authorNote: 4_000,
  quickReplies: 24,
  quickReplyLabel: 60,
  quickReplyContent: 4_000,
} as const;

export interface CharacterCard {
  readonly scenario: string;
  readonly firstMessage: string;
  readonly exampleDialogue: string;
  readonly creatorNotes: string;
  readonly tags: readonly string[];
}

export interface LorebookEntry {
  readonly id: string;
  readonly keys: readonly string[];
  readonly content: string;
  readonly enabled: boolean;
  readonly constant: boolean;
  readonly priority: number;
  readonly caseSensitive: boolean;
}

export interface MatchedLorebookEntry {
  readonly id: string;
  readonly keys: readonly string[];
  readonly content: string;
  readonly constant: boolean;
  readonly priority: number;
}

export interface RoleplayPersona {
  readonly name: string;
  readonly description: string;
}

export interface RoleplayPreset {
  readonly name: string;
  readonly systemPrompt: string;
  readonly authorNote: string;
}

export interface RoleplayConfig {
  readonly persona: RoleplayPersona;
  readonly preset: RoleplayPreset;
}

export interface QuickReply {
  readonly id: string;
  readonly label: string;
  readonly content: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.slice(0, maxLength);
}

function clampPriority(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(-1_000, Math.min(1_000, Math.trunc(value)));
}

function uniqueId(candidate: unknown, prefix: string, index: number, used: Set<string>): string {
  const trimmed =
    typeof candidate === "string" ? candidate.trim().slice(0, LOREBOOK_LIMITS.idLength) : "";
  let base = trimmed.length > 0 ? trimmed : `${prefix}-${index + 1}`;
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  base = id;
  return base;
}

/** Reads character card fields from `character.metadata`. */
export function parseCharacterCard(metadata: unknown): CharacterCard {
  const source = isRecord(metadata) ? metadata : {};
  const rawTags = source["tags"];
  const tags: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(rawTags)) {
    for (const item of rawTags) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim().slice(0, CHARACTER_CARD_LIMITS.tagLength);
      if (trimmed.length === 0 || seen.has(trimmed.toLowerCase())) continue;
      seen.add(trimmed.toLowerCase());
      tags.push(trimmed);
      if (tags.length >= CHARACTER_CARD_LIMITS.tags) break;
    }
  }
  return {
    scenario: text(source["scenario"], CHARACTER_CARD_LIMITS.scenario).trim(),
    firstMessage: text(
      source["firstMessage"] ?? source["first_mes"],
      CHARACTER_CARD_LIMITS.firstMessage,
    ).trim(),
    exampleDialogue: text(
      source["exampleDialogue"] ?? source["mes_example"],
      CHARACTER_CARD_LIMITS.exampleDialogue,
    ).trim(),
    creatorNotes: text(
      source["creatorNotes"] ?? source["creator_notes"],
      CHARACTER_CARD_LIMITS.creatorNotes,
    ).trim(),
    tags,
  };
}

/** Normalizes a single lorebook entry; returns null when it has no content. */
export function normalizeLorebookEntry(
  raw: unknown,
  index: number,
  usedIds: Set<string> = new Set(),
): LorebookEntry | null {
  if (!isRecord(raw)) return null;
  const content = text(raw["content"], LOREBOOK_LIMITS.content).trim();
  if (content.length === 0) return null;
  const rawKeys = raw["keys"];
  const keyParts =
    typeof rawKeys === "string" ? rawKeys.split(",") : Array.isArray(rawKeys) ? rawKeys : [];
  const keys: string[] = [];
  const seenKeys = new Set<string>();
  for (const item of keyParts) {
    if (typeof item !== "string") continue;
    const key = item.trim().slice(0, LOREBOOK_LIMITS.keyLength);
    if (key.length === 0) continue;
    const dedupe = key.toLowerCase();
    if (seenKeys.has(dedupe)) continue;
    seenKeys.add(dedupe);
    keys.push(key);
    if (keys.length >= LOREBOOK_LIMITS.keysPerEntry) break;
  }
  const id = uniqueId(raw["id"], "lore", index, usedIds);
  return {
    id,
    keys,
    content,
    enabled: raw["enabled"] !== false,
    constant: raw["constant"] === true,
    priority: clampPriority(raw["priority"]),
    caseSensitive: raw["caseSensitive"] === true,
  };
}

/** Reads the world lorebook from `world.metadata.lorebook`. */
export function parseLorebook(metadata: unknown): LorebookEntry[] {
  if (!isRecord(metadata)) return [];
  const raw = metadata["lorebook"];
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const entries: LorebookEntry[] = [];
  for (let index = 0; index < raw.length && entries.length < LOREBOOK_LIMITS.entries; index += 1) {
    const entry = normalizeLorebookEntry(raw[index], index, usedIds);
    if (entry !== null) entries.push(entry);
  }
  return entries;
}

/**
 * Deterministic keyword matcher: constant entries are always active, others
 * match when any key occurs in the query text (case-insensitive by default).
 */
export function selectLorebookEntries(
  metadata: unknown,
  queryText: string,
  limit = 12,
): MatchedLorebookEntry[] {
  const entries = parseLorebook(metadata);
  const lowered = queryText.toLowerCase();
  const matched = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      if (!entry.enabled) return false;
      if (entry.constant) return true;
      if (entry.keys.length === 0) return false;
      return entry.keys.some((key) =>
        entry.caseSensitive ? queryText.includes(key) : lowered.includes(key.toLowerCase()),
      );
    })
    .sort((left, right) => {
      if (left.entry.constant !== right.entry.constant) return left.entry.constant ? -1 : 1;
      if (right.entry.priority !== left.entry.priority) {
        return right.entry.priority - left.entry.priority;
      }
      return left.index - right.index;
    })
    .slice(0, Math.max(0, limit))
    .map(({ entry }) => ({
      id: entry.id,
      keys: [...entry.keys],
      content: entry.content,
      constant: entry.constant,
      priority: entry.priority,
    }));
  return matched;
}

/** Reads per-conversation persona and prompt preset from `conversation.metadata`. */
export function parseRoleplayConfig(metadata: unknown): RoleplayConfig {
  const source = isRecord(metadata) ? metadata : {};
  const personaSource = isRecord(source["persona"]) ? source["persona"] : {};
  const presetSource = isRecord(source["preset"]) ? source["preset"] : {};
  return {
    persona: {
      name: text(personaSource["name"], ROLEPLAY_LIMITS.personaName).trim(),
      description: text(personaSource["description"], ROLEPLAY_LIMITS.personaDescription).trim(),
    },
    preset: {
      name: text(presetSource["name"], ROLEPLAY_LIMITS.presetName).trim(),
      systemPrompt: text(presetSource["systemPrompt"], ROLEPLAY_LIMITS.systemPrompt).trim(),
      authorNote: text(presetSource["authorNote"], ROLEPLAY_LIMITS.authorNote).trim(),
    },
  };
}

/** Reads quick replies from `conversation.metadata.quickReplies`. */
export function parseQuickReplies(metadata: unknown): QuickReply[] {
  if (!isRecord(metadata)) return [];
  const raw = metadata["quickReplies"];
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const replies: QuickReply[] = [];
  for (
    let index = 0;
    index < raw.length && replies.length < ROLEPLAY_LIMITS.quickReplies;
    index += 1
  ) {
    const item = raw[index];
    if (!isRecord(item)) continue;
    const content = text(item["content"], ROLEPLAY_LIMITS.quickReplyContent).trim();
    if (content.length === 0) continue;
    const rawLabel = text(item["label"], ROLEPLAY_LIMITS.quickReplyLabel).trim();
    const label = (rawLabel.length > 0 ? rawLabel : content).slice(
      0,
      ROLEPLAY_LIMITS.quickReplyLabel,
    );
    const id = uniqueId(item["id"], "qr", index, usedIds);
    replies.push({ id, label, content });
  }
  return replies;
}

/** Builds metadata merging the roleplay config back into existing metadata. */
export function withRoleplayConfig(
  metadata: unknown,
  config: Partial<{
    readonly persona: Partial<RoleplayPersona>;
    readonly preset: Partial<RoleplayPreset>;
  }>,
): Record<string, unknown> {
  const base = isRecord(metadata) ? { ...metadata } : {};
  const current = parseRoleplayConfig(base);
  return {
    ...base,
    persona: {
      name: config.persona?.name ?? current.persona.name,
      description: config.persona?.description ?? current.persona.description,
    },
    preset: {
      name: config.preset?.name ?? current.preset.name,
      systemPrompt: config.preset?.systemPrompt ?? current.preset.systemPrompt,
      authorNote: config.preset?.authorNote ?? current.preset.authorNote,
    },
  };
}
