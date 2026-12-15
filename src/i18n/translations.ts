import { idTranslations, type Locale, type TranslationKey } from "./id";
import { getPluralRules } from "./formatters";

export type { Locale, TranslationKey } from "./id";
export { idTranslations };

type Dictionary = Record<TranslationKey, string>;

let englishDictionary: Dictionary | null = null;
let englishPromise: Promise<Dictionary> | null = null;

export function hasEnglishDictionary(): boolean {
  return englishDictionary !== null;
}

export function loadEnglishDictionary(): Promise<Dictionary> {
  if (englishDictionary) return Promise.resolve(englishDictionary);
  englishPromise ??= import("./en").then((mod) => {
    englishDictionary = mod.enTranslations as Dictionary;
    return englishDictionary;
  });
  return englishPromise;
}

export function setEnglishDictionaryForTest(
  dictionary: Dictionary | null
): void {
  englishDictionary = dictionary;
  if (!dictionary) englishPromise = null;
}

const warnedKeys = new Set<string>();

function warnOnce(identifier: string, message: string): void {
  const isDev = import.meta.env.DEV || import.meta.env.MODE === "test";
  if (!isDev || warnedKeys.has(identifier)) return;
  warnedKeys.add(identifier);
  console.warn(`[i18n] ${message}`);
}

function lookup(
  dictionary: Dictionary | undefined,
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string | undefined {
  if (!dictionary) return undefined;
  const record = dictionary as Record<string, string>;
  if (params && typeof params.count === "number") {
    const category = getPluralRules(locale).select(params.count);
    return (
      record[`${key}_${category}`] ?? record[`${key}_other`] ?? record[key]
    );
  }
  return record[key];
}

export function resolveTranslation(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>,
  dictionaryOverride?: Dictionary
): string {
  const target =
    locale === "en"
      ? (dictionaryOverride ?? englishDictionary ?? undefined)
      : undefined;
  const value =
    lookup(target, locale, key, params) ??
    lookup(idTranslations, locale, key, params);

  if (value === undefined) {
    warnOnce(
      `missing:${locale}:${key}`,
      `Missing translation "${key}" for locale "${locale}"; rendering the key.`
    );
    return key;
  }
  if (
    locale === "en" &&
    englishDictionary &&
    !target?.[key] &&
    params?.count === undefined
  ) {
    warnOnce(
      `fallback:${key}`,
      `Missing English translation "${key}"; falling back to Indonesian.`
    );
  }

  if (!params) return value;

  return value.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    if (params[name] !== undefined) return String(params[name]);
    warnOnce(
      `param:${key}:${name}`,
      `Missing parameter "${name}" for translation "${key}".`
    );
    return placeholder;
  });
}
