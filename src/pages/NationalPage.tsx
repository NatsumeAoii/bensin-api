import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowUpDown, Layers, TrendingUp, TrendingDown } from "lucide-react";
import { useFuelStore } from "@/stores/fuel-store";
import { sortByPrice } from "@/utils/sort";
import { groupByRegion, REGION_MAP } from "@/utils/regions";
import { extractDistinctProducts, sortProductNames } from "@/utils/products";
import { formatPrice, formatRupiah } from "@/utils/format";
import { formatSyncTime } from "@/utils/date";
import { filterByName } from "@/utils/search";
import { SearchFilter } from "@/components/SearchFilter";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { RefreshButton } from "@/components/RefreshButton";
import { StaleTimeBanner } from "@/components/StaleTimeBanner";
import { RegionGroup } from "@/components/RegionGroup";
import { PageHeader } from "@/components/PageHeader";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/utils/use-visibility-refresh";
import { useDataChangeAnnouncer } from "@/utils/use-data-change-announcer";
import { useTranslation } from "@/i18n";
import { exportToCsv } from "@/utils/csv-export";
import { ShareButton } from "@/components/ShareButton";
import {
  buildComparisonQuery,
  calculateComparison,
  MAX_COMPARISON_PROVINCES,
  parseComparisonSlugs,
} from "@/utils/comparison";

/**
 * National Page — displays fuel price comparison across all provinces.
 * Features a product selector with colored pills and a ranked province list.
 */
