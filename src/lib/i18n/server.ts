import { cookies } from "next/headers";
import { translate, translateKnownLabel, type TranslationKey } from "./dictionaries";
import { DEFAULT_LOCALE, LOCALE_COOKIE, normalizeLocale, type Locale } from "./types";

export async function getServerLocale(): Promise<Locale> {
  try {
    const cookieStore = await cookies();
    return normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function getServerI18n() {
  const locale = await getServerLocale();
  return {
    locale,
    t: (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    tLabel: (label: string) => translateKnownLabel(locale, label),
  };
}
