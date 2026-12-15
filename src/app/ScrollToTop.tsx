import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import {
  readScrollPosition,
  writeScrollPosition,
} from "@/utils/scroll-position";

/**
 * Scroll management (R-07/CMPX-36):
 * - Pathname change (PUSH/REPLACE) → top (unless a `#hash` target exists
 *   → scroll to it).
 * - POP (Back/Forward) → restore the offset saved for that history
 *   entry in sessionStorage.
 * - Search-only changes on the same pathname → do nothing. URL-synced
 *   inputs (filters, the trip calculator) write `?query` on every
 *   keystroke via `setSearchParams(..., { replace: true })`, which mints
 *   a fresh location key each time; scrolling to top there would yank
 *   the page up while the user is typing lower down. Mirrors the
 *   pathname guard in the app/router's NavigationAnnouncer.
 * Positions are saved on scroll (rAF-throttled) and on page hide, keyed
 * by the router location key, so list → detail → Back lands where the
 * user left. Focus handling lives in the app/router's NavigationAnnouncer
 * and uses `preventScroll` so the two never fight.
 *
 * Must be rendered inside a RouterProvider context.
 */
export function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const locationKeyRef = useRef(location.key);
  const previousPathnameRef = useRef<string | null>(null);
  const previousHashRef = useRef<string | null>(null);

  useEffect(() => {
    let rafId = 0;
    const save = () => {
      writeScrollPosition(locationKeyRef.current, window.scrollY);
    };
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(save);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(rafId);
      save();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
    };
  }, []);

  useEffect(() => {
    const pathnameChanged = previousPathnameRef.current !== location.pathname;
    const hashChanged = previousHashRef.current !== location.hash;
    previousPathnameRef.current = location.pathname;
    previousHashRef.current = location.hash;

    // Keep the scroll-save key stable across same-page search churn:
    // replace-keyed entries are ephemeral typing states, never POP
    // targets, and saving under each one litters sessionStorage.
    if (pathnameChanged || navigationType === "POP") {
      locationKeyRef.current = location.key;
    }

    if (location.hash && (hashChanged || pathnameChanged)) {
      const target = document.getElementById(
        decodeURIComponent(location.hash.slice(1))
      );
      target?.scrollIntoView();
      return;
    }
    if (pathnameChanged || navigationType === "POP") {
      if (navigationType === "POP") {
        window.scrollTo({ top: readScrollPosition(location.key), left: 0 });
      } else {
        window.scrollTo({ top: 0, left: 0 });
      }
    }
    // Same pathname, PUSH/REPLACE, no new hash: a search-param update
    // (typing in a URL-synced input). Preserve the user's scroll.
  }, [location.key, location.hash, location.pathname, navigationType]);

  return null;
}
