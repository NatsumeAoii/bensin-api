import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router";
import { Search } from "lucide-react";
import { useTranslation } from "@/i18n";
import { LOCATION_FAMILIES } from "@/types/locations/location";
import { LOCATION_FAMILY_INFO } from "@/features/locations/location";
import { subnavTabClass } from "@/components/ui/nav-tab-class";

/**
 * Section nav for the location directory. This is plain navigation between
 * pages, deliberately NOT a tablist (CMPX-27): each item navigates to its
 * own route, so links keep standard Tab behaviour with one stop per item.
 * The bar sticks below the app header (top offset = header height).
 */
export function LocationSubnav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);

  // On narrow screens the pill row scrolls. Keep the active family visible
  // when a deep link lands on a family that starts off-screen.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) return;

    const navRect = nav.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const fullyVisible =
      activeRect.left >= navRect.left && activeRect.right <= navRect.right;
    if (fullyVisible) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const target =
      nav.scrollLeft +
      activeRect.left -
      navRect.left -
      (nav.clientWidth - activeRect.width) / 2;
    nav.scrollTo({
      left: Math.max(0, target),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [pathname]);

  return (
    <nav
      ref={navRef}
      aria-label={t("location.familyNavLabel")}
      className="sticky top-[72px] z-40 -mx-3 mb-4 flex gap-1.5 overflow-x-auto border-b border-stone-200 bg-stone-50/95 px-3 pt-1.5 pb-0.5 backdrop-blur-xl [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-stone-800 dark:bg-stone-950/95"
    >
      <NavLink to="/lokasi" end className={subnavTabClass}>
        {t("location.navOverview")}
      </NavLink>
      {LOCATION_FAMILIES.map((family) => (
        <NavLink
          key={family}
          to={`/lokasi/${family}`}
          className={subnavTabClass}
        >
          {LOCATION_FAMILY_INFO[family].label}
        </NavLink>
      ))}
      <NavLink to="/lokasi/cari" className={subnavTabClass}>
        <Search size={13} aria-hidden="true" />
        {t("location.searchAllTitle")}
      </NavLink>
    </nav>
  );
}
