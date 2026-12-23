import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Rss } from "lucide-react";
import { apiClient } from "@/api/client";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { getFileUrl } from "@/utils/canonical-url";
import { formatSyncTime, formatDateOnly } from "@/utils/date";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/shared/PageHeader";
import { siteCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { TrustSection } from "@/components/shared/TrustSection";
import type {
  HistoryFeedResponse,
  HistoryIndexResponse,
  IndexResponse,
} from "@/types/fuels/api";
import type { LocationSummaryResponse } from "@/types/locations/location";

type ComponentState = "operational" | "degraded" | "down" | "unknown";

interface StatusData {
  index: IndexResponse | null;
  historyIndex: HistoryIndexResponse | null;
  feed: HistoryFeedResponse | null;
  summary: LocationSummaryResponse | null;
  pricesFailed: boolean;
  historyFailed: boolean;
  locationsFailed: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** PG-16: per-component status read from the deployed snapshot itself. */
export default function StatusPage() {
  const { t, locale, formatters } = useTranslation();
  const [data, setData] = useState<StatusData | null>(null);

  useMetaTags({
    title: t("status.title"),
    description: t("status.lede"),
    path: "/status",
  });
  useJsonLd(webPageSchema(t("status.title"), { path: "/status", locale }));

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      apiClient.getIndex(),
      apiClient.getHistoryIndex(),
      apiClient.getHistoryFeed(),
      apiClient.getLocationSummary(),
    ]).then(([index, historyIndex, feed, summary]) => {
      if (cancelled) return;
      setData({
        index: index.status === "fulfilled" ? index.value : null,
        historyIndex:
          historyIndex.status === "fulfilled" ? historyIndex.value : null,
        feed: feed.status === "fulfilled" ? feed.value : null,
        summary: summary.status === "fulfilled" ? summary.value : null,
        pricesFailed: index.status === "rejected",
        historyFailed:
          historyIndex.status === "rejected" && feed.status === "rejected",
        locationsFailed: summary.status === "rejected",
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const pricesState: ComponentState = !data
    ? "unknown"
    : data.pricesFailed
      ? "down"
      : data.index?.source_status === "fallback"
        ? "degraded"
        : "operational";
  const historyState: ComponentState = !data
    ? "unknown"
    : data.historyFailed
      ? "down"
      : data.feed || data.historyIndex
        ? "operational"
        : "down";
  const locationsState: ComponentState = !data
    ? "unknown"
    : data.locationsFailed
      ? "down"
      : "operational";

  const overall: ComponentState = [
    pricesState,
    historyState,
    locationsState,
  ].includes("down")
    ? "down"
    : [pricesState, historyState, locationsState].includes("degraded")
      ? "degraded"
      : data
        ? "operational"
        : "unknown";

  const overallKey =
    overall === "operational"
      ? "status.overallOperational"
      : overall === "degraded"
        ? "status.overallDegraded"
        : overall === "down"
          ? "status.overallDown"
          : "status.title";
  const stateLabel = (state: ComponentState) =>
    state === "operational"
      ? t("status.stateOperational")
      : state === "degraded"
        ? t("status.stateDegraded")
        : state === "down"
          ? t("status.stateDown")
          : t("status.title");

  const last90 = useMemo(() => {
    if (!data?.feed || data.feed.events.length === 0) return [];
    const counts = new Map<string, number>();
    let latest = "";
    for (const event of data.feed.events) {
      counts.set(event.date, (counts.get(event.date) ?? 0) + 1);
      if (event.date > latest) latest = event.date;
    }
    const latestMs = Date.parse(`${latest}T00:00:00Z`);
    const windowStart = latestMs - 89 * DAY_MS;
    return [...counts.entries()]
      .filter(([date]) => Date.parse(`${date}T00:00:00Z`) >= windowStart)
      .sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [data]);

  const incidents: string[] = [];
  if (data) {
    if (data.index?.source_status === "fallback") {
      incidents.push(
        t("status.incidentFallback", {
          time: formatSyncTime(data.index.synced_at, new Date(), locale),
        })
      );
    }
    if (data.summary && !data.summary.validation.all_ok) {
      incidents.push(t("status.incidentValidation"));
    }
    if (data.pricesFailed) {
      incidents.push(
        t("status.incidentFetchFailed", {
          component: t("status.componentPrices"),
        })
      );
    }
    if (data.historyFailed) {
      incidents.push(
        t("status.incidentFetchFailed", {
          component: t("status.componentHistory"),
        })
      );
    }
    if (data.locationsFailed) {
      incidents.push(
        t("status.incidentFetchFailed", {
          component: t("status.componentLocations"),
        })
      );
    }
  }

  const badgeTone = (state: ComponentState) =>
    state === "operational"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
      : state === "degraded"
        ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
        : state === "down"
          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          : "border-stone-200 bg-stone-100 text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300";

  const cardClass =
    "rounded-[14px] border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900";
  const maxCount = Math.max(1, ...last90.map(([, count]) => count));

  return (
    <div>
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={siteCrumbs({ label: t("status.title") })}
        title={t("status.title")}
        lede={t("status.lede")}
        badges={
          data
            ? [
                {
                  label: `${t("status.title")}: ${t(overallKey)}`,
                  tone:
                    overall === "operational"
                      ? "success"
                      : overall === "degraded"
                        ? "warn"
                        : "neutral",
                },
              ]
            : undefined
        }
      />

      {!data ? (
        <SkeletonLoader count={3} />
      ) : (
        <>
          <div className="grid gap-[9px] md:grid-cols-3">
            <section className={cardClass} aria-label={t("status.pricesTitle")}>
              <div className="flex items-center justify-between gap-0.5">
                <h2 className="text-sm font-bold text-stone-900 dark:text-white">
                  {t("status.pricesTitle")}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-xs font-semibold ${badgeTone(pricesState)}`}
                >
                  {stateLabel(pricesState)}
                </span>
              </div>
              {data.index ? (
                <ul className="mt-2 space-y-[3px] text-[13px] text-stone-600 dark:text-stone-400">
                  <li>
                    {t("status.lastSync", {
                      time: formatSyncTime(
                        data.index.synced_at,
                        new Date(),
                        locale
                      ),
                    })}
                  </li>
                  {data.index.pertamina_updated_at && (
                    <li>
                      {t("status.effectiveSince", {
                        time: formatSyncTime(
                          data.index.pertamina_updated_at,
                          new Date(),
                          locale
                        ),
                      })}
                    </li>
                  )}
                  {data.index.source_status && (
                    <li>
                      {t("status.sourceStatus", {
                        status: data.index.source_status,
                      })}
                    </li>
                  )}
                  <li>
                    {t("status.provincesProducts", {
                      provinces: formatters.number(data.index.provinsi_count),
                      products: formatters.number(
                        Object.values(data.index.provinsi)[0]?.products_count ??
                          9
                      ),
                    })}
                  </li>
                </ul>
              ) : (
                <p className="mt-2 text-[13px] text-stone-500 dark:text-stone-400">
                  {stateLabel(pricesState)}
                </p>
              )}
            </section>

            <section
              className={cardClass}
              aria-label={t("status.historyTitle")}
            >
              <div className="flex items-center justify-between gap-0.5">
                <h2 className="text-sm font-bold text-stone-900 dark:text-white">
                  {t("status.historyTitle")}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-xs font-semibold ${badgeTone(historyState)}`}
                >
                  {stateLabel(historyState)}
                </span>
              </div>
              <ul className="mt-2 space-y-[3px] text-[13px] text-stone-600 dark:text-stone-400">
                {data.feed && (
                  <li>
                    {t("status.lastSync", {
                      time: formatSyncTime(
                        data.feed.synced_at,
                        new Date(),
                        locale
                      ),
                    })}
                  </li>
                )}
                {data.historyIndex && (
                  <li>
                    {t("status.historyPoints", {
                      count: data.historyIndex.provinsi.reduce(
                        (sum, p) => sum + p.point_count,
                        0
                      ),
                    })}
                  </li>
                )}
              </ul>
            </section>

            <section
              className={cardClass}
              aria-label={t("status.locationsTitle")}
            >
              <div className="flex items-center justify-between gap-0.5">
                <h2 className="text-sm font-bold text-stone-900 dark:text-white">
                  {t("status.locationsTitle")}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-xs font-semibold ${badgeTone(locationsState)}`}
                >
                  {stateLabel(locationsState)}
                </span>
              </div>
              {data.summary ? (
                <ul className="mt-2 space-y-[3px] text-[13px] text-stone-600 dark:text-stone-400">
                  <li>
                    {t("status.familyCounts", {
                      spbu: formatters.number(data.summary.totals.spbu),
                      lpg: formatters.number(data.summary.totals.lpg),
                      ev: formatters.number(data.summary.totals.ev),
                      bright: formatters.number(data.summary.totals.bright),
                    })}
                  </li>
                  <li>
                    {data.summary.validation.all_ok
                      ? t("status.validationOk")
                      : t("status.validationBad")}
                  </li>
                  <li>
                    {t("status.lastSync", {
                      time: formatSyncTime(
                        data.summary.prices.synced_at,
                        new Date(),
                        locale
                      ),
                    })}
                  </li>
                  <li className="text-xs text-stone-500 dark:text-stone-500">
                    {t("status.locationsNote")}
                  </li>
                </ul>
              ) : (
                <p className="mt-2 text-[13px] text-stone-500 dark:text-stone-400">
                  {stateLabel(locationsState)}
                </p>
              )}
            </section>
          </div>

          <TrustSection title={t("status.last90Title")}>
            <p>{t("status.last90Hint")}</p>
            {last90.length === 0 ? (
              <p>{t("status.noHistory90")}</p>
            ) : (
              <ul className="space-y-[3px]">
                {last90.map(([date, count]) => (
                  <li
                    key={date}
                    className="flex items-center gap-[7.5px] text-[13px]"
                  >
                    <span className="w-36 shrink-0 tabular-nums text-stone-600 dark:text-stone-400">
                      {formatDateOnly(date, locale)}
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-2.5 rounded-full bg-orange-500/80"
                      style={{
                        width: `${Math.max(4, (count / maxCount) * 220)}px`,
                      }}
                    />
                    <span className="tabular-nums text-stone-700 dark:text-stone-300">
                      {formatters.number(count)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </TrustSection>

          <TrustSection title={t("status.incidentsTitle")}>
            {incidents.length === 0 ? (
              <p>{t("status.incidentsEmpty")}</p>
            ) : (
              <ul className="list-disc space-y-0.5 pl-3">
                {incidents.map((incident) => (
                  <li key={incident}>{incident}</li>
                ))}
              </ul>
            )}
            <p className="flex flex-wrap items-center gap-0.5">
              <a
                href={getFileUrl("/status.xml")}
                className="inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
              >
                <Rss size={14} aria-hidden="true" />
                {t("status.rss")}
              </a>
              <span>{t("status.rssHint")}</span>
            </p>
            <p>
              <Link
                to="/tentang/data"
                className="font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400"
              >
                {t("status.viewAboutData")}
              </Link>
            </p>
          </TrustSection>
        </>
      )}
    </div>
  );
}
