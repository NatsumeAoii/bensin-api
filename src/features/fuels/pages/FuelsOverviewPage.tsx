import { useEffect } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  BarChart3,
  Fuel,
  Globe2,
  History,
  Landmark,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { extractDistinctProducts } from "@/utils/products";
import { formatSyncTime } from "@/utils/date";
import { useMetaTags } from "@/utils/meta-tags";
import { FUELS_OVERVIEW_PATH } from "@/utils/sections";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionHead } from "@/components/shared/SectionHead";
import { useTranslation, type TranslationKey } from "@/i18n";

const cardClass =
  "group relative flex flex-col overflow-hidden rounded-[14px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:hover:border-stone-700 dark:shadow-none";

const fuelCards: Array<{
  to: string;
  icon: LucideIcon;
  titleKey: TranslationKey;
  blurbKey: TranslationKey;
}> = [
  {
    to: "/harga",
    icon: Fuel,
    titleKey: "nav.fuelPrices",
    blurbKey: "fuels.overview.pricesBlurb",
  },
  {
    to: "/peringkat",
    icon: BarChart3,
    titleKey: "ranking.title",
    blurbKey: "ranking.lede",
  },
  {
    to: "/perubahan",
    icon: History,
    titleKey: "nav.changes",
    blurbKey: "changes.lede",
  },
  {
    to: "/provinsi",
    icon: Landmark,
    titleKey: "nav.provinces",
    blurbKey: "provinceList.lede",
  },
  {
    to: "/nasional",
    icon: Globe2,
    titleKey: "nav.national",
    blurbKey: "national.lede",
  },
];

/**
 * Fuels landing page (the first tab in the Fuels subnav, mirroring the
 * Stations overview): a hub linking every fuel price surface.
 */
export default function FuelsOverviewPage() {
  const { t, locale } = useTranslation();
  const national = useFuelStore((state) => state.national);
  const fetchNational = useFuelStore((state) => state.fetchNational);

  useMetaTags({
    title: t("fuels.overview.title"),
    description: t("fuels.overview.lede"),
    path: FUELS_OVERVIEW_PATH,
  });

  useEffect(() => {
    fetchNational();
  }, [fetchNational]);

  const products = national ? extractDistinctProducts(national.provinces) : [];

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={fuelsCrumbs(t, { label: t("nav.overview") })}
        title={t("fuels.overview.title")}
        lede={t("fuels.overview.lede")}
        badges={
          national
            ? [
                {
                  label: t("overview.productsPill", { count: products.length }),
                  tone: "brand" as const,
                },
                {
                  label: t("national.provinceCount", {
                    count: national.provinces.length,
                  }),
                  tone: "neutral" as const,
                },
                {
                  label: t("national.updated", {
                    time: formatSyncTime(national.synced_at, undefined, locale),
                  }),
                  tone: "neutral" as const,
                },
              ]
            : undefined
        }
      />

      <section>
        <SectionHead
          title={t("fuels.overview.exploreTitle")}
          hint={t("fuels.overview.exploreHint")}
        />
        <div className="grid gap-[7.5px] [grid-template-columns:repeat(auto-fit,minmax(238px,1fr))]">
          {fuelCards.map(({ to, icon: Icon, titleKey, blurbKey }) => (
            <Link key={to} to={to} className={cardClass}>
              <div className="flex items-start justify-between gap-0.5">
                <div className="flex min-w-0 items-center gap-[6px]">
                  <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400">
                    <Icon size={18} aria-hidden="true" />
                  </div>
                  <h3 className="text-[15px] font-bold leading-tight text-stone-900 dark:text-white">
                    {t(titleKey)}
                  </h3>
                </div>
                <ArrowRight
                  size={16}
                  className="mt-0.5 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-stone-600"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-stone-600 dark:text-stone-300">
                {t(blurbKey)}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
