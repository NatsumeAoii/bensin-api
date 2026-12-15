import { useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight, Flame, Fuel, History, Store, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocationStore } from "@/features/locations/location-store";
import { useFuelStore } from "@/features/fuels/fuel-store";
import type { LocationFamily } from "@/types/locations/location";
import { formatLocationCount } from "@/features/locations/location";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { NotePanel } from "@/components/shared/NotePanel";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionHead } from "@/components/shared/SectionHead";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { StatCard } from "@/components/shared/StatCard";
import { ValidationPanel } from "@/features/fuels/components/ValidationPanel";
import {
  CheapestVsNationalHero,
  FreshnessRows,
  RecentChangesStrip,
  SinceLastVisitCard,
} from "@/features/fuels/components/OverviewPriceSections";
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

const cardClass =
  "group relative overflow-hidden rounded-[14px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:hover:border-stone-700 dark:shadow-none";

function IconBadge({ Icon }: { Icon: LucideIcon }) {
  return (
    <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
      <Icon size={18} aria-hidden="true" />
    </div>
  );
}

function CardArrow() {
  return (
    <ArrowRight
      size={16}
      className="mt-1 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-stone-600"
      aria-hidden="true"
    />
  );
}

function RunningLinkCard({
  to,
  icon: Icon,
  title,
  unit,
  value,
  children,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  unit: string;
  value: string;
  children?: ReactNode;
}) {
  return (
    <Link to={to} className={cardClass}>
      <div className="flex items-start justify-between gap-1">
        <div className="flex min-w-0 items-center gap-[6px]">
          <IconBadge Icon={Icon} />
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
              {title}
            </h3>
            <p className="mt-0.5 text-xs leading-snug text-stone-500 dark:text-stone-400">
              {unit}
            </p>
          </div>
        </div>
        <CardArrow />
      </div>
      <div className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
        {value}
      </div>
      {children && (
        <div className="mt-2 flex flex-wrap items-center gap-[3px] text-[12.5px] text-stone-500 dark:text-stone-400">
          {children}
        </div>
      )}
    </Link>
  );
}

