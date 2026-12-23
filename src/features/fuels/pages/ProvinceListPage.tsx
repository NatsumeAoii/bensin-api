import { useEffect, useMemo, useRef, useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronRight, MapPin } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useBookmarkStore } from "@/features/personal/bookmarks/bookmark-store";
import { isValidSlug } from "@/utils/slug";
import { filterProvinces } from "@/features/search/search";
import { FALLBACK_REGION_KEY, getRegion, REGION_MAP } from "@/utils/regions";
import { formatSyncTime } from "@/utils/date";
import {
  useUrlState,
  stringField,
  enumField,
  type UrlStateField,
} from "@/hooks/use-url-state";
import { SearchFilter } from "@/components/shared/SearchFilter";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { RefreshButton } from "@/components/shared/RefreshButton";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import { BookmarkButton } from "@/features/personal/bookmarks/BookmarkButton";
import { BookmarkedSection } from "@/features/personal/bookmarks/BookmarkedSection";
import { SaveViewButton } from "@/features/personal/saved-views/SaveViewButton";
import { PageHeader } from "@/components/shared/PageHeader";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, websiteSchema } from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/hooks/use-visibility-refresh";
import { useDataChangeAnnouncer } from "@/hooks/use-data-change-announcer";
import { useTranslation } from "@/i18n";
import type { TranslationKey } from "@/i18n";
import type { IndexProvinceEntry } from "@/types/fuels/api";

const MAX_RETRY = 3;

const PROVINCE_SORTS = [
  "name",
  "products-desc",
  "products-asc",
  "updated-desc",
] as const;
type ProvinceSort = (typeof PROVINCE_SORTS)[number];

const sortLabelKey: Record<ProvinceSort, TranslationKey> = {
  name: "provinceList.sortName",
  "products-desc": "provinceList.sortProductsDesc",
  "products-asc": "provinceList.sortProductsAsc",
  "updated-desc": "provinceList.sortUpdatedDesc",
};

/** `group=region` groups the list by island; anything else is flat. */
const groupField: UrlStateField<string> = {
  defaultValue: "",
  parse: (raw) => (raw === "region" ? "region" : ""),
  serialize: (value) => value,
};

const listSpec = {
  q: stringField(""),
  sort: enumField(PROVINCE_SORTS, "name"),
  group: groupField,
};

type RegionBucket = { key: string; name: string; items: IndexProvinceEntry[] };

/**
 * Province index — every province as a flat prototype-style row with search,
 * bookmarks, source freshness, and links into each province detail page.
 * Query, sort, and grouping live in the URL (`?q=&sort=&group=region`) so a
 * reload or shared link restores the exact view.
 * Route: /provinsi
 */
