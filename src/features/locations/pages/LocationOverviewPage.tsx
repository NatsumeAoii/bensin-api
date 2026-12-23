import { useEffect } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Search,
} from "lucide-react";
import { useLocationStore } from "@/features/locations/location-store";
import type { LocationFamily } from "@/types/locations/location";
import {
  LOCATION_FAMILY_INFO,
  addressPercent,
  formatLocationCount,
} from "@/features/locations/location";
import { LocationFamilyIcon } from "@/features/locations/components/location-family-meta";
import { getDateFormatter } from "@/i18n/formatters";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { LocationPageHeader } from "@/features/locations/components/LocationPageHeader";
import { stationsCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { useTranslation } from "@/i18n";

/** Validation-check name prefixes per family (summary check names). */
const FAMILY_CHECK_PREFIXES: Record<LocationFamily, string[]> = {
  spbu: ["SPBU"],
  lpg: ["LPG"],
  ev: ["EV charging", "Battery swap"],
  bright: ["Bright"],
};

function formatRefreshed(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return getDateFormatter(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function LocationOverviewPage() {
  const { t, locale } = useTranslation();
  const fmt = (value: number) => formatLocationCount(value, locale);
  const catalog = useLocationStore((state) => state.catalog);
  const summary = useLocationStore((state) => state.summary);
  const catalogLoading = useLocationStore((state) => state.catalogLoading);
  const summaryLoading = useLocationStore((state) => state.summaryLoading);
  const catalogError = useLocationStore((state) => state.catalogError);
  const summaryError = useLocationStore((state) => state.summaryError);
  const fetchCatalog = useLocationStore((state) => state.fetchCatalog);
  const fetchSummary = useLocationStore((state) => state.fetchSummary);

  useMetaTags({
    title: t("location.title"),
    description: t("location.subtitle"),
    path: "/lokasi",
  });

  useEffect(() => {
    fetchCatalog();
    fetchSummary();
  }, [fetchCatalog, fetchSummary]);

  const loading = (catalogLoading || summaryLoading) && !catalog && !summary;
  const error = catalogError || summaryError;

  function handleRetry() {
    if (catalogError) fetchCatalog(true);
    if (summaryError) fetchSummary(true);
  }

  return (
    <div className="pb-1.5">
      <LocationPageHeader
        crumbs={stationsCrumbs(t, { label: t("nav.overview") })}
        title={t("location.title")}
        lede={t("location.heroLede")}
        badges={
          summary
            ? [
                {
                  label: t("location.totalLocations", {
                    count: fmt(summary.totals.outlets),
                  }),
                  tone: "brand" as const,
                },
                {
                  label: t("location.familyCount", { count: 4 }),
                  tone: "neutral" as const,
                },
                {
                  label: t("location.noCoordinates"),
                  tone: "success" as const,
                },
              ]
            : undefined
        }
      />

      {loading && (
        <div className="mt-1.5">
          <SkeletonLoader count={6} />
        </div>
      )}

      {!loading && error && (
        <div className="mt-1.5">
          <ErrorState message={error} onRetry={handleRetry} />
        </div>
      )}

      {!loading && !error && catalog && summary && (
        <>
          <Link
            to="/lokasi/cari"
            className="group mt-1.5 flex items-center gap-[7.5px] rounded-[14px] border border-orange-200 bg-orange-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-orange-900/50 dark:bg-orange-950/20 dark:hover:border-orange-700"
          >
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-white text-orange-600 dark:bg-stone-900 dark:text-orange-400">
              <Search size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-stone-900 dark:text-white">
                {t("location.searchAllTitle")}
              </span>
              <span className="block text-[12.5px] leading-snug text-stone-600 dark:text-stone-400">
                {t("location.searchAllHint")}
              </span>
            </span>
            <ArrowRight
              size={16}
              className="shrink-0 text-orange-500 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>

          <section className="mt-3">
            <div className="mb-2.5 flex flex-wrap items-baseline gap-0.5">
              <h2 className="text-[19px] font-bold tracking-tight text-stone-900 dark:text-white">
                {t("location.exploreTitle")}
              </h2>
              <span className="text-[13px] text-stone-500 dark:text-stone-400">
                {t("location.exploreHint")}
              </span>
            </div>

            <div className="grid gap-[7.5px] [grid-template-columns:repeat(auto-fit,minmax(238px,1fr))]">
              {catalog.families.map((family) => {
                const info = LOCATION_FAMILY_INFO[family.id];
                const refreshedIso =
                  summary.families?.[family.id]?.generated_at ??
                  catalog.generated_at ??
                  summary.generated_at ??
                  summary.prices.synced_at;
                const matchedChecks = summary.validation.checks.filter(
                  (check) =>
                    FAMILY_CHECK_PREFIXES[family.id].some((prefix) =>
                      check.name.startsWith(prefix)
                    )
                );
                const familyOk =
                  matchedChecks.length > 0
                    ? matchedChecks.every((check) => check.ok)
                    : null;
                const familyAddressPct = addressPercent(
                  family.total,
                  family.address_count
                );
                return (
                  <Link
                    key={family.id}
                    to={`/lokasi/${family.id}`}
                    className="group relative flex flex-col overflow-hidden rounded-[14px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:hover:border-stone-700"
                  >
                    <div className="flex items-start justify-between gap-0.5">
                      <div className="flex min-w-0 items-center gap-[6px]">
                        <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                          <LocationFamilyIcon family={family.id} size={18} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
                            {family.label}
                          </h3>
                          <p className="mt-0.5 text-xs leading-snug text-stone-500 dark:text-stone-400">
                            {t(info.blurbKey)}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        size={16}
                        className="mt-0.5 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-stone-600"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="mt-2.5 flex items-end justify-between gap-0.5">
                      <span className="text-3xl font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
                        {fmt(family.total)}
                      </span>
                      <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                        {family.partition === "city"
                          ? t("location.partitionCity")
                          : t("location.partitionProvince")}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-[3px] text-[12.5px] text-stone-500 dark:text-stone-400">
                      <span>{t(info.unitKey)}</span>
                      {familyAddressPct !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t("location.addressPercent", {
                              percent: familyAddressPct,
                            })}
                          </span>
                        </>
                      )}
                      {family.provinces !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {family.id === "bright"
                              ? t("location.cityCount", {
                                  count: fmt(family.provinces),
                                })
                              : t("location.provinceCount", {
                                  count: fmt(family.provinces),
                                })}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-[7.5px] gap-y-[3px] border-t border-stone-200 pt-1.5 text-[11.5px] text-stone-500 dark:border-stone-800 dark:text-stone-400">
                      {refreshedIso ? (
                        <span className="inline-flex items-center gap-[3px]">
                          <Clock size={12} aria-hidden="true" />
                          {t("location.lastRefreshed", {
                            date: formatRefreshed(refreshedIso, locale),
                          })}
                        </span>
                      ) : (
                        <span>{t("location.refreshedUnknown")}</span>
                      )}
                      {familyOk !== null && (
                        <span
                          className={`inline-flex items-center gap-[3px] font-semibold ${
                            familyOk
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {familyOk ? (
                            <CheckCircle2 size={12} aria-hidden="true" />
                          ) : (
                            <AlertTriangle size={12} aria-hidden="true" />
                          )}
                          {familyOk
                            ? t("location.validationOk")
                            : t("location.validationCheck")}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="mt-4 grid gap-[9px] lg:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-[14px] border border-stone-200 bg-stone-50 p-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
              <div className="flex items-center justify-between gap-[7.5px]">
                <div>
                  <h2 className="text-[19px] font-bold tracking-tight text-stone-900 dark:text-white">
                    {t("location.validationTitle")}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                    {summary.validation.source}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-[3px] rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    summary.validation.all_ok
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                  }`}
                >
                  {summary.validation.all_ok ? (
                    <CheckCircle2 size={12} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={12} aria-hidden="true" />
                  )}
                  {summary.validation.all_ok
                    ? t("location.validationOk")
                    : t("location.validationCheck")}
                </span>
              </div>

              <div className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
                {summary.validation.checks.map((check) => (
                  <div
                    key={check.name}
                    className="flex items-center gap-0.5 py-1.5 text-[13px]"
                  >
                    {check.ok ? (
                      <CheckCircle2
                        size={14}
                        className="shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        size={14}
                        className="shrink-0 text-amber-500"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 flex-1 text-stone-600 dark:text-stone-300">
                      {check.name}
                      {check.excluded ? (
                        <span className="ml-1 rounded-[5px] bg-stone-100 px-1 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                          {t("location.excluded", { count: check.excluded })}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 font-mono text-[12.5px] font-semibold tabular-nums text-stone-700 dark:text-stone-200">
                      {fmt(check.actual)} / {fmt(check.expected)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[14px] border border-orange-200 bg-orange-50 p-3 dark:border-orange-900/50 dark:bg-orange-950/20">
              <h2 className="text-[14px] font-bold text-orange-800 dark:text-orange-300">
                {t("location.noteTitle")}
              </h2>
              <ul className="mt-1.5 space-y-0.5 text-[13px] leading-relaxed text-stone-700 dark:text-stone-300">
                <li className="flex gap-0.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  {t("location.noteNoMap")}
                </li>
                <li className="flex gap-0.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  {t("location.noteAddress")}
                </li>
                <li className="flex gap-0.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  {t("location.noteSource")}
                </li>
              </ul>
              <Link
                to="/"
                className="mt-2.5 inline-flex min-h-[44px] items-center gap-[3px] text-[13px] font-semibold text-orange-700 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-300 dark:hover:text-orange-200"
              >
                {t("location.viewFuelPrices")}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <CoveragePanel
            total={summary.totals.outlets}
            withAddress={catalog.families.reduce(
              (sum, family) => sum + (family.address_count ?? 0),
              0
            )}
            hasAddressData={catalog.families.some(
              (family) => family.address_count !== undefined
            )}
          />
        </>
      )}
    </div>
  );
}

function CoveragePanel({
  total,
  withAddress,
  hasAddressData,
}: {
  total: number;
  withAddress: number;
  hasAddressData: boolean;
}) {
  const { t, locale } = useTranslation();
  const fmt = (value: number) => formatLocationCount(value, locale);
  const pct = hasAddressData ? addressPercent(total, withAddress) : null;
  return (
    <section className="mt-2.5 rounded-[14px] border border-stone-200 bg-stone-50 p-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <h2 className="text-[15px] font-bold tracking-tight text-stone-900 dark:text-white">
        {t("location.coverageTitle")}
      </h2>
      <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-stone-600 dark:text-stone-300">
        {t("location.coverageNote")}
      </p>
      {pct !== null && (
        <p className="mt-1.5 text-[13px] font-semibold text-stone-700 dark:text-stone-200">
          {t("location.addressPercent", { percent: pct })} — {fmt(withAddress)}{" "}
          / {fmt(total)}
        </p>
      )}
    </section>
  );
}
