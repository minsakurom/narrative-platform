import type { JsonObject } from "@narrative/contracts";
import { getActiveLanguage, t } from "./i18n";

const EN_LOCALE = "en-US";
const ES_LOCALE = "es-ES";

function activeLocale(): string {
  return getActiveLanguage() === "es" ? ES_LOCALE : EN_LOCALE;
}

export function formatTimestamp(iso: string | null): string {
  if (iso === null) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(activeLocale(), {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string | null): string {
  if (iso === null) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(activeLocale(), {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

/** Formats a runtime session status value for the active interface language. */
export function sessionStatusLabel(status: string): string {
  return t(status === "Created" ? "Created (session)" : status);
}

/** Parses a JSON object input. Empty input is treated as an empty object. */
export function parseJsonObjectInput(raw: string): JsonObject | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return {};
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as JsonObject;
  } catch {
    return null;
  }
}

export function shortenId(id: string): string {
  return id.length > 10 ? `${id.slice(0, 8)}…` : id;
}

export function prettyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function countLabel(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}

export function latestFirst<T>(items: readonly T[]): readonly T[] {
  return [...items].reverse();
}
