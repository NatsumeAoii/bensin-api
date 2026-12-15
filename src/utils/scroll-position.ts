/**
 * Scroll-position persistence for Back/Forward restoration (R-07).
 * Split from the ScrollToTop component so the component file only
 * exports a component (fast-refresh rule) and the storage logic stays
 * pure/testable.
 */

const SCROLL_KEY_PREFIX = "pertamindex:scroll:";

export function scrollStorageKey(locationKey: string): string {
  return `${SCROLL_KEY_PREFIX}${locationKey}`;
}

function safeSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Persist the scroll offset for one history entry (best-effort). */
export function writeScrollPosition(
  locationKey: string,
  scrollY: number,
  storage: Pick<Storage, "setItem"> | null = safeSessionStorage()
): void {
  if (!storage || !locationKey) {
    return;
  }
  try {
    storage.setItem(scrollStorageKey(locationKey), String(Math.round(scrollY)));
  } catch {
    // sessionStorage full/blocked — restoration is a nicety, not a blocker.
  }
}

/** Read a saved offset; returns 0 when absent or malformed. */
export function readScrollPosition(
  locationKey: string,
  storage: Pick<Storage, "getItem"> | null = safeSessionStorage()
): number {
  if (!storage || !locationKey) {
    return 0;
  }
  try {
    const raw = storage.getItem(scrollStorageKey(locationKey));
    const parsed = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}
