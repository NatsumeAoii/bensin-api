import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { sortByPrice } from "@/utils/sort";
import { extractDistinctProducts, sortProductNames } from "@/utils/products";
import { filterByName } from "@/features/search/search";
import { useVisibilityRefresh } from "@/hooks/use-visibility-refresh";
import { useDataChangeAnnouncer } from "@/hooks/use-data-change-announcer";
import {
  buildComparisonQuery,
  calculateComparison,
  parseComparisonSlugs,
  MAX_COMPARISON_PROVINCES,
  type AvailabilityFilter,
} from "@/features/fuels/comparison";
import { useTranslation } from "@/i18n";
import type { ProvinceResponse } from "@/types/fuels/api";

export type AvailabilityBucket = "available" | "unavailable" | "missing";

const AVAILABILITY_VALUES: AvailabilityFilter[] = [
  "all",
  "available",
  "unavailable",
  "missing",
];

/**
 * Availability bucket for one province × product: `missing` when the
 * province payload has no entry for the product at all, `unavailable` when
 * an entry exists but is not sold here, `available` when priced. The three
 * buckets plus `all` always sum to the province total.
 */
export function availabilityBucket(
  province: ProvinceResponse,
  product: string
): AvailabilityBucket {
  const found = province.products.find((p) => p.product === product);
  if (!found) return "missing";
  return found.availability === "available" ? "available" : "unavailable";
}

/**
 * All National page state: data fetching, URL state (product, search, sort,
 * availability, grouping, comparison slugs), and every derived list. The
 * page component only composes controls, comparison, and ranking views.
 */
export function useNationalData() {
  const { t } = useTranslation();
  const national = useFuelStore((state) => state.national);
  const nationalLoading = useFuelStore((state) => state.nationalLoading);
  const nationalError = useFuelStore((state) => state.nationalError);
  const retryCount = useFuelStore((state) => state.retryCount);
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const retry = useFuelStore((state) => state.retry);

  const [searchParams, setSearchParams] = useSearchParams();
  const announceRef = useRef<HTMLDivElement>(null);

  const urlSort: "asc" | "desc" =
    searchParams.get("sort") === "desc" ? "desc" : "asc";
  const urlAvailabilityParam = searchParams.get("availability");
  const urlAvailabilityFilter: AvailabilityFilter =
    urlAvailabilityParam &&
    (AVAILABILITY_VALUES as string[]).includes(urlAvailabilityParam)
      ? (urlAvailabilityParam as AvailabilityFilter)
      : "all";
  const urlGroupByRegion = searchParams.get("group") === "region";
  const urlQuery = searchParams.get("q") ?? "";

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

  function writeParams(
    next: Partial<{
      product: string;
      slugs: string[];
      sort: "asc" | "desc";
      availability: AvailabilityFilter;
      group: boolean;
      q: string;
    }>
  ) {
    setSearchParams(
      buildComparisonQuery(
        next.product ?? effectiveProduct,
        [...new Set(next.slugs ?? selectedSlugs)].slice(
          0,
          MAX_COMPARISON_PROVINCES
        ),
        next.sort ?? urlSort,
        next.availability ?? urlAvailabilityFilter,
        next.group ?? urlGroupByRegion,
        next.q ?? urlQuery
      ),
      { replace: true }
    );
  }

  function handleProductChange(product: string) {
    writeParams({ product });
  }

  function handleToggleSort() {
    writeParams({ sort: urlSort === "asc" ? "desc" : "asc" });
  }

  function handleAvailabilityChange(availability: AvailabilityFilter) {
    writeParams({ availability });
  }

  function handleToggleGroup() {
    writeParams({ group: !urlGroupByRegion });
  }

  function handleQueryChange(q: string) {
    writeParams({ q });
  }

  function handleToggleProvince(slug: string) {
    writeParams({
      slugs: selectedSlugs.includes(slug)
        ? selectedSlugs.filter((s) => s !== slug)
        : [...selectedSlugs, slug],
    });
  }

  function handleRemoveProvince(slug: string) {
    writeParams({ slugs: selectedSlugs.filter((s) => s !== slug) });
  }

  function handleClearComparison() {
    writeParams({ slugs: [] });
  }

  function handleClearFilters() {
    writeParams({ q: "", availability: "all" });
  }

  const sortedProvinces = useMemo(() => {
    if (!national || !effectiveProduct) return [];
    return sortByPrice(national.provinces, effectiveProduct, urlSort);
  }, [national, effectiveProduct, urlSort]);

  const availabilityFiltered = useMemo(() => {
    if (urlAvailabilityFilter === "all") return sortedProvinces;
    return sortedProvinces.filter(
      (p) => availabilityBucket(p, effectiveProduct) === urlAvailabilityFilter
    );
  }, [sortedProvinces, urlAvailabilityFilter, effectiveProduct]);

  const filteredProvinces = useMemo(
    () => filterByName(availabilityFiltered, (p) => p.province, urlQuery),
    [availabilityFiltered, urlQuery]
  );

  const availabilityCounts = useMemo(() => {
    const counts: Record<AvailabilityFilter, number> = {
      all: sortedProvinces.length,
      available: 0,
      unavailable: 0,
      missing: 0,
    };
    for (const p of sortedProvinces) {
      counts[availabilityBucket(p, effectiveProduct)]++;
    }
    return counts;
  }, [sortedProvinces, effectiveProduct]);

  // National average over every priced province for the product (the
  // ranking rows diff against this, not against the filtered subset).
  const nationalAverage = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const p of sortedProvinces) {
      const found = p.products.find((pr) => pr.product === effectiveProduct);
      if (found?.availability === "available" && found.price_rupiah != null) {
        sum += found.price_rupiah;
        count++;
      }
    }
    return count > 0 ? Math.round(sum / count) : null;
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
      const price =
        found?.availability === "available"
          ? (found.price_rupiah ?? null)
          : null;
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

  return {
    national,
    nationalLoading,
    nationalError,
    retryCount,
    retry,
    announceRef,
    productNames,
    effectiveProduct,
    selectedSlugs,
    comparison,
    urlSort,
    urlAvailabilityFilter,
    urlGroupByRegion,
    urlQuery,
    sortedProvinces,
    filteredProvinces,
    availabilityCounts,
    nationalAverage,
    priceMap,
    lowestPrice,
    highestPrice,
    averagePrice,
    handleProductChange,
    handleToggleSort,
    handleAvailabilityChange,
    handleToggleGroup,
    handleQueryChange,
    handleToggleProvince,
    handleRemoveProvince,
    handleClearComparison,
    handleClearFilters,
    handleRefresh: useCallback(() => {
      fetchNational(true);
    }, [fetchNational]),
    isComparisonFull: selectedSlugs.length >= MAX_COMPARISON_PROVINCES,
  };
}

export type NationalData = ReturnType<typeof useNationalData>;
