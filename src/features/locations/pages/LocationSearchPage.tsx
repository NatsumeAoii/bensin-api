import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, Navigation, Search } from "lucide-react";
import type { LocationFamily } from "@/types/locations/location";
import { LOCATION_FAMILIES } from "@/types/locations/location";
import {
  LOCATION_FAMILY_INFO,
  buildMapsMultiStopRouteUrl,
  formatLocationCount,
  isUsableAddress,
} from "@/features/locations/location";
import { enumField, stringField, useUrlState } from "@/hooks/use-url-state";
import { useDebouncedCallback } from "@/hooks/use-debounce";
import {
  highlightRanges,
  loadLocationSearchIndex,
  rankLocationResults,
  type LocationSearchIndex,
  type RankedSearchResult,
} from "@/features/search";
import { LocationBadges } from "@/features/locations/components/LocationBadges";
import { LocationFamilyIcon } from "@/features/locations/components/location-family-meta";
import { LocationPageHeader } from "@/features/locations/components/LocationPageHeader";
import { stationsCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useTranslation } from "@/i18n";

const SEARCH_SPEC = {
  q: stringField(""),
  family: enumField(["all", ...LOCATION_FAMILIES] as const, "all" as const),
  province: stringField(""),
  city: stringField(""),
  hasAddress: enumField(["0", "1"] as const, "0" as const),
};

const RESULT_LIMIT = 50;

