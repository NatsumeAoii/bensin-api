import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "@/i18n/translations";
import { notifyStorageWriteFailure } from "@/utils/storage-notice";
import { createVersionedStorage } from "./persisted";

interface LocaleState {
  locale: Locale;
  /**
   * True only for an explicit user choice (or migrated legacy value).
   * Navigator-detected locales are applied without being pinned.
   */
  explicit: boolean;
  persistError: boolean;
  setLocale: (locale: Locale) => void;
  initLocale: () => void;
}

interface PersistedLocale {
  locale?: Locale;
  explicit?: boolean;
}

export const LOCALE_STORAGE_KEY = "bbm-locale";

function isValidLocale(value: unknown): value is Locale {
  return value === "id" || value === "en";
}

function sanitizePersistedLocale(input: unknown): PersistedLocale {
  if (input === null || typeof input !== "object") return { explicit: false };
  const candidate = input as PersistedLocale;
  const explicit = candidate.explicit === true;
  const locale = isValidLocale(candidate.locale) ? candidate.locale : undefined;
  return { locale, explicit: explicit && locale !== undefined };
}

/**
 * Parses a raw `bbm-locale` storage value (v1 envelope or legacy bare
 * string) into a sanitized persisted shape.
 */
export function parseStoredLocale(raw: string | null): {
  locale: Locale | null;
  explicit: boolean;
} {
  if (!raw) return { locale: null, explicit: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object") {
      const envelope = parsed as { state?: unknown };
      const sanitized = sanitizePersistedLocale(envelope.state);
      return {
        locale: sanitized.locale ?? null,
        explicit: sanitized.explicit === true && sanitized.locale !== undefined,
      };
    }
  } catch {
    // Bare legacy string such as "en".
  }
  if (isValidLocale(raw)) return { locale: raw, explicit: true };
  return { locale: null, explicit: false };
}

/**
 * Pure detection chain (ST-04): an explicit Indonesian entry anywhere in
 * the candidate list wins over English entries, because Indonesian
 * browsers commonly list `en` second while the user reads Indonesian
 * first; otherwise any English entry selects English. Anything else
 * falls back to Indonesian.
 */
export function resolveLocaleFromLanguages(
  candidates: readonly string[]
): Locale {
  const lowered = candidates.map((c) => String(c).toLowerCase());
  if (lowered.some((c) => c === "id" || c.startsWith("id-"))) return "id";
  if (lowered.some((c) => c === "en" || c.startsWith("en-"))) return "en";
  return "id";
}

function getOsLocale(): Locale {
  try {
    if (typeof navigator === "undefined") return "id";
    const fromLanguages =
      navigator.languages && navigator.languages.length > 0
        ? [...navigator.languages]
        : [];
    // Browsers keep `language` equal to the first `languages` entry; when
    // it is absent (embedded webviews, test doubles), it still counts.
    if (navigator.language && !fromLanguages.includes(navigator.language)) {
      fromLanguages.unshift(navigator.language);
    }
    return resolveLocaleFromLanguages(fromLanguages);
  } catch {
    // navigator unavailable
  }
  return "id";
}

/** `?lang=` query value when present and valid; beats stored/detected. */
function getUrlLocale(): Locale | null {
  try {
    if (typeof window === "undefined") return null;
    const lang = new URLSearchParams(window.location.search).get("lang");
    return isValidLocale(lang) ? lang : null;
  } catch {
    return null;
  }
}

/** Reflects the choice in `?lang=` (replaced, not pushed) so links are shareable. */
function syncUrlLocale(locale: Locale): void {
  try {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (locale === "en") {
      url.searchParams.set("lang", "en");
    } else {
      url.searchParams.delete("lang");
    }
    window.history.replaceState(window.history.state, "", url);
  } catch {
    // URL may be unavailable in embedded contexts; storage still applied.
  }
}

function migrateLocale(persisted: unknown): PersistedLocale {
  return sanitizePersistedLocale(persisted);
}

let reportWriteError = () => {};
let reportWriteSuccess = () => {};

const storage = createVersionedStorage<PersistedLocale>({
  name: LOCALE_STORAGE_KEY,
  parseLegacy: (raw) =>
    isValidLocale(raw) ? { locale: raw, explicit: true } : null,
  onWriteError: () => reportWriteError(),
  onWriteSuccess: () => reportWriteSuccess(),
});

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set, get) => ({
      locale: "id",
      explicit: false,
      persistError: false,

      setLocale: (locale) => {
        set({ locale, explicit: true });
        syncUrlLocale(locale);
      },

      initLocale: () => {
        // `?lang=` is an explicit, shareable intent: it wins over storage
        // and is pinned like a stored choice (ST-04).
        const urlLocale = getUrlLocale();
        if (urlLocale) {
          set({ locale: urlLocale, explicit: true });
          return;
        }
        let stored: { locale: Locale | null; explicit: boolean };
        try {
          stored = parseStoredLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
        } catch {
          stored = { locale: null, explicit: false };
        }
        if (stored.explicit && stored.locale) {
          // Re-set so a legacy bare value is rewritten as v1 exactly once.
          set({ locale: stored.locale, explicit: true });
          return;
        }
        const locale = get().explicit ? get().locale : getOsLocale();
        set({ locale, explicit: false });
      },
    }),
    {
      name: LOCALE_STORAGE_KEY,
      version: 1,
      storage,
      migrate: migrateLocale,
      partialize: (state): PersistedLocale =>
        state.explicit
          ? { locale: state.locale, explicit: true }
          : { explicit: false },
      merge: (persisted, current) => {
        const sanitized = sanitizePersistedLocale(persisted);
        return {
          ...current,
          locale:
            sanitized.explicit && sanitized.locale
              ? sanitized.locale
              : current.locale,
          explicit: sanitized.explicit === true,
        };
      },
    }
  )
);

reportWriteError = () => {
  if (!useLocaleStore.getState().persistError) {
    useLocaleStore.setState({ persistError: true });
  }
  // Shell-level one-time notice (R-14) alongside the persistError flag.
  notifyStorageWriteFailure();
};
reportWriteSuccess = () => {
  if (useLocaleStore.getState().persistError) {
    useLocaleStore.setState({ persistError: false });
  }
};
