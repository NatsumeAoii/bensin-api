import { useEffect, useState, type ReactNode } from "react";
import { Outlet, NavLink } from "react-router";
import {
  BarChart3,
  Bell,
  Bookmark,
  Calculator,
  Fuel,
  Globe2,
  History,
  Landmark,
  LayoutDashboard,
  List,
  MapPin,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocaleToggle } from "@/components/LocaleToggle";
import { DesktopOverflowMenu, OverflowMenu } from "@/components/OverflowMenu";
import { Footer } from "@/components/Footer";
import { useTranslation } from "@/i18n";
import type { TranslationKey } from "@/i18n";
import { ToastProvider } from "@/components/ui/Toast";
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
  end?: boolean;
}

const primaryNav: NavItem[] = [
  { to: "/", label: "nav.overview", icon: LayoutDashboard, end: true },
  { to: "/harga", label: "nav.prices", icon: BarChart3 },
  { to: "/perubahan", label: "nav.changes", icon: History },
  { to: "/lokasi", label: "nav.locations", icon: MapPin },
];

const secondaryNav: NavItem[] = [
  { to: "/provinsi", label: "nav.provinces", icon: Landmark },
  { to: "/nasional", label: "nav.national", icon: Globe2 },
  { to: "/perjalanan", label: "nav.trip", icon: Calculator },
  { to: "/pantauan", label: "nav.watchlist", icon: Bell },
  { to: "/daftar-stasiun", label: "nav.shortlist", icon: List },
  { to: "/tampilan", label: "nav.savedViews", icon: Bookmark },
];

/**
 * App shell layout — sticky header with prototype-style nav pills, main
 * content via Outlet, footer, and mobile bottom nav. Uses React Router's
 * NavLink for SPA navigation without full page reloads.
 */
export function Layout({ searchTrigger, status }: LayoutProps = {}) {
  const { t } = useTranslation();
  const online = useOnlineStatus();

  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col overflow-x-hidden bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        {/* Skip to main content — first focusable element for keyboard/SR users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[500] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-orange-700 focus:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:focus:bg-stone-800 dark:focus:text-orange-400"
        >
          {t("layout.skipToMain")}
        </a>

        {/* Header */}
        <header className="sticky top-0 z-100 border-b border-stone-200 bg-stone-50/90 backdrop-blur-xl dark:border-stone-800 dark:bg-stone-950/90">
          <nav
            aria-label={t("layout.mainNav")}
            className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3"
          >
            <div className="flex min-w-0 items-center gap-5">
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

              <ul className="hidden items-center gap-1 sm:flex">
                {primaryNav.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={desktopNavClass}
                      aria-label={t(item.label)}
                    >
                      {t(item.label)}
                    </NavLink>
                  </li>
                ))}
                {secondaryNav.length > 0 && (
                  <li>
                    <DesktopOverflowMenu
                      items={secondaryNav}
                      triggerLabel="nav.more"
                    />
                  </li>
                )}
              </ul>
            </div>

            {/* Settings cluster */}
            <div className="flex shrink-0 items-center gap-1">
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
                className="flex items-center justify-center gap-2 border-t border-amber-200 bg-amber-50 px-5 py-2 text-center text-[13px] font-medium text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <WifiOff size={15} aria-hidden="true" className="shrink-0" />
                {t("layout.offline")}
              </div>
            ))}
        </header>

        {/* Main content */}
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <div className="mx-auto max-w-[1180px] px-5 py-7 text-sm sm:py-9 sm:text-base animate-fade-in">
            <Outlet />
          </div>
        </main>

        {/* Footer */}
        <Footer />

        {/* Mobile bottom nav */}
        <nav
          aria-label={t("layout.mobileNav")}
          className="fixed inset-x-0 bottom-0 z-100 border-t border-stone-200 bg-stone-50/95 backdrop-blur-xl sm:hidden dark:border-stone-800 dark:bg-stone-950/95"
        >
          <div className="mx-auto flex max-w-md items-center justify-around px-3 py-2">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={mobileNavClass}
                  aria-label={t(item.label)}
                >
                  {({ isActive }) => (
                    <span
                      className="flex flex-col items-center gap-0.5"
                      aria-current={isActive ? "page" : undefined}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span className="text-[10px] font-semibold">
                        {t(item.label)}
                      </span>
                    </span>
                  )}
                </NavLink>
              );
            })}
            {secondaryNav.length > 0 && (
              <OverflowMenu items={secondaryNav} triggerLabel="nav.more" />
            )}
          </div>
        </nav>

        {/* Bottom padding spacer for mobile nav */}
        <div className="h-16 sm:hidden" aria-hidden="true" />
      </div>
    </ToastProvider>
  );
}

/**
 * Active-aware className for desktop nav items — dark pill active state,
 * matching the prototype.
 */
function desktopNavClass({ isActive }: { isActive: boolean }): string {
  const base =
    "inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
  const inactive =
    "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}

/**
 * Active-aware className for mobile bottom nav items.
 */
function mobileNavClass({ isActive }: { isActive: boolean }): string {
  const base =
    "flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-3.5 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
  const inactive = "text-stone-500 dark:text-stone-400";
  return `${base} ${isActive ? active : inactive}`;
}
