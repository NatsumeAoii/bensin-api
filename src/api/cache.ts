/**
 * In-memory response cache + in-flight dedup for the static JSON API
 * (API-04/API-09). Keyed by path; errors are never stored. Signalled calls
 * skip dedup-joining in `./transport` so one caller's abort cannot cancel
 * another caller's shared request.
 */

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

/** Returns the cached payload when present and still within its stale window. */
export function getFreshCached<T>(path: string): T | undefined {
  const cached = responseCache.get(path);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }
  return undefined;
}

export function setCached(
  path: string,
  data: unknown,
  staleTimeMs: number
): void {
  responseCache.set(path, { data, expiresAt: Date.now() + staleTimeMs });
}

/**
 * Runs `factory` once per path while in flight: concurrent callers join the
 * same promise. The entry is dropped on settle, success or failure.
 */
export function runDeduped<T>(
  path: string,
  factory: () => Promise<T>
): Promise<T> {
  const existing = inFlightRequests.get(path);
  if (existing) return existing as Promise<T>;
  const task = factory();
  inFlightRequests.set(path, task);
  task.then(
    () => inFlightRequests.delete(path),
    () => inFlightRequests.delete(path)
  );
  return task;
}

/** Drops every cached response and forgets in-flight dedup entries. */
export function clearApiCache(): void {
  responseCache.clear();
  inFlightRequests.clear();
}

/** Number of live cache entries (diagnostics/tests). */
export function apiCacheSize(): number {
  return responseCache.size;
}
