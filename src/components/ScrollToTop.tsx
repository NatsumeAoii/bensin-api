import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import {
  readScrollPosition,
  writeScrollPosition,
} from "@/utils/scroll-position";

/**
 * Scroll management (R-07/CMPX-36):
 * - PUSH/REPLACE → top (unless a `#hash` target exists → scroll to it).
 * - POP (Back/Forward) → restore the offset saved for that history
 *   entry in sessionStorage.
 * Positions are saved on scroll (rAF-throttled) and on page hide, keyed
 * by the router location key, so list → detail → Back lands where the
 * user left. Focus handling lives in the router's NavigationAnnouncer
 * and uses `preventScroll` so the two never fight.
 *
 * Must be rendered inside a RouterProvider context.
 */
export function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const locationKeyRef = useRef(location.key);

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
    locationKeyRef.current = location.key;
    if (location.hash) {
      const target = document.getElementById(
        decodeURIComponent(location.hash.slice(1))
      );
      target?.scrollIntoView();
      return;
    }
    if (navigationType === "POP") {
      window.scrollTo({ top: readScrollPosition(location.key), left: 0 });
    } else {
      window.scrollTo({ top: 0, left: 0 });
    }
  }, [location.key, location.hash, location.pathname, navigationType]);

  return null;
}
