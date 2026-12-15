import { useEffect, useRef, useState } from "react";

const DEFAULT_STALE_MS = 5 * 60 * 1000; // 5 minutes

export interface VisibilityRefreshState {
  /** Epoch-ms when the hook last treated data as fresh (mount or refresh). */
  lastFetchedAt: number | null;
}

/**
 * Auto-refreshes data when the tab regains visibility, the window refocuses,
 * or the browser comes back online — but only once the data is older than
 * `staleAfterMs`.
 *
 * Unlike the previous implementation, `refreshFn` does **not** need to be
 * stable: the latest callback is mirrored into a ref, so an inline arrow
 * function recreated every render cannot reset the staleness clock and
 * silently disable refreshing (UT-22). Duplicate triggers arriving together
 * (focus + visibilitychange) collapse into one refresh because the first
 * updates the timestamp synchronously.
 *
 * @param refreshFn - Fetches fresh data. Should force a network fetch
 *   (e.g. the store's `bypassCache` path): this hook already gates on
 *   staleness, so a cache-respecting call would be a no-op (S07).
 * @param staleAfterMs - Age in ms after which data counts as stale.
 *   Defaults to `300_000` (5 minutes).
 */
export function useVisibilityRefresh(
  refreshFn: () => void,
  staleAfterMs: number = DEFAULT_STALE_MS
): VisibilityRefreshState {
  const refreshRef = useRef(refreshFn);
  const staleAfterRef = useRef(staleAfterMs);
  const lastFetchRef = useRef(0);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);

  useEffect(() => {
    refreshRef.current = refreshFn;
  }, [refreshFn]);

  useEffect(() => {
    staleAfterRef.current = staleAfterMs;
  }, [staleAfterMs]);

  useEffect(() => {
    const mountedAt = Date.now();
    lastFetchRef.current = mountedAt;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount timestamp is external-event data, not a cascading render
    setLastFetchedAt(mountedAt);

    function tryRefresh() {
      const now = Date.now();
      if (now - lastFetchRef.current < staleAfterRef.current) return;
      lastFetchRef.current = now;
      setLastFetchedAt(now);
      refreshRef.current();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") tryRefresh();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", tryRefresh);
    window.addEventListener("focus", tryRefresh);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", tryRefresh);
      window.removeEventListener("focus", tryRefresh);
    };
  }, []);

  return { lastFetchedAt };
}
