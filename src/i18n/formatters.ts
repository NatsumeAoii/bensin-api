import type { Locale } from "./id";

export function normalizeLocale(locale: string): Locale {
  return locale.startsWith("en") ? "en" : "id";
}

export function localeTag(locale: string): "id-ID" | "en-US" {
  return normalizeLocale(locale) === "en" ? "en-US" : "id-ID";
}

const numberCache = new Map<string, Intl.NumberFormat>();
const currencyCache = new Map<string, Intl.NumberFormat>();
const dateCache = new Map<string, Intl.DateTimeFormat>();
const relativeCache = new Map<string, Intl.RelativeTimeFormat>();
const listCache = new Map<string, Intl.ListFormat>();
const pluralCache = new Map<string, Intl.PluralRules>();
const formattersCache = new Map<Locale, LocaleFormatters>();

export function getNumberFormatter(
  locale: string,
  options?: Intl.NumberFormatOptions
): Intl.NumberFormat {
  locale = normalizeLocale(locale);
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let formatter = numberCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(localeTag(locale), options);
    numberCache.set(key, formatter);
  }
  return formatter;
}

export function getCurrencyFormatter(locale: string): Intl.NumberFormat {
  locale = normalizeLocale(locale);
  let formatter = currencyCache.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(localeTag(locale), {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    });
    currencyCache.set(locale, formatter);
  }
  return formatter;
}

export function getDateFormatter(
  locale: string,
  options?: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
  locale = normalizeLocale(locale);
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let formatter = dateCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(localeTag(locale), options);
    dateCache.set(key, formatter);
  }
  return formatter;
}

export function getRelativeFormatter(
  locale: string,
  options?: Intl.RelativeTimeFormatOptions
): Intl.RelativeTimeFormat {
  locale = normalizeLocale(locale);
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let formatter = relativeCache.get(key);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(localeTag(locale), {
      numeric: "always",
      ...options,
    });
    relativeCache.set(key, formatter);
  }
  return formatter;
}

export function getListFormatter(
  locale: string,
  options?: Intl.ListFormatOptions
): Intl.ListFormat {
  locale = normalizeLocale(locale);
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let formatter = listCache.get(key);
  if (!formatter) {
    formatter = new Intl.ListFormat(localeTag(locale), options);
    listCache.set(key, formatter);
  }
  return formatter;
}

export function getPluralRules(locale: string): Intl.PluralRules {
  locale = normalizeLocale(locale);
  let rules = pluralCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(localeTag(locale));
    pluralCache.set(locale, rules);
  }
  return rules;
}

export interface LocaleFormatters {
  locale: Locale;
  tag: "id-ID" | "en-US";
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
  currency: (value: number) => string;
  date: (
    value: Date | string | number,
    options?: Intl.DateTimeFormatOptions
  ) => string;
  relative: (
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions
  ) => string;
  list: (items: Iterable<string>, options?: Intl.ListFormatOptions) => string;
  pluralCategory: (count: number) => Intl.LDMLPluralRule;
}

export function createLocaleFormatters(locale: Locale): LocaleFormatters {
  const cached = formattersCache.get(locale);
  if (cached) return cached;
  const formatters: LocaleFormatters = {
    locale,
    tag: localeTag(locale),
    number: (value, options) =>
      getNumberFormatter(locale, options).format(value),
    currency: (value) =>
      getCurrencyFormatter(locale)
        .format(value)
        .replace(/[\u00a0\u202f]/g, " "),
    date: (value, options) =>
      getDateFormatter(locale, options).format(
        typeof value === "string" ? new Date(value) : value
      ),
    relative: (value, unit, options) =>
      getRelativeFormatter(locale, options).format(value, unit),
    list: (items, options) => getListFormatter(locale, options).format(items),
    pluralCategory: (count) => getPluralRules(locale).select(count),
  };
  formattersCache.set(locale, formatters);
  return formatters;
}
