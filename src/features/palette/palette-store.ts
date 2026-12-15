import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  attachCrossTabSync,
  createVersionedStorage,
} from "@/app/stores/persisted";

export const MAX_RECENTS = 8;
export const PALETTE_RECENTS_KEY = "bbm-palette-recents-v1";

/** Recently selected command-palette items, newest first (PG-21). */
export function sanitizeRecents(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of input) {
    if (typeof entry !== "string") continue;
    const id = entry.trim().slice(0, 120);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= MAX_RECENTS) break;
  }
  return result;
}

type PersistedRecents = Pick<PaletteState, "recents">;

interface PaletteState {
  recents: string[];
  persistError: boolean;
  recordRecent: (id: string) => void;
  clearRecents: () => void;
}

function migrateRecents(persisted: unknown): PersistedRecents {
  return {
    recents: sanitizeRecents(
      (persisted as PersistedRecents | undefined)?.recents
    ),
  };
}

let reportWriteError = () => {};
let reportWriteSuccess = () => {};

const storage = createVersionedStorage<PersistedRecents>({
  name: PALETTE_RECENTS_KEY,
  parseLegacy: () => null,
  onWriteError: () => reportWriteError(),
  onWriteSuccess: () => reportWriteSuccess(),
});

export const usePaletteStore = create<PaletteState>()(
  persist(
    (set, get) => ({
      recents: [],
      persistError: false,

      recordRecent: (id) => {
        const cleaned = id.trim().slice(0, 120);
        if (!cleaned) return;
        set({
          recents: sanitizeRecents([cleaned, ...get().recents]),
        });
      },

      clearRecents: () => set({ recents: [] }),
    }),
    {
      name: PALETTE_RECENTS_KEY,
      version: 1,
      storage,
      migrate: migrateRecents,
      partialize: (state) => ({ recents: state.recents }),
    }
  )
);

reportWriteError = () => {
  if (!usePaletteStore.getState().persistError) {
    usePaletteStore.setState({ persistError: true });
  }
};
reportWriteSuccess = () => {
  if (usePaletteStore.getState().persistError) {
    usePaletteStore.setState({ persistError: false });
  }
};

attachCrossTabSync(usePaletteStore, PALETTE_RECENTS_KEY);