function Highlighted({ text, query }: { text: string; query: string }) {
  const ranges = highlightRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((range, index) => {
    if (range.start > cursor) parts.push(text.slice(cursor, range.start));
    parts.push(
      <mark
        key={index}
        className="rounded-[2px] bg-orange-200 px-px text-inherit dark:bg-orange-800/70"
      >
        {text.slice(range.start, range.end)}
      </mark>
    );
    cursor = range.end;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}

export default function LocationSearchPage() {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const [urlState, setUrlState] = useUrlState(SEARCH_SPEC);
  const [index, setIndex] = useState<LocationSearchIndex | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const [queryInput, setQueryInput] = useState(urlState.q);
  const [commitQuery, cancelCommitQuery] = useDebouncedCallback(
    (value: string) => setUrlState({ q: value }),
    200
  );

  const [prevUrlQuery, setPrevUrlQuery] = useState(urlState.q);
  if (urlState.q !== prevUrlQuery) {
    setPrevUrlQuery(urlState.q);
    if (urlState.q !== queryInput) setQueryInput(urlState.q);
  }

  function handleQueryChange(value: string) {
    setQueryInput(value);
    commitQuery(value);
  }

  useDocumentTitle(t("location.globalSearchTitle"));
  useCanonicalUrl("/lokasi/cari");
  useMetaTags({
    title: t("location.globalSearchTitle"),
    description: t("location.globalSearchLede"),
  });

  function load() {
    setLoadError(null);
    loadLocationSearchIndex()
      .then(setIndex)
      .catch(() => setLoadError(t("location.globalSearchEmpty")));
  }

  useEffect(() => {
    let cancelled = false;
    loadLocationSearchIndex()
      .then((data) => {
        if (!cancelled) setIndex(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError(t("location.globalSearchEmpty"));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const provinceOptions = useMemo(() => {
    if (!index) return [] as string[];
    const values = new Set<string>();
    for (const entry of index.entries) {
      if (urlState.family !== "all" && entry.family !== urlState.family) continue;
      if (entry.province) values.add(entry.province);
    }
    return [...values].sort((a, b) => a.localeCompare(b, "id"));
  }, [index, urlState.family]);

  const cityOptions = useMemo(() => {
    if (!index) return [] as string[];
    const values = new Set<string>();
    for (const entry of index.entries) {
      if (urlState.family !== "all" && entry.family !== urlState.family) continue;
      if (urlState.province && entry.province !== urlState.province) continue;
      if (entry.city) values.add(entry.city);
    }
    return [...values].sort((a, b) => a.localeCompare(b, "id"));
  }, [index, urlState.family, urlState.province]);

  const { results, totalMatches } = useMemo(() => {
    if (!index) return { results: [] as RankedSearchResult[], totalMatches: 0 };
    const hasQ = urlState.q.trim().length > 0;
    let matched: RankedSearchResult[];
    if (hasQ) {
      // Rank against the full index for the selected family, then filter.
      matched = rankLocationResults(index.entries, urlState.q, {
        family: urlState.family as LocationFamily | "all",
        limit: 2000,
      });
    } else {
      const pool =
        urlState.family === "all"
          ? index.entries
          : index.entries.filter((e) => e.family === urlState.family);
      matched = pool.map((entry) => ({ entry, score: 0 }));
    }
    const filtered = matched.filter((result) => {
      const e = result.entry;
      if (urlState.province && e.province !== urlState.province) return false;
      if (urlState.city && e.city !== urlState.city) return false;
      if (urlState.hasAddress === "1" && !isUsableAddress(e.address)) return false;
      return true;
    });
    // Deduplicate by shareKey (keep best-ranked / first-seen).
    const seen = new Set<string>();
    const deduped: RankedSearchResult[] = [];
    for (const item of filtered) {
      const key = item.entry.shareKey || `${item.entry.family}:${item.entry.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(item);
    }
    if (!hasQ) {
      deduped.sort(
        (a, b) =>
          (a.entry.title || "").localeCompare(b.entry.title || "", "id") ||
          (a.entry.city || "").localeCompare(b.entry.city || "", "id")
      );
    }
    return { results: deduped.slice(0, RESULT_LIMIT), totalMatches: deduped.length };
  }, [index, urlState.q, urlState.family, urlState.province, urlState.city, urlState.hasAddress]);

  const safeActiveIndex =
    activeIndex < results.length
      ? activeIndex
      : Math.max(0, results.length - 1);

  const familyCounts = useMemo(() => {
    const counts = new Map<LocationFamily, number>();
    for (const entry of index?.entries ?? []) {
      counts.set(entry.family, (counts.get(entry.family) ?? 0) + 1);
    }
    return counts;
  }, [index]);

  const routeStops = useMemo(
    () =>
      results
        .map((result) => result.entry)
        .filter((entry) => isUsableAddress(entry.address))
        .slice(0, 9)
        .map((entry) => ({
          address: entry.address,
          mapsParts: [
            entry.title,
            entry.city ?? "",
            entry.province ?? "",
          ].filter(Boolean),
        })),
    [results]
  );
  const multiStopUrl = buildMapsMultiStopRouteUrl(routeStops);

  function openResult(result: RankedSearchResult | undefined) {
    if (!result) return;
    const params = new URLSearchParams({ record: result.entry.shareKey });
    navigate(`${result.entry.path}?${params.toString()}`);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((value) =>
        results.length ? (value + 1) % results.length : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((value) =>
        results.length ? (value - 1 + results.length) % results.length : 0
      );
    } else if (event.key === "Home" && results.length) {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End" && results.length) {
      event.preventDefault();
      setActiveIndex(results.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      openResult(results[safeActiveIndex]);
    } else if (event.key === "Escape") {
      cancelCommitQuery();
      setQueryInput("");
      setUrlState({ q: "" });
    }
  }

  const hasQuery = urlState.q.trim().length > 0;
  const hasCriteria =
    hasQuery ||
    urlState.family !== "all" ||
    urlState.province !== "" ||
    urlState.city !== "" ||
    urlState.hasAddress === "1";
  const fmt = (value: number) => formatLocationCount(value, locale);

  return (
    <div>
      <LocationPageHeader
        crumbs={stationsCrumbs(t, { label: t("location.globalSearchTitle") })}
        title={t("location.globalSearchTitle")}
        lede={t("location.globalSearchLede")}
        badges={
          index
            ? [
                {
                  label: t("location.totalLocations", {
                    count: fmt(index.total),
                  }),
                  tone: "brand" as const,
                },
              ]
            : undefined
        }
      />

      <section>
        <div className="flex flex-col gap-[6px]">
          <div className="flex flex-col gap-[6px] sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <label htmlFor="global-location-search" className="sr-only">
                {t("location.searchRecords")}
              </label>
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-0.5/2 -translate-y-1/2 text-stone-500"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="global-location-search"
                type="search"
                role="combobox"
                aria-expanded={hasCriteria && results.length > 0}
                aria-controls="global-search-listbox"
                aria-autocomplete="list"
                aria-activedescendant={
                  hasCriteria && results.length > 0
                    ? `global-search-option-${safeActiveIndex}`
                    : undefined
                }
                value={queryInput}
                onChange={(event) => handleQueryChange(event.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder={t("location.globalSearchPlaceholder")}
                maxLength={100}
                autoComplete="off"
                className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-6 pr-2.5 text-base text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 sm:text-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500"
              />
            </div>
            <select
              value={urlState.family}
              onChange={(event) =>
                setUrlState({
                  family: event.target.value as typeof urlState.family,
                  province: "",
                  city: "",
                })
              }
              aria-label={t("location.allFamilies")}
              className="min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 px-2 text-sm font-medium text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
            >
              <option value="all">{t("location.allFamilies")}</option>
              {LOCATION_FAMILIES.map((family) => (
                <option key={family} value={family}>
                  {LOCATION_FAMILY_INFO[family].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-[6px]">
            <label className="min-w-[180px] flex-1">
              <span className="sr-only">{t("location.filterProvince")}</span>
              <select
                value={urlState.province}
                onChange={(event) => setUrlState({ province: event.target.value, city: "" })}
                className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50 px-2 text-sm font-medium text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
              >
                <option value="">{t("location.allProvinces")}</option>
                {provinceOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>
            <label className="min-w-[180px] flex-1">
              <span className="sr-only">{t("location.filterCity")}</span>
              <select
                value={urlState.city}
                onChange={(event) => setUrlState({ city: event.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50 px-2 text-sm font-medium text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
              >
                <option value="">{t("location.allCities")}</option>
                {cityOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </label>
            <label className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2 text-sm font-medium text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200">
              <input
                type="checkbox"
                checked={urlState.hasAddress === "1"}
                onChange={(event) => setUrlState({ hasAddress: event.target.checked ? "1" : "0" })}
                className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
              />
              <span>{t("location.filterHasAddress")}</span>
            </label>
          </div>
        </div>
        <p className="mt-1.5 text-[12.5px] text-stone-500 dark:text-stone-400">
          {t("location.globalSearchHint")}
        </p>

        {!index && !loadError && (
          <div className="mt-4">
            <SkeletonLoader count={6} />
          </div>
        )}

        {loadError && (
          <div className="mt-4">
            <ErrorState message={loadError} onRetry={load} />
          </div>
        )}

        {index && !hasCriteria && (
          <ul className="mt-4 grid gap-[6px] sm:grid-cols-2">
            {LOCATION_FAMILIES.map((family) => (
              <li key={family}>
                <Link
                  to={`/lokasi/${family}`}
                  className="group flex items-center gap-[7.5px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-700"
                >
                  <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                    <LocationFamilyIcon family={family} size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-stone-800 dark:text-stone-200">
                      {LOCATION_FAMILY_INFO[family].label}
                    </span>
                    <span className="block text-[12.5px] text-stone-500 dark:text-stone-400">
                      {fmt(familyCounts.get(family) ?? 0)}
                    </span>
                  </span>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-stone-500 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {index && hasCriteria && results.length === 0 && (
          <div className="mt-4">
            <EmptyState
              message={t("location.globalSearchEmpty")}
              action={{
                label: t("location.clearFilters"),
                onClick: () => {
                  cancelCommitQuery();
                  setQueryInput("");
                  setUrlState({ q: "", family: "all", province: "", city: "", hasAddress: "0" });
                },
              }}
            />
          </div>
        )}

        {index && hasCriteria && results.length > 0 && (
          <>
            <p className="sr-only" role="status" aria-live="polite">
              {urlState.q
                ? t("location.resultMeta", { total: fmt(totalMatches), query: urlState.q })
                : t("location.resultsCount", { count: fmt(totalMatches) })}
            </p>
            <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p
                className="text-[12.5px] font-semibold text-stone-500 dark:text-stone-400"
                aria-hidden="true"
              >
                {urlState.q
                  ? t("location.resultMeta", { total: fmt(totalMatches), query: urlState.q })
                  : t("location.resultsCount", { count: fmt(totalMatches) })}
              </p>
              {totalMatches > results.length && (
                <p className="text-[12px] text-amber-700 dark:text-amber-400">
                  {t("location.resultsLimited", { shown: fmt(results.length), total: fmt(totalMatches) })}
                </p>
              )}
            </div>
            <ul
              id="global-search-listbox"
              role="listbox"
              aria-label={t("location.searchRecords")}
              className="mt-1.5 grid gap-0.5"
              onMouseLeave={() => setActiveIndex(0)}
            >
              {results.map((result, position) => {
                const entry = result.entry;
                const place = [entry.city, entry.province]
                  .filter(Boolean)
                  .join(" · ");
                const isActive = position === safeActiveIndex;
                return (
                  <li
                    key={`${entry.shareKey}-${position}`}
                    id={`global-search-option-${position}`}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(position)}
                  >
                    <Link
                      to={`${entry.path}?record=${encodeURIComponent(entry.shareKey)}`}
                      tabIndex={-1}
                      className={`flex items-start gap-[7.5px] rounded-[9px] border px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors ${
                        isActive
                          ? "border-orange-400 bg-orange-50 dark:border-orange-700 dark:bg-stone-900"
                          : "border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-900"
                      }`}
                    >
                      <span className="mt-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                        <LocationFamilyIcon family={entry.family} size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-0.5 gap-y-[3px]">
                          <span className="text-sm font-semibold leading-6 text-stone-900 dark:text-stone-100">
                            <Highlighted
                              text={entry.title}
                              query={urlState.q}
                            />
                          </span>
                          <LocationBadges
                            badges={[
                              {
                                label: LOCATION_FAMILY_INFO[entry.family].label,
                                tone: "neutral",
                              },
                            ]}
                          />
                          {place && (
                            <span className="text-[12.5px] text-stone-500 dark:text-stone-400">
                              <Highlighted text={place} query={urlState.q} />
                            </span>
                          )}
                        </span>
                        {entry.address ? (
                          <span className="mt-0.5 block truncate text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
                            <Highlighted
                              text={entry.address}
                              query={urlState.q}
                            />
                          </span>
                        ) : (
                          <span className="mt-0.5 block text-[12.5px] italic leading-relaxed text-stone-500 dark:text-stone-400">
                            {t("location.noAddress")}
                          </span>
                        )}
                      </span>
                      <ArrowRight
                        size={15}
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-stone-500"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {multiStopUrl && (
              <p className="mt-2.5">
                <a
                  href={multiStopUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-orange-400 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-400"
                >
                  <Navigation size={13} aria-hidden="true" />
                  {t("location.routeStops")}
                </a>
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
