import { Link } from "react-router";
import { X } from "lucide-react";
import type { ProvinceResponse } from "@/types/fuels/api";
import {
  MAX_COMPARISON_PROVINCES,
  type ComparisonSummary,
  type ComparisonRow,
} from "@/features/fuels/comparison";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import { exportToCsv } from "@/utils/csv-export";
import { ShareButton } from "@/components/shared/ShareButton";
import { useTranslation } from "@/i18n";

interface NationalComparisonProps {
  comparison: { summary: ComparisonSummary; rows: ComparisonRow[] };
  selectedSlugs: string[];
  filteredProvinces: ProvinceResponse[];
  isComparisonFull: boolean;
  onToggleProvince: (slug: string) => void;
  onRemoveProvince: (slug: string) => void;
  onClearComparison: () => void;
}

const actionButtonClass =
  "min-h-[44px] rounded-full border border-stone-200 bg-stone-50 px-2 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white";

/**
 * Side-by-side province comparison: pick up to 12 provinces, see their
 * prices with min/max highlights and the signed difference from the group
 * average, remove picks one by one, and export the comparison as CSV.
 */
export function NationalComparison({
  comparison,
  selectedSlugs,
  filteredProvinces,
  isComparisonFull,
  onToggleProvince,
  onRemoveProvince,
  onClearComparison,
}: NationalComparisonProps) {
  const { t, locale } = useTranslation();
  const { summary, rows } = comparison;
  const orderedRows = [...rows].sort((a, b) => {
    if (a.price === null && b.price === null) return 0;
    if (a.price === null) return 1;
    if (b.price === null) return -1;
    return a.price - b.price;
  });

  function handleExportComparisonCsv() {
    exportToCsv(
      "bensin-comparison.csv",
      [
        t("national.csvProvince"),
        t("national.csvPrice"),
        t("national.csvDifference"),
        t("national.csvPercent"),
      ],
      rows.map((row) => [
        row.province.province,
        row.price === null ? t("price.unavailableLabel") : row.price,
        row.differenceFromAverage ?? "",
        row.differencePercent === null ? "" : `${row.differencePercent}%`,
      ])
    );
  }

  const statCells: Array<[string, number | null]> = [
    [t("national.minimum"), summary.minimum],
    [t("national.maximum"), summary.maximum],
    [t("national.average"), summary.average],
    [t("national.spread"), summary.spread],
  ];

  return (
    <section
      className="rounded-[14px] border border-stone-200 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
      aria-labelledby="comparison-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-[7.5px]">
        <div>
          <h2
            id="comparison-title"
            className="text-base font-bold text-stone-900 dark:text-white"
          >
            {t("national.compareTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
            {t("national.compareCount", {
              count: selectedSlugs.length,
              max: MAX_COMPARISON_PROVINCES,
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-[3px]">
          <ShareButton
            title={t("national.compareTitle")}
            text={t("national.compareShareText")}
          />
          <button
            type="button"
            disabled={!selectedSlugs.length}
            onClick={handleExportComparisonCsv}
            className={actionButtonClass}
          >
            {t("national.exportComparison")}
          </button>
          <button
            type="button"
            disabled={!selectedSlugs.length}
            onClick={onClearComparison}
            className={actionButtonClass}
          >
            {t("national.clearComparison")}
          </button>
        </div>
      </div>

      {selectedSlugs.length > 0 && (
        <>
          <div
            className="mt-2.5 flex flex-wrap gap-[3px]"
            aria-label={t("national.comparisonTableTitle")}
          >
            {rows.map((row) => (
              <span
                key={row.province.province_slug}
                className="inline-flex min-h-[44px] items-center gap-[3px] rounded-full bg-stone-900 py-0.5 pl-2 pr-0.5 text-[12px] font-semibold text-stone-50 dark:bg-stone-100 dark:text-stone-900"
              >
                {row.province.province}
                <button
                  type="button"
                  onClick={() => onRemoveProvince(row.province.province_slug)}
                  aria-label={t("national.removeProvince", {
                    province: row.province.province,
                  })}
                  className="relative inline-flex h-7 w-7 items-center justify-center rounded-full after:absolute after:-inset-2 after:content-[''] transition-colors hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-400 dark:hover:bg-stone-300"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-0.5 sm:grid-cols-4">
            {statCells.map(([label, value]) => (
              <div
                key={label}
                className="rounded-[9px] border border-stone-200 bg-stone-100/70 p-1.5 dark:border-stone-700 dark:bg-stone-800/60"
              >
                <div className="text-[10.5px] font-bold uppercase tracking-[0.045em] text-stone-500 dark:text-stone-400">
                  {label}
                </div>
                <div className="mt-0.5 text-[13.5px] font-bold tabular-nums text-stone-900 dark:text-white">
                  {value === null
                    ? t("price.unavailableLabel")
                    : formatRupiah(value, locale)}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-2.5 overflow-x-auto rounded-[9px] border border-stone-200 dark:border-stone-700">
            <table className="w-full min-w-[520px] border-collapse text-[13px]">
              <caption className="sr-only">
                {t("national.comparisonTableTitle")}
              </caption>
              <thead>
                <tr className="bg-stone-100/70 dark:bg-stone-800/60">
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-left font-semibold text-stone-700 dark:text-stone-200"
                  >
                    {t("national.csvProvince")}
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right font-semibold text-stone-700 dark:text-stone-200"
                  >
                    {t("national.csvPrice")}
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right font-semibold text-stone-700 dark:text-stone-200"
                  >
                    {t("national.diffVsAverage")}
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-1.5 text-right font-semibold text-stone-700 dark:text-stone-200"
                  >
                    <span className="sr-only">
                      {t("national.removeProvince", { province: "" })}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {orderedRows.map((row) => {
                  const slug = row.province.province_slug;
                  const isCheapest = slug === summary.cheapestSlug;
                  const isPriciest =
                    slug === summary.priciestSlug && !isCheapest;
                  return (
                    <tr
                      key={slug}
                      className="border-t border-stone-200 dark:border-stone-700"
                    >
                      <th
                        scope="row"
                        className="px-2 py-1.5 text-left font-medium text-stone-800 dark:text-stone-100"
                      >
                        <Link
                          to={`/provinsi/${slug}`}
                          className="transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:hover:text-orange-400"
                        >
                          {row.province.province}
                        </Link>
                        {isCheapest && (
                          <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            {t("national.cheapest")}
                          </span>
                        )}
                        {isPriciest && (
                          <span className="ml-1.5 rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700 dark:bg-red-950/50 dark:text-red-300">
                            {t("national.mostExpensive")}
                          </span>
                        )}
                      </th>
                      <td className="px-2 py-1.5 text-right font-bold tabular-nums text-stone-900 dark:text-white">
                        {row.price === null
                          ? t("price.unavailableLabel")
                          : formatRupiah(row.price, locale)}
                      </td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-stone-600 dark:text-stone-300">
                        {row.differenceFromAverage === null
                          ? t("price.unavailableLabel")
                          : formatDeltaRupiah(
                              row.differenceFromAverage,
                              row.differencePercent ?? undefined,
                              locale
                            )}
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => onRemoveProvince(slug)}
                          aria-label={t("national.removeProvince", {
                            province: row.province.province,
                          })}
                          className="relative inline-flex h-8 w-8 items-center justify-center rounded-full after:absolute after:-inset-1.5 after:content-[''] text-stone-500 transition-colors hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-red-400"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="mt-2.5 grid gap-[3px] sm:grid-cols-2">
        {filteredProvinces.map((province) => {
          const checked = selectedSlugs.includes(province.province_slug);
          return (
            <label
              key={province.province_slug}
              className="flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-200 bg-white/70 px-2 text-base text-stone-700 sm:text-[13px] dark:border-stone-700 dark:bg-stone-900/60 dark:text-stone-200"
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && isComparisonFull}
                onChange={() => onToggleProvince(province.province_slug)}
              />
              {province.province}
            </label>
          );
        })}
      </div>
    </section>
  );
}
