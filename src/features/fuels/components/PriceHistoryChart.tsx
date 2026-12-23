import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { TrendingUp, AlertCircle, Download } from "lucide-react";
import { apiClient, ApiError } from "@/api/client";
import type { HistoryResponse } from "@/types/fuels/api";
import {
  filterByRange,
  HISTORY_RANGE_DAYS,
  type HistoryRangeKey,
} from "@/features/fuels/history-range";
import { isTransientError } from "@/utils/api-error";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import { getProductColor } from "@/utils/products";
import { computePerSeriesStats } from "@/features/fuels/history-stats";
import { exportToCsv } from "@/utils/csv-export";
import { ChartCanvas } from "@/features/fuels/components/PriceHistoryChart.canvas";
import { HistoryDataTable } from "@/features/fuels/components/HistoryDataTable";
import { useTranslation } from "@/i18n";
import { getApiErrorMessageKey } from "@/utils/api-error";

interface PriceHistoryChartProps {
  slug: string;
}

type RangeKey = HistoryRangeKey;

export const MAX_SELECTED = 3;

export function PriceHistoryChart({ slug }: PriceHistoryChartProps) {
  const { t, locale } = useTranslation();
  const [result, setResult] = useState<{
    key: string;
    data: HistoryResponse;
  } | null>(null);
  const [errorState, setErrorState] = useState<{
    key: string;
    error: ApiError;
  } | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [range, setRange] = useState<RangeKey>("1y");
  const [reloadToken, setReloadToken] = useState(0);
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const [capNotice, setCapNotice] = useState<{
    product: string;
    replaced: string;
  } | null>(null);
  const longDescId = useId();

  const requestKey = `${slug}:${reloadToken}`;

  const RANGES: Array<{ key: RangeKey; label: string; days: number | null }> =
    useMemo(
      () => [
        {
          key: "1m",
          label: t("history.1month"),
          days: HISTORY_RANGE_DAYS["1m"],
        },
        {
          key: "3m",
          label: t("history.3months"),
          days: HISTORY_RANGE_DAYS["3m"],
        },
        {
          key: "1y",
          label: t("history.1year"),
          days: HISTORY_RANGE_DAYS["1y"],
        },
        { key: "all", label: t("history.all"), days: HISTORY_RANGE_DAYS.all },
      ],
      [t]
    );

  useEffect(() => {
    let active = true;

    apiClient
      .getHistory(slug)
      .then((data) => {
        if (!active) return;
        setResult({ key: `${slug}:${reloadToken}`, data });
        const products = Object.keys(data.products);
        setSelectedProducts((prev) => {
          const valid = prev.filter((p) => products.includes(p));
          if (valid.length === 0 && products.length > 0) return [products[0]];
          return valid;
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setResult({
            key: `${slug}:${reloadToken}`,
            data: { province: "", province_slug: slug, products: {} },
          });
        } else {
          setErrorState({
            key: `${slug}:${reloadToken}`,
            error:
              err instanceof ApiError ? err : new ApiError("NETWORK_ERROR"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [slug, reloadToken, t]);

  const history = result?.key === requestKey ? result.data : null;
  const error = errorState?.key === requestKey ? errorState.error : null;
  const loading = history === null && error === null;

  const products = history ? Object.keys(history.products) : [];

  const toggleProduct = useCallback(
    (product: string) => {
      if (selectedProducts.includes(product)) {
        setCapNotice(null);
        setSelectedProducts(selectedProducts.filter((p) => p !== product));
        return;
      }
      if (selectedProducts.length >= MAX_SELECTED) {
        // CMPX-33: the cap never swaps silently — announce what was replaced.
        setCapNotice({ product, replaced: selectedProducts[0] });
        setSelectedProducts([...selectedProducts.slice(1), product]);
        return;
      }
      setCapNotice(null);
      setSelectedProducts([...selectedProducts, product]);
    },
    [selectedProducts]
  );

  const rangeDef = RANGES.find((r) => r.key === range);

  const multiSeries = useMemo(() => {
    if (!history) return [];
    return selectedProducts
      .map((name) => {
        const raw = history.products[name] ?? [];
        const points = filterByRange(raw, rangeDef?.days ?? null, new Date());
        return { name, color: getProductColor(name), points };
      })
      .filter((s) => s.points.length > 0);
  }, [history, selectedProducts, rangeDef]);

  // CMPX-33/UT-08: stats for EVERY selected series, not just the first.
  const perSeriesStats = useMemo(
    () => computePerSeriesStats(multiSeries),
    [multiSeries]
  );

  const distinctDateCount = useMemo(() => {
    const dates = new Set<string>();
    for (const s of multiSeries) for (const p of s.points) dates.add(p.date);
    return dates.size;
  }, [multiSeries]);

  const overall = useMemo(() => {
    let min: number | null = null;
    let max: number | null = null;
    for (const { stats } of perSeriesStats) {
      if (!stats) continue;
      min = min === null ? stats.minPrice : Math.min(min, stats.minPrice);
      max = max === null ? stats.maxPrice : Math.max(max, stats.maxPrice);
    }
    return { min, max };
  }, [perSeriesStats]);

  const drawable = multiSeries.some((s) => s.points.length >= 2);
  const chartLongDescription = perSeriesStats
    .filter((entry) => entry.stats !== null)
    .map(({ name, stats }) =>
      t("history.seriesLong", {
        product: name,
        count: stats!.pointCount,
        start: formatRupiah(stats!.startPrice, locale),
        end: formatRupiah(stats!.endPrice, locale),
        delta: formatDeltaRupiah(
          stats!.changeAbsolute,
          stats!.changePercent,
          locale
        ),
        min: formatRupiah(stats!.minPrice, locale),
        max: formatRupiah(stats!.maxPrice, locale),
      })
    )
    .join(" ");

  const handleExport = useCallback(() => {
    if (!history || selectedProducts.length === 0) return;
    const headers = [
      t("history.date"),
      t("history.product"),
      t("history.priceRupiah"),
      t("history.priceFormatted"),
    ];
    const rows: Array<[string, string, number, string]> = [];
    for (const productName of selectedProducts) {
      const raw = history.products[productName] ?? [];
      const points = filterByRange(raw, rangeDef?.days ?? null, new Date());
      for (const p of points) {
        rows.push([
          p.date,
          productName,
          p.price_rupiah,
          formatRupiah(p.price_rupiah, locale),
        ]);
      }
    }
    rows.sort((a, b) => {
      const byDate = a[0].localeCompare(b[0]);
      return byDate !== 0 ? byDate : a[1].localeCompare(b[1]);
    });
    if (rows.length === 0) return;
    // S02: one file for every selected product, with a product column.
    exportToCsv(`riwayat-${slug}-${range}.csv`, headers, rows);
  }, [history, selectedProducts, rangeDef, slug, range, t, locale]);

  if (loading) {
    return (
      <section
        aria-busy="true"
        className="rounded-[14px] border border-stone-200 bg-stone-50 p-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
      >
        <div className="h-5 w-40 rounded-md shimmer" />
        <div className="mt-2.5 h-[220px] w-full rounded-[9px] shimmer" />
      </section>
    );
  }

  if (error) {
    const canRetry = isTransientError(error);
    return (
      <section className="flex flex-col items-center gap-[7.5px] rounded-[14px] border border-stone-200 bg-stone-50 p-4 text-center shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
        <AlertCircle size={24} className="text-amber-500" aria-hidden="true" />
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {getApiErrorMessageKey(error)
            ? t(getApiErrorMessageKey(error))
            : t("error.loadFailed")}
        </p>
        {canRetry && (
          <button
            type="button"
            onClick={() => setReloadToken((token) => token + 1)}
            className="inline-flex min-h-[44px] items-center rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            {t("error.retry")}
          </button>
        )}
      </section>
    );
  }

  if (products.length === 0) {
    return (
      <section className="flex flex-col items-center gap-0.5 rounded-[14px] border border-dashed border-stone-300 bg-stone-50/60 p-4 text-center dark:border-stone-700 dark:bg-stone-900/60">
        <TrendingUp size={24} className="text-stone-500" aria-hidden="true" />
        <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
          {t("history.notAvailable")}
        </p>
        <p className="max-w-xs text-xs text-stone-500 dark:text-stone-400">
          {t("history.notAvailableDesc")}
        </p>
      </section>
    );
  }

  const latestPriceText = perSeriesStats
    .filter((entry) => entry.stats !== null)
    .map(
      ({ name, stats }) => `${name}: ${formatRupiah(stats!.endPrice, locale)}`
    )
    .join(" · ");

  return (
    <section className="rounded-[14px] border border-stone-200 bg-stone-50 p-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-[7.5px]">
        <h2 className="flex items-center gap-0.5 text-[19px] font-bold tracking-tight text-stone-900 dark:text-stone-100">
          <TrendingUp
            size={17}
            className="text-orange-500"
            aria-hidden="true"
          />
          {t("history.title")}
        </h2>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleExport}
            disabled={selectedProducts.length === 0}
            aria-label={t("history.export")}
            className="inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 px-1.5 py-1 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
          >
            <Download size={13} aria-hidden="true" />
            {t("history.export")}
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-0.5">
        <div
          className="flex flex-wrap gap-[3px]"
          role="group"
          aria-label={t("history.timeRange")}
        >
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              aria-pressed={range === r.key}
              className={
                "rounded-full px-2 py-1 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 " +
                (range === r.key
                  ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                  : "border border-stone-200 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white")
              }
            >
              {r.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-stone-500 dark:text-stone-400">
          {distinctDateCount === 1
            ? t("history.singlePoint")
            : t("history.dataPoints", { count: distinctDateCount })}
        </span>
      </div>

      {products.length > 1 && (
        <>
          <div
            className="mt-2 flex flex-wrap gap-[3px]"
            role="group"
            aria-label={t("history.selectProduct")}
          >
            {products.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => toggleProduct(p)}
                aria-pressed={selectedProducts.includes(p)}
                className={
                  "rounded-full px-2 py-0.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 " +
                  (selectedProducts.includes(p)
                    ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                    : "border border-stone-200 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:text-stone-400 dark:hover:border-stone-600 dark:hover:text-white")
                }
              >
                {p}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11.5px] text-stone-500 dark:text-stone-400">
            {t("history.selectedCount", {
              count: selectedProducts.length,
              max: MAX_SELECTED,
            })}{" "}
            · {t("history.legendHint")}
          </p>
          {capNotice && (
            <p
              role="status"
              aria-live="polite"
              className="mt-1 text-[11.5px] font-medium text-orange-700 dark:text-orange-400"
            >
              {t("history.maxSelected", {
                max: MAX_SELECTED,
                product: capNotice.product,
                replaced: capNotice.replaced,
              })}
            </p>
          )}
        </>
      )}

      <div className="mt-2.5">
        {selectedProducts.length === 0 ? (
          <div className="flex flex-col items-center gap-[3px] py-4 text-center">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
              {t("history.noProductSelected")}
            </p>
            <p className="max-w-xs text-xs text-stone-500 dark:text-stone-400">
              {t("history.noProductSelectedDesc")}
            </p>
          </div>
        ) : !drawable ? (
          <div className="flex flex-col items-center gap-[3px] py-4 text-center">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
              {t("history.notEnoughData")}
            </p>
            <p className="max-w-sm text-xs text-stone-500 dark:text-stone-400">
              {t("history.notEnoughDataDesc")}
            </p>
            {latestPriceText && (
              <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-stone-300">
                {t("chart.latestPrice", { price: latestPriceText })}
              </p>
            )}
          </div>
        ) : (
          <figure>
            <ChartCanvas
              series={multiSeries}
              productName={selectedProducts.join(", ")}
              locale={locale}
              activeDate={activeDate}
              onActiveDateChange={setActiveDate}
              describedById={longDescId}
              labels={{
                noChanges: t("chart.noChanges"),
                ariaLabel: t("chart.ariaLabel", {
                  product: selectedProducts.join(", "),
                  count: distinctDateCount,
                  min: formatRupiah(overall.min ?? 0, locale),
                  max: formatRupiah(overall.max ?? 0, locale),
                }),
                pointLabel: t("chart.pointLabel"),
                keyboardHint: t("chart.keyboardHint"),
                latestPrice:
                  perSeriesStats.length > 0
                    ? t("chart.latestPrice", { price: latestPriceText })
                    : undefined,
              }}
            />
            <figcaption id={longDescId} className="sr-only">
              {t("history.chartLongDescription", {
                details: chartLongDescription,
              })}
            </figcaption>
          </figure>
        )}
      </div>

      {perSeriesStats.length > 0 && (
        <ul className="mt-2 space-y-[3px]">
          {perSeriesStats.map(({ name, stats }) =>
            stats === null ? null : (
              <li
                key={name}
                className="flex flex-wrap items-baseline gap-x-0.5 gap-y-[1.5px] rounded-[9px] border border-stone-200 bg-stone-100/70 px-2 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800/50"
              >
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {t("history.summary", {
                    product: name,
                    range: rangeDef?.label ?? "",
                    delta: formatDeltaRupiah(
                      stats.changeAbsolute,
                      stats.changePercent,
                      locale
                    ),
                  })}
                </span>
                <span className="text-stone-600 dark:text-stone-400">
                  {formatRupiah(stats.startPrice, locale)} →{" "}
                  {formatRupiah(stats.endPrice, locale)}
                </span>
                <span className="text-stone-600 dark:text-stone-400">
                  {t("history.minPrice")} {formatRupiah(stats.minPrice, locale)}{" "}
                  · {t("history.maxPrice")}{" "}
                  {formatRupiah(stats.maxPrice, locale)} ·{" "}
                  {t("history.changesCount", { count: stats.changeCount })}
                </span>
              </li>
            )
          )}
        </ul>
      )}

      {selectedProducts.length > 0 && history && multiSeries.length > 0 && (
        <HistoryDataTable
          series={multiSeries}
          provinceName={history.province}
          activeDate={activeDate}
          onActiveDateChange={setActiveDate}
        />
      )}
    </section>
  );
}
