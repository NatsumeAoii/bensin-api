import { useEffect, useMemo, useState, useCallback } from "react";
import { AlertTriangle } from "lucide-react";
import { useFuelStore } from "@/stores/fuel-store";
import { filterByName } from "@/utils/search";
import type { PriceChangeEvent } from "@/types/api";
import { SearchFilter } from "@/components/SearchFilter";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { RefreshButton } from "@/components/RefreshButton";
import { StaleTimeBanner } from "@/components/StaleTimeBanner";
import { PriceChangeTimeline } from "@/components/PriceChangeTimeline";
import { NotePanel } from "@/components/NotePanel";
import { PageHeader } from "@/components/PageHeader";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useVisibilityRefresh } from "@/utils/use-visibility-refresh";
import { useTranslation } from "@/i18n";
import { WarningBanner } from "@/components/WarningBanner";

type DateRange = "7d" | "30d" | "all";

function filterByDateRange(
  events: PriceChangeEvent[],
  range: DateRange
): PriceChangeEvent[] {
  if (range === "all") return events;
  const days = range === "7d" ? 7 : 30;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return events.filter((e) => e.date >= cutoffStr);
}

const pillBase =
  "inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
const pillActive =
  "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
const pillIdle =
  "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white";

export default function PriceChangePage() {
  const { t } = useTranslation();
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

  const [selectedProduct, setSelectedProduct] = useState<string>("");
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [searchQuery, setSearchQuery] = useState("");

  useDocumentTitle(t("changes.title"));
  useCanonicalUrl("/perubahan");
  useMetaTags({
    title: t("changes.title"),
    description: t("changes.lede"),
  });
  useJsonLd(webPageSchema(t("changes.title")));

  const handleVisibilityRefresh = useCallback(() => {
    // Cache-respecting: the feed only re-fetches when nothing is loaded.
    fetchHistoryFeed();
  }, [fetchHistoryFeed]);

  useVisibilityRefresh(handleVisibilityRefresh);

  useEffect(() => {
    fetchHistoryFeed();
  }, [fetchHistoryFeed]);

  const products = useMemo(() => {
    if (!historyFeed) return [];
    const names = new Set<string>();
    for (const event of historyFeed) {
      names.add(event.product);
    }
    return Array.from(names);
  }, [historyFeed]);

  const effectiveProduct = selectedProduct;

  const filteredEvents = useMemo(() => {
    if (!historyFeed) return [];
    let events = historyFeed;
    if (effectiveProduct) {
      events = events.filter((e) => e.product === effectiveProduct);
    }
    events = filterByDateRange(events, dateRange);
    events = filterByName(events, (e) => e.province, searchQuery);
    return events;
  }, [historyFeed, effectiveProduct, dateRange, searchQuery]);

  const totals = useMemo(() => {
    const feed = historyFeed ?? [];
    let up = 0;
    let down = 0;
    const provinces = new Set<string>();
    for (const event of feed) {
      if (event.change_absolute > 0) up++;
      else if (event.change_absolute < 0) down++;
      provinces.add(event.province_slug);
    }
    return { total: feed.length, up, down, provinces: provinces.size };
  }, [historyFeed]);

  if (historyFeedLoading && !historyFeed) {
    return (
      <div>
        <div className="mb-6 space-y-3">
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

  return (
    <div className="pb-2">
      <ChangesHeader
        totals={totals}
        syncedAt={historyFeedSyncedAt ?? undefined}
        onRefresh={handleRefresh}
        loading={historyFeedLoading}
      />

      {historyFeedSyncedAt && (
        <div className="mb-5">
          <StaleTimeBanner syncedAt={historyFeedSyncedAt} />
        </div>
      )}
      {historyFeedFailures.length > 0 && (
        <div className="mb-5">
          <WarningBanner
            icon={AlertTriangle}
            message={t("changes.partial", {
              count: historyFeedFailures.length,
            })}
            action={{ label: t("error.retry"), onClick: handleRefresh }}
          />
        </div>
      )}

      <nav aria-label={t("national.selectProduct")} className="mb-4">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("national.products")}
        >
          <button
            type="button"
            onClick={() => setSelectedProduct("")}
            aria-pressed={effectiveProduct === ""}
            className={`${pillBase} ${
              effectiveProduct === "" ? pillActive : pillIdle
            }`}
          >
            {t("changes.allProducts")}
          </button>
          {products.map((name) => {
            const isActive = effectiveProduct === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedProduct(name)}
                aria-pressed={isActive}
                className={`${pillBase} ${isActive ? pillActive : pillIdle}`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </nav>

      <div
        className="mb-4 flex flex-wrap gap-1.5"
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
            onClick={() => setDateRange(opt.key)}
            aria-pressed={dateRange === opt.key}
            className={`${pillBase} ${
              dateRange === opt.key ? pillActive : pillIdle
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="mb-5">
        <SearchFilter
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t("changes.searchPlaceholder")}
          label={t("changes.searchPlaceholder")}
        />
      </div>

      <section aria-label={t("changes.title")}>
        {filteredEvents.length === 0 ? (
          <EmptyState message={t("changes.empty")} />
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
      crumbs={[
        { label: t("nav.overview"), to: "/" },
        { label: t("nav.changes") },
      ]}
      title={t("changes.title")}
      lede={t("changes.lede")}
      badges={
        totals
          ? [
              {
                label: t("changes.totalPill", { count: totals.total }),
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
