/**
 * Dynamic-import retry with jittered backoff and a guarded hard reload
 * (UT-17).
 *
 * Transient chunk failures (CDN blip, flaky network) retry with
 * exponential backoff + equal jitter. A chunk that is gone because a
 * redeploy removed it can never succeed on retry — the cached HTML
 * points at a missing file — so after the final failure we attempt ONE
 * hard reload, guarded by a sessionStorage sentinel so a broken deploy
 * cannot loop the tab. Non-chunk errors never reload; they reject for
 * the surrounding error boundary to handle.
 */

export const CHUNK_RELOAD_SENTINEL_KEY = "pertamindex:chunk-reload-attempted";

export interface RetryDynamicImportOptions {
  /** Retries after the first attempt. Default 2 (3 attempts total). */
  maxRetries?: number;
  /** Base delay in ms; backoff doubles per attempt. Default 600. */
  baseDelayMs?: number;
  /** Attempt the guarded hard reload on chunk failure. Default true. */
  reloadOnChunkFailure?: boolean;
  /** Reload implementation (tests inject a spy). */
  reload?: () => void;
  /** Sentinel storage (tests inject a fake). `null` disables storage. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /** Random source in [0, 1) for jitter (tests pin it). */
  random?: () => number;
}

const CHUNK_ERROR_PATTERN =
  /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|Failed to fetch dynamically/i;

export function isChunkLoadError(error: unknown): boolean {
  if (error instanceof Error) {
    if (error.name === "ChunkLoadError") {
      return true;
    }
    return CHUNK_ERROR_PATTERN.test(error.message);
  }
  return typeof error === "string" && CHUNK_ERROR_PATTERN.test(error);
}

/** Equal jitter: half fixed, half random within the capped backoff. */
export function jitteredDelayMs(
  attempt: number,
  baseDelayMs: number,
  random: () => number
): number {
  const cap = baseDelayMs * 2 ** attempt;
  return cap / 2 + random() * (cap / 2);
}

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function defaultReload(): void {
  try {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  } catch {
    // Navigation unavailable (test env) — the rejection still propagates.
  }
}

/**
 * Try the guarded reload once per session. Returns true when a reload
 * was initiated (the caller still rejects so tests/non-navigation
 * environments settle deterministically).
 */
function attemptGuardedReload(
  options: Required<RetryDynamicImportOptions>
): boolean {
  const storage = options.storage;
  if (storage) {
    let alreadyAttempted = false;
    try {
      alreadyAttempted = storage.getItem(CHUNK_RELOAD_SENTINEL_KEY) === "1";
      if (!alreadyAttempted) {
        storage.setItem(CHUNK_RELOAD_SENTINEL_KEY, "1");
      }
    } catch {
      // Storage blocked: fall through and attempt the reload once.
    }
    if (alreadyAttempted) {
      return false;
    }
  }
  options.reload();
  return true;
}

/**
 * @param importFn  The dynamic import thunk, e.g. `() => import("./Page")`.
 * @param optionsOrBaseDelayMs  Options object, or (legacy) the base delay.
 */
export async function retryDynamicImport<T>(
  importFn: () => Promise<T>,
  optionsOrBaseDelayMs?: number | RetryDynamicImportOptions
): Promise<T> {
  const legacy = typeof optionsOrBaseDelayMs === "number";
  const options: Required<RetryDynamicImportOptions> = {
    maxRetries: 2,
    baseDelayMs: legacy ? optionsOrBaseDelayMs : 600,
    reloadOnChunkFailure: true,
    reload: defaultReload,
    storage: defaultStorage(),
    random: Math.random,
    ...(legacy ? {} : optionsOrBaseDelayMs),
  };

  let lastError: unknown;
  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    try {
      return await importFn();
    } catch (error) {
      lastError = error;
      if (attempt < options.maxRetries) {
        const delay = jitteredDelayMs(
          attempt,
          options.baseDelayMs,
          options.random
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  if (options.reloadOnChunkFailure && isChunkLoadError(lastError)) {
    attemptGuardedReload(options);
  }
  throw lastError;
}
