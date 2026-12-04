import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { MapPin, Search } from "lucide-react";
import { useLocationStore } from "@/stores/location-store";
import type { LocationFamily } from "@/types/location";
import {
  buildLocationIndexItems,
  formatLocationCount,
  getLocationFamilyInfo,
  getLocationFamilyPath,
  isLocationFamily,
} from "@/utils/location";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { LocationPageHeader } from "@/components/LocationPageHeader";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { LocationNotFound } from "@/components/LocationNotFound";
import { useTranslation, type TranslationKey } from "@/i18n";

const familyBlurbKey: Record<LocationFamily, TranslationKey> = {
  spbu: "location.family.spbu.blurb",
  lpg: "location.family.lpg.blurb",
  ev: "location.family.ev.blurb",
  bright: "location.family.bright.blurb",
};

const familyUnitKey: Record<LocationFamily, TranslationKey> = {
  spbu: "location.family.spbu.unit",
  lpg: "location.family.lpg.unit",
  ev: "location.family.ev.unit",
  bright: "location.family.bright.unit",
};

export default function LocationFamilyPage() {
  const { family: familyParam } = useParams<{ family: string }>();
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"count" | "name">("count");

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

  useDocumentTitle(familyInfo?.label ?? t("location.title"));
  useCanonicalUrl(family ? getLocationFamilyPath(family) : null);
  useMetaTags({
    title: familyInfo?.label ?? t("location.title"),
    description: family ? t(familyBlurbKey[family]) : undefined,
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
        ? a.name.localeCompare(b.name, "id")
        : b.count - a.count || a.name.localeCompare(b.name, "id")
    );
  }, [index, query, sort]);

  if (!family || !familyInfo) {
    return <LocationNotFound />;
  }

  const maxCount = items.reduce((max, item) => Math.max(max, item.count), 1);

  return (
    <div>
      <LocationPageHeader
        crumbs={[
          { label: t("location.title"), to: "/lokasi" },
          { label: familyInfo.label },
        ]}
        title={familyInfo.label}
        lede={t(familyBlurbKey[family])}
        badges={
          index
            ? [
                {
                  label: t("location.familyTotal", {
                    count: formatLocationCount(index.total),
                    unit: t(familyUnitKey[family]),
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
        <div className="mt-2">
          <SkeletonLoader count={6} />
        </div>
      )}

      {!loading && error && !index && (
        <div className="mt-2">
          <ErrorState
            message={error}
            onRetry={() => fetchIndex(family, true)}
          />
        </div>
      )}

      {index && (
        <section>
          <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <label htmlFor="location-family-search" className="sr-only">
                {t("location.searchFamily")}
              </label>
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="location-family-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("location.searchFamily")}
                maxLength={100}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500"
              />
            </div>
            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as "count" | "name")
              }
              aria-label={t("location.sort")}
              className="min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
            >
              <option value="count">{t("location.sortCount")}</option>
              <option value="name">{t("location.sortName")}</option>
            </select>
          </div>

          {items.length === 0 ? (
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
              {items.map((item) => {
                const to =
                  family === "spbu"
                    ? `/lokasi/spbu/${item.slug}`
                    : `/lokasi/${family}/${item.slug}`;
                return (
                  <li key={item.slug}>
                    <Link
                      to={to}
                      className="group flex items-center gap-3.5 rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:translate-x-0.5 hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-orange-700"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                          {item.name}
                        </span>
                        <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                          {family === "spbu" &&
                            t("location.spbuMeta", {
                              cities: formatLocationCount(item.cityCount ?? 0),
                            })}
                          {family === "lpg" &&
                            t("location.lpgMeta", {
                              agents: formatLocationCount(item.agentCount ?? 0),
                              outlets: formatLocationCount(
                                item.outletCount ?? 0
                              ),
                            })}
                          {family === "ev" &&
                            t("location.evMeta", {
                              spklu: formatLocationCount(item.spkluCount ?? 0),
                              spbklu: formatLocationCount(
                                item.spbkluCount ?? 0
                              ),
                            })}
                          {family === "bright" &&
                            t("location.brightMeta", {
                              stores: formatLocationCount(item.stores ?? 0),
                              cafes: formatLocationCount(item.cafes ?? 0),
                            })}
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
                        {formatLocationCount(item.count)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <p className="mt-6 flex items-start gap-2 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t("location.directoryNote")}
      </p>
    </div>
  );
}
