import { create } from "zustand";
import { notifyStorageWriteFailure } from "@/utils/storage-notice";

/** Resolved theme actually applied to the document. */
type Theme = "light" | "dark";
/** User choice: an explicit theme or follow the OS (CMPX-06). */
export type ThemeMode = Theme | "system";

interface ThemeState {
  /** Resolved light/dark currently applied (kept for existing callers/tests). */
  theme: Theme;
  /** Selected mode, including "system". */
  mode: ThemeMode;
  setTheme: (theme: Theme) => void;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  initTheme: () => void;
}

const STORAGE_KEY = "bbm-theme";
/** Pre-unification key (ST-05): bare light/dark/system values migrate once. */
const LEGACY_STORAGE_KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function isValidMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

function getStoredMode(): ThemeMode | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isValidMode(stored)) return stored;
    // One-time migration read: the pre-unification key held bare values.
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    return isValidMode(legacy) ? legacy : null;
  } catch {
    return null;
  }
}

function getOsPreference(): Theme {
  try {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(DARK_QUERY).matches
    ) {
      return "dark";
    }
  } catch {
    // matchMedia unavailable or throws — default to light
  }
  return "light";
}

function resolveMode(mode: ThemeMode): Theme {
  return mode === "system" ? getOsPreference() : mode;
}

function applyTheme(theme: Theme): void {
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
  document.documentElement.style.colorScheme = theme;

  const themeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (themeColor) {
    themeColor.content = theme === "dark" ? "#0c0a09" : "#f97316";
  }
}

/* The storage-write failure is surfaced by the UI layer (R-14/A1); the
 * store itself must never throw into rendering. */
function persistMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
    // Drop the legacy key so the unified `bbm-*` convention is the only
    // place a future boot reads.
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Surface once per session via the shell notice (R-14); never throw.
    notifyStorageWriteFailure();
  }
}

/* Attach the OS-change listener once per MediaQueryList instance. While
 * the mode is "system", an OS light/dark switch re-resolves and reapplies
 * immediately. Tracking the instance (not a boolean) keeps the listener
 * correct when `matchMedia` is replaced, as test doubles do. */
let attachedMql: MediaQueryList | null = null;

function ensureOsListener(
  get: () => ThemeState,
  set: (p: Partial<ThemeState>) => void
): void {
  try {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    )
      return;
    const mql = window.matchMedia(DARK_QUERY);
    if (mql === attachedMql) return;
    if (typeof mql.addEventListener !== "function") return;
    mql.addEventListener("change", () => {
      if (get().mode !== "system") return;
      const resolved = getOsPreference();
      applyTheme(resolved);
      set({ theme: resolved });
    });
    attachedMql = mql;
  } catch {
    // matchMedia unavailable — explicit modes still work.
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: "light",
  mode: "system",

  setTheme: (theme: Theme) => {
    applyTheme(theme);
    persistMode(theme);
    set({ theme, mode: theme });
  },

  setMode: (mode: ThemeMode) => {
    ensureOsListener(get, set);
    const resolved = resolveMode(mode);
    applyTheme(resolved);
    persistMode(mode);
    set({ theme: resolved, mode });
  },

  toggleTheme: () => {
    const next: Theme = get().theme === "light" ? "dark" : "light";
    applyTheme(next);
    persistMode(next);
    set({ theme: next, mode: next });
  },

  initTheme: () => {
    ensureOsListener(get, set);
    const stored = getStoredMode();
    // Only persist when the user has previously made an explicit choice.
    // With nothing stored the mode is "system" and nothing is written, so
    // later OS changes keep being honored on subsequent visits.
    const mode: ThemeMode = stored ?? "system";
    const theme = resolveMode(mode);
    applyTheme(theme);
    if (stored !== null) {
      persistMode(stored);
    }
    set({ theme, mode });
  },
}));
