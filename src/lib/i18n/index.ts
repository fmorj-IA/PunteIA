import { es, type Dictionary } from "./es";
import { en } from "./en";

export type Locale = "es" | "en";

export const LOCALE_COOKIE = "punteia_locale";

export const DICTIONARIES: Record<Locale, Dictionary> = {
  es,
  en,
};

export function normalizeLocale(raw: string | undefined | null): Locale {
  return raw === "en" ? "en" : "es";
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? es;
}
