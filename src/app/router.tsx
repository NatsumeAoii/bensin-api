/* eslint-disable react-refresh/only-export-components */
import React, {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createBrowserRouter,
  Outlet,
  useLocation,
  useNavigationType,
} from "react-router";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { ScrollToTop } from "@/app/ScrollToTop";
import { ChunkErrorBoundary } from "@/app/ChunkErrorBoundary";
import { RouteErrorPage } from "@/app/RouteErrorPage";
import { Layout } from "@/app/Layout";
import { LocationLayout } from "@/features/locations/components/LocationLayout";
import { FuelsLayout } from "@/features/fuels/components/FuelsLayout";
import { retryDynamicImport } from "@/utils/retry-import";
import { CommandPalette } from "@/features/palette/CommandPalette";

const routerBasename =
  import.meta.env.BASE_URL === "/"
    ? "/"
    : import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * Named page loaders (R-05). Keeping the import thunks in one record
 * lets hover/focus prefetch warm exactly the chunk a navigation will
 * need, instead of every link prefetching blindly.
 */
const pageLoaders = {
  overview: () => import("@/features/fuels/pages/OverviewPage"),
  fuelsOverview: () => import("@/features/fuels/pages/FuelsOverviewPage"),
  priceMatrix: () => import("@/features/fuels/pages/PriceMatrixPage"),
  provinceList: () => import("@/features/fuels/pages/ProvinceListPage"),
  provinceDetail: () => import("@/features/fuels/pages/ProvinceDetailPage"),
  national: () => import("@/features/fuels/pages/NationalPage"),
  ranking: () => import("@/features/fuels/pages/RankingPage"),
  product: () => import("@/features/fuels/pages/ProductPage"),
  priceChanges: () => import("@/features/fuels/pages/PriceChangePage"),
  locationOverview: () =>
    import("@/features/locations/pages/LocationOverviewPage"),
  locationFamily: () => import("@/features/locations/pages/LocationFamilyPage"),
  locationSpbuProvince: () =>
    import("@/features/locations/pages/LocationSpbuProvincePage"),
  locationRecords: () =>
    import("@/features/locations/pages/LocationRecordsPage"),
  locationSearch: () => import("@/features/locations/pages/LocationSearchPage"),
  trip: () => import("@/features/trip/TripPage"),
  watchlist: () => import("@/features/personal/watchlist/WatchlistPage"),
  shortlist: () => import("@/features/personal/shortlist/ShortlistPage"),
  savedViews: () => import("@/features/personal/saved-views/SavedViewsPage"),
  notFound: () => import("@/pages/NotFoundPage"),
  aboutData: () => import("@/pages/AboutDataPage"),
  status: () => import("@/pages/StatusPage"),
  apiReference: () => import("@/pages/ApiReferencePage"),
  dataDownloads: () => import("@/pages/DataDownloadsPage"),
  accessibility: () => import("@/pages/AccessibilityPage"),
  changelog: () => import("@/pages/ChangelogPage"),
} as const;

export type RouteLoaderKey = keyof typeof pageLoaders;

const prefetchedKeys = new Set<RouteLoaderKey>();

/** Warm one page chunk; failures just clear the mark so a later hover or
 * the real navigation (via retryDynamicImport) can try again. */
export function prefetchRoute(key: RouteLoaderKey): void {
  if (prefetchedKeys.has(key)) {
    return;
  }
  prefetchedKeys.add(key);
  void pageLoaders[key]().catch(() => {
    prefetchedKeys.delete(key);
  });
}

/**
 * Map an anchor pathname to the loader key it will navigate to.
 * Basename-prefixed paths (raw `href`s) are normalized first.
 */
export function resolvePrefetchKey(pathname: string): RouteLoaderKey | null {
  let path = pathname;
  if (routerBasename !== "/" && path.startsWith(routerBasename)) {
    path = path.slice(routerBasename.length) || "/";
  }
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }
  const seg = path.split("/").filter(Boolean);
  if (seg.length === 0) return "overview";
  if (seg.length === 1) {
    switch (seg[0]) {
      case "bahan-bakar":
        return "fuelsOverview";
      case "harga":
        return "priceMatrix";
      case "provinsi":
        return "provinceList";
      case "nasional":
        return "national";
      case "peringkat":
        return "ranking";
      case "perubahan":
        return "priceChanges";
      case "lokasi":
        return "locationOverview";
      case "perjalanan":
        return "trip";
      case "pantauan":
        return "watchlist";
      case "daftar-stasiun":
        return "shortlist";
      case "tampilan":
        return "savedViews";
      case "status":
        return "status";
      case "api":
        return "apiReference";
      case "data":
        return "dataDownloads";
      case "aksesibilitas":
        return "accessibility";
      case "catatan-rilis":
        return "changelog";
      default:
        return null;
    }
  }
  if (seg[0] === "tentang" && seg[1] === "data") return "aboutData";
  if (seg[0] === "provinsi") return "provinceDetail";
  if (seg[0] === "produk") return "product";
  if (seg[0] === "lokasi") {
    if (seg[1] === "cari") return "locationSearch";
    if (seg.length === 2) return "locationFamily";
    if (seg[1] === "spbu") {
      return seg.length > 3 ? "locationRecords" : "locationSpbuProvince";
    }
    return "locationRecords";
  }
  return null;
}

