import { useEffect, useRef, useCallback, useMemo, lazy, Suspense } from "react";
import { Link, useParams, useNavigate } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { formatSyncTime } from "@/utils/date";
import {
  isInteractiveTarget,
  shouldHandleGlobalShortcut,
} from "@/utils/keyboard";
import { isValidSlug } from "@/utils/slug";
import { getAdjacentSlugs, PROVINCE_NAV_HINT } from "@/utils/province-nav";
import { useMetaTags } from "@/utils/meta-tags";
import {
  breadcrumbListSchema,
  useJsonLd,
  datasetSchema,
} from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/hooks/use-visibility-refresh";
import { useDataChangeAnnouncer } from "@/hooks/use-data-change-announcer";
import { PriceGrid } from "@/features/fuels/components/PriceGrid";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { StaleDataBanner } from "@/components/shared/StaleDataBanner";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import { SourceStatusBanner } from "@/components/shared/SourceStatusBanner";
import { ProvinceNotFound } from "@/features/fuels/components/ProvinceNotFound";
import { ShareButton } from "@/components/shared/ShareButton";
import { RefreshButton } from "@/components/shared/RefreshButton";
import { BookmarkButton } from "@/features/personal/bookmarks/BookmarkButton";
import { NotePanel } from "@/components/shared/NotePanel";
import { PageHeader } from "@/components/shared/PageHeader";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { FUELS_OVERVIEW_PATH } from "@/utils/sections";
import { CopyButton } from "@/components/ui";
import { useTranslation } from "@/i18n";

// Lazy-loaded so the SVG chart code stays out of the initial bundle and only
// loads when a user actually opens a province detail page.
const PriceHistoryChart = lazy(() =>
  import("@/features/fuels/components/PriceHistoryChart").then((m) => ({
    default: m.PriceHistoryChart,
  }))
);

/**
 * Province Detail Page — displays fuel prices for a selected province.
 * Route: /provinsi/:slug
 */
