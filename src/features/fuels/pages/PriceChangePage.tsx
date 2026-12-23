import { useEffect, useMemo, useCallback } from "react";
import { AlertTriangle, Download } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { filterByName } from "@/features/search/search";
import type { PriceChangeEvent } from "@/types/fuels/api";
import { SearchFilter } from "@/components/shared/SearchFilter";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { RefreshButton } from "@/components/shared/RefreshButton";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import { PriceChangeTimeline } from "@/features/fuels/components/PriceChangeTimeline";
import { NotePanel } from "@/components/shared/NotePanel";
import { PageHeader } from "@/components/shared/PageHeader";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/hooks/use-visibility-refresh";
import { useTranslation } from "@/i18n";
import { WarningBanner } from "@/components/shared/WarningBanner";
import { SaveViewButton } from "@/features/personal/saved-views/SaveViewButton";
import { enumField, stringField, useUrlState } from "@/hooks/use-url-state";
import {
  addDaysToDateString,
  formatDateOnly,
  jakartaDateString,
} from "@/utils/date";
import { exportToCsv } from "@/utils/csv-export";
import { downloadText } from "@/utils/download";
import {
  buildChangeDigestMarkdown,
  changeEventCsvRows,
} from "@/features/fuels/history-digest";
import { sortProductNames } from "@/utils/products";

type DateRange = "7d" | "30d" | "all";

// PG-06: all three filters live in the URL (?product=&range=&q=) so reloads,
// Back/Forward, and shared links restore the exact view. Defaults are
// omitted from the URL. (Left unannotated so useUrlState infers field types,
// matching the other list pages.)
const CHANGES_FILTER_SPEC = {
  product: stringField(""),
  range: enumField(["7d", "30d", "all"] as const, "all"),
  q: stringField(""),
};

function filterByDateRange(
  events: PriceChangeEvent[],
  range: DateRange
): PriceChangeEvent[] {
  if (range === "all") return events;
  const days = range === "7d" ? 7 : 30;
  // Day-granular cutoff in Asia/Jakarta, matching the date-only event dates.
  const cutoff = addDaysToDateString(jakartaDateString(), -days);
  return events.filter((e) => e.date >= cutoff);
}

const pillBase =
  "inline-flex min-h-[44px] items-center rounded-full px-2.5 py-1 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
const pillActive =
  "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
const pillIdle =
  "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white";

const digestButtonClass =
  "inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-stone-50 px-2 py-1 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white";

