/**
 * One-shot surface for localStorage write failures (R-14).
 *
 * Theme/locale persistence used to swallow quota/private-mode errors
 * silently, so a user in a blocked-storage browser saw settings that
 * "worked" until reload. The stores now dispatch a single custom event
 * per session; `StorageWriteNotice` renders one dismissible banner.
 * The once-per-session guard keeps repeated toggles from spamming the
 * DOM with duplicate events.
 */
export const STORAGE_WRITE_FAILED_EVENT = "pertamindex:storage-write-failed";

let notifiedThisSession = false;

/**
 * Notify listeners about a storage write failure. Returns true only for
 * the first notification in the session; subsequent calls are no-ops.
 */
export function notifyStorageWriteFailure(): boolean {
  if (notifiedThisSession) {
    return false;
  }
  notifiedThisSession = true;
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(STORAGE_WRITE_FAILED_EVENT));
    }
  } catch {
    // Event dispatch unavailable (non-DOM test env) — the flag above still
    // prevents repeated work, and the UI simply never mounts.
  }
  return true;
}

/** Test hook: allow a fresh notification cycle. */
export function resetStorageWriteFailureForTests(): void {
  notifiedThisSession = false;
}