/**
 * Retryable lazy import — wraps a dynamic import with retry logic
 * so that chunk load failures (CDN blip, flaky network) can be recovered.
 */
function lazyWithRetry(
  importFn: () => Promise<{ default: React.ComponentType }>
) {
  return React.lazy(() => retryDynamicImport(importFn));
}

const ProvinceListPage = lazyWithRetry(pageLoaders.provinceList);
const OverviewPage = lazyWithRetry(pageLoaders.overview);
const FuelsOverviewPage = lazyWithRetry(pageLoaders.fuelsOverview);
const PriceMatrixPage = lazyWithRetry(pageLoaders.priceMatrix);
const ProvinceDetailPage = lazyWithRetry(pageLoaders.provinceDetail);
const NationalPage = lazyWithRetry(pageLoaders.national);
const RankingPage = lazyWithRetry(pageLoaders.ranking);
const ProductPage = lazyWithRetry(pageLoaders.product);
const PriceChangePage = lazyWithRetry(pageLoaders.priceChanges);
const LocationOverviewPage = lazyWithRetry(pageLoaders.locationOverview);
const LocationFamilyPage = lazyWithRetry(pageLoaders.locationFamily);
const LocationSpbuProvincePage = lazyWithRetry(
  pageLoaders.locationSpbuProvince
);
const LocationRecordsPage = lazyWithRetry(pageLoaders.locationRecords);
const LocationSearchPage = lazyWithRetry(pageLoaders.locationSearch);
const TripPage = lazyWithRetry(pageLoaders.trip);
const WatchlistPage = lazyWithRetry(pageLoaders.watchlist);
const ShortlistPage = lazyWithRetry(pageLoaders.shortlist);
const SavedViewsPage = lazyWithRetry(pageLoaders.savedViews);
const NotFoundPage = lazyWithRetry(pageLoaders.notFound);
const AboutDataPage = lazyWithRetry(pageLoaders.aboutData);
const StatusPage = lazyWithRetry(pageLoaders.status);
const ApiReferencePage = lazyWithRetry(pageLoaders.apiReference);
const DataDownloadsPage = lazyWithRetry(pageLoaders.dataDownloads);
const AccessibilityPage = lazyWithRetry(pageLoaders.accessibility);
const ChangelogPage = lazyWithRetry(pageLoaders.changelog);

/**
 * Suspense fallback — shows skeleton loader while route chunk is downloading.
 */
function RouteFallback() {
  return (
    <div className="p-2.5">
      <SkeletonLoader count={6} />
    </div>
  );
}

/**
 * Wraps a lazy-loaded page component in Suspense + ChunkErrorBoundary.
 * Render errors inside a page bubble to the root `errorElement`
 * (RouteErrorPage); only chunk failures land here (R-04).
 */
function LazyRoute({ element }: { element: ReactNode }) {
  return (
    <ChunkErrorBoundary>
      <Suspense fallback={<RouteFallback />}>{element}</Suspense>
    </ChunkErrorBoundary>
  );
}

/**
 * Hover/focus + idle prefetch (R-05): listening at the document level
 * keeps Layout untouched. Province list → detail is the high-value
 * pair; idle time warms the two top-nav destinations.
 */
function useRoutePrefetch(): void {
  useEffect(() => {
    const warmFromEvent = (event: Event) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]");
      if (!anchor) {
        return;
      }
      let pathname: string;
      try {
        pathname = new URL(
          anchor.getAttribute("href") ?? "",
          window.location.origin
        ).pathname;
      } catch {
        return;
      }
      const key = resolvePrefetchKey(pathname);
      if (key) {
        prefetchRoute(key);
      }
    };
    document.addEventListener("mouseover", warmFromEvent);
    document.addEventListener("focusin", warmFromEvent);

    const warmIdle = () => {
      prefetchRoute("priceMatrix");
      prefetchRoute("provinceList");
    };
    let idleId: number | undefined;
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean };
      }
    ).connection;
    if (!connection?.saveData) {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(warmIdle, { timeout: 3000 });
      } else {
        idleId = window.setTimeout(warmIdle, 1500);
      }
    }

    return () => {
      document.removeEventListener("mouseover", warmFromEvent);
      document.removeEventListener("focusin", warmFromEvent);
      if (idleId !== undefined) {
        if (typeof window.cancelIdleCallback === "function") {
          window.cancelIdleCallback(idleId);
        } else {
          window.clearTimeout(idleId);
        }
      }
    };
  }, []);
}

/**
 * Route-change focus + announcement (R-06). On PUSH navigations only
 * (never Back/Forward, never hash jumps), focus moves to `<main>`
 * without scrolling (ScrollToTop owns scrolling — CMPX-36) and the new
 * page title is announced via a polite live region. A title observer
 * catches pages that set their title after the lazy chunk lands.
 */
