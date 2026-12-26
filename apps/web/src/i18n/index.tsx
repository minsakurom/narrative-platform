import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { Language } from "../design/tokens";
import { esTranslations } from "./es";

export type TranslationVars = Readonly<Record<string, string | number>>;
export type Translate = (text: string, vars?: TranslationVars) => string;

/**
 * The active language mirrors the persisted preference. It exists so helper
 * functions and non-hook modules can translate with the same phrase table as
 * components. React updates it through I18nProvider during render, before any
 * descendant reads it.
 */
let activeLanguage: Language = "en";

function normalizeKey(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function interpolate(template: string, vars: TranslationVars | undefined): string {
  if (vars === undefined) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/**
 * Keys that carry a parenthetical only to disambiguate the Spanish phrase
 * (for example the verb "Archive" versus the workspace noun "Archivo").
 * English renders the clean phrase without the disambiguation suffix.
 */
const ENGLISH_DISPLAY_OVERRIDES: Readonly<Record<string, string>> = {
  "Archive (verb)": "Archive",
  "Created (session)": "Created",
};

/** Pure translation helper used by tests and by the provider. */
export function translate(language: Language, text: string, vars?: TranslationVars): string {
  const key = normalizeKey(text);
  const template =
    language === "es" ? (esTranslations[key] ?? key) : (ENGLISH_DISPLAY_OVERRIDES[key] ?? key);
  return interpolate(template, vars);
}

/** Translates using the language currently applied by I18nProvider. */
export function t(text: string, vars?: TranslationVars): string {
  return translate(activeLanguage, text, vars);
}

export function setActiveLanguage(language: Language): void {
  activeLanguage = language;
}

export function getActiveLanguage(): Language {
  return activeLanguage;
}

export function hasSpanishTranslation(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(esTranslations, normalizeKey(text));
}

interface I18nContextValue {
  readonly language: Language;
  readonly t: Translate;
}

const fallbackValue: I18nContextValue = {
  language: "en",
  t: (text, vars) => translate("en", text, vars),
};

const I18nContext = createContext<I18nContextValue>(fallbackValue);

export function I18nProvider({
  language,
  children,
}: {
  readonly language: Language;
  readonly children: ReactNode;
}) {
  setActiveLanguage(language);
  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      t: (text, vars) => translate(language, text, vars),
    }),
    [language],
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
