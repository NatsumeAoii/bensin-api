import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  attachCrossTabSync,
  createVersionedStorage,
} from "@/app/stores/persisted";

export const MAX_SAVED_VIEWS = 30;
export const SAVED_VIEWS_STORAGE_KEY = "bbm-saved-views-v1";

export interface SavedView {
  id: string;
  name: string;
  /** Router pathname, for example `/perubahan` or `/provinsi/aceh`. */
  path: string;
  /** Query string including the leading `?`, or empty. */
  search: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Screens a saved view may point at. Dynamic segments follow the existing
 * route shapes; anything else (external URLs, unknown screens, protocol
 * tricks) is rejected at the boundary (ST-08).
 */
const ALLOWED_PATH =
  /^\/(?:harga|provinsi|nasional|perubahan|lokasi|perjalanan|pantauan|daftar-stasiun|tampilan)?(?:\/[a-z0-9][a-z0-9-]*){0,3}\/?$/;
const SEARCH_PATTERN = /^[?a-zA-Z0-9\-._~%&=+]*$/;
// eslint-disable-next-line no-control-regex -- detecting control chars is the point
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const MAX_NAME = 60;
const MAX_PATH = 200;
const MAX_SEARCH = 2000;

export function isValidViewPath(path: unknown): path is string {
  if (typeof path !== "string") return false;
  if (path.length === 0 || path.length > MAX_PATH) return false;
  if (CONTROL_CHARS.test(path)) return false;
  if (path.includes("//") || path.includes("\\")) return false;
  if (path === "/") return true;
  const normalized =
    path.endsWith("/") && path.length > 1 ? path.slice(0, -1) : path;
  return ALLOWED_PATH.test(normalized);
}

export function isValidViewSearch(search: unknown): search is string {
  if (typeof search !== "string") return false;
  if (search.length > MAX_SEARCH || CONTROL_CHARS.test(search)) return false;
  if (search === "") return true;
  return search.startsWith("?") && SEARCH_PATTERN.test(search);
}

export function sanitizeViewName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (CONTROL_CHARS.test(value)) return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length === 0 || name.length > MAX_NAME) return null;
  return name;
}

function sanitizeView(input: unknown): SavedView | null {
  if (input === null || typeof input !== "object") return null;
  const candidate = input as Partial<SavedView>;
  const name = sanitizeViewName(candidate.name);
  if (!name) return null;
  if (!isValidViewPath(candidate.path)) return null;
  const search =
    candidate.search === undefined || candidate.search === null
      ? ""
      : candidate.search;
  if (!isValidViewSearch(search)) return null;
  const now = new Date().toISOString();
  return {
    id:
      typeof candidate.id === "string" && candidate.id
        ? candidate.id
        : `view-${now}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    path: candidate.path,
    search,
    createdAt:
      typeof candidate.createdAt === "string" ? candidate.createdAt : now,
    updatedAt:
      typeof candidate.updatedAt === "string" ? candidate.updatedAt : now,
  };
}

/** Validates untrusted saved views (load/migration boundary, ST-08). */
export function sanitizeSavedViews(input: unknown): SavedView[] {
  if (!Array.isArray(input)) return [];
  const seenIds = new Set<string>();
  const result: SavedView[] = [];
  for (const raw of input) {
    const view = sanitizeView(raw);
    if (!view || seenIds.has(view.id)) continue;
    seenIds.add(view.id);
    result.push(view);
    if (result.length >= MAX_SAVED_VIEWS) break;
  }
  return result;
}

export function savedViewUrl(view: Pick<SavedView, "path" | "search">): string {
  return `${view.path}${view.search}`;
}

/** Absolute shareable URL honoring the deployment base path (GitHub Pages). */
export function absoluteSavedViewUrl(
  view: Pick<SavedView, "path" | "search">
): string {
  const relative = savedViewUrl(view).replace(/^\//, "");
  return `${window.location.origin}${import.meta.env.BASE_URL}${relative}`;
}

type PersistedViews = Pick<SavedViewsState, "views">;

interface SavedViewsState {
  views: SavedView[];
  lastRemoved: { view: SavedView; index: number } | null;
  persistError: boolean;
  /** Returns the created/existing view, or null when the view is invalid. */
  createView: (input: {
    name: string;
    path: string;
    search?: string;
  }) => SavedView | null;
  renameView: (id: string, name: string) => boolean;
  removeView: (id: string) => void;
  undoRemove: () => void;
}

function migrateViews(persisted: unknown): PersistedViews {
  return {
    views: sanitizeSavedViews((persisted as PersistedViews | undefined)?.views),
  };
}

let reportWriteError = () => {};
let reportWriteSuccess = () => {};

const storage = createVersionedStorage<PersistedViews>({
  name: SAVED_VIEWS_STORAGE_KEY,
  parseLegacy: () => null,
  onWriteError: () => reportWriteError(),
  onWriteSuccess: () => reportWriteSuccess(),
});

export const useSavedViewsStore = create<SavedViewsState>()(
  persist(
    (set, get) => ({
      views: [],
      lastRemoved: null,
      persistError: false,

      createView: (input) => {
        const view = sanitizeView({
          name: input.name,
          path: input.path,
          search: input.search ?? "",
        });
        if (!view) return null;
        const views = get().views;
        const duplicate = views.find(
          (v) => v.path === view.path && v.search === view.search
        );
        if (duplicate) return duplicate;
        if (views.length >= MAX_SAVED_VIEWS) return null;
        set({ views: [...views, view], lastRemoved: null });
        return view;
      },

      renameView: (id, name) => {
        const cleaned = sanitizeViewName(name);
        if (!cleaned) return false;
        if (!get().views.some((v) => v.id === id)) return false;
        set({
          views: get().views.map((v) =>
            v.id === id
              ? { ...v, name: cleaned, updatedAt: new Date().toISOString() }
              : v
          ),
        });
        return true;
      },

      removeView: (id) => {
        const views = get().views;
        const index = views.findIndex((v) => v.id === id);
        if (index < 0) return;
        set({
          views: views.filter((v) => v.id !== id),
          lastRemoved: { view: views[index], index },
        });
      },

      undoRemove: () => {
        const { views, lastRemoved } = get();
        if (!lastRemoved) return;
        if (
          views.some((v) => v.id === lastRemoved.view.id) ||
          views.length >= MAX_SAVED_VIEWS
        ) {
          set({ lastRemoved: null });
          return;
        }
        const next = [...views];
        next.splice(
          Math.min(lastRemoved.index, next.length),
          0,
          lastRemoved.view
        );
        set({ views: sanitizeSavedViews(next), lastRemoved: null });
      },
    }),
    {
      name: SAVED_VIEWS_STORAGE_KEY,
      version: 1,
      storage,
      migrate: migrateViews,
      partialize: (state) => ({ views: state.views }),
    }
  )
);

reportWriteError = () => {
  if (!useSavedViewsStore.getState().persistError) {
    useSavedViewsStore.setState({ persistError: true });
  }
};
reportWriteSuccess = () => {
  if (useSavedViewsStore.getState().persistError) {
    useSavedViewsStore.setState({ persistError: false });
  }
};

attachCrossTabSync(useSavedViewsStore, SAVED_VIEWS_STORAGE_KEY);