export default function ProvinceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t, locale } = useTranslation();
  const index = useFuelStore((state) => state.index);
  const provinces = useFuelStore((state) => state.provinces);
  const provinceLoading = useFuelStore((state) => state.provinceLoading);
  const provinceError = useFuelStore((state) => state.provinceError);
  const retryCount = useFuelStore((state) => state.retryCount);
  const national = useFuelStore((state) => state.national);
  const historyFeed = useFuelStore((state) => state.historyFeed);
  const fetchProvince = useFuelStore((state) => state.fetchProvince);
  const fetchIndex = useFuelStore((state) => state.fetchIndex);
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const fetchHistoryFeed = useFuelStore((state) => state.fetchHistoryFeed);
  const retry = useFuelStore((state) => state.retry);

  const announceRef = useRef<HTMLDivElement>(null);

  const loading = slug ? (provinceLoading[slug] ?? false) : false;
  const error = slug ? (provinceError[slug] ?? null) : null;
  const data = slug ? (provinces[slug] ?? null) : null;
  const requestKey = slug ? `province:${slug}` : "";
  const currentRetryCount = retryCount[requestKey] ?? 0;
  const retryDisabled = currentRetryCount >= 3;

  const slugValid = isValidSlug(slug);

  const provinceList = useMemo(
    () => (index ? Object.values(index.provinsi) : []),
    [index]
  );

  const adjacent = useMemo(
    () => (slug ? getAdjacentSlugs(provinceList, slug) : null),
    [provinceList, slug]
  );

  // National averages per product (available prices only) power the
  // per-card "vs national average" line. Null when national has not loaded.
  const nationalAverages = useMemo(() => {
    const map = new Map<string, number | null>();
    if (!national) return map;
    const sums = new Map<string, { sum: number; count: number }>();
    for (const province of national.provinces) {
      for (const item of province.products) {
        if (item.availability !== "available" || item.price_rupiah == null) {
          continue;
        }
        const entry = sums.get(item.product) ?? { sum: 0, count: 0 };
        entry.sum += item.price_rupiah;
        entry.count += 1;
        sums.set(item.product, entry);
      }
    }
    for (const [product, { sum, count }] of sums) {
      map.set(product, Math.round(sum / count));
    }
    return map;
  }, [national]);

  // Previous-event price per product for this province: the old_price of the
  // most recent change-feed event dated latest for each product.
  const previousPrices = useMemo(() => {
    const map = new Map<string, number | null>();
    if (!historyFeed || !slug) return map;
    const latestByProduct = new Map<
      string,
      { date: string; oldPrice: number }
    >();
    for (const event of historyFeed) {
      if (event.province_slug !== slug) continue;
      const current = latestByProduct.get(event.product);
      if (!current || event.date > current.date) {
        latestByProduct.set(event.product, {
          date: event.date,
          oldPrice: event.old_price,
        });
      }
    }
    for (const [product, entry] of latestByProduct) {
      map.set(product, entry.oldPrice);
    }
    return map;
  }, [historyFeed, slug]);

  // Keyboard navigation: ArrowLeft/ArrowRight move between provinces.
  // Ignored while typing/composing, on interactive targets (controls and
  // chart points keep their own keys), with any modifier held (so browser
  // shortcuts like Cmd+Arrow still work), and while a modal dialog is open.
  useEffect(() => {
    if (!adjacent) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.shiftKey || !shouldHandleGlobalShortcut(e)) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      if (isInteractiveTarget(e.target)) return;
      if (e.key === PROVINCE_NAV_HINT.prevKey && adjacent?.prev) {
        navigate(`/provinsi/${adjacent.prev.slug}`);
      } else if (e.key === PROVINCE_NAV_HINT.nextKey && adjacent?.next) {
        navigate(`/provinsi/${adjacent.next.slug}`);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [adjacent, navigate]);

  // Warm the neighbouring province payloads so arrow-key travel is instant.
  // The store dedupes in-flight requests and hydrates from national data.
  const prevSlug = adjacent?.prev?.slug ?? null;
  const nextSlug = adjacent?.next?.slug ?? null;
  useEffect(() => {
    if (prevSlug && !provinces[prevSlug]) fetchProvince(prevSlug);
    if (nextSlug && !provinces[nextSlug]) fetchProvince(nextSlug);
  }, [prevSlug, nextSlug, provinces, fetchProvince]);

  useMetaTags({
    title: data?.province ?? undefined,
    description: data
      ? `Harga BBM di ${data.province} dari Pertamina`
      : undefined,
    path: slugValid && slug ? `/provinsi/${slug}` : undefined,
  });
  useJsonLd(
    data
      ? datasetSchema(data.province, slug ?? undefined, {
          locale,
          temporalCoverage: data.pertamina_updated_at ?? undefined,
        })
      : null
  );
  useJsonLd(
    data
      ? breadcrumbListSchema([
          { name: t("nav.prices"), path: FUELS_OVERVIEW_PATH },
          { name: t("provinceList.crumb"), path: "/provinsi" },
          { name: data.province },
        ])
      : null
  );

  const handleVisibilityRefresh = useCallback(() => {
    if (slugValid && slug) {
      fetchProvince(slug, true);
    }
  }, [slug, slugValid, fetchProvince]);

  useVisibilityRefresh(handleVisibilityRefresh);

  useEffect(() => {
    if (slugValid) {
      fetchProvince(slug);
    }
  }, [slug, slugValid, fetchProvince]);

  // Deep links land here without visiting /provinsi first. Load the index so
  // the pager and arrow navigation have a province list (M6). National and
  // the change feed power the card deltas; both are cache-first in the store.
  useEffect(() => {
    if (!index) {
      fetchIndex();
    }
  }, [index, fetchIndex]);

  useEffect(() => {
    fetchNational();
    fetchHistoryFeed();
  }, [fetchNational, fetchHistoryFeed]);

  useDataChangeAnnouncer(
    data ? `${data.province}-${data.synced_at}-${data.products.length}` : null,
    announceRef,
    data ? t("announce.provinceUpdated", { province: data.province }) : ""
  );

  // Invalid or missing slug — render 404 immediately without network request
  if (!slugValid) {
    return <ProvinceNotFound />;
  }

  // 404 error
  if (!loading && error && error.status === 404) {
    return <ProvinceNotFound />;
  }

  // Loading state
  if (loading && !data) {
    return (
      <div>
        <div className="mb-4 space-y-[7.5px]">
          <div className="h-4 w-52 rounded-md shimmer" />
          <div className="h-9 w-64 rounded-lg shimmer" />
          <div className="h-4 w-80 rounded-md shimmer" />
        </div>
        <SkeletonLoader count={9} />
      </div>
    );
  }

  // Error state
  if (error && !data) {
    return (
      <div>
        <PageHeader
          breadcrumbLabel={t("layout.breadcrumb")}
          crumbs={fuelsCrumbs(
            t,
            { label: t("provinceList.crumb"), to: "/provinsi" },
            { label: slug ?? "" }
          )}
          title={slug ?? ""}
          action={
            <ProvincePager adjacent={adjacent} total={provinceList.length} />
          }
        />
        <ErrorState
          message={error}
          onRetry={() => retry(requestKey)}
          disabled={retryDisabled}
        />
      </div>
    );
  }

  // Empty products
  if (data && data.products.length === 0) {
    return (
      <div>
        <PageHeader
          breadcrumbLabel={t("layout.breadcrumb")}
          crumbs={fuelsCrumbs(
            t,
            { label: t("provinceList.crumb"), to: "/provinsi" },
            { label: data.province }
          )}
          title={data.province}
          badges={[
            {
              label: t("detail.updated", {
                time: formatSyncTime(data.synced_at, undefined, locale),
              }),
              tone: "neutral",
            },
          ]}
          action={
            <ProvincePager adjacent={adjacent} total={provinceList.length} />
          }
        />
        <EmptyState message={t("detail.noData")} />
        <div ref={announceRef} aria-live="polite" className="sr-only" />
      </div>
    );
  }

  // Success state
  if (data) {
    const hasStaleData = error !== null;

    function handleRefresh() {
      if (slug) {
        fetchProvince(slug, true);
      }
    }

    const apiUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${import.meta.env.BASE_URL}v1/provinsi/${slug}.json`
        : `/v1/provinsi/${slug}.json`;

    const badges = [
      {
        label: t("detail.updated", {
          time: formatSyncTime(data.synced_at, undefined, locale),
        }),
        tone: "neutral" as const,
      },
      {
        label: t("detail.productCount", { count: data.products.length }),
        tone: "brand" as const,
      },
      ...(data.source_status
        ? [
            {
              label: t("matrix.sourcePill", {
                status: data.source_status,
              }),
              tone:
                data.source_status === "fresh"
                  ? ("success" as const)
                  : ("warn" as const),
              tooltip:
                data.source_status === "fresh"
                  ? t("freshness.fresh")
                  : t("freshness.fallback", {
                      time: formatSyncTime(
                        data.source_snapshot_at ?? data.synced_at,
                        undefined,
                        locale
                      ),
                    }),
            },
          ]
        : []),
      {
        label: t("detail.spbuLink"),
        tone: "neutral" as const,
        to: `/lokasi/spbu/${slug}`,
      },
      {
        label: t("location.globalSearchTitle"),
        tone: "neutral" as const,
        to: `/lokasi/cari?province=${encodeURIComponent(data.province)}`,
      },
    ];

    const actions = (
      <>
        <ShareButton
          title={t("share.title", { province: data.province })}
          text={t("share.text", { province: data.province })}
        />
        <RefreshButton
          onRefresh={handleRefresh}
          loading={loading}
          lastRefreshedAt={data.synced_at}
        />
        {slug && <BookmarkButton slug={slug} provinceName={data.province} />}
      </>
    );

    return (
      <div className="pb-16 sm:pb-1.5">
        <PageHeader
          breadcrumbLabel={t("layout.breadcrumb")}
          crumbs={fuelsCrumbs(
            t,
            { label: t("provinceList.crumb"), to: "/provinsi" },
            { label: data.province }
          )}
          title={data.province}
          lede={t("detail.lede", {
            count: data.products.length,
            province: data.province,
          })}
          badges={badges}
          action={
            <ProvincePager adjacent={adjacent} total={provinceList.length} />
          }
        />

        {/* Action bar: Share + Refresh + Bookmark + copy the raw API URL */}
        <div className="mb-3 flex flex-wrap items-center gap-0.5">
          {actions}
          <CopyButton text={apiUrl} label={t("common.copyApiUrl")} />
        </div>

        {data.source_status && (
          <div className="mb-3">
            <SourceStatusBanner
              status={data.source_status}
              sourceSnapshotAt={data.source_snapshot_at ?? data.synced_at}
            />
          </div>
        )}

        {adjacent && (adjacent.prev || adjacent.next) && (
          <p className="mb-3 flex flex-wrap items-center gap-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
            <kbd className="inline-flex min-h-[24px] items-center rounded-[6px] border border-stone-300 bg-stone-100 px-1 font-sans text-[12px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {PROVINCE_NAV_HINT.prevLabel}
            </kbd>
            <kbd className="inline-flex min-h-[24px] items-center rounded-[6px] border border-stone-300 bg-stone-100 px-1 font-sans text-[12px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {PROVINCE_NAV_HINT.nextLabel}
            </kbd>
            {t("detail.navHint")}
          </p>
        )}

        {hasStaleData && (
          <div className="mb-3">
            <StaleDataBanner
              visible={hasStaleData}
              onRetry={retryDisabled ? undefined : () => retry(requestKey)}
              syncedAt={data.synced_at}
            />
          </div>
        )}

        {!hasStaleData && (
          <div className="mb-3">
            <StaleTimeBanner syncedAt={data.synced_at} />
          </div>
        )}

        <PriceGrid
          products={data.products}
          previousPrices={previousPrices}
          nationalAverages={nationalAverages}
          chartHref="#price-history"
        />

        <div id="price-history" className="mt-3 scroll-mt-16">
          <Suspense
            fallback={
              <div
                className="h-[280px] w-full rounded-[14px] shimmer"
                aria-busy="true"
              />
            }
          >
            <PriceHistoryChart slug={slug as string} />
          </Suspense>
        </div>

        <NotePanel title={t("detail.noteTitle")} collapsible>
          <p>{t("detail.noteBody")}</p>
        </NotePanel>

        {/* Sticky mobile action bar: primary actions stay reachable with a
            thumb while the price list scrolls past. */}
        <div
          role="group"
          aria-label={t("detail.stickyActions")}
          className="sticky bottom-12 z-40 mt-4 sm:hidden"
        >
          <div className="flex items-center justify-center gap-2 rounded-full border border-stone-200 bg-stone-50/95 px-2 py-1.5 shadow-[0_8px_24px_-8px_rgba(28,25,23,0.35)] backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
            {actions}
            <CopyButton text={apiUrl} label={t("common.copyApiUrl")} />
          </div>
        </div>

        <div ref={announceRef} aria-live="polite" className="sr-only" />
      </div>
    );
  }

  return null;
}

interface ProvincePagerProps {
  adjacent?: {
    prev: { slug: string; name: string } | null;
    next: { slug: string; name: string } | null;
    index: number;
  } | null;
  total?: number;
}

function ProvincePager({ adjacent, total }: ProvincePagerProps) {
  const { t } = useTranslation();
  if (!adjacent || !total || total <= 0) return null;

  const buttonClass =
    "inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 px-1.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";

  return (
    <nav
      className="flex items-center gap-[3px]"
      aria-label={t("detail.breadcrumb")}
    >
      {adjacent.prev && (
        <Link
          to={`/provinsi/${adjacent.prev.slug}`}
          aria-label={t("nav.prevProvince", { name: adjacent.prev.name })}
          className={buttonClass}
        >
          <ChevronLeft size={14} aria-hidden="true" />
          <span className="hidden max-w-[9rem] truncate lg:inline">
            {adjacent.prev.name}
          </span>
        </Link>
      )}
      <span className="px-0.5 text-[11px] font-semibold tabular-nums text-stone-600 dark:text-stone-400">
        {t("nav.provinceCounter", {
          current: adjacent.index + 1,
          total,
        })}
      </span>
      {adjacent.next && (
        <Link
          to={`/provinsi/${adjacent.next.slug}`}
          aria-label={t("nav.nextProvince", { name: adjacent.next.name })}
          className={buttonClass}
        >
          <span className="hidden max-w-[9rem] truncate lg:inline">
            {adjacent.next.name}
          </span>
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
