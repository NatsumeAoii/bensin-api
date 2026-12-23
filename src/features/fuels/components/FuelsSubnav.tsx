import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router";
import { useTranslation } from "@/i18n";
import { subnavTabClass } from "@/components/ui/nav-tab-class";
import { FUELS_OVERVIEW_PATH } from "@/utils/sections";
import type { TranslationKey } from "@/i18n";

const fuelsSubnavItems: Array<{
  to: string;
  label: TranslationKey;
  end?: boolean;
}> = [
  { to: FUELS_OVERVIEW_PATH, label: "nav.overview", end: true },
  { to: "/harga", label: "nav.fuelPrices", end: true },
  { to: "/peringkat", label: "ranking.title" },
  { to: "/perubahan", label: "nav.changes" },
  { to: "/provinsi", label: "nav.provinces" },
  { to: "/nasional", label: "nav.national" },
];

/**
 * Section nav for the fuels pages — the fuels counterpart of
 * `LocationSubnav`. Plain links (not a tablist): each item is its own
 * route, so keyboard behaviour matches the stations subnav. The bar
 * sticks below the app header (top offset = header height).
 */
export function FuelsSubnav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);

  // On narrow screens the tab row scrolls. Keep the active page visible
  // when a deep link lands on a tab that starts off-screen.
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
      aria-label={t("fuels.subnavLabel")}
      className="sticky top-[72px] z-40 -mx-3 mb-4 flex gap-1.5 overflow-x-auto border-b border-stone-200 bg-stone-50/95 px-3 pt-1.5 pb-0.5 backdrop-blur-xl [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-stone-800 dark:bg-stone-950/95"
    >
      {fuelsSubnavItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={subnavTabClass}
        >
          {t(item.label)}
        </NavLink>
      ))}
    </nav>
  );
}