function NavigationAnnouncer() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const isFirstRender = useRef(true);
  const previousPathnameRef = useRef(location.pathname);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      previousPathnameRef.current = location.pathname;
      return;
    }
    // Search/hash-only updates (for example closing a ?record= sheet)
    // are not page changes: the sheet's own focus-restore must win over
    // the route announcer, so only pathname changes are announced.
    if (previousPathnameRef.current === location.pathname) {
      return;
    }
    previousPathnameRef.current = location.pathname;
    if (navigationType !== "PUSH" || location.hash) {
      return;
    }
    // Never steal focus from inside a modal dialog (command palette,
    // sheet): a lazy chunk landing after the user opened one would
    // otherwise yank focus to <main> and swallow their typing.
    const active = document.activeElement;
    const insideDialog =
      active instanceof HTMLElement &&
      active.closest('[role="dialog"], [aria-modal="true"]') !== null;
    if (!insideDialog) {
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }

    const announce = () => setAnnouncement(document.title);
    announce();
    const titleEl = document.querySelector("title");
    if (!titleEl) {
      return;
    }
    const observer = new MutationObserver(() => {
      announce();
      observer.disconnect();
    });
    observer.observe(titleEl, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    const timer = window.setTimeout(() => observer.disconnect(), 2000);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [location.key, location.pathname, location.hash, navigationType]);

  return (
    <div role="status" aria-live="polite" className="sr-only">
      {announcement}
    </div>
  );
}

/**
 * Root layout — renders scroll/focus managers + Layout shell with Outlet.
 */
function RootLayout() {
  useRoutePrefetch();
  return (
    <>
      <ScrollToTop />
      <NavigationAnnouncer />
      <Outlet />
    </>
  );
}

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      errorElement: <RouteErrorPage />,
      children: [
        {
          element: <Layout searchTrigger={<CommandPalette />} />,
          children: [
            {
              path: "/",
              element: <LazyRoute element={<OverviewPage />} />,
            },
            {
              element: <FuelsLayout />,
              children: [
                {
                  path: "/bahan-bakar",
                  element: <LazyRoute element={<FuelsOverviewPage />} />,
                },
                {
                  path: "/harga",
                  element: <LazyRoute element={<PriceMatrixPage />} />,
                },
                {
                  path: "/provinsi",
                  element: <LazyRoute element={<ProvinceListPage />} />,
                },
                {
                  path: "/provinsi/:slug",
                  element: <LazyRoute element={<ProvinceDetailPage />} />,
                },
                {
                  path: "/nasional",
                  element: <LazyRoute element={<NationalPage />} />,
                },
                {
                  path: "/peringkat",
                  element: <LazyRoute element={<RankingPage />} />,
                },
                {
                  path: "/produk/:slug",
                  element: <LazyRoute element={<ProductPage />} />,
                },
                {
                  path: "/perubahan",
                  element: <LazyRoute element={<PriceChangePage />} />,
                },
              ],
            },
            {
              element: <LocationLayout />,
              children: [
                {
                  path: "/lokasi",
                  element: <LazyRoute element={<LocationOverviewPage />} />,
                },
                {
                  path: "/lokasi/cari",
                  element: <LazyRoute element={<LocationSearchPage />} />,
                },
                {
                  path: "/lokasi/spbu/:province/:city",
                  element: <LazyRoute element={<LocationRecordsPage />} />,
                },
                {
                  path: "/lokasi/spbu/:province",
                  element: <LazyRoute element={<LocationSpbuProvincePage />} />,
                },
                {
                  path: "/lokasi/:family/:slug",
                  element: <LazyRoute element={<LocationRecordsPage />} />,
                },
                {
                  path: "/lokasi/:family",
                  element: <LazyRoute element={<LocationFamilyPage />} />,
                },
              ],
            },
            {
              path: "/perjalanan",
              element: <LazyRoute element={<TripPage />} />,
            },
            {
              path: "/pantauan",
              element: <LazyRoute element={<WatchlistPage />} />,
            },
            {
              path: "/daftar-stasiun",
              element: <LazyRoute element={<ShortlistPage />} />,
            },
            {
              path: "/tampilan",
              element: <LazyRoute element={<SavedViewsPage />} />,
            },
            {
              path: "/tentang/data",
              element: <LazyRoute element={<AboutDataPage />} />,
            },
            {
              path: "/status",
              element: <LazyRoute element={<StatusPage />} />,
            },
            {
              path: "/api",
              element: <LazyRoute element={<ApiReferencePage />} />,
            },
            {
              path: "/data",
              element: <LazyRoute element={<DataDownloadsPage />} />,
            },
            {
              path: "/aksesibilitas",
              element: <LazyRoute element={<AccessibilityPage />} />,
            },
            {
              path: "/catatan-rilis",
              element: <LazyRoute element={<ChangelogPage />} />,
            },
            {
              path: "*",
              element: <LazyRoute element={<NotFoundPage />} />,
            },
          ],
        },
      ],
    },
  ],
  { basename: routerBasename }
);
