import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, History } from "lucide-react";
import type { NationalResponse, PriceChangeEvent } from "@/types/fuels/api";
import type { LocationSummaryResponse } from "@/types/locations/location";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import { formatSyncTime } from "@/utils/date";
import { productSlug } from "@/utils/slug";
import { SectionHead } from "@/components/shared/SectionHead";
import { useTranslation } from "@/i18n";

const LAST_VISIT_KEY = "bbm-last-visit-at";

function readLastVisit(): string | null {
  try {
    return window.localStorage.getItem(LAST_VISIT_KEY);
  } catch {
    return null;
  }
}

function latestEvents(events: PriceChangeEvent[]): PriceChangeEvent[] {
  const maxDate = events.reduce(
    (max, e) => (e.date > max ? e.date : max),
    events[0].date
  );
  return events.filter((e) => e.date === maxDate).slice(0, 5);
}

function storeVisitNow(): void {
  try {
    window.localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString());
  } catch {
    // Private mode / quota: the card simply behaves as a first visit.
  }
}

/**
 * Hero stat: the cheapest current price for the reference product against
 * its national average. PERTAMAX is the reference when sold anywhere;
 * otherwise the first product with a priced province is used, so the panel
 * never shows a fabricated comparison.
 */
export function CheapestVsNationalHero({
  national,
}: {
  national: NationalResponse | null;
}) {
  const { t, locale } = useTranslation();

  const hero = computeHero(national);

  function computeHero(national: NationalResponse | null) {
    if (!national) return null;
    const pricedFor = (product: string) =>
      national.provinces.flatMap((province) => {
        const item = province.products.find((p) => p.product === product);
        return item?.availability === "available" && item.price_rupiah != null
          ? [
              {
                province: province.province,
                slug: province.province_slug,
                price: item.price_rupiah,
              },
            ]
          : [];
      });
    const candidates = [
      "PERTAMAX",
      ...new Set(
        national.provinces.flatMap((p) =>
          p.products.map((item) => item.product)
        )
      ),
    ];
    for (const product of candidates) {
      const entries = pricedFor(product);
      if (entries.length === 0) continue;
      const cheapest = entries.reduce(
        (min, e) => (e.price < min.price ? e : min),
        entries[0]
      );
      const average = Math.round(
        entries.reduce((sum, e) => sum + e.price, 0) / entries.length
      );
      return { product, cheapest, average, count: entries.length };
    }
    return null;
  }

  if (!hero) return null;

  return (
    <section
      aria-labelledby="overview-hero-title"
      className="mb-4 rounded-[14px] border border-orange-200 bg-orange-50 px-2.5 py-2.5 dark:border-orange-900/60 dark:bg-orange-950/20"
    >
      <div className="flex flex-wrap items-start justify-between gap-[7.5px]">
        <div className="min-w-0">
          <h2
            id="overview-hero-title"
            className="text-[13px] font-bold uppercase tracking-[0.04em] text-orange-700 dark:text-orange-300"
          >
            {t("overview.heroTitle")}
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-stone-700 dark:text-stone-200">
            {t("overview.heroBody", {
              product: hero.product,
              price: formatRupiah(hero.cheapest.price, locale),
              province: hero.cheapest.province,
              average: formatRupiah(hero.average, locale),
            })}{" "}
            <span className="font-semibold tabular-nums text-stone-900 dark:text-white">
              {formatDeltaRupiah(
                hero.cheapest.price - hero.average,
                undefined,
                locale
              )}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-[3px]">
          <Link
            to={`/peringkat?product=${encodeURIComponent(hero.product)}`}
            className="inline-flex min-h-[44px] items-center gap-[3px] rounded-full bg-orange-700 px-2.5 py-1 text-[12.5px] font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            {t("overview.heroLink")}
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
          <Link
            to={`/produk/${productSlug(hero.product)}`}
            className="inline-flex min-h-[44px] items-center rounded-full border border-orange-300 bg-stone-50 px-2.5 py-1 text-[12.5px] font-semibold text-orange-800 transition-colors hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-orange-800 dark:bg-stone-900 dark:text-orange-300"
          >
            {t("product.title", { product: hero.product })}
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Strip of the most recent change-feed events (the latest recorded date),
 * each linking to its province. Hidden until the feed has loaded so an
 * empty strip never masquerades as "no recent changes".
 */
export function RecentChangesStrip({
  events,
}: {
  events: PriceChangeEvent[] | null;
}) {
  const { t, locale } = useTranslation();

  const latest = !events || events.length === 0 ? [] : latestEvents(events);

  if (!events) return null;

  return (
    <section className="mt-4">
      <SectionHead
        title={t("overview.recentTitle")}
        hint={t("overview.recentHint")}
        action={
          <Link
            to="/perubahan"
            className="inline-flex min-h-[44px] items-center gap-[3px] text-[13px] font-semibold text-orange-700 transition-colors hover:text-orange-800 dark:text-orange-400 dark:hover:text-orange-300"
          >
            {t("overview.viewChanges")}
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        }
      />
      {latest.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
          {t("overview.recentEmpty")}
        </p>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
          {latest.map((event, index) => (
            <li
              key={`${event.date}-${event.province_slug}-${event.product}-${index}`}
            >
              <Link
                to={`/provinsi/${event.province_slug}`}
                className="flex flex-wrap items-center justify-between gap-0.5 px-2.5 py-2 transition-colors hover:bg-orange-50/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-orange-600 dark:hover:bg-orange-950/20"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-semibold text-stone-800 dark:text-stone-100">
                    {event.province} · {event.product}
                  </span>
                  <span className="block text-[12px] tabular-nums text-stone-500 dark:text-stone-400">
                    {event.date}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[13px] font-bold tabular-nums text-stone-900 dark:text-white">
                    {formatRupiah(event.old_price, locale)} →{" "}
                    {formatRupiah(event.new_price, locale)}
                  </span>
                  <span
                    className={`block text-[12px] font-semibold tabular-nums ${
                      event.change_absolute > 0
                        ? "text-red-600 dark:text-red-400"
                        : event.change_absolute < 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-stone-500 dark:text-stone-400"
                    }`}
                  >
                    {formatDeltaRupiah(
                      event.change_absolute,
                      event.change_percent,
                      locale
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Per-family freshness rows. Prices and history carry real sync timestamps;
 * the location catalogue records only a version, so its row says exactly
 * that instead of inventing a refresh time.
 */
export function FreshnessRows({
  summary,
  catalogVersion,
  historySyncedAt,
}: {
  summary: LocationSummaryResponse;
  catalogVersion: string;
  historySyncedAt: string | null;
}) {
  const { t, locale } = useTranslation();
  const unknown = t("freshness.unknownTime");

  const rows = [
    {
      label: t("overview.freshnessPrices"),
      value: formatSyncTime(summary.prices.synced_at, undefined, locale),
    },
    {
      label: t("overview.freshnessHistory"),
      value: historySyncedAt
        ? formatSyncTime(historySyncedAt, undefined, locale)
        : unknown,
    },
    {
      label: t("overview.freshnessLocations"),
      value: t("overview.freshnessLocationsNote", { version: catalogVersion }),
    },
  ];

  return (
    <section
      aria-labelledby="overview-freshness-title"
      className="rounded-[14px] border border-stone-200 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
    >
      <h2
        id="overview-freshness-title"
        className="flex items-center gap-0.5 text-[13px] font-bold text-stone-900 dark:text-white"
      >
        <History
          size={15}
          aria-hidden="true"
          className="text-orange-600 dark:text-orange-400"
        />
        {t("overview.freshnessTitle")}
      </h2>
      <dl className="mt-1.5 divide-y divide-stone-200 dark:divide-stone-800">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-[7.5px] py-1.5"
          >
            <dt className="text-[13px] font-medium text-stone-600 dark:text-stone-300">
              {row.label}
            </dt>
            <dd className="shrink-0 text-right text-[12.5px] font-semibold tabular-nums text-stone-800 dark:text-stone-100">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * "Changed since your last visit" card. The previous visit timestamp lives
 * in localStorage (`bbm-last-visit-at`, the app's storage convention); the
 * count compares change-feed event dates against that day. First visits get
 * an honest explainer instead of a fabricated count.
 */
export function SinceLastVisitCard({
  events,
}: {
  events: PriceChangeEvent[] | null;
}) {
  const { t, locale } = useTranslation();
  const [previousVisit] = useState<string | null>(() => readLastVisit());

  useEffect(() => {
    storeVisitNow();
  }, []);

  if (!events) return null;

  const body = (() => {
    if (!previousVisit) return t("overview.sinceVisitFirst");
    const sinceDate = previousVisit.slice(0, 10);
    const count = events.filter((e) => e.date > sinceDate).length;
    const when = formatSyncTime(previousVisit, undefined, locale);
    return count > 0
      ? t("overview.sinceVisitBody", { count, date: when })
      : t("overview.sinceVisitNone", { date: when });
  })();

  return (
    <section
      aria-labelledby="overview-since-title"
      className="rounded-[14px] border border-stone-200 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
    >
      <h2
        id="overview-since-title"
        className="text-[13px] font-bold text-stone-900 dark:text-white"
      >
        {t("overview.sinceVisitTitle")}
      </h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600 dark:text-stone-300">
        {body}
      </p>
      <Link
        to="/perubahan"
        className="mt-2 inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
      >
        {t("overview.viewChanges")}
        <ArrowRight size={13} aria-hidden="true" />
      </Link>
    </section>
  );
}
