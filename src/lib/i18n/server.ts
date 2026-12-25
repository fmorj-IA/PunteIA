import { cookies } from "next/headers";
import {
  getDictionary,
  LOCALE_COOKIE,
  normalizeLocale,
  type Locale,
} from "./index";
import type { Dictionary } from "./es";

export async function getServerLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

export async function getServerI18n(): Promise<{
  locale: Locale;
  t: Dictionary;
}> {
  const locale = await getServerLocale();
  return { locale, t: getDictionary(locale) };
}