export default function ProvinceListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [{ q: searchQuery, sort, group }, setUrlState] = useUrlState(listSpec);
  const grouped = group === "region";
  const { t, locale } = useTranslation();

  const index = useFuelStore((state) => state.index);
  const indexLoading = useFuelStore((state) => state.indexLoading);
  const indexError = useFuelStore((state) => state.indexError);
  const retryCount = useFuelStore((state) => state.retryCount);
  const fetchIndex = useFuelStore((state) => state.fetchIndex);
  const retry = useFuelStore((state) => state.retry);
  const mergeBookmarks = useBookmarkStore((s) => s.mergeBookmarks);
  const bookmarks = useBookmarkStore((s) => s.bookmarks);

  useMetaTags({
    title: t("provinceList.title"),
    description: t("provinceList.lede"),
    path: "/provinsi",
  });
  useJsonLd(websiteSchema(locale));

  const announceRef = useRef<HTMLDivElement>(null);
  const bookmarkMergeDone = useRef(false);

  const handleVisibilityRefresh = useCallback(() => {
    fetchIndex(true);
  }, [fetchIndex]);

  useVisibilityRefresh(handleVisibilityRefresh);

  useEffect(() => {
    fetchIndex();
  }, [fetchIndex]);

  // URL bookmark merge: read ?bookmarks= once, then strip it with replace so
  // Back does not re-merge and other params (q/sort/group) survive intact.
  useEffect(() => {
    if (bookmarkMergeDone.current) return;
    const param = searchParams.get("bookmarks");
    if (!param) return;
    bookmarkMergeDone.current = true;
    const slugs = param
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && isValidSlug(s));
    if (slugs.length > 0) {
      mergeBookmarks(slugs);
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("bookmarks");
        return next;
      },
      { replace: true }
    );
    // Run once on mount; the captured params object is the mount-time snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const sortedProvinces = useMemo(() => {
    const byName = (a: IndexProvinceEntry, b: IndexProvinceEntry) =>
      a.name.localeCompare(b.name, locale);
    const list = [...provinces];
    switch (sort) {
      case "products-desc":
        list.sort(
          (a, b) => b.products_count - a.products_count || byName(a, b)
        );
        break;
      case "products-asc":
        list.sort(
          (a, b) => a.products_count - b.products_count || byName(a, b)
        );
        break;
      case "updated-desc":
        list.sort(
          (a, b) =>
            Date.parse(b.synced_at) - Date.parse(a.synced_at) || byName(a, b)
        );
        break;
      default:
        list.sort(byName);
        break;
    }
    return list;
  }, [provinces, sort, locale]);

  const filteredProvinces = filterProvinces(sortedProvinces, searchQuery);

  const regionBuckets = useMemo<RegionBucket[]>(() => {
    if (!grouped) return [];
    const buckets = new Map<string, RegionBucket>();
    for (const key of Object.keys(REGION_MAP)) {
      buckets.set(key, {
        key,
        name: t(REGION_MAP[key].labelKey),
        items: [],
      });
    }
    buckets.set(FALLBACK_REGION_KEY, {
      key: FALLBACK_REGION_KEY,
      name: t("region.other"),
      items: [],
    });
    for (const province of filteredProvinces) {
      const key = getRegion(province.slug) ?? FALLBACK_REGION_KEY;
      buckets.get(key)?.items.push(province);
    }
    return [...buckets.values()].filter((bucket) => bucket.items.length > 0);
  }, [grouped, filteredProvinces, t]);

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
    setUrlState({ q: "" });
  }

  function handleRefresh() {
    fetchIndex(true);
  }

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={fuelsCrumbs(t, { label: t("provinceList.crumb") })}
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
                    time: formatSyncTime(index.synced_at, undefined, locale),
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
                        tooltip:
                          index.source_status === "fresh"
                            ? t("freshness.fresh")
                            : t("freshness.fallback", {
                                time: formatSyncTime(
                                  index.source_snapshot_at ?? index.synced_at
                                ),
                              }),
                      },
                    ]
                  : []),
              ]
            : undefined
        }
        action={
          <RefreshButton
            onRefresh={handleRefresh}
            loading={indexLoading}
            lastRefreshedAt={index?.synced_at}
          />
        }
      />

      <div
        ref={announceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      {index && (
        <div className="mb-3">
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

          <div className="mb-2.5">
            <SaveViewButton />
          </div>

          <div className="mb-2.5 flex flex-wrap items-center gap-0.5">
            <div className="min-w-[220px] flex-1">
              <SearchFilter
                value={searchQuery}
                onChange={(value) => setUrlState({ q: value })}
                placeholder={t("search.placeholder")}
                label={t("search.label")}
              />
            </div>
            <label className="inline-flex min-h-[44px] items-center gap-0.5 text-[12.5px] font-semibold text-stone-600 dark:text-stone-300">
              {t("provinceList.sortLabel")}
              <select
                value={sort}
                onChange={(e) =>
                  setUrlState({ sort: e.target.value as ProvinceSort })
                }
                className="min-h-[44px] rounded-[9px] border border-stone-200 bg-stone-50 px-1.5 py-1.5 text-[12.5px] font-semibold text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              >
                {PROVINCE_SORTS.map((value) => (
                  <option key={value} value={value}>
                    {t(sortLabelKey[value])}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              aria-pressed={grouped}
              onClick={() => setUrlState({ group: grouped ? "" : "region" })}
              className={`inline-flex min-h-[44px] items-center rounded-full px-2.5 py-1 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                grouped
                  ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                  : "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
              }`}
            >
              {t("provinceList.groupRegion")}
            </button>
          </div>

          <p
            aria-live="polite"
            className="mb-2 text-[12.5px] text-stone-500 dark:text-stone-400"
          >
            {t("provinceList.resultCount", {
              shown: filteredProvinces.length,
              total: provinces.length,
            })}
          </p>

          {filteredProvinces.length === 0 ? (
            <EmptyState
              message={t("search.noResults")}
              action={{
                label: t("search.clearFilter"),
                onClick: handleClearFilter,
              }}
            />
          ) : grouped ? (
            <div className="space-y-[12px]">
              {regionBuckets.map((bucket) => (
                <section
                  key={bucket.key}
                  aria-labelledby={`region-${bucket.key}`}
                >
                  <h2
                    id={`region-${bucket.key}`}
                    className="mb-1.5 flex items-center gap-0.5 text-[13px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:text-stone-300"
                  >
                    {bucket.name}
                    <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                      {bucket.items.length}
                    </span>
                  </h2>
                  <ul className="grid gap-[6px]">
                    {bucket.items.map((province) => (
                      <ProvinceListRow
                        key={province.slug}
                        province={province}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <ul className="grid gap-[6px]">
              {filteredProvinces.map((province) => (
                <ProvinceListRow key={province.slug} province={province} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function ProvinceListRow({ province }: { province: IndexProvinceEntry }) {
  const { t, locale } = useTranslation();
  return (
    <li className="flex items-center gap-[3px] rounded-[9px] border border-stone-200 bg-stone-50 py-0.5 pl-2.5 pr-0.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:border-orange-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none dark:hover:border-orange-800">
      <Link
        to={`/provinsi/${province.slug}`}
        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-[7.5px] rounded-[7px] py-1 pr-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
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
            · {formatSyncTime(province.synced_at, undefined, locale)}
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
      <BookmarkButton slug={province.slug} provinceName={province.name} />
    </li>
  );
}

function ProvinceListSkeleton() {
  const { t } = useTranslation();
  return (
    <div aria-busy="true" aria-label={t("loading.provinceList")}>
      <div className="mb-2.5 h-12 w-full rounded-xl shimmer" />
      <div className="grid gap-[6px]">
        {Array.from({ length: 12 }, (_, index) => (
          <div
            key={index}
            className="flex h-[62px] items-center gap-[7.5px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="h-9 w-9 rounded-[9px] shimmer" />
            <div className="h-4 w-40 rounded-md shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
