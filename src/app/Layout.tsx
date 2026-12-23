import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Outlet, NavLink, useLocation } from "react-router";
import {
  Bell,
  Bookmark,
  Calculator,
  Fuel,
  LayoutDashboard,
  List,
  MapPin,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ThemeToggle } from "@/app/ThemeToggle";
import { LocaleToggle } from "@/app/LocaleToggle";
import { DesktopOverflowMenu, OverflowMenu } from "@/app/OverflowMenu";
import { navTabClass } from "@/components/ui/nav-tab-class";
import { Footer } from "@/app/Footer";
import { useTranslation } from "@/i18n";
import type { TranslationKey } from "@/i18n";
import { ToastProvider } from "@/components/ui/Toast";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useWatchlistStore } from "@/features/personal/watchlist/watchlist-store";
import { countTotalUnread } from "@/features/personal/watchlist/diff";
import {
  FUELS_OVERVIEW_PATH,
  FUELS_SECTION_PATHS,
  STATIONS_SECTION_PATHS,
  TRIPS_SECTION_PATHS,
  isPathInSection,
} from "@/utils/sections";
import { WifiOff } from "lucide-react";

interface LayoutProps {
  /** Extra control(s) in the header settings cluster (e.g. a search trigger). */
  searchTrigger?: ReactNode;
  /** Status strip under the header; defaults to the offline indicator. */
  status?: ReactNode;
}

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine
  );
  useEffect(() => {
    function update() {
      setOnline(navigator.onLine);
    }
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

interface NavItem {
  to: string;
  label: TranslationKey;
  icon: LucideIcon;
  /** Every route that keeps this tab lit (section membership). */
  sectionPaths?: readonly string[];
  /** Optional count badge (e.g. unread watchlist changes). */
  badgeCount?: number;
}

const primaryNav: NavItem[] = [
  {
    to: "/",
    label: "nav.overview",
    icon: LayoutDashboard,
    sectionPaths: ["/"],
  },
  {
    to: FUELS_OVERVIEW_PATH,
    label: "nav.prices",
    icon: Fuel,
    sectionPaths: FUELS_SECTION_PATHS,
  },
  {
    to: "/lokasi",
    label: "nav.locations",
    icon: MapPin,
    sectionPaths: STATIONS_SECTION_PATHS,
  },
  {
    to: "/perjalanan",
    label: "nav.trip",
    icon: Calculator,
    sectionPaths: TRIPS_SECTION_PATHS,
  },
];

function isTabActive(item: NavItem, pathname: string): boolean {
  return item.sectionPaths
    ? isPathInSection(pathname, item.sectionPaths)
    : pathname === item.to;
}

const exploreNavBase: NavItem[] = [
  { to: "/pantauan", label: "nav.watchlist", icon: Bell },
  { to: "/daftar-stasiun", label: "nav.shortlist", icon: List },
  { to: "/tampilan", label: "nav.savedViews", icon: Bookmark },
];

/**
 * App shell layout — sticky header with tab navigation, main content
 * via Outlet (Fuels and Stations sections render their own in-page
 * subnav), footer, and a mobile bottom nav. Tabs stay lit for their
 * whole section via `sectionPaths`, not just the tab's own URL.
 */
export function Layout({ searchTrigger, status }: LayoutProps = {}) {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const { pathname } = useLocation();
  const [pageAnimReady, setPageAnimReady] = useState(false);
  useEffect(() => {
    // Enable transitions only after the first paint to avoid an initial-load jump.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deliberate one-time mount flag
    setPageAnimReady(true);
  }, []);

  const historyFeed = useFuelStore((s) => s.historyFeed);
  const historyFeedLoading = useFuelStore((s) => s.historyFeedLoading);
  const fetchHistoryFeed = useFuelStore((s) => s.fetchHistoryFeed);
  const watches = useWatchlistStore((s) => s.watches);

  useEffect(() => {
    if (watches.length === 0 || historyFeed || historyFeedLoading) return;
    void fetchHistoryFeed();
  }, [watches.length, historyFeed, historyFeedLoading, fetchHistoryFeed]);

  const watchUnreadCount = useMemo(
    () => countTotalUnread(watches, historyFeed ?? []),
    [watches, historyFeed]
  );

  const exploreNav = useMemo(
    () =>
      exploreNavBase.map((item) =>
        item.to === "/pantauan" ? { ...item, badgeCount: watchUnreadCount } : item
      ),
    [watchUnreadCount]
  );

  // Animate page switches. Section layouts (fuels/locations) handle their own
  // inner transitions, so keep their wrapper stable to avoid double animation.
  const pageTransitionKey = isPathInSection(pathname, FUELS_SECTION_PATHS)
    ? "section:fuels"
    : isPathInSection(pathname, STATIONS_SECTION_PATHS)
      ? "section:stations"
      : pathname;

  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col overflow-x-hidden bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        {/* Skip to main content — first focusable element for keyboard/SR users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-[500] focus:rounded-xl focus:bg-white focus:px-2.5 focus:py-1.5 focus:text-sm focus:font-semibold focus:text-orange-700 focus:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:focus:bg-stone-800 dark:focus:text-orange-400"
        >
          {t("layout.skipToMain")}
        </a>

        {/* Header */}
        <header className="sticky top-0 z-100 border-b border-stone-200 bg-stone-50/90 backdrop-blur-xl dark:border-stone-800 dark:bg-stone-950/90">
          <nav
            aria-label={t("layout.mainNav")}
            className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-4 lg:gap-6">
              <NavLink
                to="/"
                className="group inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-2.5 rounded-[10px] px-1 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-gradient-to-br from-orange-500 to-orange-600 shadow-[0_1px_2px_rgba(28,25,23,0.06)]">
                  <Fuel size={16} className="text-white" aria-hidden="true" />
                </span>
                <span className="flex flex-col leading-[1.15]">
                  <span className="text-[15px] font-bold tracking-tight text-stone-900 dark:text-white">
                    Pertam<span className="text-orange-700">index</span>
                  </span>
                  <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                    {t("layout.brandSub")}
                  </span>
                </span>
              </NavLink>

              <ul className="hidden items-center gap-1.5 lg:flex">
                {primaryNav.map((item) => (
                  <li key={item.to}>
                    <HeaderTab
                      to={item.to}
                      label={t(item.label)}
                      active={isTabActive(item, pathname)}
                    />
                  </li>
                ))}
                <li>
                  <DesktopOverflowMenu
                    items={exploreNav}
                    triggerLabel="nav.more"
                  />
                </li>
              </ul>
            </div>

            {/* Settings cluster */}
            <div className="flex shrink-0 items-center gap-1.5">
              {searchTrigger}
              <LocaleToggle />
              <ThemeToggle />
            </div>
          </nav>
          {/* Status slot (CMPX-03): offline indicator by default, visible on
            every route while the device is offline. */}
          {status ??
            (!online && (
              <div
                role="status"
                className="flex items-center justify-center gap-0.5 border-t border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-[13px] font-medium text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <WifiOff size={15} aria-hidden="true" className="shrink-0" />
                {t("layout.offline")}
              </div>
            ))}
        </header>

        {/* Main content */}
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <div
            key={pageTransitionKey}
            className={
              pageAnimReady
                ? "mx-auto max-w-[1180px] px-4 py-4 text-sm sm:py-5 sm:text-base animate-page-enter motion-reduce:animate-none"
                : "mx-auto max-w-[1180px] px-4 py-4 text-sm sm:py-5 sm:text-base"
            }
          >
            <Outlet />
          </div>
        </main>

        {/* Footer */}
        <Footer />

        {/* Mobile bottom nav */}
        <nav
          aria-label={t("layout.mobileNav")}
          className="fixed inset-x-0 bottom-0 z-100 border-t border-stone-200 bg-stone-50/95 backdrop-blur-xl lg:hidden dark:border-stone-800 dark:bg-stone-950/95"
        >
          <div className="mx-auto flex max-w-md items-center justify-around px-3 py-2.5">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const active = isTabActive(item, pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={mobileNavClass()}
                  aria-label={t(item.label)}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="flex flex-col items-center gap-1">
                    <span
                      className={`flex h-7 items-center justify-center rounded-full px-3 transition-all duration-200 ease-out motion-reduce:transition-none ${
                        active
                          ? "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300"
                          : "text-stone-500 dark:text-stone-400"
                      }`}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span
                      className={`text-[10px] transition-colors duration-150 motion-reduce:transition-none ${
                        active
                          ? "font-bold text-orange-700 dark:text-orange-400"
                          : "font-medium text-stone-500 dark:text-stone-400"
                      }`}
                    >
                      {t(item.label)}
                    </span>
                  </span>
                </Link>
              );
            })}
            {exploreNav.length > 0 && (
              <OverflowMenu items={exploreNav} triggerLabel="nav.more" />
            )}
          </div>
        </nav>

        {/* Bottom padding spacer for mobile nav */}
        <div className="h-16 lg:hidden" aria-hidden="true" />
      </div>
    </ToastProvider>
  );
}

/**
 * Desktop header tab. Section tabs stay lit on sibling routes that don't
 * share the tab's URL prefix (e.g. Fuels on `/peringkat`), so the active
 * state is passed in rather than inferred from the `to` path.
 */
function HeaderTab({
  to,
  label,
  active,
}: {
  to: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      className={navTabClass({ isActive: active })}
      aria-current={active ? "page" : undefined}
    >
      {label}
    </Link>
  );
}

/**
 * Layout-only className for mobile bottom nav items; the active icon chip
 * and label colors are applied by the item content itself.
 */
function mobileNavClass(): string {
  return "flex min-h-[44px] min-w-[60px] flex-col items-center justify-center rounded-xl px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
}
