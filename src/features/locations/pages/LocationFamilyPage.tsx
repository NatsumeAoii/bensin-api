import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { MapPin, Search } from "lucide-react";
import { useLocationStore } from "@/features/locations/location-store";
import {
  LOCATION_FAMILY_INFO,
  addressPercent,
  buildLocationIndexItems,
  formatLocationCount,
  getLocationFamilyInfo,
  getLocationFamilyPath,
  isLocationFamily,
} from "@/features/locations/location";
import { enumField, stringField, useUrlState } from "@/hooks/use-url-state";
import { useDebouncedCallback } from "@/hooks/use-debounce";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { LocationPageHeader } from "@/features/locations/components/LocationPageHeader";
import { stationsCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { LocationNotFound } from "@/features/locations/components/LocationNotFound";
import { useTranslation } from "@/i18n";

const FAMILY_SPEC = {
  q: stringField(""),
  sort: enumField(["count", "name"] as const, "count" as const),
};

export default function LocationFamilyPage() {
  const { family: familyParam } = useParams<{ family: string }>();
  const { t, locale } = useTranslation();
  const fmt = (value: number) => formatLocationCount(value, locale);
  const [urlState, setUrlState] = useUrlState(FAMILY_SPEC);
  const { q: query, sort } = urlState;
  const [queryInput, setQueryInput] = useState(query);
  const [commitQuery, cancelCommitQuery] = useDebouncedCallback(
    (value: string) => setUrlState({ q: value }),
    250
  );

  // Back/Forward adjustments land in the input during render.
  const [prevQuery, setPrevQuery] = useState(query);
  if (query !== prevQuery) {
    setPrevQuery(query);
    if (query !== queryInput) setQueryInput(query);
  }

  function handleQueryChange(value: string) {
    setQueryInput(value);
    commitQuery(value);
  }

  function clearFilters() {
    cancelCommitQuery();
    setQueryInput("");
    setUrlState({ q: "", sort: "count" });
  }

  const spbuIndex = useLocationStore((state) => state.spbuIndex);
  const lpgIndex = useLocationStore((state) => state.lpgIndex);
  const evIndex = useLocationStore((state) => state.evIndex);
  const brightIndex = useLocationStore((state) => state.brightIndex);
  const indexLoading = useLocationStore((state) => state.indexLoading);
  const indexError = useLocationStore((state) => state.indexError);
  const fetchIndex = useLocationStore((state) => state.fetchIndex);

  const familyValid = isLocationFamily(familyParam);
  const family = familyValid ? familyParam : null;
  const familyInfo = family ? getLocationFamilyInfo(family) : null;

  const index = family
    ? family === "spbu"
      ? spbuIndex
      : family === "lpg"
        ? lpgIndex
        : family === "ev"
          ? evIndex
          : brightIndex
    : null;
  const loading = family ? indexLoading[family] : false;
  const error = family ? indexError[family] : null;

  useMetaTags({
    title: familyInfo?.label ?? t("location.title"),
    description: family ? t(LOCATION_FAMILY_INFO[family].blurbKey) : undefined,
    path: family ? getLocationFamilyPath(family) : undefined,
  });

  useEffect(() => {
    if (family) {
      fetchIndex(family);
    }
  }, [family, fetchIndex]);

  const items = useMemo(() => {
    if (!index) return [];
    const all = buildLocationIndexItems(index);
    const normalized = query.slice(0, 100).trim().toLowerCase();
    const filtered = normalized
      ? all.filter((item) => item.name.toLowerCase().includes(normalized))
      : all;
    return [...filtered].sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, locale)
        : b.count - a.count || a.name.localeCompare(b.name, locale)
    );
  }, [index, query, sort, locale]);

  if (!family || !familyInfo) {
    return <LocationNotFound />;
  }

  const maxCount = items.reduce((max, item) => Math.max(max, item.count), 1);

  return (
    <div>
      <LocationPageHeader
        crumbs={stationsCrumbs(t, { label: familyInfo.label })}
        title={familyInfo.label}
        lede={t(LOCATION_FAMILY_INFO[family].blurbKey)}
        badges={
          index
            ? [
                {
                  label: t("location.familyTotal", {
                    count: fmt(index.total),
                    unit: t(LOCATION_FAMILY_INFO[family].unitKey),
                  }),
                  tone: "brand" as const,
                },
                {
                  label: t("location.pickGrouping", {
                    noun:
                      family === "bright"
                        ? t("location.cityWord")
                        : t("location.provinceWord"),
                  }),
                  tone: "neutral" as const,
                },
              ]
            : undefined
        }
      />

      {loading && !index && (
        <div className="mt-1.5">
          <SkeletonLoader count={6} />
        </div>
      )}

      {!loading && error && !index && (
        <div className="mt-1.5">
          <ErrorState
            message={error}
            onRetry={() => fetchIndex(family, true)}
          />
        </div>
      )}

      {index && (
        <section>
          <div className="mb-3 flex flex-col gap-[6px] sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <label htmlFor="location-family-search" className="sr-only">
                {t("location.searchFamily")}
              </label>
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-0.5/2 -translate-y-1/2 text-stone-500"
                aria-hidden="true"
              />
              <input
                id="location-family-search"
                type="search"
                value={queryInput}
                onChange={(event) => handleQueryChange(event.target.value)}
                placeholder={t("location.searchFamily")}
                maxLength={100}
                className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-6 pr-2.5 text-base text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 sm:text-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500"
              />
            </div>
            <select
              value={sort}
              onChange={(event) =>
                setUrlState({
                  sort: event.target.value as "count" | "name",
                })
              }
              aria-label={t("location.sort")}
              className="min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 px-2 text-sm font-medium text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
            >
              <option value="count">{t("location.sortCount")}</option>
              <option value="name">{t("location.sortName")}</option>
            </select>
          </div>

          {items.length === 0 ? (
            <EmptyState
              message={t("location.noResults")}
              action={{
                label: t("location.clearFilters"),
                onClick: clearFilters,
              }}
            />
          ) : (
            <ul className="grid gap-[6px]">
              {items.map((item) => {
                const to =
                  family === "spbu"
                    ? `/lokasi/spbu/${item.slug}`
                    : `/lokasi/${family}/${item.slug}`;
                return (
                  <li key={item.slug}>
                    <Link
                      to={to}
                      className="group flex items-center gap-[7.5px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:translate-x-0.5 hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-700"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                          {item.name}
                        </span>
                        <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                          {family === "spbu" &&
                            t("location.spbuMeta", {
                              cities: fmt(item.cityCount ?? 0),
                            })}
                          {family === "lpg" &&
                            t("location.lpgMeta", {
                              agents: fmt(item.agentCount ?? 0),
                              outlets: fmt(item.outletCount ?? 0),
                            })}
                          {family === "ev" &&
                            t("location.evMeta", {
                              spklu: fmt(item.spkluCount ?? 0),
                              spbklu: fmt(item.spbkluCount ?? 0),
                            })}
                          {family === "bright" &&
                            t("location.brightMeta", {
                              stores: fmt(item.stores ?? 0),
                              cafes: fmt(item.cafes ?? 0),
                            })}
                          {(() => {
                            const pct = addressPercent(
                              item.count,
                              item.addressCount
                            );
                            return pct !== null
                              ? ` · ${t("location.addressPercent", { percent: pct })}`
                              : "";
                          })()}
                        </p>
                      </div>

                      <div
                        className="hidden h-1.5 w-[74px] overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700 sm:block"
                        aria-hidden="true"
                      >
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-orange-500 to-orange-600"
                          style={{ width: `${(item.count / maxCount) * 100}%` }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-right text-[15px] font-bold tabular-nums text-orange-700 dark:text-orange-400">
                        {fmt(item.count)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <p className="mt-4 flex items-start gap-0.5 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t("location.directoryNote")}
      </p>
    </div>
  );
}
