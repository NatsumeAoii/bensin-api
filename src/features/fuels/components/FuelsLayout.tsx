import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { FuelsSubnav } from "@/features/fuels/components/FuelsSubnav";

/**
 * Fuels outlet + focus contract, mirroring `LocationLayout`: the root
 * NavigationAnnouncer focuses `#main-content` on PUSH navigations, and
 * this layout backstops the case where focus was lost entirely (the
 * focused subnav link unmounting on a fuels tab switch).
 */
export function FuelsLayout() {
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
      <FuelsSubnav />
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
