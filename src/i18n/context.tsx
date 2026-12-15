/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocaleStore } from "@/app/stores/locale-store";
import { createLocaleFormatters, type LocaleFormatters } from "./formatters";
import {
  hasEnglishDictionary,
  loadEnglishDictionary,
  resolveTranslation,
  type Locale,
  type TranslationKey,
} from "./translations";

export interface I18nContextValue {
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  formatters: LocaleFormatters;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useLocaleStore((s) => s.locale);
  const storeSetLocale = useLocaleStore((s) => s.setLocale);
  const [englishVersion, setEnglishVersion] = useState(0);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = "ltr";
  }, [locale]);

  useEffect(() => {
    if (locale !== "en" || hasEnglishDictionary()) return;
    let cancelled = false;
    loadEnglishDictionary()
      .then(() => {
        if (!cancelled) setEnglishVersion((v) => v + 1);
      })
      .catch(() => {
        // English chunk failed to load; Indonesian fallback stays visible
        // and the next locale switch retries the import.
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      resolveTranslation(locale, key, params),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- englishVersion re-renders once the lazy EN chunk arrives
    [locale, englishVersion]
  );

  const formatters = useMemo(() => createLocaleFormatters(locale), [locale]);

  const setLocale = useCallback(
    (l: Locale) => storeSetLocale(l),
    [storeSetLocale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ t, locale, setLocale, formatters }),
    [t, locale, setLocale, formatters]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useTranslation must be used within I18nProvider");
  }
  return ctx;
}
