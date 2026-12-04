import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronRight, MapPin } from "lucide-react";
import { useFuelStore } from "@/stores/fuel-store";
import { useBookmarkStore } from "@/stores/bookmark-store";
import { isValidSlug } from "@/utils/slug";
import { filterProvinces } from "@/utils/search";
import { SearchFilter } from "@/components/SearchFilter";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { RefreshButton } from "@/components/RefreshButton";
import { StaleTimeBanner } from "@/components/StaleTimeBanner";
import { BookmarkButton } from "@/components/BookmarkButton";
import { BookmarkedSection } from "@/components/BookmarkedSection";
import { PageHeader } from "@/components/PageHeader";
import { formatSyncTime } from "@/utils/date";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, websiteSchema } from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/utils/use-visibility-refresh";
import { useDataChangeAnnouncer } from "@/utils/use-data-change-announcer";
import { useTranslation } from "@/i18n";
import type { IndexProvinceEntry } from "@/types/api";

const MAX_RETRY = 3;

/**
 * Province index — every province as a flat prototype-style row with search,
 * bookmarks, source freshness, and links into each province detail page.
 * Route: /provinsi
 */
export default function ProvinceListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const { t } = useTranslation();

  const index = useFuelStore((state) => state.index);
  const indexLoading = useFuelStore((state) => state.indexLoading);
  const indexError = useFuelStore((state) => state.indexError);
  const retryCount = useFuelStore((state) => state.retryCount);
  const fetchIndex = useFuelStore((state) => state.fetchIndex);
  const retry = useFuelStore((state) => state.retry);
  const mergeBookmarks = useBookmarkStore((s) => s.mergeBookmarks);
  const bookmarks = useBookmarkStore((s) => s.bookmarks);

  useDocumentTitle(t("provinceList.title"));
  useCanonicalUrl("/provinsi");
  useMetaTags({
    title: t("provinceList.title"),
    description: t("provinceList.lede"),
  });
  useJsonLd(websiteSchema());

  const announceRef = useRef<HTMLDivElement>(null);

  const handleVisibilityRefresh = useCallback(() => {
    fetchIndex(true);
  }, [fetchIndex]);

  useVisibilityRefresh(handleVisibilityRefresh);

  useEffect(() => {
    fetchIndex();
  }, [fetchIndex]);

  // URL bookmark merge: read ?bookmarks= on mount
  useEffect(() => {
    const param = searchParams.get("bookmarks");
    if (!param) return;
    const slugs = param
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && isValidSlug(s));
    if (slugs.length > 0) {
      mergeBookmarks(slugs);
    }
    searchParams.delete("bookmarks");
    setSearchParams(searchParams, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const provinces: IndexProvinceEntry[] = useMemo(
    () => (index ? Object.values(index.provinsi) : []),
    [index]
  );

  const provinceNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of provinces) {
      map[p.slug] = p.name;
    }
    return map;
  }, [provinces]);

  const sortedProvinces = useMemo(
    () => [...provinces].sort((a, b) => a.name.localeCompare(b.name, "id")),
    [provinces]
  );

  const filteredProvinces = filterProvinces(sortedProvinces, searchQuery);

  useDataChangeAnnouncer(
    index ? `${provinces.length}-${index.synced_at}` : null,
    announceRef,
    t("stats.provinces", { count: provinces.length })
  );

  const retryDisabled = (retryCount["index"] ?? 0) >= MAX_RETRY;

  function handleRetry() {
    retry("index");
  }

  function handleClearFilter() {
    setSearchQuery("");
  }

  function handleRefresh() {
    fetchIndex(true);
  }

  return (
    <div className="pb-2">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={[
          { label: t("nav.overview"), to: "/" },
          { label: t("provinceList.crumb") },
        ]}
        title={t("provinceList.title")}
        lede={t("provinceList.lede")}
        badges={
          index && !indexLoading
            ? [
                {
                  label: t("stats.provinces", { count: provinces.length }),
                  tone: "brand" as const,
                },
                {
                  label: t("provinceList.updatedPill", {
                    time: formatSyncTime(index.synced_at),
                  }),
                  tone: "neutral" as const,
                },
                ...(index.source_status
                  ? [
                      {
                        label: t("matrix.sourcePill", {
                          status: index.source_status,
                        }),
                        tone:
                          index.source_status === "fresh"
                            ? ("success" as const)
                            : ("warn" as const),
                      },
                    ]
                  : []),
              ]
            : undefined
        }
        action={
          <RefreshButton onRefresh={handleRefresh} loading={indexLoading} />
        }
      />

      <div
        ref={announceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      {index && (
        <div className="mb-5">
          <StaleTimeBanner syncedAt={index.synced_at} />
        </div>
      )}

      {indexLoading && !index && <ProvinceListSkeleton />}

      {!indexLoading && indexError && (
        <ErrorState
          message={indexError}
          onRetry={handleRetry}
          disabled={retryDisabled}
        />
      )}

      {!indexLoading && !indexError && provinces.length > 0 && (
        <>
          {bookmarks.length > 0 && (
            <BookmarkedSection provinceNames={provinceNames} />
          )}

          <div className="mb-4">
            <SearchFilter
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder={t("search.placeholder")}
              label={t("search.label")}
            />
          </div>

          {filteredProvinces.length === 0 ? (
            <EmptyState
              message={t("search.noResults")}
              action={{
                label: t("search.clearFilter"),
                onClick: handleClearFilter,
              }}
            />
          ) : (
            <ul className="grid gap-2.5" role="list">
              {filteredProvinces.map((province) => (
                <li
                  key={province.slug}
                  className="flex items-center gap-1 rounded-[9px] border border-stone-200 bg-stone-50 py-1 pl-3.5 pr-1 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:border-orange-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none dark:hover:border-orange-800"
                >
                  <Link
                    to={`/provinsi/${province.slug}`}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-[7px] py-1.5 pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                    aria-label={`${province.name}, ${province.products_count} ${t("detail.productCount", { count: province.products_count })}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                      <MapPin size={16} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-stone-800 dark:text-stone-200">
                        {province.name}
                      </span>
                      <span className="block text-xs text-stone-500 dark:text-stone-400">
                        {t("detail.productCount", {
                          count: province.products_count,
                        })}{" "}
                        · {formatSyncTime(province.synced_at)}
                      </span>
                    </span>
                    <span className="shrink-0 text-[15px] font-bold tabular-nums text-orange-700 dark:text-orange-400">
                      {province.products_count}
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-stone-300 dark:text-stone-600"
                      aria-hidden="true"
                    />
                  </Link>
                  <BookmarkButton slug={province.slug} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function ProvinceListSkeleton() {
  const { t } = useTranslation();
  return (
    <div aria-busy="true" aria-label={t("loading.provinceList")}>
      <div className="mb-4 h-12 w-full rounded-xl shimmer" />
      <div className="grid gap-2.5">
        {Array.from({ length: 12 }, (_, index) => (
          <div
            key={index}
            className="flex h-[62px] items-center gap-3 rounded-[9px] border border-stone-200 bg-stone-50 px-3.5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="h-9 w-9 rounded-[9px] shimmer" />
            <div className="h-4 w-40 rounded-md shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
