import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { MapPin, Search } from "lucide-react";
import { useLocationStore } from "@/stores/location-store";
import { useFuelStore } from "@/stores/fuel-store";
import { formatLocationCount } from "@/utils/location";
import { isValidSlug } from "@/utils/slug";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { LocationFuelPriceStrip } from "@/components/LocationFuelPriceStrip";
import { LocationPageHeader } from "@/components/LocationPageHeader";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { LocationNotFound } from "@/components/LocationNotFound";
import { useTranslation } from "@/i18n";

export default function LocationSpbuProvincePage() {
  const { province } = useParams<{ province: string }>();
  const { t } = useTranslation();
  const [query, setQuery] = useState("");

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

  useDocumentTitle(entry?.name ?? t("location.title"));
  useCanonicalUrl(
    provinceValid && province ? `/lokasi/spbu/${province}` : null
  );
  useMetaTags({
    title: entry ? `SPBU ${entry.name}` : undefined,
    description: entry
      ? t("location.spbuMetaDescription", { province: entry.name })
      : undefined,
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
        <div className="mb-4 h-5 w-52 rounded-md shimmer" />
        <div className="h-32 rounded-3xl shimmer" />
        <div className="mt-6">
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
        crumbs={[
          { label: t("location.title"), to: "/lokasi" },
          { label: "SPBU", to: "/lokasi/spbu" },
          { label: entry.name },
        ]}
        title={entry.name}
        lede={t("location.spbuProvinceLede", {
          count: formatLocationCount(entry.count),
          cities: formatLocationCount(Object.keys(entry.cities).length),
        })}
        badges={[
          {
            label: t("location.itemCount", {
              count: formatLocationCount(entry.count),
              unit: "SPBU",
            }),
            tone: "brand" as const,
          },
          {
            label: t("location.cityCount", {
              count: formatLocationCount(Object.keys(entry.cities).length),
            }),
            tone: "neutral" as const,
          },
        ]}
      />

      {fuelProvince && (
        <LocationFuelPriceStrip
          provinceSlug={province ?? ""}
          provinceName={entry.name}
          products={fuelProvince.products}
        />
      )}

      <section className="mt-7">
        <div className="mb-3.5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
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
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              id="spbu-city-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("location.searchCities")}
              maxLength={100}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-3 text-sm text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500"
            />
          </div>
        </div>

        {cities.length === 0 ? (
          <EmptyState
            message={t("location.noResults")}
            action={
              query
                ? {
                    label: t("location.clearFilters"),
                    onClick: () => setQuery(""),
                  }
                : undefined
            }
          />
        ) : (
          <ul className="grid gap-2.5">
            {cities.map((city) => (
              <li key={city.slug}>
                <Link
                  to={`/lokasi/spbu/${province}/${city.slug}`}
                  className="group flex items-center gap-3.5 rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:translate-x-0.5 hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-700"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                      {city.name}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                      {t("location.itemCount", {
                        count: formatLocationCount(city.count),
                        unit: "SPBU",
                      })}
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
                    {formatLocationCount(city.count)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 flex items-start gap-2 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t("location.spbuProvinceNote")}
      </p>
    </div>
  );
}