export default function NationalPage() {
  const { t } = useTranslation();
  const {
    national,
    nationalLoading,
    nationalError,
    retryCount,
    fetchNational,
    retry,
  } = useFuelStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const announceRef = useRef<HTMLDivElement>(null);

  const urlSort = searchParams.get("sort") === "desc" ? "desc" : "asc";
  const urlAvailability = searchParams.get("availability");
  const urlAvailabilityFilter: "all" | "available" | "unavailable" =
    urlAvailability === "available" || urlAvailability === "unavailable"
      ? urlAvailability
      : "all";
  const urlGroupByIsland = searchParams.get("group") === "region";

  useDocumentTitle(t("national.title"));
  useCanonicalUrl("/nasional");
  useMetaTags({
    title: t("national.title"),
    description: "Perbandingan harga BBM seluruh provinsi di Indonesia",
  });
  useJsonLd(webPageSchema(t("national.title")));

  const handleVisibilityRefresh = useCallback(() => {
    fetchNational(true);
  }, [fetchNational]);

  useVisibilityRefresh(handleVisibilityRefresh);

  useEffect(() => {
    fetchNational();
  }, [fetchNational]);

  const productNames = useMemo(() => {
    if (!national) return [];
    return sortProductNames(extractDistinctProducts(national.provinces));
  }, [national]);

  // Derive the effective selected product — no effect needed
  const requestedProduct = searchParams.get("product");
  const effectiveProduct =
    (requestedProduct && productNames.includes(requestedProduct)
      ? requestedProduct
      : productNames[0]) || "";
  const selectedSlugs = useMemo(
    () =>
      parseComparisonSlugs(
        searchParams.get("provinces"),
        new Set(
          national?.provinces.map((province) => province.province_slug) ?? []
        )
      ),
    [searchParams, national]
  );

  const comparison = useMemo(
    () =>
      calculateComparison(
        (national?.provinces ?? []).filter((province) =>
          selectedSlugs.includes(province.province_slug)
        ),
        effectiveProduct
      ),
    [national, selectedSlugs, effectiveProduct]
  );

  function updateComparison(
    nextSlugs: string[],
    nextProduct = effectiveProduct
  ) {
    const bounded = [...new Set(nextSlugs)].slice(0, MAX_COMPARISON_PROVINCES);
    setSearchParams(
      buildComparisonQuery(
        nextProduct,
        bounded,
        urlSort,
        urlAvailabilityFilter,
        urlGroupByIsland
      ),
      { replace: true }
    );
  }

  function handleToggleSort() {
    const next = urlSort === "asc" ? "desc" : "asc";
    if (next === "desc") {
      setSearchParams(
        (p) => {
          p.set("sort", "desc");
          return p;
        },
        { replace: true }
      );
    } else {
      setSearchParams(
        (p) => {
          p.delete("sort");
          return p;
        },
        { replace: true }
      );
    }
  }

  function handleProductChange(product: string) {
    setSearchParams(
      buildComparisonQuery(
        product,
        selectedSlugs,
        urlSort,
        urlAvailabilityFilter,
        urlGroupByIsland
      ),
      { replace: true }
    );
  }

  const sortedProvinces = useMemo(() => {
    if (!national || !effectiveProduct) return [];
    return sortByPrice(national.provinces, effectiveProduct, urlSort);
  }, [national, effectiveProduct, urlSort]);

  // Availability filter
  const availabilityFiltered = (() => {
    if (urlAvailabilityFilter === "all") return sortedProvinces;
    return sortedProvinces.filter((p) => {
      const found = p.products.find((pr) => pr.product === effectiveProduct);
      if (!found) return urlAvailabilityFilter === "unavailable";
      return urlAvailabilityFilter === "available"
        ? found.availability === "available"
        : found.availability !== "available";
    });
  })();

  const filteredProvinces = filterByName(
    availabilityFiltered,
    (p) => p.province,
    searchQuery
  );

  // Availability counts
  const availabilityCounts = useMemo(() => {
    let available = 0;
    let unavailable = 0;
    for (const p of sortedProvinces) {
      const found = p.products.find((pr) => pr.product === effectiveProduct);
      if (found?.availability === "available") available++;
      else unavailable++;
    }
    return { all: sortedProvinces.length, available, unavailable };
  }, [sortedProvinces, effectiveProduct]);

  // Single pass over the filtered list builds the per-province price lookup
  // and the lowest/highest extremes used for ranking highlights.
  const { priceMap, lowestPrice, highestPrice, averagePrice } = useMemo(() => {
    const map = new Map<string, number | null>();
    let lowest: number | null = null;
    let highest: number | null = null;
    let sum = 0;
    let count = 0;
    for (const province of filteredProvinces) {
      const found = province.products.find(
        (prod) => prod.product === effectiveProduct
      );
      const price = found?.price_rupiah ?? null;
      map.set(province.province_slug, price);
      if (price !== null) {
        if (lowest === null || price < lowest) lowest = price;
        if (highest === null || price > highest) highest = price;
        sum += price;
        count++;
      }
    }
    const avg = count > 0 ? Math.round(sum / count) : null;
    return {
      priceMap: map,
      lowestPrice: lowest,
      highestPrice: highest,
      averagePrice: avg,
    };
  }, [filteredProvinces, effectiveProduct]);

  useDataChangeAnnouncer(
    national
      ? `${national.provinces.length}-${national.pertamina_updated_at}`
      : null,
    announceRef,
    national
      ? t("announce.nationalUpdated", { count: national.provinces.length })
      : ""
  );

  // Loading state
  if (nationalLoading && !national) {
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
  if (nationalError && !national) {
    return (
      <div>
        <NationalHeader />
        <ErrorState
          message={nationalError}
          onRetry={() => retry("national")}
          disabled={(retryCount["national"] ?? 0) >= 3}
        />
      </div>
    );
  }

  if (!national) return null;

  function handleRefresh() {
    fetchNational(true);
  }

  return (
    <div className="pb-2">
      <NationalHeader
        provinceCount={national.provinces.length}
        syncedAt={national.synced_at}
        sourceStatus={national.source_status}
        onRefresh={handleRefresh}
        loading={nationalLoading}
      />

      <div className="mb-5">
        <StaleTimeBanner syncedAt={national.synced_at} />
      </div>

      {/* Product selector pills */}
      <nav aria-label={t("national.selectProduct")} className="mb-4">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("national.products")}
        >
          {productNames.map((name) => {
            const isActive = effectiveProduct === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => handleProductChange(name)}
                aria-pressed={isActive}
                className={`inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                    : "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sort + Region controls */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggleSort}
          aria-label={
            urlSort === "asc" ? t("national.sortDesc") : t("national.sortAsc")
          }
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
        >
          <ArrowUpDown size={13} aria-hidden="true" />
          {urlSort === "asc" ? "↑" : "↓"}
        </button>
        <button
          type="button"
          onClick={() =>
            setSearchParams(
              buildComparisonQuery(
                effectiveProduct,
                selectedSlugs,
                urlSort,
                urlAvailabilityFilter,
                !urlGroupByIsland
              ),
              { replace: true }
            )
          }
          aria-pressed={urlGroupByIsland}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
            urlGroupByIsland
              ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
              : "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
          }`}
        >
          <Layers size={13} aria-hidden="true" />
          {t("national.groupByRegion")}
        </button>
      </div>

      <section
        className="rounded-[14px] border border-stone-200 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
        aria-labelledby="comparison-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="comparison-title"
              className="text-base font-bold text-stone-900 dark:text-white"
            >
              {t("national.compareTitle")}
            </h2>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              {t("national.compareCount", {
                count: selectedSlugs.length,
                max: MAX_COMPARISON_PROVINCES,
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ShareButton
              title={t("national.compareTitle")}
              text={t("national.compareShareText")}
            />
            <button
              type="button"
              disabled={!selectedSlugs.length}
              onClick={() =>
                exportToCsv(
                  "bensin-comparison.csv",
                  [
                    t("national.csvProvince"),
                    t("national.csvPrice"),
                    t("national.csvDifference"),
                    t("national.csvPercent"),
                  ],
                  comparison.rows.map((row) => [
                    row.province.province,
                    row.price === null
                      ? t("price.unavailableLabel")
                      : row.price,
                    row.differenceFromAverage ?? "",
                    row.differencePercent === null
                      ? ""
                      : `${row.differencePercent}%`,
                  ])
                )
              }
              className="min-h-[36px] rounded-full border border-stone-200 bg-stone-50 px-3 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
            >
              {t("national.exportComparison")}
            </button>
            <button
              type="button"
              disabled={!selectedSlugs.length}
              onClick={() => updateComparison([])}
              className="min-h-[36px] rounded-full border border-stone-200 bg-stone-50 px-3 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
            >
              {t("national.clearComparison")}
            </button>
          </div>
        </div>
        {selectedSlugs.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["minimum", comparison.summary.minimum],
              ["maximum", comparison.summary.maximum],
              ["average", comparison.summary.average],
              ["spread", comparison.summary.spread],
            ].map(([key, value]) => (
              <div
                key={key}
                className="rounded-[9px] border border-stone-200 bg-stone-100/70 p-2.5 dark:border-stone-700 dark:bg-stone-800/60"
              >
                <div className="text-[10.5px] font-bold uppercase tracking-[0.045em] text-stone-500 dark:text-stone-400">
                  {t(`national.${key}` as never)}
                </div>
                <div className="mt-1 text-[13.5px] font-bold tabular-nums text-stone-900 dark:text-white">
                  {value === null
                    ? t("price.unavailableLabel")
                    : formatRupiah(value as number)}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
          {filteredProvinces.map((province) => {
            const checked = selectedSlugs.includes(province.province_slug);
            return (
              <label
                key={province.province_slug}
                className="flex min-h-[36px] items-center gap-2 rounded-[9px] border border-stone-200 bg-white/70 px-3 text-[13px] text-stone-700 dark:border-stone-700 dark:bg-stone-900/60 dark:text-stone-200"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={
                    !checked && selectedSlugs.length >= MAX_COMPARISON_PROVINCES
                  }
                  onChange={() =>
                    updateComparison(
                      checked
                        ? selectedSlugs.filter(
                            (slug) => slug !== province.province_slug
                          )
                        : [...selectedSlugs, province.province_slug]
                    )
                  }
                />
                {province.province}
              </label>
            );
          })}
        </div>
      </section>

      {/* Price stats bar */}
      {(lowestPrice !== null || averagePrice !== null) && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {lowestPrice !== null && (
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 dark:bg-emerald-950/30">
              <TrendingDown
                size={13}
                className="text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                {t("national.cheapestPrice", {
                  price: formatPrice(lowestPrice, t("price.unavailableLabel")),
                })}
              </span>
            </div>
          )}
          {averagePrice !== null && (
            <div className="flex items-center gap-1.5 rounded-full border border-dashed border-stone-300 px-3 py-1.5 dark:border-stone-600">
              <span className="text-[12px] font-semibold text-stone-600 dark:text-stone-400">
                {t("national.averagePrice", {
                  price: formatRupiah(averagePrice),
                })}
              </span>
            </div>
          )}
          {highestPrice !== null && (
            <div className="flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 dark:bg-red-950/30">
              <TrendingUp
                size={13}
                className="text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <span className="text-[12px] font-semibold text-red-700 dark:text-red-300">
                {t("national.mostExpensivePrice", {
                  price: formatPrice(highestPrice, t("price.unavailableLabel")),
                })}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Availability filter pills */}
      <div
        className="mt-4 flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter ketersediaan"
      >
        {[
          {
            key: "all" as const,
            label: t("national.filterAll"),
            count: availabilityCounts.all,
          },
          {
            key: "available" as const,
            label: t("national.filterAvailable"),
            count: availabilityCounts.available,
          },
          {
            key: "unavailable" as const,
            label: t("national.filterUnavailable"),
            count: availabilityCounts.unavailable,
          },
        ].map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() =>
              setSearchParams(
                buildComparisonQuery(
                  effectiveProduct,
                  selectedSlugs,
                  urlSort,
                  opt.key,
                  urlGroupByIsland
                ),
                { replace: true }
              )
            }
            aria-pressed={urlAvailabilityFilter === opt.key}
            className={`inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
              urlAvailabilityFilter === opt.key
                ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                : "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
            }`}
          >
            {opt.label}
            <span className="ml-1.5 rounded-full bg-stone-200/60 px-1.5 py-0.5 text-[10px] font-bold dark:bg-stone-700/60">
              {opt.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search filter */}
      <div className="mt-4">
        <SearchFilter
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t("search.placeholder")}
          label={t("search.label")}
        />
      </div>

      {/* Aria-live region */}
      <div
        ref={announceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      {/* Province ranking list */}
      <section
        className="mt-5"
        aria-label={t("national.pricePerProvince", {
          product: effectiveProduct,
        })}
      >
        {effectiveProduct && (
          <h2 className="mb-3 text-[19px] font-bold tracking-tight text-stone-900 dark:text-white">
            {t("national.pricePerProvince", { product: effectiveProduct })}
          </h2>
        )}
        {filteredProvinces.length === 0 ? (
          <EmptyState
            message={t("search.noResults")}
            action={{
              label: t("search.clearFilter"),
              onClick: () => setSearchQuery(""),
            }}
          />
        ) : urlGroupByIsland ? (
          <div className="space-y-2.5">
            {(() => {
              const groups = groupByRegion(filteredProvinces);
              const regionEntries = [...groups.entries()].map(
                ([key, provinces]) => {
                  const region = REGION_MAP[key];
                  const prices: number[] = [];
                  for (const p of provinces) {
                    const found = p.products.find(
                      (pr) => pr.product === effectiveProduct
                    );
                    if (found?.price_rupiah != null)
                      prices.push(found.price_rupiah);
                  }
                  const avg =
                    prices.length > 0
                      ? prices.reduce((a, b) => a + b, 0) / prices.length
                      : Infinity;
                  return { key, region, provinces, avg };
                }
              );
              regionEntries.sort((a, b) => a.avg - b.avg);
              return regionEntries.map(({ key, region, provinces }) => (
                <div
                  key={key}
                  className="overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
                >
                  <RegionGroup
                    name={region.name}
                    provinces={provinces}
                    product={effectiveProduct}
                    lowestPrice={lowestPrice}
                    highestPrice={highestPrice}
                  />
                </div>
              ));
            })()}
          </div>
        ) : (
          <div className="overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {filteredProvinces.map((province, index) => {
                const price = priceMap.get(province.province_slug) ?? null;
                const isLowest = price === lowestPrice && price !== null;
                const isHighest = price === highestPrice && price !== null;

                return (
                  <li key={province.province_slug}>
                    <Link
                      to={`/provinsi/${province.province_slug}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-orange-50/60 dark:hover:bg-orange-950/20"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {/* Rank number */}
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-stone-100 text-[11px] font-bold tabular-nums text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                          {index + 1}
                        </span>
                        <span className="truncate text-[13.5px] font-semibold text-stone-800 dark:text-stone-200">
                          {province.province}
                        </span>
                      </div>
                      <span className="flex shrink-0 items-center gap-2">
                        {/* Text marker so cheapest/priciest is not conveyed by
                            color alone (accessibility). */}
                        {isLowest && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            {t("national.cheapest")}
                          </span>
                        )}
                        {isHighest && (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700 dark:bg-red-950/50 dark:text-red-300">
                            {t("national.mostExpensive")}
                          </span>
                        )}
                        <span
                          className={`text-[13.5px] font-bold tabular-nums ${
                            price === null
                              ? "text-stone-400 dark:text-stone-600"
                              : isLowest
                                ? "text-emerald-600 dark:text-emerald-400"
                                : isHighest
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-stone-900 dark:text-stone-100"
                          }`}
                        >
                          {formatPrice(price, t("price.unavailableLabel"))}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

interface NationalHeaderProps {
  provinceCount?: number;
  syncedAt?: string;
  sourceStatus?: "fresh" | "fallback";
  onRefresh?: () => void;
  loading?: boolean;
}

function NationalHeader({
  provinceCount,
  syncedAt,
  sourceStatus,
  onRefresh,
  loading = false,
}: NationalHeaderProps) {
  const { t } = useTranslation();
  return (
    <PageHeader
      breadcrumbLabel={t("layout.breadcrumb")}
      crumbs={[
        { label: t("nav.overview"), to: "/" },
        { label: t("nav.national") },
      ]}
      title={t("national.title")}
      lede={t("national.lede")}
      badges={
        provinceCount !== undefined && syncedAt
          ? [
              {
                label: t("national.provinceCount", { count: provinceCount }),
                tone: "brand" as const,
              },
              {
                label: t("national.updated", {
                  time: formatSyncTime(syncedAt),
                }),
                tone: "neutral" as const,
              },
              ...(sourceStatus
                ? [
                    {
                      label: t("matrix.sourcePill", {
                        status: sourceStatus,
                      }),
                      tone:
                        sourceStatus === "fresh"
                          ? ("success" as const)
                          : ("warn" as const),
                    },
                  ]
                : []),
              {
                label: t("national.matrixLink"),
                tone: "neutral" as const,
                to: "/harga",
              },
            ]
          : undefined
      }
      action={
        onRefresh ? (
          <RefreshButton onRefresh={onRefresh} loading={loading} />
        ) : undefined
      }
    />
  );
}
