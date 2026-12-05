import { useEffect, useRef, useCallback, useMemo, lazy, Suspense } from "react";
import { Link, useParams, useNavigate } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useFuelStore } from "@/stores/fuel-store";
import { formatSyncTime } from "@/utils/date";
import { isInteractiveTarget } from "@/utils/keyboard";
import { isValidSlug } from "@/utils/slug";
import { getAdjacentSlugs } from "@/utils/province-nav";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, datasetSchema } from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/utils/use-visibility-refresh";
import { useDataChangeAnnouncer } from "@/utils/use-data-change-announcer";
import { PriceGrid } from "@/components/PriceGrid";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import { StaleTimeBanner } from "@/components/StaleTimeBanner";
import { ProvinceNotFound } from "@/components/ProvinceNotFound";
import { ShareButton } from "@/components/ShareButton";
import { RefreshButton } from "@/components/RefreshButton";
import { BookmarkButton } from "@/components/BookmarkButton";
import { NotePanel } from "@/components/NotePanel";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/i18n";

// Lazy-loaded so the SVG chart code stays out of the initial bundle and only
// loads when a user actually opens a province detail page.
const PriceHistoryChart = lazy(() =>
  import("@/components/PriceHistoryChart").then((m) => ({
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
  const { t } = useTranslation();
  const {
    index,
    provinces,
    provinceLoading,
    provinceError,
    retryCount,
    fetchProvince,
    fetchIndex,
    retry,
  } = useFuelStore();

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

  // Keyboard navigation: ArrowLeft/ArrowRight cycle provinces. Ignore
  // interactive targets so controls and chart points keep their own keys.
  useEffect(() => {
    if (!adjacent) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (isInteractiveTarget(e.target)) return;
      if (e.key === "ArrowLeft" && adjacent?.prev) {
        navigate(`/provinsi/${adjacent.prev.slug}`);
      } else if (e.key === "ArrowRight" && adjacent?.next) {
        navigate(`/provinsi/${adjacent.next.slug}`);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [adjacent, navigate]);

  useDocumentTitle(data ? data.province : null);
  useCanonicalUrl(slugValid && slug ? `/provinsi/${slug}` : null);
  useMetaTags({
    title: data?.province ?? undefined,
    description: data
      ? `Harga BBM di ${data.province} dari Pertamina`
      : undefined,
  });
  useJsonLd(data ? datasetSchema(data.province) : null);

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
  // the pager and arrow navigation have a province list (M6).
  useEffect(() => {
    if (!index) {
      fetchIndex();
    }
  }, [index, fetchIndex]);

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
        <div className="mb-6 space-y-3">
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
          crumbs={[
            { label: t("nav.overview"), to: "/" },
            { label: t("nav.prices"), to: "/harga" },
            { label: slug ?? "" },
          ]}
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
          crumbs={[
            { label: t("nav.overview"), to: "/" },
            { label: t("nav.prices"), to: "/harga" },
            { label: data.province },
          ]}
          title={data.province}
          badges={[
            {
              label: t("detail.updated", {
                time: formatSyncTime(data.synced_at),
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

    const badges = [
      {
        label: t("detail.updated", {
          time: formatSyncTime(data.synced_at),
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
            },
          ]
        : []),
      {
        label: t("detail.spbuLink"),
        tone: "neutral" as const,
        to: `/lokasi/spbu/${slug}`,
      },
    ];

    return (
      <div>
        <PageHeader
          breadcrumbLabel={t("layout.breadcrumb")}
          crumbs={[
            { label: t("nav.overview"), to: "/" },
            { label: t("nav.prices"), to: "/harga" },
            { label: data.province },
          ]}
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

        {/* Action bar: Share + Refresh + Bookmark */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <ShareButton
            title={t("share.title", { province: data.province })}
            text={t("share.text", { province: data.province })}
          />
          <RefreshButton onRefresh={handleRefresh} loading={loading} />
          {slug && <BookmarkButton slug={slug} />}
        </div>

        {hasStaleData && (
          <div className="mb-5">
            <StaleDataBanner
              visible={hasStaleData}
              onRetry={retryDisabled ? undefined : () => retry(requestKey)}
            />
          </div>
        )}

        {!hasStaleData && (
          <div className="mb-5">
            <StaleTimeBanner syncedAt={data.synced_at} />
          </div>
        )}

        <PriceGrid products={data.products} />

        <div className="mt-7">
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

        <NotePanel title={t("detail.noteTitle")}>
          <p>{t("detail.noteBody")}</p>
        </NotePanel>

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
    "inline-flex min-h-[36px] items-center gap-1 rounded-full border border-stone-200 px-2.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";

  return (
    <nav
      className="flex items-center gap-1.5"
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
      <span className="px-0.5 text-[11px] font-semibold tabular-nums text-stone-400 dark:text-stone-500">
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
