import type { MessageDto } from "@narrative/contracts";
import { t } from "../i18n";

export type SlashCommandOutcome =
  | { readonly kind: "message"; readonly content: string; readonly role: "user" | "assistant" }
  | { readonly kind: "notice"; readonly message: string }
  | { readonly kind: "clear" };

export interface SlashCommandContext {
  /** Injectable RNG returning [0, 1) for deterministic dice tests. */
  readonly rng?: () => number;
}

export function isSlashCommand(raw: string): boolean {
  return raw.trimStart().startsWith("/");
}

interface DiceExpression {
  readonly count: number;
  readonly sides: number;
  readonly modifier: number;
}

function parseDiceExpression(raw: string): DiceExpression | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { count: 1, sides: 20, modifier: 0 };
  const match = /^(\d{0,2})d(\d{1,4})([+-]\d{1,4})?$/i.exec(trimmed);
  if (match === null) return null;
  const count = match[1] === undefined || match[1].length === 0 ? 1 : Number(match[1]);
  const sides = Number(match[2]);
  const modifier = match[3] === undefined ? 0 : Number(match[3]);
  if (!Number.isInteger(count) || count < 1 || count > 20) return null;
  if (!Number.isInteger(sides) || sides < 2 || sides > 1000) return null;
  if (!Number.isInteger(modifier) || Math.abs(modifier) > 1000) return null;
  return { count, sides, modifier };
}

/**
 * Pure slash command interpreter used by the chat composer and quick replies.
 * Returns null when the input is ordinary text rather than a command.
 */
export function executeSlashCommand(
  raw: string,
  context: SlashCommandContext = {},
): SlashCommandOutcome | null {
  if (!isSlashCommand(raw)) return null;
  const trimmed = raw.trim();
  const spaceIndex = trimmed.search(/\s/);
  const command =
    spaceIndex === -1 ? trimmed.slice(1).toLowerCase() : trimmed.slice(1, spaceIndex).toLowerCase();
  const argument = spaceIndex === -1 ? "" : trimmed.slice(spaceIndex).trim();
  switch (command) {
    case "help":
      return {
        kind: "notice",
        message: t(
          "Commands: /help, /roll [NdS±M], /me <action>, /ooc <text>, /clear. Use the Quick replies tab to save your own phrases.",
        ),
      };
    case "clear":
      return { kind: "clear" };
    case "me":
      if (argument.length === 0) {
        return { kind: "notice", message: t("Usage: /me <action>") };
      }
      return { kind: "message", role: "user", content: `*${argument}*` };
    case "ooc":
      if (argument.length === 0) {
        return { kind: "notice", message: t("Usage: /ooc <out-of-character text>") };
      }
      return { kind: "message", role: "user", content: `((${argument}))` };
    case "roll": {
      const expression = parseDiceExpression(argument);
      if (expression === null) {
        return {
          kind: "notice",
          message: t("Usage: /roll [NdS±M] (for example /roll 2d6+1)"),
        };
      }
      const rng = context.rng ?? Math.random;
      const rolls: number[] = [];
      for (let index = 0; index < expression.count; index += 1) {
        const sample = Math.min(1 - Number.EPSILON, Math.max(0, rng()));
        rolls.push(Math.floor(sample * expression.sides) + 1);
      }
      const total = rolls.reduce((sum, value) => sum + value, 0) + expression.modifier;
      const modifierText =
        expression.modifier === 0
          ? ""
          : expression.modifier > 0
            ? ` + ${expression.modifier}`
            : ` - ${Math.abs(expression.modifier)}`;
      const notation = `${expression.count}d${expression.sides}${modifierText.replace(/\s/g, "")}`;
      return {
        kind: "message",
        role: "user",
        content: t("Rolled {notation}: {rolls} = {total}", {
          notation,
          rolls: rolls.join(", "),
          total,
        }),
      };
    }
    default:
      return {
        kind: "notice",
        message: t("Unknown command /{command}. Try /help.", { command }),
      };
  }
}

export interface MessageSwipeState {
  readonly swipes: readonly string[];
  readonly index: number;
}

function toMetadataRecord(metadata: unknown): Record<string, unknown> {
  if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) return {};
  return { ...(metadata as Record<string, unknown>) };
}

/** Reads persisted alternate message variants from `message.metadata.swipes`. */
export function readMessageSwipes(
  message: Pick<MessageDto, "content" | "metadata">,
): MessageSwipeState {
  const rawSwipes = message.metadata["swipes"];
  const swipes: string[] = [];
  if (Array.isArray(rawSwipes)) {
    for (const item of rawSwipes) {
      if (typeof item === "string" && item.trim().length > 0) swipes.push(item);
    }
  }
  if (swipes.length === 0) return { swipes: [message.content], index: 0 };
  const rawIndex = message.metadata["swipeIndex"];
  const parsedIndex = typeof rawIndex === "number" && Number.isInteger(rawIndex) ? rawIndex : 0;
  const index = Math.max(0, Math.min(swipes.length - 1, parsedIndex));
  if (swipes[index] !== message.content) {
    swipes[index] = message.content;
  }
  return { swipes, index };
}

export interface MessageVariantPayload {
  readonly content: string;
  readonly metadata: Record<string, unknown>;
}

/** Applies an inline edit to the active variant or appends a new variant. */
export function applyMessageEdit(
  message: Pick<MessageDto, "content" | "metadata">,
  newContent: string,
  mode: "replace" | "append" = "replace",
): MessageVariantPayload {
  const state = readMessageSwipes(message);
  const metadata = toMetadataRecord(message.metadata);
  if (mode === "append") {
    const swipes = [...state.swipes, newContent];
    const index = swipes.length - 1;
    return {
      content: newContent,
      metadata: { ...metadata, swipes, swipeIndex: index },
    };
  }
  const swipes = [...state.swipes];
  swipes[state.index] = newContent;
  return {
    content: newContent,
    metadata: { ...metadata, swipes, swipeIndex: state.index },
  };
}

/** Switches the active variant and returns the payload to persist, or null at a boundary. */
export function switchMessageVariant(
  message: Pick<MessageDto, "content" | "metadata">,
  delta: number,
): MessageVariantPayload | null {
  const state = readMessageSwipes(message);
  if (state.swipes.length <= 1) return null;
  const target = state.index + delta;
  if (target < 0 || target >= state.swipes.length) return null;
  const content = state.swipes[target];
  if (content === undefined) return null;
  const metadata = toMetadataRecord(message.metadata);
  return {
    content,
    metadata: { ...metadata, swipes: [...state.swipes], swipeIndex: target },
  };
}
