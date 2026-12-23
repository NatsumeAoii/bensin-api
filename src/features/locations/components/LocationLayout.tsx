import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { LocationSubnav } from "@/features/locations/components/LocationSubnav";

/**
 * Location outlet + focus contract (CMPX-28, shared with A1's R-06):
 * - PUSH navigations are announced and focused to `#main-content` by the
 *   root NavigationAnnouncer (router.tsx); ScrollToTop owns scrolling.
 * - This layout only backstops the case where focus was lost entirely
 *   (active element fell back to <body> after the focused link unmounted):
 *   it then focuses the outlet heading region so keyboard users never land
 *   at the top of the document when switching family tabs.
 */
export function LocationLayout() {
  const { pathname } = useLocation();
  const outletRef = useRef<HTMLDivElement>(null);
  const isFirst = useRef(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Enable transitions only after the first paint to avoid an initial-load jump.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deliberate one-time mount flag
    setReady(true);
  }, []);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (document.activeElement === document.body) {
      outletRef.current?.focus({ preventScroll: true });
    }
  }, [pathname]);

  return (
    <div>
      <LocationSubnav />
      <div
        key={pathname}
        ref={outletRef}
        tabIndex={-1}
        className={
          ready
            ? "animate-page-enter outline-none motion-reduce:animate-none"
            : "outline-none"
        }
      >
        <Outlet />
      </div>
    </div>
  );
}
