import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { useLocationStore } from "@/features/locations/location-store";
import { useFuelStore } from "@/features/fuels/fuel-store";
import {
  addressPercent,
  formatLocationCount,
} from "@/features/locations/location";
import { stringField, useUrlState } from "@/hooks/use-url-state";
import { useDebouncedCallback } from "@/hooks/use-debounce";
import { isValidSlug } from "@/utils/slug";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { LocationFuelPriceStrip } from "@/features/locations/components/LocationFuelPriceStrip";
import { LocationPageHeader } from "@/features/locations/components/LocationPageHeader";
import { stationsCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { LocationNotFound } from "@/features/locations/components/LocationNotFound";
import { useTranslation } from "@/i18n";

const CITY_SPEC = { q: stringField("") };

export default function LocationSpbuProvincePage() {
  const { province } = useParams<{ province: string }>();
  const { t, locale } = useTranslation();
  const fmt = (value: number) => formatLocationCount(value, locale);
  const [urlState, setUrlState] = useUrlState(CITY_SPEC);
  const query = urlState.q;
  const [queryInput, setQueryInput] = useState(query);
  const [commitQuery, cancelCommitQuery] = useDebouncedCallback(
    (value: string) => setUrlState({ q: value }),
    250
  );

  const [prevQuery, setPrevQuery] = useState(query);
  if (query !== prevQuery) {
    setPrevQuery(query);
    if (query !== queryInput) setQueryInput(query);
  }

  function handleQueryChange(value: string) {
    setQueryInput(value);
    commitQuery(value);
  }

  function clearCityQuery() {
    cancelCommitQuery();
    setQueryInput("");
    setUrlState({ q: "" });
  }

  const spbuIndex = useLocationStore((state) => state.spbuIndex);
  const indexLoading = useLocationStore((state) => state.indexLoading.spbu);
  const indexError = useLocationStore((state) => state.indexError.spbu);
  const fetchIndex = useLocationStore((state) => state.fetchIndex);

  const fuelProvinces = useFuelStore((state) => state.provinces);
  const fetchProvince = useFuelStore((state) => state.fetchProvince);

  const provinceValid = isValidSlug(province);
  const entry =
    provinceValid && province ? spbuIndex?.provinces[province] : undefined;
  const fuelProvince =
    provinceValid && province ? fuelProvinces[province] : undefined;

  useMetaTags({
    title: entry ? `SPBU ${entry.name}` : undefined,
    description: entry
      ? t("location.spbuMetaDescription", { province: entry.name })
      : undefined,
    path: provinceValid && province ? `/lokasi/spbu/${province}` : undefined,
  });

  useEffect(() => {
    fetchIndex("spbu");
    if (provinceValid && province) {
      fetchProvince(province);
    }
  }, [fetchIndex, fetchProvince, province, provinceValid]);

  const cities = useMemo(() => {
    if (!entry) return [];
    const all = Object.entries(entry.cities).map(([slug, city]) => ({
      slug,
      name: city.name,
      count: city.count,
      addressCount: city.address_count,
    }));
    const normalized = query.slice(0, 100).trim().toLowerCase();
    const filtered = normalized
      ? all.filter((city) => city.name.toLowerCase().includes(normalized))
      : all;
    return filtered.sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, "id")
    );
  }, [entry, query]);

  if (!provinceValid) {
    return <LocationNotFound />;
  }

  if (indexLoading && !spbuIndex) {
    return (
      <div>
        <div className="mb-2.5 h-5 w-52 rounded-md shimmer" />
        <div className="h-32 rounded-3xl shimmer" />
        <div className="mt-4">
          <SkeletonLoader count={6} />
        </div>
      </div>
    );
  }

  if (indexError && !spbuIndex) {
    return (
      <ErrorState
        message={indexError}
        onRetry={() => fetchIndex("spbu", true)}
      />
    );
  }

  if (spbuIndex && !entry) {
    return <LocationNotFound />;
  }

  if (!entry) return null;

  const maxCount = cities.reduce((max, city) => Math.max(max, city.count), 1);

  return (
    <div>
      <LocationPageHeader
        crumbs={stationsCrumbs(
          t,
          { label: "SPBU", to: "/lokasi/spbu" },
          { label: entry.name }
        )}
        title={entry.name}
        lede={t("location.spbuProvinceLede", {
          count: fmt(entry.count),
          cities: fmt(Object.keys(entry.cities).length),
        })}
        badges={[
          {
            label: t("location.itemCount", {
              count: fmt(entry.count),
              unit: "SPBU",
            }),
            tone: "brand" as const,
          },
          {
            label: t("location.cityCount", {
              count: fmt(Object.keys(entry.cities).length),
            }),
            tone: "neutral" as const,
          },
          ...(() => {
            const pct = addressPercent(entry.count, entry.address_count);
            return pct !== null
              ? [
                  {
                    label: t("location.addressPercent", { percent: pct }),
                    tone: "neutral" as const,
                  },
                ]
              : [];
          })(),
        ]}
      />

      {fuelProvince ? (
        <LocationFuelPriceStrip
          provinceSlug={province ?? ""}
          provinceName={entry.name}
          products={fuelProvince.products}
          effectiveAt={fuelProvince.pertamina_updated_at}
        />
      ) : (
        <p className="mt-1.5">
          <Link
            to={`/provinsi/${province ?? ""}`}
            className="inline-flex min-h-[44px] items-center gap-[3px] text-[13px] font-semibold text-orange-700 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400 dark:hover:text-orange-300"
          >
            {t("location.viewFuelPrices")} — {entry.name}
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </p>
      )}

      <section className="mt-3">
        <div className="mb-2.5 flex flex-col gap-0.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[19px] font-bold tracking-tight text-stone-900 dark:text-white">
              {t("location.cityTitle")}
            </h2>
            <p className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400">
              {t("location.cityHint")}
            </p>
          </div>
          <div className="relative sm:w-72">
            <label htmlFor="spbu-city-search" className="sr-only">
              {t("location.searchCities")}
            </label>
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-0.5/2 -translate-y-1/2 text-stone-500"
              aria-hidden="true"
            />
            <input
              id="spbu-city-search"
              type="search"
              value={queryInput}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder={t("location.searchCities")}
              maxLength={100}
              className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-6 pr-2 text-base text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 sm:text-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500"
            />
          </div>
        </div>

        {cities.length === 0 ? (
          <EmptyState
            message={t("location.noResults")}
            action={{
              label: t("location.clearFilters"),
              onClick: clearCityQuery,
            }}
          />
        ) : (
          <ul className="grid gap-[6px]">
            {cities.map((city) => (
              <li key={city.slug}>
                <Link
                  to={`/lokasi/spbu/${province}/${city.slug}`}
                  className="group flex items-center gap-[7.5px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:translate-x-0.5 hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-700"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                      {city.name}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                      {t("location.itemCount", {
                        count: fmt(city.count),
                        unit: "SPBU",
                      })}
                      {(() => {
                        const pct = addressPercent(
                          city.count,
                          city.addressCount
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
                      style={{ width: `${(city.count / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right text-[15px] font-bold tabular-nums text-orange-700 dark:text-orange-400">
                    {fmt(city.count)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-4 flex items-start gap-0.5 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t("location.spbuProvinceNote")}
      </p>
    </div>
  );
}
