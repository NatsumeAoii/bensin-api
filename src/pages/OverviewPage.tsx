import { useEffect } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Fuel,
  History,
  Store,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocationStore } from "@/stores/location-store";
import type { LocationFamily, LocationSummaryResponse } from "@/types/location";
import { formatLocationCount } from "@/utils/location";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/ErrorState";
import { NotePanel } from "@/components/NotePanel";
import { PageHeader } from "@/components/PageHeader";
import { SectionHead } from "@/components/SectionHead";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { StatCard } from "@/components/StatCard";
import { useTranslation, type TranslationKey } from "@/i18n";

const familyIcons: Record<LocationFamily, LucideIcon> = {
  spbu: Fuel,
  lpg: Flame,
  ev: Zap,
  bright: Store,
};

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

function ValidationPanel({ summary }: { summary: LocationSummaryResponse }) {
  const { t } = useTranslation();
  const { validation } = summary;

  return (
    <div className="rounded-[14px] border border-stone-200 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-stone-900 dark:text-white">
            {validation.all_ok
              ? t("overview.validationAllOk")
              : t("overview.validationMismatch")}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
            {t("overview.validationSource", { source: validation.source })}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            validation.all_ok
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
          }`}
        >
          {validation.all_ok ? (
            <CheckCircle2 size={12} aria-hidden="true" />
          ) : (
            <AlertTriangle size={12} aria-hidden="true" />
          )}
          {validation.all_ok
            ? t("location.validationOk")
            : t("location.validationCheck")}
        </span>
      </div>

      <div className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
        {validation.checks.map((check) => (
          <div
            key={check.name}
            className="flex items-center gap-2 py-2.5 text-[13px]"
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
                <span className="ml-1.5 rounded-[5px] bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                  {t("location.excluded", { count: check.excluded })}
                </span>
              ) : null}
            </span>
            <span className="shrink-0 font-mono text-[12.5px] font-semibold tabular-nums text-stone-700 dark:text-stone-200">
              {formatLocationCount(check.actual)} /{" "}
              {formatLocationCount(check.expected)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { t } = useTranslation();
  const catalog = useLocationStore((state) => state.catalog);
  const summary = useLocationStore((state) => state.summary);
  const catalogLoading = useLocationStore((state) => state.catalogLoading);
  const summaryLoading = useLocationStore((state) => state.summaryLoading);
  const catalogError = useLocationStore((state) => state.catalogError);
  const summaryError = useLocationStore((state) => state.summaryError);
  const fetchCatalog = useLocationStore((state) => state.fetchCatalog);
  const fetchSummary = useLocationStore((state) => state.fetchSummary);

  useDocumentTitle(t("overview.metaTitle"));
  useCanonicalUrl("/");
  useMetaTags({
    title: t("overview.metaTitle"),
    description: t("overview.lede"),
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
    <div className="pb-2">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        title={t("overview.title")}
        lede={t("overview.lede")}
        badges={
          summary
            ? [
                {
                  label: t("overview.productsPill", {
                    count: summary.prices.products,
                  }),
                  tone: "brand" as const,
                },
                {
                  label: t("overview.outletsPill", {
                    count: formatLocationCount(summary.totals.outlets),
                  }),
                  tone: "brand" as const,
                },
                {
                  label: summary.validation.all_ok
                    ? t("overview.validationOkPill")
                    : t("overview.validationWarnPill"),
                  tone: summary.validation.all_ok
                    ? ("success" as const)
                    : ("brand" as const),
                },
                {
                  label: t("overview.noMapPill"),
                  tone: "neutral" as const,
                },
              ]
            : undefined
        }
      />

      {loading && (
        <div className="mt-2">
          <SkeletonLoader count={6} />
        </div>
      )}

      {!loading && error && (
        <div className="mt-2">
          <ErrorState message={error} onRetry={handleRetry} />
        </div>
      )}

      {!loading && !error && catalog && summary && (
        <>
          <div className="mb-9 grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(196px,1fr))]">
            <StatCard
              label={t("overview.fuelCardTitle")}
              value={formatLocationCount(summary.prices.products)}
              foot={t("overview.statProductsFoot", {
                count: summary.prices.provinces,
              })}
            />
            <StatCard
              label={t("overview.historyCardTitle")}
              value={formatLocationCount(summary.prices.history_points)}
              foot={t("overview.statHistoryFoot")}
            />
            <StatCard
              label={t("overview.statOutlets")}
              value={formatLocationCount(summary.totals.outlets)}
              foot={t("location.familyCount", { count: 4 })}
            />
            <StatCard
              label="SPBU"
              value={formatLocationCount(summary.totals.spbu)}
              foot={t("location.provinceCount", {
                count: summary.provinces.spbu,
              })}
            />
          </div>

          <section>
            <SectionHead
              title={t("overview.runningTitle")}
              hint={t("overview.runningHint")}
              action={
                <Link
                  to="/provinsi"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-orange-700 transition-colors hover:text-orange-800 dark:text-orange-400 dark:hover:text-orange-300"
                >
                  {t("overview.provinceLink")}
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              }
            />
            <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(238px,1fr))]">
              <Link
                to="/harga"
                className="group relative overflow-hidden rounded-[14px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:hover:border-stone-700 dark:shadow-none"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                      <Fuel size={18} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
                        {t("overview.fuelCardTitle")}
                      </h3>
                      <p className="mt-0.5 text-xs leading-snug text-stone-500 dark:text-stone-400">
                        {t("overview.fuelCardUnit", {
                          products: summary.prices.products,
                          provinces: summary.prices.provinces,
                        })}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={16}
                    className="mt-1 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-stone-600"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
                  {formatLocationCount(summary.prices.products)}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                  <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {t("overview.runningTag")}
                  </span>
                  <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {summary.prices.source_status}
                  </span>
                </div>
              </Link>

              <Link
                to="/perubahan"
                className="group relative overflow-hidden rounded-[14px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:hover:border-stone-700 dark:shadow-none"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                      <History size={18} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
                        {t("overview.historyCardTitle")}
                      </h3>
                      <p className="mt-0.5 text-xs leading-snug text-stone-500 dark:text-stone-400">
                        {t("overview.historyCardUnit")}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={16}
                    className="mt-1 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-stone-600"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
                  {formatLocationCount(summary.prices.history_points)}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                  <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {t("overview.runningTag")}
                  </span>
                  <span>
                    {t("location.provinceCount", {
                      count: summary.prices.history_provinces,
                    })}
                  </span>
                </div>
              </Link>
            </div>
          </section>

          <section className="mt-9">
            <SectionHead
              title={t("overview.expansionTitle")}
              hint={t("overview.expansionHint")}
            />
            <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(238px,1fr))]">
              {catalog.families.map((family) => {
                const Icon = familyIcons[family.id];
                return (
                  <Link
                    key={family.id}
                    to={`/lokasi/${family.id}`}
                    className="group relative flex flex-col overflow-hidden rounded-[14px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:hover:border-stone-700 dark:shadow-none"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                          <Icon size={18} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
                            {family.label}
                          </h3>
                          <p className="mt-0.5 text-xs leading-snug text-stone-500 dark:text-stone-400">
                            {t(familyBlurbKey[family.id])}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        size={16}
                        className="mt-1 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-stone-600"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-2">
                      <span className="text-3xl font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
                        {formatLocationCount(family.total)}
                      </span>
                      <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                        {family.partition === "city"
                          ? t("location.partitionCity")
                          : t("location.partitionProvince")}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                      <span>{t(familyUnitKey[family.id])}</span>
                      {family.provinces !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {family.id === "bright"
                              ? t("location.cityCount", {
                                  count: family.provinces,
                                })
                              : t("location.provinceCount", {
                                  count: family.provinces,
                                })}
                          </span>
                        </>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="mt-9">
            <SectionHead
              title={t("overview.validationTitle")}
              hint={t("overview.validationHint")}
            />
            <ValidationPanel summary={summary} />
          </section>

          <NotePanel title={t("overview.noteTitle")}>
            <ul className="space-y-1.5">
              {[
                t("overview.noteFuel"),
                t("overview.notePartition"),
                t("overview.noteProvince"),
                t("overview.noteNoMap"),
              ].map((note) => (
                <li key={note} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  {note}
                </li>
              ))}
            </ul>
          </NotePanel>
        </>
      )}
    </div>
  );
}
