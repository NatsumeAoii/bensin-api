import { Link } from "react-router";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import { useTranslation } from "@/i18n";

export interface RankedPriceRow {
  slug: string;
  province: string;
  price: number | null;
}

interface RankedPriceTableProps {
  rows: RankedPriceRow[];
  nationalAverage: number | null;
  cheapestSlug: string | null;
  priciestSlug: string | null;
  caption: string;
  /** Show a per-province SPBU directory link column. */
  showStationLinks?: boolean;
}

/**
 * Ranked province price table shared by /peringkat and /produk/:slug:
 * rank, province link, price, and the signed difference from the national
 * average. Cheapest/priciest rows carry text badges, never colour alone.
 */
export function RankedPriceTable({
  rows,
  nationalAverage,
  cheapestSlug,
  priciestSlug,
  caption,
  showStationLinks = false,
}: RankedPriceTableProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="overflow-x-auto rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <table className="w-full min-w-[560px] border-collapse text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="border-b border-stone-300 bg-stone-100 px-2 py-1.5 text-left text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {t("ranking.rank")}
            </th>
            <th
              scope="col"
              className="border-b border-stone-300 bg-stone-100 px-2 py-1.5 text-left text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {t("national.csvProvince")}
            </th>
            <th
              scope="col"
              className="border-b border-stone-300 bg-stone-100 px-2 py-1.5 text-right text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {t("national.csvPrice")}
            </th>
            <th
              scope="col"
              className="border-b border-stone-300 bg-stone-100 px-2 py-1.5 text-right text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {t("national.diffVsAverage")}
            </th>
            {showStationLinks && (
              <th
                scope="col"
                className="border-b border-stone-300 bg-stone-100 px-2 py-1.5 text-right text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
              >
                {t("detail.spbuLink")}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isCheapest = row.slug === cheapestSlug;
            const isPriciest = row.slug === priciestSlug && !isCheapest;
            const diff =
              row.price != null && nationalAverage != null
                ? row.price - nationalAverage
                : null;
            const percent =
              diff != null && nationalAverage
                ? Math.round((diff / nationalAverage) * 1000) / 10
                : undefined;
            return (
              <tr
                key={row.slug}
                className="transition-colors hover:bg-orange-50/60 dark:hover:bg-orange-950/20"
              >
                <td className="border-b border-stone-200 px-2 py-1.5 tabular-nums text-stone-500 dark:border-stone-800 dark:text-stone-400">
                  {index + 1}
                </td>
                <th
                  scope="row"
                  className="border-b border-stone-200 px-2 py-1.5 text-left font-semibold dark:border-stone-800"
                >
                  <Link
                    to={`/provinsi/${row.slug}`}
                    className="text-stone-700 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-200 dark:hover:text-orange-400"
                  >
                    {row.province}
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
                <td className="whitespace-nowrap border-b border-stone-200 px-2 py-1.5 text-right font-bold tabular-nums text-stone-900 dark:border-stone-800 dark:text-white">
                  {row.price === null
                    ? t("price.unavailableLabel")
                    : formatRupiah(row.price, locale)}
                </td>
                <td className="whitespace-nowrap border-b border-stone-200 px-2 py-1.5 text-right tabular-nums text-stone-600 dark:border-stone-800 dark:text-stone-300">
                  {diff === null
                    ? t("price.unavailableLabel")
                    : formatDeltaRupiah(diff, percent, locale)}
                </td>
                {showStationLinks && (
                  <td className="whitespace-nowrap border-b border-stone-200 px-2 py-1.5 text-right dark:border-stone-800">
                    <Link
                      to={`/lokasi/spbu/${row.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-md px-1.5 text-[12px] font-semibold text-orange-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-300"
                    >
                      SPBU
                    </Link>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