export default function PriceChangePage() {
  const { t, locale } = useTranslation();
  const {
    historyFeed,
    historyFeedLoading,
    historyFeedError,
    historyFeedSyncedAt,
    historyFeedFailures,
    retryCount,
    fetchHistoryFeed,
    retry,
  } = useFuelStore();

  const [filters, setFilters] = useUrlState(CHANGES_FILTER_SPEC);
  const {
    product: selectedProduct,
    range: dateRange,
    q: searchQuery,
  } = filters;

  useMetaTags({
    title: t("changes.title"),
    description: t("changes.lede"),
    path: "/perubahan",
  });
  useJsonLd(webPageSchema(t("changes.title"), { path: "/perubahan", locale }));

  const handleVisibilityRefresh = useCallback(() => {
    // S07: refresh for real when stale — the visibility hook already gates
    // on the staleness window, so a cache-respecting fetch here would be a
    // no-op on an already-loaded feed.
    fetchHistoryFeed(true);
  }, [fetchHistoryFeed]);

  useVisibilityRefresh(handleVisibilityRefresh);

  useEffect(() => {
    fetchHistoryFeed();
  }, [fetchHistoryFeed]);

  const productCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (historyFeed) {
      for (const event of historyFeed) {
        counts.set(event.product, (counts.get(event.product) ?? 0) + 1);
      }
    }
    return counts;
  }, [historyFeed]);

  const products = useMemo(
    () => sortProductNames([...productCounts.keys()]),
    [productCounts]
  );

  const filteredEvents = useMemo(() => {
    if (!historyFeed) return [];
    let events = historyFeed;
    if (selectedProduct) {
      events = events.filter((e) => e.product === selectedProduct);
    }
    events = filterByDateRange(events, dateRange);
    events = filterByName(
      events,
      (e) => `${e.province} ${e.product}`,
      searchQuery.trim()
    );
    return events;
  }, [historyFeed, selectedProduct, dateRange, searchQuery]);

  // PG-06: header totals describe the FILTERED set, labelled as such.
  const totals = useMemo(() => {
    let up = 0;
    let down = 0;
    const provinces = new Set<string>();
    for (const event of filteredEvents) {
      if (event.change_absolute > 0) up++;
      else if (event.change_absolute < 0) down++;
      provinces.add(event.province_slug);
    }
    return {
      total: filteredEvents.length,
      up,
      down,
      provinces: provinces.size,
    };
  }, [filteredEvents]);

  const hasActiveFilters =
    selectedProduct !== "" || dateRange !== "all" || searchQuery.trim() !== "";

  function clearFilters() {
    setFilters({ product: "", range: "all", q: "" });
  }

  function handleExportCsv() {
    if (filteredEvents.length === 0) return;
    const headers = [
      t("history.date"),
      t("national.csvProvince"),
      t("history.product"),
      t("changes.csvOldPrice"),
      t("changes.csvNewPrice"),
      t("history.change"),
    ];
    exportToCsv(
      `ringkasan-perubahan-${jakartaDateString()}.csv`,
      headers,
      changeEventCsvRows(filteredEvents, locale)
    );
  }

  function handleExportMarkdown() {
    if (filteredEvents.length === 0) return;
    const content = buildChangeDigestMarkdown(filteredEvents, {
      title: t("changes.digestTitle"),
      generatedLabel: t("changes.digestGenerated", {
        date: formatDateOnly(jakartaDateString(), locale, "long"),
      }),
      locale,
      headings: {
        date: t("history.date"),
        province: t("national.csvProvince"),
        product: t("history.product"),
        oldPrice: t("changes.csvOldPrice"),
        newPrice: t("changes.csvNewPrice"),
        change: t("history.change"),
      },
    });
    downloadText(
      `ringkasan-perubahan-${jakartaDateString()}.md`,
      content,
      "text/markdown;charset=utf-8"
    );
  }

  if (historyFeedLoading && !historyFeed) {
    return (
      <div>
        <div className="mb-4 space-y-[7.5px]">
          <div className="h-4 w-52 rounded-md shimmer" />
          <div className="h-9 w-64 rounded-lg shimmer" />
          <div className="h-4 w-80 rounded-md shimmer" />
        </div>
        <SkeletonLoader count={6} />
      </div>
    );
  }

  if (historyFeedError && !historyFeed) {
    return (
      <div>
        <ChangesHeader />
        <ErrorState
          message={historyFeedError}
          onRetry={() => retry("historyFeed")}
          disabled={(retryCount["historyFeed"] ?? 0) >= 3}
        />
      </div>
    );
  }

  function handleRefresh() {
    fetchHistoryFeed(true);
  }

  const feedIsEmpty = (historyFeed?.length ?? 0) === 0;

  return (
    <div className="pb-1.5">
      <ChangesHeader
        totals={totals}
        syncedAt={historyFeedSyncedAt ?? undefined}
        onRefresh={handleRefresh}
        loading={historyFeedLoading}
      />

      <div className="mb-2.5">
        <SaveViewButton />
      </div>

      {historyFeedSyncedAt && (
        <div className="mb-3">
          <StaleTimeBanner syncedAt={historyFeedSyncedAt} />
        </div>
      )}
      {historyFeedFailures.length > 0 && (
        <div className="mb-3">
          <WarningBanner
            icon={AlertTriangle}
            message={t("changes.partial", {
              count: historyFeedFailures.length,
            })}
            action={{ label: t("error.retry"), onClick: handleRefresh }}
          />
        </div>
      )}

      <nav aria-label={t("national.selectProduct")} className="mb-2.5">
        <div
          className="flex flex-wrap gap-[3px]"
          role="group"
          aria-label={t("national.products")}
        >
          <button
            type="button"
            onClick={() => setFilters({ product: "" })}
            aria-pressed={selectedProduct === ""}
            className={`${pillBase} ${
              selectedProduct === "" ? pillActive : pillIdle
            }`}
          >
            {t("changes.allProducts")}
          </button>
          {products.map((name) => {
            const isActive = selectedProduct === name;
            const count = productCounts.get(name) ?? 0;
            return (
              <button
                key={name}
                type="button"
                onClick={() => setFilters({ product: name })}
                aria-pressed={isActive}
                className={`${pillBase} ${isActive ? pillActive : pillIdle}`}
              >
                {name} <span className="ml-0.5 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div
        className="mb-2.5 flex flex-wrap gap-[3px]"
        role="group"
        aria-label={t("changes.dateRange")}
      >
        {[
          { key: "7d" as const, label: t("changes.7days") },
          { key: "30d" as const, label: t("changes.30days") },
          { key: "all" as const, label: t("changes.allTime") },
        ].map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setFilters({ range: opt.key })}
            aria-pressed={dateRange === opt.key}
            className={`${pillBase} ${
              dateRange === opt.key ? pillActive : pillIdle
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="mb-2">
        <SearchFilter
          value={searchQuery}
          onChange={(value) => setFilters({ q: value })}
          placeholder={t("changes.searchPlaceholder")}
          label={t("changes.searchPlaceholder")}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-0.5">
        <p
          aria-live="polite"
          className="text-xs text-stone-500 dark:text-stone-400"
        >
          {t("changes.showingCount", {
            count: filteredEvents.length,
            total: historyFeed?.length ?? 0,
          })}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-[44px] items-center rounded-full px-1.5 py-0.5 text-[12px] font-semibold text-orange-700 underline-offset-2 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400"
          >
            {t("changes.clearFilters")}
          </button>
        )}
        <span className="ml-auto flex flex-wrap gap-[3px]">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEvents.length === 0}
            className={digestButtonClass}
          >
            <Download size={13} aria-hidden="true" />
            {t("changes.downloadCsv")}
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={filteredEvents.length === 0}
            className={digestButtonClass}
          >
            <Download size={13} aria-hidden="true" />
            {t("changes.downloadMarkdown")}
          </button>
        </span>
      </div>

      <section aria-label={t("changes.title")}>
        {feedIsEmpty ? (
          <div className="space-y-[7.5px]">
            <EmptyState message={t("changes.empty")} />
            <p className="text-center text-xs text-stone-500 dark:text-stone-400">
              {t("changes.emptyFeedDesc")}
            </p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            message={t("changes.emptyFiltered")}
            action={{ label: t("changes.clearFilters"), onClick: clearFilters }}
          />
        ) : (
          <PriceChangeTimeline events={filteredEvents} />
        )}
      </section>

      <NotePanel title={t("changes.noteTitle")}>
        <p>{t("changes.noteBody")}</p>
      </NotePanel>
    </div>
  );
}

interface ChangesHeaderProps {
  totals?: {
    total: number;
    up: number;
    down: number;
    provinces: number;
  };
  syncedAt?: string;
  onRefresh?: () => void;
  loading?: boolean;
}

function ChangesHeader({
  totals,
  onRefresh,
  loading = false,
}: ChangesHeaderProps) {
  const { t } = useTranslation();
  return (
    <PageHeader
      breadcrumbLabel={t("layout.breadcrumb")}
      crumbs={fuelsCrumbs(t, { label: t("nav.changes") })}
      title={t("changes.title")}
      lede={t("changes.lede")}
      badges={
        totals
          ? [
              {
                label: t("changes.filteredCount", { count: totals.total }),
                tone: "brand" as const,
              },
              {
                label: t("changes.provincesPill", {
                  count: totals.provinces,
                }),
                tone: "neutral" as const,
              },
              {
                label: t("changes.downPill", { count: totals.down }),
                tone: "success" as const,
              },
              {
                label: t("changes.upPill", { count: totals.up }),
                tone: "warn" as const,
              },
            ]
          : undefined
      }
      action={
        onRefresh ? (
          <RefreshButton onRefresh={onRefresh} loading={loading} />
        ) : undefined
      }
    />
  );
}
