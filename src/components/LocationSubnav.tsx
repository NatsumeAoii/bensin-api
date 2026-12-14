import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router";
import { Search } from "lucide-react";
import { useTranslation } from "@/i18n";
import { LOCATION_FAMILIES } from "@/types/location";
import { LOCATION_FAMILY_INFO } from "@/utils/location";

function subnavClass({ isActive }: { isActive: boolean }): string {
  const base =
    "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
  const inactive =
    "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}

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
      className="sticky top-[68px] z-40 -mx-5 mb-4 flex gap-1 overflow-x-auto bg-stone-50/95 px-5 pb-2 pt-1 backdrop-blur-xl [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:bg-stone-950/95"
    >
      <NavLink to="/lokasi" end className={subnavClass}>
        {t("location.navOverview")}
      </NavLink>
      {LOCATION_FAMILIES.map((family) => (
        <NavLink key={family} to={`/lokasi/${family}`} className={subnavClass}>
          {LOCATION_FAMILY_INFO[family].label}
        </NavLink>
      ))}
      <NavLink to="/lokasi/cari" className={subnavClass}>
        <Search size={13} aria-hidden="true" />
        {t("location.searchAllTitle")}
      </NavLink>
    </nav>
  );
}
