import { useMemo } from "react";
import { Link } from "react-router";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { ProvinceResponse } from "@/types/fuels/api";
import { formatDeltaRupiah, formatPrice, formatRupiah } from "@/utils/format";
import { productSlug } from "@/utils/slug";
import { exportToCsv } from "@/utils/csv-export";
import { getRegionInfo, groupByRegion } from "@/utils/regions";
import { EmptyState } from "@/components/ui/EmptyState";
import { RegionGroup } from "@/features/fuels/components/RegionGroup";
import { availabilityBucket } from "@/features/fuels/national/useNationalData";
import { useTranslation } from "@/i18n";

interface NationalRankingProps {
  effectiveProduct: string;
  filteredProvinces: ProvinceResponse[];
  totalCount: number;
  priceMap: ReadonlyMap<string, number | null>;
  lowestPrice: number | null;
  highestPrice: number | null;
  averagePrice: number | null;
  nationalAverage: number | null;
  grouped: boolean;
  onClearFilters: () => void;
}

const exportButtonClass =
  "inline-flex min-h-[44px] items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white";

function markdownCell(value: string | number): string {
  return String(value).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function downloadMarkdown(filename: string, lines: string[]): void {
  const blob = new Blob([lines.join("\n")], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  try {
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * Ranked province list for the selected product, with cheapest/priciest
 * stats, per-row difference against the national average, and CSV/Markdown
 * exports of exactly the currently filtered set.
 */
export function NationalRanking({
  effectiveProduct,
  filteredProvinces,
  totalCount,
  priceMap,
  lowestPrice,
  highestPrice,
  averagePrice,
  nationalAverage,
  grouped,
  onClearFilters,
}: NationalRankingProps) {
  const { t, locale } = useTranslation();

  const bucketLabel = (province: ProvinceResponse) => {
    const bucket = availabilityBucket(province, effectiveProduct);
    if (bucket === "available") return t("national.filterAvailable");
    if (bucket === "unavailable") return t("national.filterUnavailable");
    return t("national.filterMissing");
  };

  const diffFor = (price: number | null) => {
    if (price === null || nationalAverage === null) return null;
    const delta = price - nationalAverage;
    const percent =
      nationalAverage !== 0
        ? Math.round((delta / nationalAverage) * 1000) / 10
        : 0;
    return { delta, percent };
  };

  function handleExportCsv() {
    exportToCsv(
      "bensin-nasional.csv",
      [
        t("national.csvProvince"),
        t("national.csvPrice"),
        t("national.filterAvailabilityLabel"),
        t("national.csvDifference"),
        t("national.csvPercent"),
      ],
      filteredProvinces.map((province) => {
        const price = priceMap.get(province.province_slug) ?? null;
        const diff = diffFor(price);
        return [
          province.province,
          price ?? t("price.unavailableLabel"),
          bucketLabel(province),
          diff?.delta ?? "",
          diff ? `${diff.percent}%` : "",
        ];
      })
    );
  }

  function handleExportMarkdown() {
    const headers = [
      t("national.csvProvince"),
      t("national.csvPrice"),
      t("national.filterAvailabilityLabel"),
      t("national.diffVsAverage"),
    ];
    const lines = [
      `# ${t("national.pricePerProvince", { product: effectiveProduct })}`,
      "",
      `| ${headers.map(markdownCell).join(" | ")} |`,
      `| ${headers.map(() => "---").join(" | ")} |`,
      ...filteredProvinces.map((province) => {
        const price = priceMap.get(province.province_slug) ?? null;
        const diff = diffFor(price);
        return `| ${[
          province.province,
          price === null
            ? t("price.unavailableLabel")
            : formatRupiah(price, locale),
          bucketLabel(province),
          diff
            ? formatDeltaRupiah(diff.delta, diff.percent, locale)
            : t("price.unavailableLabel"),
        ]
          .map(markdownCell)
          .join(" | ")} |`;
      }),
    ];
    downloadMarkdown("bensin-nasional.md", lines);
  }

  const regionEntries = useMemo(() => {
    if (!grouped) return [];
    const groups = groupByRegion(filteredProvinces);
    const entries = [...groups.entries()].map(([key, provinces]) => {
      const region = getRegionInfo(key);
      const prices: number[] = [];
      for (const p of provinces) {
        const found = p.products.find((pr) => pr.product === effectiveProduct);
        if (found?.price_rupiah != null) prices.push(found.price_rupiah);
      }
      const avg =
        prices.length > 0
          ? prices.reduce((a, b) => a + b, 0) / prices.length
          : Infinity;
      return { key, region, provinces, avg };
    });
    entries.sort((a, b) => a.avg - b.avg);
    return entries;
  }, [grouped, filteredProvinces, effectiveProduct]);

  return (
    <section
      className="mt-3"
      aria-label={t("national.pricePerProvince", {
        product: effectiveProduct,
      })}
    >
      {effectiveProduct && (
        <h2 className="mb-2 text-[19px] font-bold tracking-tight text-stone-900 dark:text-white">
          {t("national.pricePerProvince", { product: effectiveProduct })}
        </h2>
      )}

      {(lowestPrice !== null || averagePrice !== null) && (
        <div className="mb-2.5 flex flex-wrap items-center gap-[3px]">
          {lowestPrice !== null && (
            <div className="flex items-center gap-[3px] rounded-full bg-emerald-50 px-2 py-1 dark:bg-emerald-950/30">
              <TrendingDown
                size={13}
                className="text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                {t("national.cheapestPrice", {
                  price: formatPrice(
                    lowestPrice,
                    t("price.unavailableLabel"),
                    locale
                  ),
                })}
              </span>
            </div>
          )}
          {averagePrice !== null && (
            <div className="flex items-center gap-[3px] rounded-full border border-dashed border-stone-300 px-2 py-1 dark:border-stone-600">
              <span className="text-[12px] font-semibold text-stone-600 dark:text-stone-400">
                {t("national.averagePrice", {
                  price: formatRupiah(averagePrice, locale),
                })}
              </span>
            </div>
          )}
          {highestPrice !== null && (
            <div className="flex items-center gap-[3px] rounded-full bg-red-50 px-2 py-1 dark:bg-red-950/30">
              <TrendingUp
                size={13}
                className="text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <span className="text-[12px] font-semibold text-red-700 dark:text-red-300">
                {t("national.mostExpensivePrice", {
                  price: formatPrice(
                    highestPrice,
                    t("price.unavailableLabel"),
                    locale
                  ),
                })}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="mb-2 flex flex-wrap items-center gap-0.5">
        <p
          aria-live="polite"
          className="text-[12.5px] text-stone-500 dark:text-stone-400"
        >
          {t("national.showingRows", {
            shown: filteredProvinces.length,
            total: totalCount,
          })}
        </p>
        <span className="ml-auto inline-flex flex-wrap items-center gap-0.5">
          {effectiveProduct && (
            <Link
              to={`/produk/${productSlug(effectiveProduct)}`}
              className={exportButtonClass}
            >
              {t("national.productPageLink", { product: effectiveProduct })}
            </Link>
          )}
          <Link to="/peringkat" className={exportButtonClass}>
            {t("national.rankingLink")}
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredProvinces.length === 0}
            className={`${exportButtonClass} disabled:opacity-50`}
          >
            {t("national.exportFilteredCsv")}
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={filteredProvinces.length === 0}
            className={`${exportButtonClass} disabled:opacity-50`}
          >
            {t("national.exportMarkdown")}
          </button>
        </span>
      </div>

      {filteredProvinces.length === 0 ? (
        <EmptyState
          message={t("search.noResults")}
          action={{
            label: t("search.clearFilter"),
            onClick: onClearFilters,
          }}
        />
      ) : grouped ? (
        <div className="space-y-[6px]">
          {regionEntries.map(({ key, region, provinces }) => (
            <div
              key={key}
              className="overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
            >
              <RegionGroup
                name={t(region.labelKey)}
                provinces={provinces}
                product={effectiveProduct}
                lowestPrice={lowestPrice}
                highestPrice={highestPrice}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
            {filteredProvinces.map((province, index) => {
              const price = priceMap.get(province.province_slug) ?? null;
              const isLowest = price === lowestPrice && price !== null;
              const isHighest = price === highestPrice && price !== null;
              const diff = diffFor(price);

              return (
                <li key={province.province_slug}>
                  <Link
                    to={`/provinsi/${province.province_slug}`}
                    className="flex items-center justify-between gap-[7.5px] px-2.5 py-1.5 transition-colors hover:bg-orange-50/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-orange-600 dark:hover:bg-orange-950/20"
                  >
                    <div className="flex min-w-0 items-center gap-[6px]">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-stone-100 text-[11px] font-bold tabular-nums text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                        {index + 1}
                      </span>
                      <span className="truncate text-[13.5px] font-semibold text-stone-800 dark:text-stone-200">
                        {province.province}
                      </span>
                    </div>
                    <span className="flex shrink-0 flex-col items-end gap-[1.5px]">
                      <span className="flex items-center gap-0.5">
                        {isLowest && (
                          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            {t("national.cheapest")}
                          </span>
                        )}
                        {isHighest && (
                          <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700 dark:bg-red-950/50 dark:text-red-300">
                            {t("national.mostExpensive")}
                          </span>
                        )}
                        <span
                          className={`text-[13.5px] font-bold tabular-nums ${
                            price === null
                              ? "text-stone-500 dark:text-stone-400"
                              : isLowest
                                ? "text-emerald-700 dark:text-emerald-400"
                                : isHighest
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-stone-900 dark:text-stone-100"
                          }`}
                        >
                          {formatPrice(
                            price,
                            t("price.unavailableLabel"),
                            locale
                          )}
                        </span>
                      </span>
                      {diff && (
                        <span className="text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                          {t("national.diffVsAverage")}:{" "}
                          {formatDeltaRupiah(diff.delta, diff.percent, locale)}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
