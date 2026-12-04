import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router";
import { useTranslation } from "@/i18n";

function subnavClass({ isActive }: { isActive: boolean }): string {
  const base =
    "inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
  const inactive =
    "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}

/**
 * Section nav for the location directory. Mirrors the prototype's family
 * pills so users can jump between the directory root and each family without
 * returning to the dashboard header.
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

  const items = [
    { to: "/lokasi", label: t("location.navOverview"), end: true },
    { to: "/lokasi/spbu", label: "SPBU" },
    { to: "/lokasi/lpg", label: "LPG" },
    { to: "/lokasi/ev", label: "EV Charging" },
    { to: "/lokasi/bright", label: "Bright Store & Cafe" },
  ];

  return (
    <nav
      ref={navRef}
      aria-label={t("location.familyNavLabel")}
      className="mb-4 flex gap-1 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={subnavClass}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
