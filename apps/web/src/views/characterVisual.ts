import type { CharacterDto } from "@narrative/contracts";

export interface CharacterVisualRecord {
  readonly name: string;
  readonly metadata: Readonly<Record<string, unknown>>;
}

/**
 * Portrait URLs are stored in the existing character metadata JSON under
 * `portraitUrl`. Only safe image URLs are rendered; anything else falls back
 * to a monogram.
 */
export function characterPortraitUrl(
  character: Pick<CharacterVisualRecord, "metadata">,
): string | null {
  const value = character.metadata["portraitUrl"];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)[^\s]*$/.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) return trimmed;
  return null;
}

export function characterInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toLocaleUpperCase();
}

export function characterContextLine(character: CharacterDto): string {
  const conditions = character.currentState.conditions;
  if (conditions.length > 0) return conditions.join(" · ");
  const traits = character.personality.traits;
  if (traits.length > 0) return traits.join(" · ");
  return character.currentState.status;
}