export default function OverviewPage() {
  const { t, locale } = useTranslation();
  const catalog = useLocationStore((state) => state.catalog);
  const summary = useLocationStore((state) => state.summary);
  const catalogLoading = useLocationStore((state) => state.catalogLoading);
  const summaryLoading = useLocationStore((state) => state.summaryLoading);
  const catalogError = useLocationStore((state) => state.catalogError);
  const summaryError = useLocationStore((state) => state.summaryError);
  const fetchCatalog = useLocationStore((state) => state.fetchCatalog);
  const fetchSummary = useLocationStore((state) => state.fetchSummary);
  const national = useFuelStore((state) => state.national);
  const historyFeed = useFuelStore((state) => state.historyFeed);
  const historyFeedSyncedAt = useFuelStore(
    (state) => state.historyFeedSyncedAt
  );
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const fetchHistoryFeed = useFuelStore((state) => state.fetchHistoryFeed);

  useMetaTags({
    title: t("overview.metaTitle"),
    description: t("overview.lede"),
    path: "/",
  });

  useEffect(() => {
    fetchCatalog();
    fetchSummary();
    fetchNational();
    fetchHistoryFeed();
  }, [fetchCatalog, fetchSummary, fetchNational, fetchHistoryFeed]);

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
                    count: formatLocationCount(summary.totals.outlets, locale),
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
          <CheapestVsNationalHero national={national} />

          <div className="mb-6 grid gap-[7.5px] [grid-template-columns:repeat(auto-fit,minmax(196px,1fr))]">
            <StatCard
              label={t("overview.fuelCardTitle")}
              value={formatLocationCount(summary.prices.products, locale)}
              foot={t("overview.statProductsFoot", {
                count: summary.prices.provinces,
              })}
            />
            <StatCard
              label={t("overview.historyCardTitle")}
              value={formatLocationCount(summary.prices.history_points, locale)}
              foot={t("overview.statHistoryFoot")}
              definition={t("overview.statHistoryFoot")}
            />
            <StatCard
              label={t("overview.statOutlets")}
              value={formatLocationCount(summary.totals.outlets, locale)}
              foot={t("location.familyCount", { count: 4 })}
            />
            <StatCard
              label="SPBU"
              value={formatLocationCount(summary.totals.spbu, locale)}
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
                  className="inline-flex min-h-[44px] items-center gap-[3px] text-[13px] font-semibold text-orange-700 transition-colors hover:text-orange-800 dark:text-orange-400 dark:hover:text-orange-300"
                >
                  {t("overview.provinceLink")}
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              }
            />
            <div className="grid gap-[7.5px] [grid-template-columns:repeat(auto-fit,minmax(238px,1fr))]">
              <RunningLinkCard
                to="/harga"
                icon={Fuel}
                title={t("overview.fuelCardTitle")}
                unit={t("overview.fuelCardUnit", {
                  products: summary.prices.products,
                  provinces: summary.prices.provinces,
                })}
                value={formatLocationCount(summary.prices.products, locale)}
              >
                <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  {t("overview.runningTag")}
                </span>
                <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  {summary.prices.source_status}
                </span>
              </RunningLinkCard>

              <RunningLinkCard
                to="/perubahan"
                icon={History}
                title={t("overview.historyCardTitle")}
                unit={t("overview.historyCardUnit")}
                value={formatLocationCount(
                  summary.prices.history_points,
                  locale
                )}
              >
                <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  {t("overview.runningTag")}
                </span>
                <span>
                  {t("location.provinceCount", {
                    count: summary.prices.history_provinces,
                  })}
                </span>
              </RunningLinkCard>
            </div>
          </section>

          <RecentChangesStrip events={historyFeed} />

          <div className="mt-6 grid items-start gap-[7.5px] lg:grid-cols-2">
            <FreshnessRows
              summary={summary}
              catalogVersion={catalog.version}
              historySyncedAt={historyFeedSyncedAt}
            />
            <SinceLastVisitCard events={historyFeed} />
          </div>

          <section className="mt-6">
            <SectionHead
              title={t("overview.expansionTitle")}
              hint={t("overview.expansionHint")}
            />
            <div className="grid gap-[7.5px] [grid-template-columns:repeat(auto-fit,minmax(238px,1fr))]">
              {catalog.families.map((family) => {
                const Icon = familyIcons[family.id];
                return (
                  <Link
                    key={family.id}
                    to={`/lokasi/${family.id}`}
                    className={cardClass}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex min-w-0 items-center gap-[6px]">
                        <IconBadge Icon={Icon} />
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
                            {family.label}
                          </h3>
                          <p className="mt-0.5 text-xs leading-snug text-stone-500 dark:text-stone-400">
                            {t(familyBlurbKey[family.id])}
                          </p>
                        </div>
                      </div>
                      <CardArrow />
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-1">
                      <span className="text-3xl font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
                        {formatLocationCount(family.total, locale)}
                      </span>
                      <span className="rounded-[5px] border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                        {family.partition === "city"
                          ? t("location.partitionCity")
                          : t("location.partitionProvince")}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-[3px] text-[12.5px] text-stone-500 dark:text-stone-400">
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

          <section className="mt-6">
            <SectionHead
              title={t("overview.validationTitle")}
              hint={t("overview.validationHint")}
            />
            <ValidationPanel summary={summary} />
          </section>

          <NotePanel title={t("overview.noteTitle")} collapsible>
            <ul className="space-y-[3px]">
              {[
                t("overview.noteFuel"),
                t("overview.notePartition"),
                t("overview.noteProvince"),
                t("overview.noteNoMap"),
              ].map((note) => (
                <li key={note} className="flex gap-1">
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
